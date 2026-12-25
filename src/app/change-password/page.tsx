'use client';

import { Button, Card, Form, Input, message } from 'antd';
import { useRouter } from 'next/navigation';
import PageLayout from '@/components/PageLayout';

export default function ChangePasswordPage() {
   const [form] = Form.useForm();
   const router = useRouter();
   async function submit(values: {
      current_password: string;
      new_password: string;
      confirm: string;
   }) {
      try {
         const response = await fetch('/api/auth/change-password', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
               current_password: values.current_password,
               new_password: values.new_password,
            }),
         });
         const json = await response.json();
         if (!response.ok)
            throw new Error(
               json?.error?.message ?? 'Unable to update password.',
            );
         message.success(
            'Password changed. Sign in again with your new password.',
         );
         router.replace('/login');
         router.refresh();
      } catch (error) {
         message.error(
            error instanceof Error
               ? error.message
               : 'Unable to update password.',
         );
      }
   }

   return (
      <PageLayout
         title="Change Password"
         description="Update the password for your currently signed-in account."
      >
         <Card className="w-full">
            <div className="max-w-xl">
               <Form form={form} layout="vertical" onFinish={submit}>
                  <Form.Item
                     name="current_password"
                     label="Current password"
                     rules={[{ required: true }]}
                  >
                     <Input.Password autoComplete="current-password" />
                  </Form.Item>
                  <Form.Item
                     name="new_password"
                     label="New password"
                     rules={[
                        { required: true },
                        { min: 8, message: 'Use at least 8 characters.' },
                     ]}
                  >
                     <Input.Password autoComplete="new-password" />
                  </Form.Item>
                  <Form.Item
                     name="confirm"
                     label="Confirm new password"
                     dependencies={['new_password']}
                     rules={[
                        { required: true },
                        ({ getFieldValue }) => ({
                           validator(_, value) {
                              return !value ||
                                 getFieldValue('new_password') === value
                                 ? Promise.resolve()
                                 : Promise.reject(
                                      new Error('Passwords do not match.'),
                                   );
                           },
                        }),
                     ]}
                  >
                     <Input.Password autoComplete="new-password" />
                  </Form.Item>
                  <Button type="primary" htmlType="submit">
                     Update password
                  </Button>
               </Form>
            </div>
         </Card>
      </PageLayout>
   );
}
