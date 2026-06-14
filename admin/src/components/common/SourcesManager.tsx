import { Button, Card, Form, Input, Popconfirm, Select, Space, Switch, Table, Tag, Typography } from 'antd';
import { PlusOutlined, ThunderboltOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { useSourceActions, useSources } from '@/hooks/useMonitoring';
import type { ScrapeSource, SourcePurpose } from '@/types/monitoring';

interface Props {
  purpose: SourcePurpose;
  hint?: string;
  placeholder?: string;
}

/** Bitta maqsad (TAXI yoki CAR_SALE) uchun scrape manbalarini boshqarish. */
export default function SourcesManager({ purpose, hint, placeholder }: Props) {
  const { data, isLoading } = useSources();
  const actions = useSourceActions();
  const [form] = Form.useForm();

  const sources = (data ?? []).filter((s) => s.purpose === purpose);

  const onCreate = (v: { type: string; ref: string }) => {
    actions.create.mutate({ ...v, purpose }, { onSuccess: () => form.resetFields() });
  };

  const columns: ColumnsType<ScrapeSource> = [
    { title: 'Manba', dataIndex: 'ref' },
    {
      title: 'Tur',
      dataIndex: 'type',
      render: (t: string) => <Tag>{t === 'GROUP' ? 'Guruh' : 'Kanal'}</Tag>,
    },
    {
      title: 'Aktiv',
      render: (_, r) => (
        <Switch checked={r.active} onChange={(active) => actions.update.mutate({ id: r.id, active })} />
      ),
    },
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
          {hint ?? 'Ochiq guruh/kanal qo‘shing. Monitoring ulangan aktiv sessiya orqali ishlaydi.'}
        </Typography.Text>
        <Form
          form={form}
          layout="inline"
          onFinish={onCreate}
          initialValues={{ type: 'GROUP' }}
          style={{ marginTop: 12 }}
        >
          <Form.Item name="type">
            <Select
              options={[
                { value: 'GROUP', label: 'Guruh' },
                { value: 'CHANNEL', label: 'Kanal' },
              ]}
              style={{ width: 110 }}
            />
          </Form.Item>
          <Form.Item name="ref" rules={[{ required: true }]} style={{ flex: 1, minWidth: 240 }}>
            <Input placeholder={placeholder ?? '@guruh yoki -100...'} />
          </Form.Item>
          <Form.Item>
            <Button type="primary" htmlType="submit" icon={<PlusOutlined />} loading={actions.create.isPending}>
              Qo‘shish
            </Button>
          </Form.Item>
        </Form>
      </Card>
      <Space style={{ marginBottom: 12 }}>
        <Button
          type="primary"
          icon={<ThunderboltOutlined />}
          loading={actions.run.isPending}
          onClick={() => actions.run.mutate()}
        >
          Monitoringni ishga tushirish
        </Button>
      </Space>
      <Table
        rowKey="id"
        size="small"
        loading={isLoading}
        dataSource={sources}
        columns={columns}
        pagination={false}
        locale={{ emptyText: 'Manba yo‘q' }}
      />
    </div>
  );
}
