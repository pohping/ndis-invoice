import { apiSuccess, withApiErrorHandling } from '@/lib/api-response';
import { NextRequest } from 'next/server';
import { login } from '@/services/auth.service';
import { SESSION_COOKIE, sessionCookieOptions } from '@/lib/session';
import { ForbiddenError } from '@/lib/errors';

export const POST = withApiErrorHandling(async (req: NextRequest) => {
   const email = process.env.AUTH_USERNAME;
   const password = process.env.AUTH_PASSWORD;

   if (!email || !password) {
      throw new ForbiddenError('Magic login credentials are not configured.');
   }

   const result = await login({ email, password }, req);
   const response = apiSuccess({
      user: result.user,
      expires_at: result.expires_at,
   });

   response.cookies.set(SESSION_COOKIE, result.token, sessionCookieOptions());
   return response;
});
