import { useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Avatar, Dropdown, Layout, Menu, Typography } from 'antd';
import {
  CarOutlined,
  CreditCardOutlined,
  DashboardOutlined,
  EnvironmentOutlined,
  BarChartOutlined,
  LogoutOutlined,
  MessageOutlined,
  ProfileOutlined,
  SafetyCertificateOutlined,
  SettingOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { useAuthStore } from '@/store/auth';
import { authApi } from '@/api/endpoints/auth';

const { Sider, Header, Content } = Layout;

const menuItems = [
  { key: '/dashboard', icon: <DashboardOutlined />, label: <Link to="/dashboard">Dashboard</Link> },
  { key: '/listings', icon: <ProfileOutlined />, label: <Link to="/listings">E‘lonlar</Link> },
  { key: '/payments', icon: <CreditCardOutlined />, label: <Link to="/payments">To‘lovlar</Link> },
  { key: '/sms', icon: <MessageOutlined />, label: <Link to="/sms">SMS Studio</Link> },
  { key: '/monitoring', icon: <EnvironmentOutlined />, label: <Link to="/monitoring">Maqsadli auditoriya</Link> },
  { key: '/services', icon: <SafetyCertificateOutlined />, label: <Link to="/services">Online Xizmatlar</Link> },
  { key: '/analytics', icon: <BarChartOutlined />, label: <Link to="/analytics">Narx analitikasi</Link> },
  { key: '/settings', icon: <SettingOutlined />, label: <Link to="/settings">Sozlamalar</Link> },
];

export default function AppLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, refreshToken, clear } = useAuthStore();

  const handleLogout = async () => {
    if (refreshToken) {
      await authApi.logout(refreshToken).catch(() => undefined);
    }
    clear();
    navigate('/login');
  };

  const selectedKey =
    menuItems.find((m) => location.pathname.startsWith(m.key))?.key ?? '/dashboard';

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider collapsible collapsed={collapsed} onCollapse={setCollapsed} theme="dark">
        <div
          style={{
            height: 56,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            color: '#fff',
            fontWeight: 700,
            fontSize: collapsed ? 16 : 18,
          }}
        >
          <CarOutlined style={{ color: '#2DD4A8' }} />
          {!collapsed && 'AUTOBAZAR'}
        </div>
        <Menu theme="dark" mode="inline" selectedKeys={[selectedKey]} items={menuItems} />
      </Sider>
      <Layout>
        <Header
          style={{
            display: 'flex',
            justifyContent: 'flex-end',
            alignItems: 'center',
            padding: '0 24px',
            borderBottom: '1px solid #F0EEF5',
          }}
        >
          <Dropdown
            menu={{
              items: [
                {
                  key: 'logout',
                  icon: <LogoutOutlined />,
                  label: 'Chiqish',
                  onClick: handleLogout,
                },
              ],
            }}
          >
            <span style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Avatar style={{ background: '#6B46C1' }} icon={<UserOutlined />} />
              <Typography.Text strong>{user?.name ?? user?.email}</Typography.Text>
            </span>
          </Dropdown>
        </Header>
        <Content style={{ margin: 24 }}>
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
}
