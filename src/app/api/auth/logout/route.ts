import { apiSuccess, withApiErrorHandling } from '@/lib/api-response';
import {
   getAuthContext,
   SESSION_COOKIE,
   sessionCookieOptions,
} from '@/lib/session';
import { revokeCurrentSession } from '@/services/auth.service';
import { cookies } from 'next/headers';

export const POST = withApiErrorHandling(async () => {
   const cookieStore = await cookies();
   const token = cookieStore.get(SESSION_COOKIE)?.value;
   const actor = await getAuthContext();
   await revokeCurrentSession(token);

   if (actor) {
      // TODO: writeAuditLog
   }
   const response = apiSuccess(null);
   response.cookies.set(SESSION_COOKIE, '', {
      ...sessionCookieOptions(),
      maxAge: 0,
   });
   return response;
});
