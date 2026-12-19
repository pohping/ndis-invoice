'use client';

import { useEffect, useState } from 'react';
import {
   Card,
   DatePicker,
   Input,
   Select,
   Space,
   Table,
   Tag,
   message,
} from 'antd';
import PageLayout from '@/components/PageLayout';
import dayjs, { Dayjs } from 'dayjs';

type AuditRow = {
   id: string;
   actor_email: string | null;
   actor_name: string | null;
   actor_role_ids: number[];
   action: string;
   permission_code: string | null;
   entity: string;
   entity_id: string | null;
   payload: unknown;
   changes_diff: unknown;
   created_at: string;
};
export default function AuditLogsPage() {
   const [rows, setRows] = useState<AuditRow[]>([]);
   const [loading, setLoading] = useState(false);
   const [entity, setEntity] = useState<string>();
   const [action, setAction] = useState<string>();
   const [userId, setUserId] = useState<string>();
   const [range, setRange] = useState<[Dayjs | null, Dayjs | null] | null>(
      null,
   );
   async function load() {
      setLoading(true);
      try {
         const params = new URLSearchParams();
         if (entity) params.set('entity', entity);
         if (action) params.set('action', action);
         if (userId) params.set('user_id', userId);
         if (range?.[0])
            params.set('from', range[0].startOf('day').toISOString());
         if (range?.[1]) params.set('to', range[1].endOf('day').toISOString());
         const res = await fetch(`/api/audit-logs?${params}`);
         const json = await res.json();
         if (!res.ok)
            throw new Error(
               json?.error?.message ?? 'Unable to load audit logs.',
            );
         setRows(json.data);
      } catch (error) {
         message.error(
            error instanceof Error
               ? error.message
               : 'Unable to load audit logs.',
         );
      } finally {
         setLoading(false);
      }
   }
   useEffect(() => {
      void load();
   }, []);
   return (
      <PageLayout
         title="Audit Logs"
         description="Search backend audit records by user, entity, action and date range."
      >
         <Space wrap>
            <Input
               placeholder="Actor user ID"
               value={userId}
               onChange={(e) => setUserId(e.target.value || undefined)}
               style={{ width: 150 }}
            />
            <Input
               placeholder="Entity (e.g. invoice)"
               value={entity}
               onChange={(e) => setEntity(e.target.value || undefined)}
               style={{ width: 190 }}
            />
            <Select
               allowClear
               placeholder="Action"
               value={action}
               onChange={setAction}
               style={{ width: 150 }}
               options={[
                  'CREATE',
                  'UPDATE',
                  'DELETE',
                  'LOGIN',
                  'LOGOUT',
                  'PASSWORD_CHANGE',
                  'REVOKE',
               ].map((v) => ({ value: v, label: v }))}
            />
            <DatePicker.RangePicker
               value={range}
               onChange={(v) => setRange(v)}
            />
            <a onClick={() => void load()}>Apply filters</a>
         </Space>
         <Table
            rowKey="id"
            loading={loading}
            dataSource={rows}
            expandable={{
               expandedRowRender: (row) => (
                  <pre className="max-h-96 overflow-auto whitespace-pre-wrap">
                     {JSON.stringify(
                        { payload: row.payload, changes: row.changes_diff },
                        null,
                        2,
                     )}
                  </pre>
               ),
            }}
            columns={[
               {
                  title: 'Time',
                  dataIndex: 'created_at',
                  render: (v) => dayjs(v).format('YYYY-MM-DD HH:mm:ss'),
               },
               {
                  title: 'User',
                  dataIndex: 'actor_name',
                  render: (v, row) =>
                     v ? `${v} (${row.actor_email})` : 'System',
               },
               {
                  title: 'Action',
                  dataIndex: 'action',
                  render: (v) => <Tag>{v}</Tag>,
               },
               { title: 'Permission', dataIndex: 'permission_code' },
               { title: 'Entity', dataIndex: 'entity' },
               { title: 'Record ID', dataIndex: 'entity_id' },
               {
                  title: 'Roles at time',
                  dataIndex: 'actor_role_ids',
                  render: (v: number[]) => v?.join(', ') || '—',
               },
            ]}
         />
      </PageLayout>
   );
}
