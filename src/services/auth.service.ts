import argon2 from 'argon2';
import type { NextRequest } from 'next/server';
import { changePasswordSchema, loginSchema } from '@/modules/auth/auth.schema';
import { toValidationError } from '@/lib/zod-errors';
import { db } from '@/lib/db';
import { UnauthorizedError, ValidationError } from '@/lib/errors';
import { hashSessionToken } from '@/lib/session';
import { randomBytes } from 'crypto';
import { writeAuditLog } from '@/lib/audit';

const SESSION_DAYS = 7;

export async function login(payload: unknown, request: NextRequest) {
   const parsed = loginSchema.safeParse(payload);
   if (!parsed.success) throw toValidationError(parsed.error);

   const user = await db
      .selectFrom('app_user as u')
      .innerJoin('auth_password as ap', 'ap.user_id', 'u.id')
      .select(['u.id', 'u.email', 'u.full_name', 'ap.password_hash'])
      .where('u.email', '=', parsed.data.email)
      .where('u.deleted_at', 'is', null)
      .where('u.deactivated_at', 'is', null)
      .executeTakeFirst();

   if (
      !user ||
      !(await argon2.verify(user.password_hash, parsed.data.password))
   ) {
      throw new UnauthorizedError('Invalid email or password.');
   }

   const assignedRoles = await db
      .selectFrom('rbac_user_role as ur')
      .innerJoin('rbac_role as r', 'r.id', 'ur.role_id')
      .select(['r.id', 'r.code'])
      .where('ur.user_id', '=', user.id)
      .where('r.deactivated_at', 'is', null)
      .orderBy('r.is_default', 'desc')
      .orderBy('r.id')
      .execute();
   const role = assignedRoles[0];

   if (!role)
      throw new UnauthorizedError(
         'Your account has no active role. Contact an administrator.',
      );

   const rawToken = randomBytes(32).toString('base64url');
   const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
   const forwardedFor = request.headers.get('x-forwarded-for');
   const ip =
      forwardedFor?.split(',')[0]?.trim() ||
      request.headers.get('x-real-ip') ||
      null;
   const userAgent = request.headers.get('user-agent');

   const session = await db
      .insertInto('auth_session')
      .values({
         user_id: user.id,
         role_id: role.id,
         token_hash: hashSessionToken(rawToken),
         user_agent: userAgent,
         ip,
         expires_at: expiresAt,
      })
      .returning('id')
      .executeTakeFirstOrThrow();

   writeAuditLog({
      actor: {
         session_id: session.id,
         user_id: user.id,
         active_role_id: role.id,
         active_role_code: role.code,
         email: user.email,
         full_name: user.full_name,
      },
      action: 'LOGIN',
      entity: 'auth_session',
      entityId: session.id,
   });

   return {
      token: rawToken,
      session_id: session.id,
      expires_at: expiresAt,
      user: { id: user.id, email: user.email, full_name: user.full_name },
   };
}

export async function revokeCurrentSession(token: string | undefined) {
   if (!token) return;
   await db
      .updateTable('auth_session')
      .set({ revoked_at: new Date() })
      .where('token_hash', '=', hashSessionToken(token))
      .where('revoked_at', 'is', null)
      .execute();
}

export async function changeOwnPassword(
   input: unknown,
   userId: number,
   sessionId: string,
) {
   const parsed = changePasswordSchema.safeParse(input);
   console.log({ parsed });
   if (!parsed.success) throw toValidationError(parsed.error);

   const current = await db
      .selectFrom('auth_password')
      .select('password_hash')
      .where('user_id', '=', userId)
      .executeTakeFirst();

   if (
      !current ||
      !(await argon2.verify(
         current.password_hash,
         parsed.data.current_password,
      ))
   ) {
      throw new ValidationError('Current password is incorrect.');
   }

   const newHash = await argon2.hash(parsed.data.new_password, {
      type: argon2.argon2id,
   });
   await db.transaction().execute(async (trx) => {
      await trx
         .updateTable('auth_password')
         .set({ password_hash: newHash, password_updated_at: new Date() })
         .where('user_id', '=', userId)
         .execute();
      await trx
         .updateTable('auth_session')
         .set({ revoked_at: new Date() })
         .where('user_id', '=', userId)
         .where('revoked_at', 'is', null)
         .execute();
   });

   return { sessionId };
}
