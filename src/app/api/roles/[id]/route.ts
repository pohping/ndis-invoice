import { apiSuccess, withApiErrorHandling } from '@/lib/api-response';
import { requirePermission } from '@/lib/session';
import { NextRequest } from 'next/server';
import * as rbacService from '@/services/rbac.service';
import { ValidationError } from '@/lib/errors';

interface RouteParams {
   params: Promise<{ id: string }>;
}

function parseId(value: string) {
   const id = Number(value);
   if (!Number.isSafeInteger(id) || id <= 0)
      throw new ValidationError('Invalid role id.');
   return id;
}

export const DELETE = withApiErrorHandling(
   async (_request: NextRequest, { params }: RouteParams) => {
      const actor = await requirePermission('user_roles.delete');
      await rbacService.deactivateRole(parseId((await params).id), actor);
      return apiSuccess(null);
   },
);
