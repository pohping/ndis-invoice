'use client';

import { useEffect, useState } from 'react';
import {
   Button,
   Checkbox,
   Drawer,
   Flex,
   Form,
   Input,
   Modal,
   Space,
   Table,
   Tag,
   message,
} from 'antd';
import PageLayout from '@/components/PageLayout';

type Permission = { id?: number; code: string; label: string };
type Role = {
   id: number;
   code: string;
   label: string;
   is_default: boolean;
   deactivated_at: string | null;
   user_count: number;
   permissions: Permission[];
};
async function req<T>(url: string, init?: RequestInit): Promise<T> {
   const response = await fetch(url, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
   });
   const json = await response.json();
   if (!response.ok) throw new Error(json?.error?.message ?? 'Request failed.');
   return json as T;
}

export default function RolesPage() {
   const [roles, setRoles] = useState<Role[]>([]);
   const [permissions, setPermissions] = useState<Permission[]>([]);
   const [editing, setEditing] = useState<Role | null>(null);
   const [selectedPermissions, setSelectedPermissions] = useState<string[]>([]);
   const [createOpen, setCreateOpen] = useState(false);
   const [form] = Form.useForm();

   async function load() {
      try {
         const [a, b] = await Promise.all([
            req<{ data: Role[] }>('/api/roles'),
            req<{ data: Permission[] }>('/api/permissions'),
         ]);
         setRoles(a.data);
         setPermissions(b.data);
      } catch (error) {
         message.error(
            error instanceof Error ? error.message : 'Unable to load roles.',
         );
      }
   }
   useEffect(() => {
      void load();
   }, []);

   async function savePermissions() {
      if (!editing) return;
      try {
         await req(`/api/roles/${editing.id}/permissions`, {
            method: 'PUT',
            body: JSON.stringify({ permission_codes: selectedPermissions }),
         });
         message.success(
            'Permissions updated. Existing sessions for affected users have been revoked.',
         );
         setEditing(null);
         await load();
      } catch (error) {
         message.error(
            error instanceof Error
               ? error.message
               : 'Unable to update permissions.',
         );
      }
   }
   async function create(values: { code: string; label: string }) {
      try {
         await req('/api/roles', {
            method: 'POST',
            body: JSON.stringify({
               code: values.code.toUpperCase().replaceAll(' ', '_'),
               label: values.label,
            }),
         });
         message.success('Role created.');
         setCreateOpen(false);
         await load();
      } catch (error) {
         message.error(
            error instanceof Error ? error.message : 'Unable to create role.',
         );
      }
   }
   async function deactivate(role: Role) {
      try {
         await req(`/api/roles/${role.id}`, {
            method: 'DELETE',
         });
         message.success('Role deactivated.');
         await load();
      } catch (error) {
         message.error(
            error instanceof Error
               ? error.message
               : 'Unable to deactivate role.',
         );
      }
   }

   return (
      <PageLayout
         title="Roles & Permissions"
         description="Manage the RBAC roles and the permissions granted to each role."
      >
         <Space>
            <Button
               type="primary"
               onClick={() => {
                  form.resetFields();
                  setCreateOpen(true);
               }}
            >
               Create role
            </Button>
         </Space>
         <Table
            rowKey="id"
            dataSource={roles}
            columns={[
               {
                  title: 'Role',
                  dataIndex: 'label',
                  render: (label, row) => (
                     <Space>
                        {label}
                        {row.is_default && <Tag color="blue">Default</Tag>}
                     </Space>
                  ),
               },
               { title: 'Code', dataIndex: 'code' },
               { title: 'Users', dataIndex: 'user_count' },
               {
                  title: 'Permissions',
                  dataIndex: 'permissions',
                  render: (items: Permission[]) => `${items.length} granted`,
               },
               {
                  title: 'Actions',
                  render: (_, row) => (
                     <Space>
                        <Button
                           size="small"
                           onClick={() => {
                              setEditing(row);
                              setSelectedPermissions(
                                 row.permissions.map((p) => p.code),
                              );
                           }}
                        >
                           Permissions
                        </Button>

                        <Button
                           size="small"
                           danger
                           disabled={
                              row.is_default ||
                              row.user_count > 0 ||
                              Boolean(row.deactivated_at)
                           }
                           onClick={() => void deactivate(row)}
                        >
                           Deactivate
                        </Button>
                     </Space>
                  ),
               },
            ]}
         />
         <Drawer
            title={`Permissions: ${editing?.label ?? ''}`}
            open={Boolean(editing)}
            onClose={() => setEditing(null)}
            keyboard={false}
            // width={760}
            destroyOnHidden
            footer={
               <Flex gap="small" justify="end">
                  <Button onClick={() => setEditing(null)}>Cancel</Button>
                  <Button type="primary" onClick={() => void savePermissions()}>
                     Save permissions
                  </Button>
               </Flex>
            }
         >
            {editing && (
               <>
                  <p className="mb-6 text-slate-600">
                     Select the permissions granted to this role. Changing
                     permissions revokes existing sessions for users assigned to
                     the role.
                  </p>
                  <Checkbox.Group
                     className="grid grid-cols-2 gap-3"
                     options={permissions.map((p) => ({
                        value: p.code,
                        label: `${p.label} (${p.code})`,
                     }))}
                     value={selectedPermissions}
                     onChange={(values) =>
                        setSelectedPermissions(values as string[])
                     }
                  />
               </>
            )}
         </Drawer>
         <Drawer
            title="Create role"
            open={createOpen}
            onClose={() => setCreateOpen(false)}
            footer={
               <Flex gap="small" justify="end">
                  <Button onClick={() => setCreateOpen(false)}>Cancel</Button>
                  <Button type="primary" onClick={() => form.submit()}>
                     Create
                  </Button>
               </Flex>
            }
            destroyOnHidden
         >
            <Form form={form} layout="vertical" onFinish={create}>
               <Form.Item
                  name="label"
                  label="Role name"
                  rules={[{ required: true, whitespace: true }]}
               >
                  <Input />
               </Form.Item>
               <Form.Item
                  name="code"
                  label="Role code"
                  rules={[{ required: true, pattern: /^[A-Za-z0-9_ ]+$/ }]}
               >
                  <Input placeholder="e.g. CASE_MANAGER" />
               </Form.Item>
            </Form>
         </Drawer>
      </PageLayout>
   );
}
