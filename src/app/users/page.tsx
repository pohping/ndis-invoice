'use client';

import PageLayout from '@/components/PageLayout';
import {
   Button,
   Drawer,
   Flex,
   Form,
   Input,
   message,
   Popconfirm,
   Select,
   Space,
   Tag,
} from 'antd';
import Table, { ColumnsType } from 'antd/es/table';
import { useEffect, useState } from 'react';

type Role = {
   id: number;
   code: string;
   label: string;
   deactivated_at?: string | null;
};
type UserRow = {
   id: number;
   email: string;
   full_name: string;
   is_default: boolean;
   roles: Role[];
   created_at: string;
};
type ApiList<T> = { data: T[]; total: number };

async function request<T>(url: string, init?: RequestInit): Promise<T> {
   const response = await fetch(url, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
   });
   const body = await response.json();
   if (!response.ok) throw new Error(body?.error?.message ?? 'Request failed.');
   return body as T;
}

export default function UsersPage() {
   const [rows, setRows] = useState<UserRow[]>([]);
   const [roles, setRoles] = useState<Role[]>([]);
   const [loading, setLoading] = useState(false);
   const [open, setOpen] = useState(false);
   const [editing, setEditing] = useState<UserRow | null>(null);
   const [form] = Form.useForm();

   async function load() {
      setLoading(true);
      try {
         const [users, roleResult] = await Promise.all([
            request<ApiList<UserRow>>('/api/users?page=1&pageSize=100'),
            request<{ data: Role[] }>('/api/roles'),
         ]);
         setRows(users.data);
         setRoles(roleResult.data);
      } catch (error) {
         message.error(
            error instanceof Error ? error.message : 'Unable to load users.',
         );
      } finally {
         setLoading(false);
      }
   }
   useEffect(() => {
      load();
   }, []);

   function startCreate() {
      setEditing(null);
      form.resetFields();
      setOpen(true);
   }

   function startEdit(row: UserRow) {
      setEditing(row);
      form.setFieldsValue({
         email: row.email,
         full_name: row.full_name,
         role_ids: row.roles.map((r) => r.id),
      });
      setOpen(true);
   }

   async function save(values: Record<string, unknown>) {
      const roleIds = (values.role_ids as number[]) ?? [];
      const payload: Record<string, unknown> = {
         email: values.email,
         full_name: values.full_name,
         role_id: roleIds[0],
         additional_role_ids: roleIds.slice(1),
      };
      if (!editing) payload.password = values.password;
      try {
         await request(editing ? `/api/users/${editing.id}` : '/api/users', {
            method: editing ? 'PUT' : 'POST',
            body: JSON.stringify(payload),
         });
         message.success(editing ? 'User updated.' : 'User created.');
         setOpen(false);
         await load();
      } catch (error) {
         message.error(
            error instanceof Error ? error.message : 'Unable to save user.',
         );
      }
   }

   async function remove(id: number) {
      try {
         await request(`/api/users/${id}`, { method: 'DELETE' });
         message.success('User deleted.');
         await load();
      } catch (error) {
         message.error(
            error instanceof Error ? error.message : 'Unable to delete user.',
         );
      }
   }

   const columns: ColumnsType<UserRow> = [
      {
         title: 'Name',
         dataIndex: 'full_name',
         render: (value, row) => (
            <Space>
               {value}
               {row.is_default && <Tag color="blue">Default admin</Tag>}
            </Space>
         ),
      },
      { title: 'Email', dataIndex: 'email' },
      {
         title: 'Roles',
         dataIndex: 'roles',
         render: (items: Role[]) => (
            <Space size={4}>
               {items.map((role) => (
                  <Tag key={role.id}>{role.label}</Tag>
               ))}
            </Space>
         ),
      },
      {
         title: 'Created',
         dataIndex: 'created_at',
         render: (value) => new Date(value).toLocaleDateString(),
      },
      {
         title: 'Actions',
         render: (_, row) => (
            <Space size={8}>
               <Button
                  size="small"
                  variant="outlined"
                  onClick={() => startEdit(row)}
               >
                  Edit
               </Button>
               <Popconfirm
                  placement="topRight"
                  title="Delete User"
                  description="Are you sure you want to delete this user? Their active sessions will be revoked."
                  onConfirm={() => remove(row.id)}
               >
                  <Button
                     size="small"
                     variant="outlined"
                     danger
                     disabled={row.is_default}
                  >
                     Delete
                  </Button>
               </Popconfirm>
            </Space>
         ),
      },
   ];

   return (
      <PageLayout
         title="System Users"
         description="Create, view, edit and deactivate system user accounts."
      >
         <Flex gap="small">
            <Button type="primary" onClick={startCreate}>
               Create user
            </Button>
         </Flex>

         <Table
            rowKey="id"
            dataSource={rows}
            columns={columns}
            loading={loading}
         />
         <Drawer
            title={editing ? 'View / Edit user' : 'Create user'}
            keyboard={false}
            open={open}
            onClose={() => setOpen(false)}
            // onOk={() => form.submit()}
            footer={
               <Flex gap={8} justify="end">
                  <Button onClick={() => setOpen(false)}>Cancel</Button>
                  <Button type="primary" onClick={() => form.submit()}>
                     Save
                  </Button>
               </Flex>
            }
            destroyOnHidden
         >
            <Form form={form} layout="vertical" onFinish={save}>
               <Form.Item
                  name="full_name"
                  label="Full name"
                  rules={[{ required: true, whitespace: true }]}
               >
                  <Input maxLength={160} />
               </Form.Item>
               <Form.Item
                  name="email"
                  label="Email"
                  rules={[{ required: true }, { type: 'email' }]}
               >
                  <Input autoComplete="off" />
               </Form.Item>
               <Form.Item
                  name="role_ids"
                  label="Roles"
                  rules={[{ required: true, type: 'array', min: 1 }]}
               >
                  <Select
                     mode="multiple"
                     options={roles
                        .filter((r) => !r.deactivated_at)
                        .map((r) => ({ value: r.id, label: r.label }))}
                  />
               </Form.Item>
               {!editing && (
                  <Form.Item
                     name="password"
                     label="Initial password"
                     rules={[
                        { required: true },
                        { min: 12, message: 'Use at least 12 characters.' },
                     ]}
                  >
                     <Input.Password autoComplete="new-password" />
                  </Form.Item>
               )}
               {/* <Form.Item label={null}>
                  <Flex gap={8} justify="end">
                     <Button onClick={() => setOpen(false)}>Cancel</Button>
                     <Button type="primary" htmlType="submit">
                        Save
                     </Button>
                  </Flex>
               </Form.Item> */}
            </Form>
         </Drawer>
      </PageLayout>
   );
}
