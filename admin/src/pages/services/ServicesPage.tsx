import { useState } from 'react';
import {
  Button,
  Card,
  Col,
  DatePicker,
  Form,
  Input,
  Modal,
  Popconfirm,
  Row,
  Segmented,
  Select,
  Space,
  Statistic,
  Table,
  Tabs,
  Tag,
  Typography,
} from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';
import {
  useServiceClientActions,
  useServiceClients,
  useServiceStats,
  useServiceTypeActions,
  useServiceTypes,
} from '@/hooks/useServices';
import type { ServiceClient, ServiceClientStatus, ServiceType } from '@/types/services';

const STATUS_TAG: Record<ServiceClientStatus, { color: string; text: string }> = {
  ACTIVE: { color: 'green', text: 'Amalda' },
  EXPIRING: { color: 'orange', text: 'Tugayapti' },
  EXPIRED: { color: 'red', text: 'Tugagan' },
  RENEWED: { color: 'blue', text: 'Yangilangan' },
  CANCELLED: { color: 'default', text: 'Bekor' },
};

function daysColor(d: number): string {
  if (d < 0) return '#EF4444';
  if (d <= 3) return '#EF4444';
  if (d <= 7) return '#F59E0B';
  return '#16A34A';
}

function ClientsTab() {
  const [filter, setFilter] = useState<'all' | 'expiring' | 'expired'>('expiring');
  const params =
    filter === 'expiring'
      ? { expiringInDays: 14 }
      : filter === 'expired'
        ? { status: 'EXPIRED' }
        : {};
  const { data, isLoading } = useServiceClients(params);
  const { data: stats } = useServiceStats();
  const { data: types } = useServiceTypes();
  const actions = useServiceClientActions();
  const [open, setOpen] = useState(false);
  const [form] = Form.useForm();

  const onCreate = (v: {
    serviceTypeId: string;
    fullName: string;
    phone: string;
    carInfo?: string;
    plateNumber?: string;
    amount?: number;
    endDate?: dayjs.Dayjs;
  }) => {
    actions.create.mutate(
      {
        ...v,
        amount: v.amount !== undefined && v.amount !== null && `${v.amount}` !== '' ? Number(v.amount) : undefined,
        endDate: v.endDate ? v.endDate.toISOString() : undefined,
      },
      {
        onSuccess: () => {
          setOpen(false);
          form.resetFields();
        },
      },
    );
  };

  const columns: ColumnsType<ServiceClient> = [
    { title: 'Mijoz', dataIndex: 'fullName' },
    { title: 'Telefon', dataIndex: 'phone', render: (v: string) => <code>{v}</code> },
    { title: 'Xizmat', render: (_, r) => <Tag color="purple">{r.serviceType.name}</Tag> },
    { title: 'Mashina', render: (_, r) => r.carInfo ?? r.plateNumber ?? '—' },
    {
      title: 'Tugash',
      render: (_, r) => (
        <span>
          {dayjs(r.endDate).format('DD.MM.YYYY')}
          <br />
          <b style={{ color: daysColor(r.daysLeft) }}>
            {r.daysLeft < 0 ? `${-r.daysLeft} kun o‘tdi` : `${r.daysLeft} kun qoldi`}
          </b>
        </span>
      ),
    },
    {
      title: 'Holat',
      dataIndex: 'status',
      render: (s: ServiceClientStatus) => <Tag color={STATUS_TAG[s].color}>{STATUS_TAG[s].text}</Tag>,
    },
    {
      title: 'Amal',
      render: (_, r) => (
        <Space>
          <Button size="small" type="primary" onClick={() => actions.renew.mutate({ id: r.id })}>
            Uzaytirish
          </Button>
          <Popconfirm title="Bekor qilinsinmi?" onConfirm={() => actions.remove.mutate(r.id)}>
            <Button size="small" danger>
              ✕
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={6}>
          <Card size="small">
            <Statistic title="Jami mijoz" value={stats?.total ?? 0} />
          </Card>
        </Col>
        <Col span={6}>
          <Card size="small">
            <Statistic title="Amalda" value={stats?.active ?? 0} valueStyle={{ color: '#16A34A' }} />
          </Card>
        </Col>
        <Col span={6}>
          <Card size="small">
            <Statistic title="Tugayapti (7 kun)" value={stats?.expiring ?? 0} valueStyle={{ color: '#F59E0B' }} />
          </Card>
        </Col>
        <Col span={6}>
          <Card size="small">
            <Statistic title="Tugagan" value={stats?.expired ?? 0} valueStyle={{ color: '#EF4444' }} />
          </Card>
        </Col>
      </Row>

      <Space style={{ marginBottom: 12, width: '100%', justifyContent: 'space-between' }}>
        <Segmented
          value={filter}
          onChange={(v) => setFilter(v as typeof filter)}
          options={[
            { label: 'Tugayotganlar', value: 'expiring' },
            { label: 'Tugaganlar', value: 'expired' },
            { label: 'Hammasi', value: 'all' },
          ]}
        />
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>
          Mijoz qo‘shish
        </Button>
      </Space>

      <Table
        rowKey="id"
        size="small"
        loading={isLoading}
        dataSource={data?.data ?? []}
        columns={columns}
        pagination={false}
        locale={{ emptyText: 'Mijoz yo‘q' }}
      />

      <Modal
        title="Yangi mijoz"
        open={open}
        onCancel={() => setOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={actions.create.isPending}
        okText="Saqlash"
      >
        <Form form={form} layout="vertical" onFinish={onCreate}>
          <Form.Item name="serviceTypeId" label="Xizmat turi" rules={[{ required: true }]}>
            <Select
              placeholder="Tanlang"
              options={(types ?? []).map((t) => ({ value: t.id, label: t.name }))}
              onChange={(id) => {
                const t = types?.find((x) => x.id === id);
                if (t) form.setFieldValue('endDate', dayjs().add(t.defaultDays, 'day'));
              }}
            />
          </Form.Item>
          <Form.Item name="fullName" label="F.I.O" rules={[{ required: true }]}>
            <Input placeholder="Aliyev Vali" />
          </Form.Item>
          <Form.Item name="phone" label="Telefon" rules={[{ required: true }]}>
            <Input placeholder="+998901234567" />
          </Form.Item>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="carInfo" label="Mashina">
                <Input placeholder="Cobalt 2021" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="plateNumber" label="Davlat raqami">
                <Input placeholder="01A123BC" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="amount" label="Summa (so‘m)">
                <Input type="number" placeholder="200000" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="endDate" label="Tugash sanasi" rules={[{ required: true }]}>
                <DatePicker style={{ width: '100%' }} format="DD.MM.YYYY" />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>
    </div>
  );
}

function TypesTab() {
  const { data, isLoading } = useServiceTypes();
  const actions = useServiceTypeActions();
  const [form] = Form.useForm();

  const onCreate = (v: { name: string; slug: string; defaultDays: number; reminderDays?: string }) => {
    const reminderDays = v.reminderDays
      ? v.reminderDays.split(',').map((x) => parseInt(x.trim(), 10)).filter((n) => !isNaN(n))
      : [7, 3, 1];
    actions.create.mutate(
      { name: v.name, slug: v.slug, defaultDays: Number(v.defaultDays), reminderDays },
      { onSuccess: () => form.resetFields() },
    );
  };

  const columns: ColumnsType<ServiceType> = [
    { title: 'Nom', dataIndex: 'name' },
    { title: 'Slug', dataIndex: 'slug', render: (v: string) => <code>{v}</code> },
    { title: 'Muddat', dataIndex: 'defaultDays', render: (v: number) => `${v} kun` },
    { title: 'Eslatma (kun)', dataIndex: 'reminderDays', render: (v: number[]) => v.join(', ') },
    {
      title: '',
      render: (_, r) => (
        <Popconfirm title="O‘chirilsinmi?" onConfirm={() => actions.remove.mutate(r.id)}>
          <Button size="small" danger>
            ✕
          </Button>
        </Popconfirm>
      ),
    },
  ];

  return (
    <div>
      <Card size="small" style={{ marginBottom: 16 }}>
        <Typography.Text type="secondary">
          Online xizmat turlari (sug‘urta, ishonchnoma, tanirovka, tex ko‘rik...). Muddat tugashidan
          oldin avtomatik SMS + bot eslatma yuboriladi.
        </Typography.Text>
        <Form form={form} layout="inline" onFinish={onCreate} style={{ marginTop: 12 }}>
          <Form.Item name="name" rules={[{ required: true }]}>
            <Input placeholder="Xizmat nomi" />
          </Form.Item>
          <Form.Item name="slug" rules={[{ required: true }]}>
            <Input placeholder="slug" style={{ width: 110 }} />
          </Form.Item>
          <Form.Item name="defaultDays" initialValue={365}>
            <Input type="number" addonAfter="kun" style={{ width: 120 }} />
          </Form.Item>
          <Form.Item name="reminderDays">
            <Input placeholder="7,3,1" style={{ width: 110 }} />
          </Form.Item>
          <Form.Item>
            <Button type="primary" htmlType="submit" icon={<PlusOutlined />} loading={actions.create.isPending}>
              Qo‘shish
            </Button>
          </Form.Item>
        </Form>
      </Card>
      <Table rowKey="id" size="small" loading={isLoading} dataSource={data ?? []} columns={columns} pagination={false} />
    </div>
  );
}

export default function ServicesPage() {
  return (
    <div>
      <Typography.Title level={3}>Online Xizmatlar</Typography.Title>
      <Typography.Paragraph type="secondary">
        Mijozlarni kiriting (sug‘urta, ishonchnoma, tanirovka, MyGov...). Muddat tugashidan oldin
        avtomatik SMS + bot eslatma boradi — mijoz yangilashga qaytadi.
      </Typography.Paragraph>
      <Tabs
        defaultActiveKey="clients"
        items={[
          { key: 'clients', label: '👥 Mijozlar', children: <ClientsTab /> },
          { key: 'types', label: '⚙️ Xizmat turlari', children: <TypesTab /> },
        ]}
      />
    </div>
  );
}
