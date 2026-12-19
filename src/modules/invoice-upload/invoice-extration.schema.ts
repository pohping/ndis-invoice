import { z } from 'zod';

const nullableText = z.string().trim().nullable();
const nullableDecimal = z
   .string()
   .trim()
   .regex(/^\\d+(\\.\\d+)?$/)
   .nullable();
const nullableDate = z
   .string()
   .regex(/^\\d{4}-\\d{2}-\\d{2}$/)
   .nullable();

export const extractedInvoiceSchema = z
   .object({
      participant_name: nullableText,
      participant_ndis_number: nullableText,
      provider_name: nullableText,
      provider_abn: nullableText,
      invoice_number: nullableText,
      invoice_date: nullableDate,
      stated_invoice_total: nullableDecimal,
      line_items: z.array(
         z
            .object({
               unit: nullableDecimal,
               invoiced_rate: nullableDecimal,
               stated_amount: nullableDecimal,
               service_end_date: nullableDate,
               service_start_date: nullableDate,
               support_item_number: nullableText,
            })
            .strict(),
      ),
   })
   .strict();

export type ExtractedInvoice = z.infer<typeof extractedInvoiceSchema>;

export const createDraftSchema = z.object({
   corrections: extractedInvoiceSchema.optional(),
});
