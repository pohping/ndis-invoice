import { db } from '@/lib/db';

export async function createUploadBatch(
   uploadedBy: number,
   fileCount: number,
   totalSize: number,
) {
   return db
      .insertInto('invoice_upload_batch')
      .values({
         uploaded_by: uploadedBy,
         file_count: fileCount,
         total_size: totalSize,
         status: 'uploaded',
      })
      .returningAll()
      .executeTakeFirstOrThrow();
}

export async function createUploadFile(input: {
   batchId: string;
   originalName: string;
   contentType: string;
   size: number;
   objectKey: string;
   etag: string;
}) {
   return db
      .insertInto('invoice_upload_file')
      .values({
         batch_id: input.batchId,
         original_name: input.originalName,
         content_type: input.contentType,
         size: input.size,
         object_key: input.objectKey,
         etag: input.etag,
         processing_status: 'uploaded',
         warnings: [],
      })
      .returningAll()
      .executeTakeFirstOrThrow();
}
