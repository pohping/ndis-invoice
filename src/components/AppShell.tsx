'use client';

import { PropsWithChildren, useEffect, useState } from 'react';
import {
   Layout,
   Menu,
   Typography,
   Button,
   Space,
   Flex,
   message,
   Spin,
} from 'antd';
import {
   LogoutOutlined,
   MenuFoldOutlined,
   MenuUnfoldOutlined,
} from '@ant-design/icons';
import { usePathname, useRouter } from 'next/navigation';
import useSWR from 'swr';
import { swrFetch } from '@/lib/swr-client';

type AppShellProps = PropsWithChildren;

const { Content, Sider } = Layout;
const { Title, Text } = Typography;

type MeResponse = {
   data: {
      user: { id: number; email: string; full_name: string };
      active_role: { id: number; code: string };
      roles: { id: number; code: string; label: string }[];
      permissions: string[];
   };
};

const items = [
   { key: '/dashboard', icon: <span>D</span>, label: 'Dashboard' },
   { key: '/clients', icon: <span>Pa</span>, label: 'Participants' },
   { key: '/providers', icon: <span>Pr</span>, label: 'Providers' },
   {
      key: 'invoices',
      icon: <span>I</span>,
      label: 'Invoices',
      children: [{ key: '/invoices', label: 'Invoice List' }],
   },
   { key: '/rate-sets', icon: <span>R</span>, label: 'Rate Sets' },
   { key: '/users', icon: <span>U</span>, label: 'Users' },
   { key: '/roles', icon: <span>R</span>, label: 'Roles' },
   { key: '/audit-logs', icon: <span>Al</span>, label: 'Audit Logs' },
   //  {
   //     key: 'settings',
   //     icon: <span>S</span>,
   //     label: 'Settings',
   //     children: [
   //        { key: '/users', label: 'Users' },
   //        { key: '/roles', label: 'Roles' },
   //        { key: '/permissions', label: 'Permissions' },
   //     ],
   //  },
];

export default function AppShell({ children }: AppShellProps) {
   const [collapsed, setCollapsed] = useState(false);
   const router = useRouter();
   const pathname = usePathname();
   const isPublic = pathname === '/login';

   const { data, error, isLoading, mutate } = useSWR<MeResponse>(
      isPublic ? null : '/api/auth/me',
      swrFetch,
   );

   useEffect(() => {
      if (!isPublic && !isLoading && (error || !data?.data?.user))
         router.replace('/login');
   }, [data, error, isLoading, isPublic, router]);

   async function logout() {
      try {
         await fetch('/api/auth/logout', { method: 'POST' });
         await mutate(undefined, { revalidate: false });
         router.replace('/login');
         router.refresh();
      } catch {
         message.error('Unable to sign out.');
      }
   }

   if (isPublic) return <>{children}</>;

   if (isLoading || !data?.data?.user) {
      return (
         <div className="flex h-screen items-center justify-center">
            <Spin size="large" />
         </div>
      );
   }

   return (
      <Layout className="h-screen">
         <Sider
            theme="light"
            width={300}
            trigger={null}
            collapsible
            collapsed={collapsed}
         >
            <div
               className={
                  collapsed ? 'p-2' : 'flex items-center justify-between p-3'
               }
            >
               {!collapsed && (
                  <Flex
                     justify="space-between"
                     align="center"
                     className="w-full"
                  >
                     <Space orientation="vertical" size={2}>
                        <Title level={4} style={{ margin: 0 }}>
                           My NDIS Portal
                        </Title>
                        <p className="text-md text-gray-400">
                           {data?.data.user.full_name}
                        </p>
                     </Space>
                     <Button
                        icon={<LogoutOutlined />}
                        type="text"
                        onClick={logout}
                     />
                  </Flex>
               )}
               <div
                  className={`flex items-center ${collapsed ? 'flex-col w-full gap-2' : 'gap-1'}`}
               >
                  <Button
                     icon={
                        collapsed ? (
                           <MenuUnfoldOutlined />
                        ) : (
                           <MenuFoldOutlined />
                        )
                     }
                     style={{ width: '40px', height: '40px' }}
                     type="text"
                     onClick={() => setCollapsed(!collapsed)}
                  />
               </div>
            </div>
            <Menu
               items={items}
               mode="inline"
               defaultSelectedKeys={[pathname]}
               onClick={({ key }) => router.push(key)}
            />
         </Sider>
         <Layout>
            <Content style={{ padding: '20px' }}>{children}</Content>
         </Layout>
      </Layout>
   );
}
