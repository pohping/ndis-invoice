import { z } from 'zod';

export const roleSchema = z.object({
   code: z
      .string()
      .trim()
      .min(2)
      .max(60)
      .regex(/^[A-Z0-9_]+$/),
   label: z.string().trim().min(1).max(120),
});

export const updateRoleSchema = z
   .object({ label: z.string().trim().min(1).max(120).optional() })
   .refine((v) => Object.keys(v).length > 0, {
      message: 'At least one field is required.',
   });

export const permissionSchema = z.object({
   permission_codes: z.array(z.string()).max(200),
});
