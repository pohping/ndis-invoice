import { db } from '@/lib/db';
import { NotFoundError, ValidationError } from '@/lib/errors';
import { AuthContext } from '@/lib/session';
import { toValidationError } from '@/lib/zod-errors';
import { createUserSchema, updateUserSchema } from '@/modules/user/user.schema';
import argon2 from 'argon2';

export async function listUsers(page = 1, pageSize = 20) {
   const safePage = Math.max(1, Math.floor(page));
   const safeSize = Math.min(100, Math.max(1, Math.floor(pageSize)));
   const [rows, count] = await Promise.all([
      db
         .selectFrom('app_user')
         .select([
            'id',
            'email',
            'full_name',
            'is_default',
            'created_at',
            'deactivated_at',
         ])
         .where('deleted_at', 'is', null)
         .orderBy('id')
         .limit(safeSize)
         .offset((safePage - 1) * safeSize)
         .execute(),
      db
         .selectFrom('app_user')
         .select((eb) => eb.fn.countAll<number>().as('total'))
         .where('deleted_at', 'is', null)
         .executeTakeFirstOrThrow(),
   ]);
   const ids = rows.map((r) => r.id);
   const roleRows = ids.length
      ? await db
           .selectFrom('rbac_user_role as ur')
           .innerJoin('rbac_role as r', 'r.id', 'ur.role_id')
           .select(['ur.user_id', 'r.id as role_id', 'r.code', 'r.label'])
           .where('ur.user_id', 'in', ids)
           .where('r.deactivated_at', 'is', null)
           .execute()
      : [];
   const data = rows.map((row) => ({
      ...row,
      roles: roleRows
         .filter((r) => r.user_id === row.id)
         .map(({ role_id, code, label }) => ({ id: role_id, code, label })),
   }));
   return {
      rows: data,
      total: Number(count.total),
      page: safePage,
      pageSize: safeSize,
   };
}

async function validateRoles(roleIds: number[]) {
   const uniqueIds = [...new Set(roleIds)];
   if (uniqueIds.length === 0)
      throw new ValidationError('At least one role is required.');
   const rows = await db
      .selectFrom('rbac_role')
      .select('id')
      .where('id', 'in', uniqueIds)
      .where('deactivated_at', 'is', null)
      .execute();
   if (rows.length !== uniqueIds.length)
      throw new ValidationError('One or more selected roles are unavailable.');
   return uniqueIds;
}

export async function getUser(id: number) {
   const user = await db
      .selectFrom('app_user')
      .select([
         'id',
         'email',
         'full_name',
         'is_default',
         'created_at',
         'updated_at',
         'deactivated_at',
      ])
      .where('id', '=', id)
      .where('deleted_at', 'is', null)
      .executeTakeFirst();
   if (!user) throw new NotFoundError('User not found.');
   const roles = await db
      .selectFrom('rbac_user_role as ur')
      .innerJoin('rbac_role as r', 'r.id', 'ur.role_id')
      .select(['r.id', 'r.code', 'r.label'])
      .where('ur.user_id', '=', id)
      .where('r.deactivated_at', 'is', null)
      .orderBy('r.id')
      .execute();
   return { ...user, roles };
}

export async function createUser(payload: unknown, actor: AuthContext) {
   const parsed = createUserSchema.safeParse(payload);
   if (!parsed.success) throw toValidationError(parsed.error);
   const duplicate = await db
      .selectFrom('app_user')
      .select('id')
      .where('email', '=', parsed.data.email)
      .where('deleted_at', 'is', null)
      .executeTakeFirst();
   if (duplicate)
      throw new ValidationError(
         'A system user with this email already exists.',
      );
   const roleIds = await validateRoles([
      parsed.data.role_id,
      ...parsed.data.additional_role_ids,
   ]);
   const passwordHash = await argon2.hash(parsed.data.password, {
      type: argon2.argon2id,
   });

   const user = await db.transaction().execute(async (trx) => {
      const created = await trx
         .insertInto('app_user')
         .values({ email: parsed.data.email, full_name: parsed.data.full_name })
         .returning(['id', 'email', 'full_name'])
         .executeTakeFirstOrThrow();
      await trx
         .insertInto('auth_password')
         .values({ user_id: created.id, password_hash: passwordHash })
         .execute();
      await trx
         .insertInto('rbac_user_role')
         .values(roleIds.map((role_id) => ({ user_id: created.id, role_id })))
         .execute();
      return created;
   });

   //  await writeAuditLog({
   //     actor,
   //     action: 'CREATE',
   //     permissionCode: 'users.write',
   //     entity: 'app_user',
   //     entityId: user.id,
   //     payload: {
   //        email: user.email,
   //        full_name: user.full_name,
   //        role_ids: roleIds,
   //     },
   //  });
   return getUser(user.id);
}

export async function updateUser(
   id: number,
   payload: unknown,
   actor: AuthContext,
) {
   const parsed = updateUserSchema.safeParse(payload);
   if (!parsed.success) throw toValidationError(parsed.error);
   const before = await getUser(id);
   if (parsed.data.email) {
      const duplicate = await db
         .selectFrom('app_user')
         .select('id')
         .where('email', '=', parsed.data.email)
         .where('deleted_at', 'is', null)
         .where('id', '!=', id)
         .executeTakeFirst();
      if (duplicate)
         throw new ValidationError(
            'A system user with this email already exists.',
         );
   }
   if (
      before.is_default &&
      (parsed.data.role_id || parsed.data.additional_role_ids)
   ) {
      throw new ValidationError(
         'The default system administrator roles cannot be changed here.',
      );
   }

   const roleIds =
      parsed.data.role_id || parsed.data.additional_role_ids
         ? await validateRoles([
              ...(parsed.data.role_id
                 ? [parsed.data.role_id]
                 : before.roles.map((r) => r.id)),
              ...(parsed.data.additional_role_ids ?? []),
           ])
         : null;

   if (roleIds && before.roles.some((role) => role.code === 'SUPER_ADMIN')) {
      const superAdminRole = await db
         .selectFrom('rbac_role')
         .select('id')
         .where('code', '=', 'SUPER_ADMIN')
         .where('deactivated_at', 'is', null)
         .executeTakeFirst();
      const isRetainingSuperAdmin = Boolean(
         superAdminRole && roleIds.includes(superAdminRole.id),
      );
      if (!isRetainingSuperAdmin) {
         const anotherAdmin = await db
            .selectFrom('rbac_user_role as ur')
            .innerJoin('app_user as u', 'u.id', 'ur.user_id')
            .innerJoin('rbac_role as r', 'r.id', 'ur.role_id')
            .select('u.id')
            .where('r.code', '=', 'SUPER_ADMIN')
            .where('r.deactivated_at', 'is', null)
            .where('u.deleted_at', 'is', null)
            .where('u.deactivated_at', 'is', null)
            .where('u.id', '!=', id)
            .executeTakeFirst();
         if (!anotherAdmin)
            throw new ValidationError(
               'You cannot remove the Super Admin role from the last active Super Admin.',
            );
      }
   }

   await db.transaction().execute(async (trx) => {
      const update: { email?: string; full_name?: string; updated_at: Date } = {
         updated_at: new Date(),
      };
      if (parsed.data.email !== undefined) update.email = parsed.data.email;
      if (parsed.data.full_name !== undefined)
         update.full_name = parsed.data.full_name;
      await trx
         .updateTable('app_user')
         .set(update)
         .where('id', '=', id)
         .execute();
      if (roleIds) {
         await trx
            .deleteFrom('rbac_user_role')
            .where('user_id', '=', id)
            .execute();
         await trx
            .insertInto('rbac_user_role')
            .values(roleIds.map((role_id) => ({ user_id: id, role_id })))
            .execute();
         await trx
            .updateTable('auth_session')
            .set({ revoked_at: new Date() })
            .where('user_id', '=', id)
            .where('revoked_at', 'is', null)
            .execute();
      }
   });

   const after = await getUser(id);
   //  await writeAuditLog({
   //     actor,
   //     action: 'UPDATE',
   //     permissionCode: 'users.write',
   //     entity: 'app_user',
   //     entityId: id,
   //     payload: {
   //        email: parsed.data.email,
   //        full_name: parsed.data.full_name,
   //        role_ids: roleIds,
   //     },
   //     changesDiff: createDiff(
   //        {
   //           email: before.email,
   //           full_name: before.full_name,
   //           role_ids: before.roles.map((r) => r.id),
   //        },
   //        {
   //           email: after.email,
   //           full_name: after.full_name,
   //           role_ids: after.roles.map((r) => r.id),
   //        },
   //     ),
   //  });
   return after;
}

export async function deleteUser(id: number, actor: AuthContext) {
   if (id === actor.user_id)
      throw new ValidationError('You cannot delete your own account.');
   const user = await getUser(id);
   if (user.is_default)
      throw new ValidationError(
         'The default system administrator cannot be deleted.',
      );
   const isSuperAdmin = user.roles.some((role) => role.code === 'SUPER_ADMIN');
   if (isSuperAdmin) {
      const otherActiveAdmins = await db
         .selectFrom('rbac_user_role as ur')
         .innerJoin('app_user as u', 'u.id', 'ur.user_id')
         .innerJoin('rbac_role as r', 'r.id', 'ur.role_id')
         .select('u.id')
         .where('r.code', '=', 'SUPER_ADMIN')
         .where('r.deactivated_at', 'is', null)
         .where('u.deleted_at', 'is', null)
         .where('u.deactivated_at', 'is', null)
         .where('u.id', '!=', id)
         .executeTakeFirst();
      if (!otherActiveAdmins)
         throw new ValidationError(
            'You cannot delete the last active Super Admin.',
         );
   }
   await db.transaction().execute(async (trx) => {
      await trx
         .updateTable('app_user')
         .set({ deleted_at: new Date(), updated_at: new Date() })
         .where('id', '=', id)
         .execute();
      await trx
         .updateTable('auth_session')
         .set({ revoked_at: new Date() })
         .where('user_id', '=', id)
         .where('revoked_at', 'is', null)
         .execute();
   });

   //  await writeAuditLog({
   //     actor,
   //     action: 'DELETE',
   //     permissionCode: 'users.delete',
   //     entity: 'app_user',
   //     entityId: id,
   //     payload: {
   //        email: user.email,
   //        full_name: user.full_name,
   //        roles: user.roles,
   //     },
   //  });
}
