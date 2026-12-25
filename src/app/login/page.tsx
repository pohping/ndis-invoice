'use client';

import { Button, Card, Form, Input, Typography, message } from 'antd';
import { LockOutlined, MailOutlined } from '@ant-design/icons';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { swrMutation } from '@/lib/swr-client';
import useSWRMutation from 'swr/mutation';

const { Title, Text } = Typography;

export default function LoginPage() {
   const router = useRouter();
   // Normal login
   const { trigger: login, isMutating: isLoggingIn } = useSWRMutation(
      '/api/auth/login',
      swrMutation,
   );
   // Quick login link
   const { trigger: magicLinkLogin, isMutating: isMagicLinkLoggingIn } =
      useSWRMutation('/api/auth/magic-login', swrMutation);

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

   function redirectToDashboard() {
      router.replace('/dashboard');
      router.refresh();
   }

   async function loginWithMagicLink() {
      try {
         await magicLinkLogin({
            method: 'POST',
         });
         message.success('Signed in successfully.');
         redirectToDashboard();
      } catch (error) {
         message.error(
            error instanceof Error ? error.message : 'Unable to sign in.',
         );
      }
   }

   async function submit(values: { email: string; password: string }) {
      try {
         await login({
            method: 'POST',
            body: values,
         });
         message.success('Signed in successfully.');
         redirectToDashboard();
      } catch (error) {
         message.error(
            error instanceof Error ? error.message : 'Unable to sign in.',
         );
      }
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
                     placeholder="you@example.com"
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
                     placeholder="Enter your password"
                  />
               </Form.Item>
               <Button
                  htmlType="submit"
                  type="primary"
                  size="large"
                  block
                  loading={isLoggingIn}
               >
                  Sign in
               </Button>
               <Button
                  size="large"
                  variant="outlined"
                  block
                  onClick={loginWithMagicLink}
                  loading={isMagicLinkLoggingIn}
                  style={{ marginTop: '8px' }}
               >
                  Sign in with Magic Link
               </Button>
            </Form>
         </Card>
      </main>
   );
}
