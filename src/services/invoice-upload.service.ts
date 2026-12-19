import { ensureInvoiceBucket, invoiceBucket, minio } from '@/lib/minio';
import * as repo from '@/repositories/invoice.upload.repository';
import { randomUUID } from 'crypto';

const MAX_FILE_SIZE = 20 * 1024 * 1024;
const MAX_FILES = 10;

export async function uploadInvoicePdfs(files: File[], uploadedBy: number) {
   if (!files.length) throw new Error('Select at least one PDF file');
   if (files.length > MAX_FILES)
      throw new Error(`You can upload up to ${MAX_FILES} PDFs at a time`);
   for (const file of files) {
      if (
         !file.name.toLowerCase().endsWith('.pdf') ||
         file.type !== 'application/pdf'
      ) {
         throw new Error(`${file.name}: only PDF files are accepted`);
      }
      if (file.size <= 0 || file.size > MAX_FILE_SIZE)
         throw new Error(`${file.name}: file must be between 1 byte and 20 MB`);
      const bytes = Buffer.from(await file.arrayBuffer());
      if (bytes.subarray(0, 5).toString('ascii') !== '%PDF-')
         throw new Error(`${file.name}: invalid PDF signature`);
   }

   await ensureInvoiceBucket();
   const totalSize = files.reduce((sum, file) => sum + file.size, 0);
   const batch = await repo.createUploadBatch(
      uploadedBy,
      files.length,
      totalSize,
   );
   const uploaded = [];
   for (const file of files) {
      const objectKey = `${batch.id}/${randomUUID()}.pdf`;
      const bytes = Buffer.from(await file.arrayBuffer());
      const result = await minio.putObject(
         invoiceBucket,
         objectKey,
         bytes,
         bytes.length,
         { 'Content-Type': 'application/pdf' },
      );
      const record = await repo.createUploadFile({
         batchId: batch.id,
         originalName: file.name,
         contentType: 'application/pdf',
         size: file.size,
         objectKey,
         etag: result.etag,
      });
      uploaded.push(record);
   }
   return { batch, files: uploaded };
}
