import { useQuery } from '@tanstack/react-query';
import { Card, Col, Row, Statistic, Switch, Tag, Typography } from 'antd';
import {
  ApiOutlined,
  CarOutlined,
  CreditCardOutlined,
  DatabaseOutlined,
  EnvironmentOutlined,
  MessageOutlined,
  SafetyCertificateOutlined,
  TeamOutlined,
} from '@ant-design/icons';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiClient } from '@/api/client';
import { dashboardApi } from '@/api/endpoints/dashboard';
import { useFlags, useToggleFlag } from '@/hooks/useSettings';

interface Health {
  status: string;
  services: { database: string; redis: string };
}

const FLAG_LABELS: Record<string, string> = {
  'scraper.enabled': 'Monitoring',
  'sms.enabled': 'SMS',
  'growth.enabled': 'Growth',
  'publish.enabled': 'Publish',
  'bot.enabled': 'Bot',
};

export default function DashboardPage() {
  const { data } = useQuery({
    queryKey: ['dashboard', 'summary'],
    queryFn: dashboardApi.summary,
    refetchInterval: 15_000,
  });
  const { data: health } = useQuery({
    queryKey: ['health'],
    queryFn: async (): Promise<Health> => (await apiClient.get('/health')).data.data,
    refetchInterval: 30_000,
  });
  const { data: flags } = useFlags();
  const toggle = useToggleFlag();

  const k = data?.kpi;
  const up = (s?: string) =>
    s === 'up' ? <Tag color="success">UP</Tag> : <Tag color="error">DOWN</Tag>;

  const kpiCards = [
    { title: 'Taksi e‘lonlari', value: k?.ridesTotal, sub: `bugun +${k?.ridesToday ?? 0}`, icon: <EnvironmentOutlined />, color: '#6B46C1' },
    { title: 'Avto e‘lonlar', value: k?.listingsTotal, sub: `bugun +${k?.listingsToday ?? 0}`, icon: <CarOutlined />, color: '#2563EB' },
    { title: 'Yig‘ilgan raqamlar', value: k?.leadsTotal, sub: `${k?.leadsJoined ?? 0} a‘zo`, icon: <TeamOutlined />, color: '#2DD4A8' },
    { title: 'Reklama yuborilgan', value: k?.adSent, sub: 'leadlarga', icon: <MessageOutlined />, color: '#F59E0B' },
    { title: 'SMS yuborilgan', value: k?.smsSent, sub: `bugun ${k?.smsToday ?? 0}`, icon: <MessageOutlined />, color: '#16A34A' },
    { title: 'Online mijozlar', value: k?.serviceClients, sub: `${k?.serviceExpiring ?? 0} tugayapti`, icon: <SafetyCertificateOutlined />, color: '#EF4444' },
  ];

  return (
    <div>
      <Typography.Title level={3}>Dashboard</Typography.Title>

      <Row gutter={[16, 16]}>
        {kpiCards.map((c) => (
          <Col key={c.title} xs={12} md={8} lg={4}>
            <Card size="small">
              <Statistic
                title={c.title}
                value={c.value ?? 0}
                prefix={<span style={{ color: c.color }}>{c.icon}</span>}
              />
              <div style={{ fontSize: 12, color: '#999', marginTop: 4 }}>{c.sub}</div>
            </Card>
          </Col>
        ))}
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} lg={16}>
          <Card title="Oxirgi 7 kun — taksi va avto e‘lonlari">
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={data?.daily ?? []}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="date" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Bar dataKey="rides" name="Taksi" fill="#6B46C1" radius={[4, 4, 0, 0]} />
                <Bar dataKey="listings" name="Avto" fill="#2DD4A8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </Card>
        </Col>
        <Col xs={24} lg={8}>
          <Card title="Top yo‘nalishlar" styles={{ body: { maxHeight: 320, overflow: 'auto' } }}>
            {(data?.topRoutes ?? []).map((r, i) => (
              <div
                key={r.route}
                style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid #F0EEF5' }}
              >
                <span>
                  <Tag color="purple">{i + 1}</Tag> {r.route}
                </span>
                <b>{r.count}</b>
              </div>
            ))}
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} lg={8}>
          <Card title="Tizim salomatligi">
            <div style={{ display: 'flex', gap: 24 }}>
              <Statistic title="Database" valueRender={() => up(health?.services.database)} prefix={<DatabaseOutlined />} />
              <Statistic title="Redis" valueRender={() => up(health?.services.redis)} prefix={<ApiOutlined />} />
            </div>
          </Card>
        </Col>
        <Col xs={24} lg={16}>
          <Card title="Kill-switch — avtomatik jarayonlar">
            <Row gutter={[16, 16]}>
              {flags?.map((flag) => (
                <Col key={flag.key} xs={8} md={4}>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                    <Switch
                      checked={flag.enabled}
                      loading={toggle.isPending}
                      onChange={(enabled) => toggle.mutate({ key: flag.key, enabled })}
                    />
                    <Typography.Text style={{ fontSize: 12 }}>{FLAG_LABELS[flag.key] ?? flag.key}</Typography.Text>
                  </div>
                </Col>
              ))}
            </Row>
          </Card>
        </Col>
      </Row>
      <div style={{ textAlign: 'right', marginTop: 8 }}>
        <CreditCardOutlined style={{ color: '#ccc' }} />{' '}
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          Har 15 soniyada avtomatik yangilanadi
        </Typography.Text>
      </div>
    </div>
  );
}
