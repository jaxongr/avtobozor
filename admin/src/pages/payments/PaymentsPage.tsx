import { useState } from 'react';
import { Button, Card, Image, Input, Modal, Segmented, Space, Table, Tag, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { usePaymentActions, usePayments } from '@/hooks/usePayments';
import type { Payment, PaymentStatus } from '@/types/listing';
import { PAYMENT_STATUS, formatPrice } from '@/utils/status';

const FILTERS: { label: string; value: PaymentStatus | 'ALL' }[] = [
  { label: 'Hammasi', value: 'ALL' },
  { label: 'Tasdiq kutilmoqda', value: 'AWAITING_CONFIRMATION' },
  { label: 'To‘langan', value: 'PAID' },
  { label: 'Rad etilgan', value: 'REJECTED' },
];

export default function PaymentsPage() {
  const [status, setStatus] = useState<PaymentStatus | 'ALL'>('AWAITING_CONFIRMATION');
  const { data, isLoading } = usePayments({
    status: status === 'ALL' ? undefined : status,
    limit: 20,
  });
  const actions = usePaymentActions();
  const [rejectId, setRejectId] = useState<string | null>(null);
  const [reason, setReason] = useState('');

  const columns: ColumnsType<Payment> = [
    {
      title: 'E‘lon',
      render: (_, r) =>
        r.listing
          ? [r.listing.make, r.listing.model, r.listing.year].filter(Boolean).join(' ')
          : r.listingId.slice(0, 8),
    },
    { title: 'Summa', render: (_, r) => formatPrice(r.amount, r.currency) },
    { title: 'Karta', dataIndex: 'cardNumber' },
    {
      title: 'Yuboruvchi',
      render: (_, r) => (r.senderCardLast4 ? `•••• ${r.senderCardLast4}` : '—'),
    },
    {
      title: 'Chek',
      dataIndex: 'receiptUrl',
      render: (url: string | null) =>
        url ? <Image src={url} width={48} height={48} style={{ objectFit: 'cover' }} /> : '—',
    },
    {
      title: 'Holat',
      dataIndex: 'status',
      render: (s: PaymentStatus) => {
        const cfg = PAYMENT_STATUS[s];
        return <Tag color={cfg.color}>{cfg.text}</Tag>;
      },
    },
    {
      title: 'Amal',
      render: (_, r) =>
        r.status === 'AWAITING_CONFIRMATION' ? (
          <Space>
            <Button
              type="primary"
              size="small"
              loading={actions.confirm.isPending}
              onClick={() => actions.confirm.mutate(r.id)}
            >
              Tasdiqlash
            </Button>
            <Button size="small" danger onClick={() => setRejectId(r.id)}>
              Rad etish
            </Button>
          </Space>
        ) : null,
    },
  ];

  return (
    <div>
      <Typography.Title level={3}>To‘lovlar (karta-kartaga)</Typography.Title>
      <Card>
        <Segmented
          style={{ marginBottom: 16 }}
          options={FILTERS}
          value={status}
          onChange={(v) => setStatus(v as PaymentStatus | 'ALL')}
        />
        <Table
          rowKey="id"
          loading={isLoading}
          dataSource={data?.data ?? []}
          columns={columns}
          pagination={false}
          locale={{ emptyText: 'To‘lov topilmadi' }}
        />
      </Card>

      <Modal
        title="To‘lovni rad etish"
        open={!!rejectId}
        onCancel={() => setRejectId(null)}
        onOk={() => {
          if (rejectId && reason) {
            actions.reject.mutate({ id: rejectId, reason });
            setRejectId(null);
            setReason('');
          }
        }}
        confirmLoading={actions.reject.isPending}
        okText="Rad etish"
        okButtonProps={{ danger: true }}
      >
        <Input.TextArea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Sabab..." />
      </Modal>
    </div>
  );
}
