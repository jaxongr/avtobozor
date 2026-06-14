import { useState } from 'react';
import { Button, Card, Form, Input, Popconfirm, Switch, Table, Typography } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { useTemplateActions, useTemplates } from '@/hooks/useSms';
import type { SmsTemplate } from '@/types/sms';

export default function TemplatesTab() {
  const { data, isLoading } = useTemplates();
  const actions = useTemplateActions();
  const [form] = Form.useForm();
  const [editing, setEditing] = useState<Record<string, string>>({});

  const onCreate = (v: { name: string; text: string; order?: number }) => {
    actions.create.mutate(v, { onSuccess: () => form.resetFields() });
  };

  const columns: ColumnsType<SmsTemplate> = [
    { title: '#', dataIndex: 'order', width: 50 },
    { title: 'Nom', dataIndex: 'name', width: 160 },
    {
      title: 'Matn (nima deb yuboriladi)',
      render: (_, r) => (
        <Input.TextArea
          autoSize
          defaultValue={r.text}
          onChange={(e) => setEditing((p) => ({ ...p, [r.id]: e.target.value }))}
          onBlur={() => {
            const text = editing[r.id];
            if (text && text !== r.text) actions.update.mutate({ id: r.id, text });
          }}
        />
      ),
    },
    {
      title: 'Aktiv',
      width: 80,
      render: (_, r) => (
        <Switch
          checked={r.active}
          onChange={(active) => actions.update.mutate({ id: r.id, active })}
        />
      ),
    },
    {
      title: '',
      width: 60,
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
    <>
      <Card size="small" style={{ marginBottom: 16 }}>
        <Typography.Text type="secondary">
          Har bir shablon — bitta SMS varianti. Bir raqamga 10 xil SMS turli tartibda yuboriladi.
        </Typography.Text>
        <Form form={form} layout="inline" onFinish={onCreate} style={{ marginTop: 12 }}>
          <Form.Item name="name" rules={[{ required: true }]}>
            <Input placeholder="Nom (t_welcome)" />
          </Form.Item>
          <Form.Item name="order" initialValue={0}>
            <Input type="number" placeholder="Tartib" style={{ width: 90 }} />
          </Form.Item>
          <Form.Item name="text" rules={[{ required: true }]} style={{ flex: 1, minWidth: 280 }}>
            <Input placeholder="SMS matni..." />
          </Form.Item>
          <Form.Item>
            <Button type="primary" htmlType="submit" icon={<PlusOutlined />} loading={actions.create.isPending}>
              Qo‘shish
            </Button>
          </Form.Item>
        </Form>
      </Card>
      <Table
        rowKey="id"
        size="small"
        loading={isLoading}
        dataSource={data ?? []}
        columns={columns}
        pagination={false}
        locale={{ emptyText: 'Shablon yo‘q' }}
      />
    </>
  );
}
