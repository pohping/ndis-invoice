import { apiSuccess, withApiErrorHandling } from '@/lib/api-response';
import { UnauthorizedError } from '@/lib/errors';
import { getAuthContext, getUserAccess } from '@/lib/session';

export const GET = withApiErrorHandling(async () => {
   const ctx = await getAuthContext();
   if (!ctx) throw new UnauthorizedError();
   const access = await getUserAccess(ctx.user_id);
   return apiSuccess({
      user: { id: ctx.user_id, email: ctx.email, full_name: ctx.full_name },
      active_role: { id: ctx.active_role_id, code: ctx.active_role_code },
      ...access,
   });
});
