import { InboxOutlined, UploadOutlined } from '@ant-design/icons';
import {
   Button,
   Form,
   message,
   Modal,
   Upload,
   UploadFile,
   UploadProps,
} from 'antd';
import { useState } from 'react';

const { Dragger } = Upload;

type ExtractedLine = {
   unit: string | null;
   invoiced_rate: string | null;
   stated_amount: string | null;
   service_end_date: string | null;
   service_start_date: string | null;
   support_item_number: string | null;
};
type ExtractedInvoice = {
   participant_name: string | null;
   participant_ndis_number: string | null;
   provider_name: string | null;
   provider_abn: string | null;
   invoice_number: string | null;
   invoice_date: string | null;
   stated_invoice_total: string | null;
   line_items: ExtractedLine[];
};
type UploadedFile = { id: string; original_name: string };

async function api<T>(url: string, init?: RequestInit): Promise<T> {
   const response = await fetch(url, init);
   const body = await response.json();
   if (!response.ok || body.error)
      throw new Error(body.error?.message ?? 'Request failed');
   return body.data as T;
}

interface InvoiceUploadModalProps {
   open: boolean;
   onCancel: () => void;
   onCreated: () => void;
}

export function InvoiceUploadModal({
   open,
   onCancel,
   onCreated,
}: InvoiceUploadModalProps) {
   const [fileList, setFileList] = useState<UploadFile[]>([]);
   const [extracting, setExtracting] = useState(false);
   const [uploaded, setUploaded] = useState<UploadedFile[]>([]);
   const [selectedId, setSelectedId] = useState<string | null>(null);
   const [extraction, setExtraction] = useState<ExtractedInvoice | null>(null);
   const [form] = Form.useForm<ExtractedInvoice>();

   const uploadProps: UploadProps = {
      name: 'file',
      multiple: true,
      accept: 'application/pdf,.pdf',
      fileList,
      beforeUpload: (file) => {
         // Max 10MB per file
         const isLt10M = file.size / 1024 / 1024 < 10;
         if (!isLt10M) {
            message.error(`${file.name} must be smaller than 10MB`);
            return Upload.LIST_IGNORE;
         }
         return false; // Prevent auto upload
      },
      onChange: (info) => {
         let newFileList = [...info.fileList];
         // Limit total size to 20MB
         const totalSize = newFileList.reduce(
            (acc, f) => acc + (f.size || 0),
            0,
         );
         if (totalSize / 1024 / 1024 > 20) {
            message.error('Total upload size cannot exceed 20MB');
            return;
         }
         // Limit to 20 files
         if (newFileList.length > 20) {
            message.error('You can only upload up to 20 files');
            newFileList = newFileList.slice(0, 20);
         }
         setFileList(newFileList);
      },
      onDrop: (e) => {
         console.log('Dropped files', e.dataTransfer.files);
      },
   };

   async function uploadAndExtract() {
      const rawFiles = fileList
         .map((file) => file.originFileObj)
         .filter((f) => !!f);
      if (!rawFiles.length) {
         message.warning('Select at least one pdf');
      }
      setExtracting(true);
      try {
         const formData = new FormData();
         rawFiles.forEach((file) => formData.append('files', file));
         const result = await api<{ files: UploadedFile[] }>(
            '/api/invoice-uploads',
            {
               method: 'POST',
               body: formData,
            },
         );
         setUploaded(result.files);
         // This review modal handles one invoice at a time. Other batch files remain in upload history.
         const first = result.files[0];
         if (!first) throw new Error('No PDF was uploaded');
         setSelectedId(first.id);
         const extracted = await api<ExtractedInvoice>(
            `/api/invoice-uploads/${first.id}/extract`,
            { method: 'POST' },
         );
         setExtraction(extracted);
         form.setFieldsValue(extracted);
         message.success(
            'PDF uploaded and extracted. Review the fields before creating a draft.',
         );
      } catch (error) {
         message.error(
            error instanceof Error
               ? error.message
               : 'Upload or extraction failed',
         );
      } finally {
         setExtracting(false);
      }
   }

   return (
      <Modal
         title="Upload Invoice"
         open={open}
         onCancel={onCancel}
         width={800}
         footer={[
            <Button key="cancel" onClick={onCancel}>
               Cancel
            </Button>,
            <Button
               key="upload"
               type="primary"
               //  loading={uploading}
               //  onClick={handleUpload}
               disabled={fileList.length === 0}
            >
               Upload
            </Button>,
         ]}
      >
         <Dragger {...uploadProps} style={{ padding: '24px' }}>
            <p className="ant-upload-drag-icon">
               <InboxOutlined style={{ color: '#1677ff', fontSize: 48 }} />
            </p>
            <p className="ant-upload-text" style={{ marginBottom: 12 }}>
               Click or drag invoice files to this area
            </p>
            <ul
               style={{
                  listStyleType: 'disc',
                  textAlign: 'left',
                  display: 'inline-block',
                  margin: 0,
                  paddingLeft: 20,
                  color: 'rgba(0,0,0,0.45)',
                  fontSize: 13,
                  lineHeight: 1.8,
               }}
            >
               <li>Supported formats: PDF, Word, and Excel</li>
               <li>Maximum file size: 10 MB per file</li>
               <li>Upload limit: 20 MB total, up to 20 files</li>
            </ul>
         </Dragger>
      </Modal>
   );
}
