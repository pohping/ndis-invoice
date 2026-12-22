import { writeAuditLog } from '@/lib/audit';
import { db } from '@/lib/db';
import { NotFoundError, ValidationError } from '@/lib/errors';
import { AuthContext } from '@/lib/session';

export async function listRoles() {
   const roles = await db
      .selectFrom('rbac_role')
      .selectAll()
      .orderBy('id')
      .execute();
   const permissions = await db
      .selectFrom('rbac_user_role_permission as rp')
      .innerJoin('rbac_permission as p', 'p.id', 'rp.permission_id')
      .select(['rp.role_id', 'p.code', 'p.label'])
      .orderBy('p.code')
      .execute();
   const counts = await db
      .selectFrom('rbac_user_role as ur')
      .innerJoin('app_user as u', 'u.id', 'ur.user_id')
      .select(['ur.role_id'])
      .where('u.deleted_at', 'is', null)
      .execute();
   return roles.map((role) => ({
      ...role,
      user_count: counts.filter((row) => row.role_id === role.id).length,
      permissions: permissions
         .filter((row) => row.role_id === role.id)
         .map(({ code, label }) => ({ code, label })),
   }));
}

export async function listPermissions() {
   return db
      .selectFrom('rbac_permission')
      .selectAll()
      .orderBy('code')
      .execute();
}

export async function deactivateRole(id: number, actor: AuthContext) {
   const role = await db
      .selectFrom('rbac_role')
      .selectAll()
      .where('id', '=', id)
      .executeTakeFirst();
   if (!role) throw new NotFoundError('Role not found.');
   const assigned = await db
      .selectFrom('rbac_user_role as ur')
      .innerJoin('app_user as u', 'u.id', 'ur.user_id')
      .select('ur.user_id')
      .where('ur.role_id', '=', id)
      .where('u.deleted_at', 'is', null)
      .executeTakeFirst();
   if (assigned)
      throw new ValidationError(
         'Remove this role from all users before deactivating it.',
      );
   if (role.is_default)
      throw new ValidationError('The default role cannot be deactivated.');
   await db
      .updateTable('rbac_role')
      .set({ deactivated_at: new Date() })
      .where('id', '=', id)
      .execute();

   await writeAuditLog({
      actor,
      action: 'DELETE',
      permissionCode: 'user_roles.delete',
      entity: 'rbac_role',
      entityId: id,
      payload: role,
   });
}
