import { apiSuccess, withApiErrorHandling } from '@/lib/api-response';
import { uploadInvoicePdfs } from '@/services/invoice-upload.service';
import { NextRequest } from 'next/server';

export const POST = withApiErrorHandling(async (req: NextRequest) => {
   // TODO: implement auth
   //  const userId = await getAuthenticatedUserId(req);
   //  const form = await req.formData();
   //  const files = form
   //     .getAll('files')
   //     .filter((entry): entry is File => entry instanceof File);
   //  const result = await uploadInvoicePdfs(files, userId);
   //  return apiSuccess(result);
});
