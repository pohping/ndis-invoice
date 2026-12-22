'use client';

import { Button, Card, Form, Input, Typography, message } from 'antd';
import { LockOutlined, MailOutlined } from '@ant-design/icons';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

const { Title, Text } = Typography;

const magicLinkUsername = process.env.NEXT_PUBLIC_AUTH_USERNAME;
const magicLinkPassword = process.env.NEXT_PUBLIC_AUTH_PASSWORD;

export default function LoginPage() {
   const router = useRouter();
   const [loading, setLoading] = useState(false);

   useEffect(() => {
      // If the user is already logged in, redirect to the dashboard
      fetch('/api/auth/me')
         .then((res) => res.json())
         .then((data) => {
            if (data?.data?.user) {
               router.replace('/dashboard');
            }
         })
         .catch(() => {
            // Ignore errors, user is not logged in
         });
   }, [router]);

   async function submit(values: { email: string; password: string }) {
      setLoading(true);
      try {
         const response = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(values),
         });
         const result = await response.json();
         if (!response.ok)
            throw new Error(result?.error?.message ?? 'Unable to sign in.');
         message.success('Signed in successfully.');
         router.replace('/dashboard');
         router.refresh();
      } catch (error) {
         message.error(
            error instanceof Error ? error.message : 'Unable to sign in.',
         );
      } finally {
         setLoading(false);
      }
   }

   async function loginWithMagicLink() {
      if (!magicLinkUsername || !magicLinkPassword) {
         message.error(
            'Magic link credentials are not set in the environment.',
         );
         return;
      }
      await submit({
         email: magicLinkUsername,
         password: magicLinkPassword,
      });
   }

   return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
         <Card className="w-full max-w-md shadow-sm">
            <div className="mb-6 text-center">
               <Title level={3}>My NDIS Portal</Title>
               <Text type="secondary">Sign in with your system account.</Text>
            </div>
            <Form layout="vertical" onFinish={submit} requiredMark={false}>
               <Form.Item
                  name="email"
                  label="Email"
                  rules={[{ required: true }, { type: 'email' }]}
               >
                  <Input
                     prefix={<MailOutlined />}
                     autoComplete="username"
                     size="large"
                  />
               </Form.Item>
               <Form.Item
                  name="password"
                  label="Password"
                  rules={[{ required: true }]}
               >
                  <Input.Password
                     prefix={<LockOutlined />}
                     autoComplete="current-password"
                     size="large"
                  />
               </Form.Item>
               <Button
                  htmlType="submit"
                  type="primary"
                  size="large"
                  block
                  loading={loading}
               >
                  Sign in
               </Button>
               <Button
                  size="large"
                  variant="outlined"
                  block
                  onClick={loginWithMagicLink}
                  loading={loading}
                  style={{ marginTop: '8px' }}
               >
                  Sign in with Magic Link
               </Button>
            </Form>
         </Card>
      </main>
   );
}
