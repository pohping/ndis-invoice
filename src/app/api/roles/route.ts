import { apiSuccess, withApiErrorHandling } from '@/lib/api-response';
import * as rbacService from '@/services/rbac.service';

export const GET = withApiErrorHandling(async () => {
   const result = await rbacService.listRoles();
   return apiSuccess(result);
});
