import { apiSuccess, withApiErrorHandling } from '@/lib/api-response';
import { requirePermission } from '@/lib/session';
import { NextRequest } from 'next/server';
import * as userService from '@/services/user.service';

export const GET = withApiErrorHandling(async (request: NextRequest) => {
   await requirePermission('users.read');
   const search = new URL(request.url).searchParams;
   const page = Number(search.get('page') ?? 1);
   const pageSize = Number(search.get('pageSize') ?? 20);
   const result = await userService.listUsers(page, pageSize);
   return apiSuccess(result.rows, {
      total: result.total,
      page: result.page,
      pageSize: result.pageSize,
   });
});

export const POST = withApiErrorHandling(async (request: NextRequest) => {
   const actor = await requirePermission('users.write');
   return apiSuccess(await userService.createUser(await request.json(), actor));
});
