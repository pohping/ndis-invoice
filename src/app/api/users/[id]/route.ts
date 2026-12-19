import { apiSuccess, withApiErrorHandling } from '@/lib/api-response';
import { ValidationError } from '@/lib/errors';
import { requirePermission } from '@/lib/session';
import { NextRequest } from 'next/server';
import * as userService from '@/services/user.service';

interface RouteParams {
   params: Promise<{ id: string }>;
}

const parseId = (value: string) => {
   const id = Number(value);
   if (!Number.isSafeInteger(id) || id <= 0)
      throw new ValidationError('Invalid user id.');
   return id;
};

export const GET = withApiErrorHandling(
   async (_request: NextRequest, { params }: RouteParams) => {
      await requirePermission('users.read');
      return apiSuccess(await userService.getUser(parseId((await params).id)));
   },
);

export const PUT = withApiErrorHandling(
   async (request: NextRequest, { params }: RouteParams) => {
      const actor = await requirePermission('users.write');
      return apiSuccess(
         await userService.updateUser(
            parseId((await params).id),
            await request.json(),
            actor,
         ),
      );
   },
);

export const DELETE = withApiErrorHandling(
   async (_request: NextRequest, { params }: RouteParams) => {
      const actor = await requirePermission('users.delete');
      await userService.deleteUser(parseId((await params).id), actor);
      return apiSuccess(null);
   },
);
