import { z } from 'zod';

const fullName = z.string().trim().min(1, 'Full name is required.').max(160);
const password = z.string().min(12, 'Password must be at least 12 characters.');

export const createUserSchema = z.object({
   email: z
      .string()
      .trim()
      .pipe(z.email())
      .transform((value) => value.toLowerCase()),
   full_name: fullName,
   role_id: z.number().int().positive(),
   additional_role_ids: z.array(z.number().int().positive()).default([]),
   password,
});

export const updateUserSchema = z
   .object({
      email: z
         .string()
         .trim()
         .pipe(z.email())
         .transform((value) => value.toLowerCase())
         .optional(),
      full_name: fullName.optional(),
      role_id: z.number().int().positive().optional(),
      additional_role_ids: z.array(z.number().int().positive()).optional(),
   })
   .refine((value) => Object.keys(value).length > 0, {
      message: 'At least one field is required.',
   });

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
