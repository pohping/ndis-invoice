import { NextRequest } from 'next/server';
import { apiSuccess, withApiErrorHandling } from '@/lib/api-response';
import { requirePermission } from '@/lib/session';
import { db } from '@/lib/db';

export const GET = withApiErrorHandling(async (request: NextRequest) => {
   await requirePermission('audit_logs.read');
   const search = new URL(request.url).searchParams;
   const page = Math.max(1, Number(search.get('page') ?? 1));
   const pageSize = Math.min(
      100,
      Math.max(1, Number(search.get('pageSize') ?? 25)),
   );
   const userId = search.get('user_id');
   const entity = search.get('entity');
   const action = search.get('action');
   const from = search.get('from');
   const to = search.get('to');

   let query = db
      .selectFrom('audit_log as a')
      .leftJoin('app_user as u', 'u.id', 'a.actor_user_id')
      .select([
         'a.id',
         'a.actor_user_id',
         'a.actor_role_id',
         'a.action',
         'a.permission_code',
         'a.entity',
         'a.entity_id',
         'a.payload',
         'a.changes_diff',
         'a.created_at',
         'u.email as actor_email',
         'u.full_name as actor_name',
      ]);
   let countQuery = db
      .selectFrom('audit_log as a')
      .select((eb) => eb.fn.countAll<number>().as('total'));
   if (userId && Number.isFinite(Number(userId))) {
      query = query.where('a.actor_user_id', '=', Number(userId));
      countQuery = countQuery.where('a.actor_user_id', '=', Number(userId));
   }
   if (entity) {
      query = query.where('a.entity', '=', entity);
      countQuery = countQuery.where('a.entity', '=', entity);
   }
   if (action) {
      query = query.where('a.action', '=', action);
      countQuery = countQuery.where('a.action', '=', action);
   }
   if (from) {
      const date = new Date(from);
      if (!Number.isNaN(date.getTime())) {
         query = query.where('a.created_at', '>=', date);
         countQuery = countQuery.where('a.created_at', '>=', date);
      }
   }
   if (to) {
      const date = new Date(to);
      if (!Number.isNaN(date.getTime())) {
         query = query.where('a.created_at', '<=', date);
         countQuery = countQuery.where('a.created_at', '<=', date);
      }
   }
   const [rows, count] = await Promise.all([
      query
         .orderBy('a.created_at', 'desc')
         .limit(pageSize)
         .offset((page - 1) * pageSize)
         .execute(),
      countQuery.executeTakeFirstOrThrow(),
   ]);
   return apiSuccess(rows, { total: Number(count.total), page, pageSize });
});
