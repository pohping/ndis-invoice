import { apiSuccess, withApiErrorHandling } from '@/lib/api-response';
import { requirePermission } from '@/lib/session';
import { listPermissions } from '@/services/rbac.service';

export const GET = withApiErrorHandling(async () => {
   await requirePermission('user_roles.read');
   return apiSuccess(await listPermissions());
});
