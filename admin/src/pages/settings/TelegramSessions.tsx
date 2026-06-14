import { useState } from 'react';
import {
  Button,
  Card,
  Form,
  Input,
  Modal,
  Popconfirm,
  Select,
  Space,
  Switch,
  Table,
  Tag,
  Typography,
} from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import type { TelegramSession, TelegramSessionStatus } from '@/types';
import { useSessionMutations, useSessions } from '@/hooks/useSettings';

const STATUS_TAG: Record<TelegramSessionStatus, { color: string; text: string }> = {
  PENDING_CODE: { color: 'processing', text: 'Kod kutilmoqda' },
  PENDING_PASSWORD: { color: 'warning', text: '2FA parol kerak' },
  ACTIVE: { color: 'success', text: 'Aktiv' },
  EXPIRED: { color: 'default', text: 'Muddati o‘tgan' },
  ERROR: { color: 'error', text: 'Xato' },
};

export default function TelegramSessions() {
  const { data: sessions, isLoading } = useSessions();
  const m = useSessionMutations();
  const [addOpen, setAddOpen] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [needPassword, setNeedPassword] = useState(false);
  const [addForm] = Form.useForm();
  const [codeForm] = Form.useForm();
  const [pwdForm] = Form.useForm();

  const PURPOSE_LABEL: Record<string, string> = {
    GENERAL: 'Umumiy',
    CAR_SALE: 'Avto-sotuv',
    TAXI: 'Taksi monitoring',
  };

  const handleAdd = async (v: { label: string; phone: string; purpose?: string }) => {
    const session = await m.start.mutateAsync(v);
    setAddOpen(false);
    addForm.resetFields();
    setActiveId(session.id);
    setNeedPassword(false);
  };

  const handleCode = async (v: { code: string }) => {
    if (!activeId) return;
    const res = await m.confirmCode.mutateAsync({ id: activeId, code: v.code });
    codeForm.resetFields();
    if (res.status === 'PENDING_PASSWORD') {
      setNeedPassword(true);
    } else {
      setActiveId(null);
    }
  };

  const handlePassword = async (v: { password: string }) => {
    if (!activeId) return;
    await m.confirmPassword.mutateAsync({ id: activeId, password: v.password });
    pwdForm.resetFields();
    setActiveId(null);
    setNeedPassword(false);
  };

  const columns = [
    { title: 'Nom', dataIndex: 'label' },
    {
      title: 'Maqsad',
      dataIndex: 'purpose',
      render: (p: string) => <Tag color={p === 'TAXI' ? 'purple' : 'default'}>{PURPOSE_LABEL[p] ?? p}</Tag>,
    },
    { title: 'Telefon', dataIndex: 'phone' },
    {
      title: 'Holat',
      dataIndex: 'status',
      render: (s: TelegramSessionStatus) => {
        const tag = STATUS_TAG[s];
        return <Tag color={tag.color}>{tag.text}</Tag>;
      },
    },
    {
      title: 'Aktiv',
      render: (_: unknown, row: TelegramSession) => (
        <Switch
          checked={row.active}
          disabled={row.status !== 'ACTIVE'}
          onChange={(active) => m.setActive.mutate({ id: row.id, active })}
        />
      ),
    },
    {
      title: 'Amal',
      render: (_: unknown, row: TelegramSession) => (
        <Space>
          {(row.status === 'PENDING_CODE' || row.status === 'PENDING_PASSWORD') && (
            <Button
              size="small"
              onClick={() => {
                setActiveId(row.id);
                setNeedPassword(row.status === 'PENDING_PASSWORD');
              }}
            >
              Davom etish
            </Button>
          )}
          <Popconfirm title="O‘chirilsinmi?" onConfirm={() => m.remove.mutate(row.id)}>
            <Button size="small" danger>
              O‘chirish
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <Card
      title="Telegram MTProto sessiyalar (scraper uchun)"
      extra={
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setAddOpen(true)}>
          Sessiya qo‘shish
        </Button>
      }
    >
      <Typography.Paragraph type="secondary">
        Scraper ochiq guruh/kanallarni o‘qishi uchun haqiqiy akkaunt sessiyasi kerak. Telefon
        raqamingizni kiriting → Telegramdan kelgan kodni tasdiqlang → kerak bo‘lsa 2FA parol.
      </Typography.Paragraph>

      <Table
        rowKey="id"
        size="small"
        loading={isLoading}
        dataSource={sessions ?? []}
        columns={columns}
        pagination={false}
        locale={{ emptyText: 'Sessiya yo‘q' }}
      />

      {/* Yangi sessiya — telefon */}
      <Modal
        title="Yangi Telegram sessiya"
        open={addOpen}
        onCancel={() => setAddOpen(false)}
        onOk={() => addForm.submit()}
        confirmLoading={m.start.isPending}
        okText="Kod yuborish"
      >
        <Form form={addForm} layout="vertical" onFinish={handleAdd} initialValues={{ purpose: 'GENERAL' }}>
          <Form.Item name="label" label="Nom" rules={[{ required: true }]}>
            <Input placeholder="Taksi monitoring akkaunt" />
          </Form.Item>
          <Form.Item
            name="purpose"
            label="Maqsad"
            tooltip="Taksi monitoring uchun alohida akkaunt tavsiya etiladi (izolyatsiya)"
          >
            <Select
              options={[
                { value: 'GENERAL', label: 'Umumiy' },
                { value: 'CAR_SALE', label: 'Avto-sotuv monitoring' },
                { value: 'TAXI', label: 'Taksi monitoring' },
              ]}
            />
          </Form.Item>
          <Form.Item name="phone" label="Telefon raqam" rules={[{ required: true }]}>
            <Input placeholder="+998901234567" />
          </Form.Item>
        </Form>
      </Modal>

      {/* Kod / parol tasdiqlash */}
      <Modal
        title={needPassword ? '2FA parolini kiriting' : 'Telegram kodini kiriting'}
        open={!!activeId}
        onCancel={() => {
          setActiveId(null);
          setNeedPassword(false);
        }}
        footer={null}
      >
        {!needPassword ? (
          <Form form={codeForm} layout="vertical" onFinish={handleCode}>
            <Form.Item name="code" label="Kod" rules={[{ required: true }]}>
              <Input placeholder="12345" />
            </Form.Item>
            <Button type="primary" htmlType="submit" block loading={m.confirmCode.isPending}>
              Tasdiqlash
            </Button>
          </Form>
        ) : (
          <Form form={pwdForm} layout="vertical" onFinish={handlePassword}>
            <Form.Item name="password" label="Cloud parol (2FA)" rules={[{ required: true }]}>
              <Input.Password placeholder="••••••••" />
            </Form.Item>
            <Button type="primary" htmlType="submit" block loading={m.confirmPassword.isPending}>
              Tasdiqlash
            </Button>
          </Form>
        )}
      </Modal>
    </Card>
  );
}
