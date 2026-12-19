import { createHash } from 'node:crypto';
import { db } from './db';
import { cookies } from 'next/headers';
import { ForbiddenError, UnauthorizedError } from './errors';

export const SESSION_COOKIE = 'ndis_session';

export type AuthContext = {
   session_id: string;
   user_id: number;
   active_role_id: number;
   active_role_code: string;
   email: string;
   full_name: string;
   role_ids: number[];
};

export function hashSessionToken(token: string) {
   return createHash('sha256').update(token).digest('hex');
}

export function sessionCookieOptions() {
   return {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax' as const,
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
   };
}

export async function getAuthContext(): Promise<AuthContext | null> {
   const cookieStore = await cookies();
   const token = cookieStore.get(SESSION_COOKIE)?.value;
   if (!token) return null;

   const tokenHash = hashSessionToken(token);
   const row = await db
      .selectFrom('auth_session as s')
      .innerJoin('app_user as u', 'u.id', 's.user_id')
      .innerJoin('rbac_role as r', 'r.id', 's.role_id')
      .innerJoin('rbac_user_role as ur', (join) =>
         join
            .onRef('ur.user_id', '=', 's.user_id')
            .onRef('ur.role_id', '=', 's.role_id'),
      )
      .select([
         's.id as session_id',
         's.user_id',
         's.role_id as active_role_id',
         'r.code as active_role_code',
         'u.email',
         'u.full_name',
      ])
      .where('s.token_hash', '=', tokenHash)
      .where('s.revoked_at', 'is', null)
      .where('s.expires_at', '>', new Date())
      .where('u.deleted_at', 'is', null)
      .where('u.deactivated_at', 'is', null)
      .where('r.deactivated_at', 'is', null)
      .executeTakeFirst();

   if (!row) return null;

   const assignedRoles = await db
      .selectFrom('rbac_user_role as ur')
      .innerJoin('rbac_role as r', 'r.id', 'ur.role_id')
      .select('r.id')
      .where('ur.user_id', '=', row.user_id)
      .where('r.deactivated_at', 'is', null)
      .orderBy('r.id')
      .execute();

   return { ...row, role_ids: assignedRoles.map((role) => role.id) };
}

export async function requireAuth() {
   const ctx = await getAuthContext();
   if (!ctx) throw new UnauthorizedError();
   return ctx;
}

export async function userHasPermission(
   userId: number,
   permissionCode: string,
) {
   const row = await db
      .selectFrom('rbac_user_role as ur')
      .innerJoin('rbac_role as r', 'r.id', 'ur.role_id')
      .innerJoin('rbac_user_role_permission as rp', 'rp.role_id', 'r.id')
      .innerJoin('rbac_permission as p', 'p.id', 'rp.permission_id')
      .select('p.id')
      .where('ur.user_id', '=', userId)
      .where('p.code', '=', permissionCode)
      .where('r.deactivated_at', 'is', null)
      .executeTakeFirst();

   return Boolean(row);
}

export async function requirePermission(permissionCode: string) {
   const ctx = await requireAuth();
   if (!(await userHasPermission(ctx.user_id, permissionCode))) {
      throw new ForbiddenError(`Missing permission: ${permissionCode}`);
   }
   return ctx;
}

export async function getUserAccess(userId: number) {
   const roles = await db
      .selectFrom('rbac_user_role as ur')
      .innerJoin('rbac_role as r', 'r.id', 'ur.role_id')
      .select(['r.id', 'r.code', 'r.label'])
      .where('ur.user_id', '=', userId)
      .where('r.deactivated_at', 'is', null)
      .orderBy('r.id')
      .execute();

   const permissions = await db
      .selectFrom('rbac_user_role as ur')
      .innerJoin('rbac_role as r', 'r.id', 'ur.role_id')
      .innerJoin('rbac_user_role_permission as rp', 'rp.role_id', 'r.id')
      .innerJoin('rbac_permission as p', 'p.id', 'rp.permission_id')
      .select('p.code')
      .distinct()
      .where('ur.user_id', '=', userId)
      .where('r.deactivated_at', 'is', null)
      .orderBy('p.code')
      .execute();

   return { roles, permissions: permissions.map((p) => p.code) };
}
