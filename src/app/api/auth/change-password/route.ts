import { NextRequest } from 'next/server';
import { apiSuccess, withApiErrorHandling } from '@/lib/api-response';
import {
   getAuthContext,
   requirePermission,
   SESSION_COOKIE,
   sessionCookieOptions,
} from '@/lib/session';
import * as userService from '@/services/user.service';
import { UnauthorizedError } from '@/lib/errors';
import { changeOwnPassword } from '@/services/auth.service';

export const POST = withApiErrorHandling(async (request: NextRequest) => {
   const actor = await getAuthContext();
   if (!actor) throw new UnauthorizedError();
   await changeOwnPassword(
      await request.json(),
      actor.user_id,
      actor.session_id,
   );
   //TODO: writeAuditLog
   //  await writeAuditLog({
   //     actor,
   //     action: 'PASSWORD_CHANGE',
   //     entity: 'auth_password',
   //     entityId: actor.user_id,
   //  });
   const response = apiSuccess({
      message: 'Password updated. Please sign in again.',
   });
   response.cookies.set(SESSION_COOKIE, '', {
      ...sessionCookieOptions(),
      maxAge: 0,
   });
   return response;
});
