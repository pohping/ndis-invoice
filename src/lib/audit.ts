import { JsonValue } from '@/db/schema';
import { db } from './db';
import { AuthContext } from './session';

const SECRET_KEY = /(password|token|authorization|cookie|secret|api[_-]?key)/i;

function sanitize(value: unknown): JsonValue {
   if (value === undefined || value === null) return null;
   if (typeof value === 'string' || typeof value === 'boolean') return value;
   if (value instanceof Date) return value.toISOString();
   if (typeof value === 'number')
      return Number.isFinite(value) ? value : String(value);
   if (Array.isArray(value)) return value.map(sanitize);
   if (typeof value === 'object') {
      const output: Record<string, JsonValue> = {};
      for (const [key, item] of Object.entries(
         value as Record<string, unknown>,
      )) {
         if (!SECRET_KEY.test(key) && item !== undefined)
            output[key] = sanitize(item);
      }
      return output;
   }
   return String(value);
}

export async function writeAuditLog(input: {
   actor: AuthContext | null;
   action:
      | 'CREATE'
      | 'UPDATE'
      | 'DELETE'
      | 'LOGIN'
      | 'LOGOUT'
      | 'PASSWORD_CHANGE'
      | 'REVOKE';
   permissionCode?: string | null;
   entity: string;
   entityId?: string | number | null;
   payload?: unknown;
   changesDiff?: unknown;
}) {
   try {
      await db
         .insertInto('audit_log')
         .values({
            actor_user_id: input.actor?.user_id ?? null,
            actor_role_id: input.actor?.active_role_id ?? null,
            action: input.action,
            permission_code: input.permissionCode ?? null,
            entity: input.entity,
            entity_id: input.entityId == null ? null : String(input.entityId),
            payload:
               input.payload === undefined ? null : sanitize(input.payload),
            changes_diff:
               input.changesDiff === undefined
                  ? null
                  : sanitize(input.changesDiff),
         })
         .execute();
   } catch (error) {
      // Audit failure must not roll back or block the business operation.
      console.error('[audit] Failed to persist audit log', error);
   }
}

export function createDiff(
   before: Record<string, unknown>,
   after: Record<string, unknown>,
) {
   const diff: Record<string, { before: unknown; after: unknown }> = {};
   for (const key of Object.keys(after)) {
      if (SECRET_KEY.test(key)) continue;
      if (JSON.stringify(before[key]) !== JSON.stringify(after[key])) {
         diff[key] = { before: before[key] ?? null, after: after[key] ?? null };
      }
   }
   return diff;
}
