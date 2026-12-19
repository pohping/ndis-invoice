import { z } from 'zod';

export const loginSchema = z.object({
   email: z
      .string()
      .trim()
      .pipe(z.email())
      .transform((value) => value.toLowerCase()),
   password: z.string().min(1, 'Password is required.'),
});

export const changePasswordSchema = z
   .object({
      current_password: z.string().min(1, 'Current password is required.'),
      new_password: z
         .string()
         .min(12, 'New password must be at least 12 characters.'),
   })
   .refine((value) => value.current_password !== value.new_password, {
      message: 'New password must be different from the current password.',
      path: ['new_password'],
   });
