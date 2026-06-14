import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Card, Form, Input, Typography, App as AntdApp } from 'antd';
import { CarOutlined, LockOutlined, MailOutlined } from '@ant-design/icons';
import { authApi } from '@/api/endpoints/auth';
import { extractError } from '@/api/client';
import { useAuthStore } from '@/store/auth';

export default function LoginPage() {
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const setAuth = useAuthStore((s) => s.setAuth);
  const { message } = AntdApp.useApp();

  const onFinish = async (values: { email: string; password: string }) => {
    setLoading(true);
    try {
      const res = await authApi.login(values.email, values.password);
      setAuth(res);
      message.success('Xush kelibsiz!');
      navigate('/dashboard');
    } catch (err) {
      message.error(extractError(err).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        background: 'linear-gradient(135deg, #6B46C1 0%, #1A1A2E 100%)',
      }}
    >
      <Card style={{ width: 380, borderRadius: 16 }} bordered={false}>
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <CarOutlined style={{ fontSize: 40, color: '#6B46C1' }} />
          <Typography.Title level={3} style={{ margin: '8px 0 0' }}>
            AUTOBAZAR
          </Typography.Title>
          <Typography.Text type="secondary">Admin panel</Typography.Text>
        </div>
        <Form layout="vertical" onFinish={onFinish} requiredMark={false}>
          <Form.Item
            name="email"
            label="Email"
            rules={[{ required: true, type: 'email', message: 'Email kiriting' }]}
            initialValue="admin@autobazar.uz"
          >
            <Input prefix={<MailOutlined />} placeholder="admin@autobazar.uz" size="large" />
          </Form.Item>
          <Form.Item
            name="password"
            label="Parol"
            rules={[{ required: true, message: 'Parol kiriting' }]}
          >
            <Input.Password prefix={<LockOutlined />} placeholder="••••••••" size="large" />
          </Form.Item>
          <Button type="primary" htmlType="submit" block size="large" loading={loading}>
            Kirish
          </Button>
        </Form>
      </Card>
    </div>
  );
}
