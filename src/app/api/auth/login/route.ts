import { apiSuccess, withApiErrorHandling } from '@/lib/api-response';
import { SESSION_COOKIE, sessionCookieOptions } from '@/lib/session';
import { login } from '@/services/auth.service';
import type { NextRequest } from 'next/server';

export const POST = withApiErrorHandling(async (req: NextRequest) => {
   const result = await login(await req.json(), req);
   const response = apiSuccess({
      user: result.user,
      expires_at: result.expires_at,
   });

   response.cookies.set(SESSION_COOKIE, result.token, sessionCookieOptions());
   return response;
});
