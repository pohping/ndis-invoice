import { Client } from 'minio';

const endpoint = process.env.MINIO_ENDPOINT;
const accessKey = process.env.MINIO_ACCESS_KEY;
const secretKey = process.env.MINIO_SECRET_KEY;

if (!endpoint || !accessKey || !secretKey) {
   throw new Error(
      'Missing MINIO_ENDPOINT, MINIO_ACCESS_KEY or MINIO_SECRET_KEY',
   );
}

export const minio = new Client({
   endPoint: endpoint,
   port: Number(process.env.MINIO_PORT ?? 443),
   useSSL: process.env.MINIO_USE_SSL !== 'false',
   region: process.env.MINIO_REGION ?? 'us-east-005',
   accessKey,
   secretKey,
});

export const invoiceBucket = process.env.MINIO_BUCKET ?? 'ndis-invoices';

export async function ensureInvoiceBucket() {
   const exists = await minio.bucketExists(invoiceBucket);
   if (!exists) await minio.makeBucket(invoiceBucket);
}
