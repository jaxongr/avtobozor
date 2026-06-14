import { useState } from 'react';
import { Button, Card, Col, Image, Input, Modal, Row, Segmented, Space, Statistic, Table, Tabs, Tag, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useListingActions, useListings, useListingStats } from '@/hooks/useListings';
import SourcesManager from '@/components/common/SourcesManager';
import ListingDetail from './ListingDetail';
import type { Listing, ListingStatus } from '@/types/listing';
import { LISTING_STATUS, formatPrice } from '@/utils/status';

const STATUS_FILTERS: { label: string; value: ListingStatus | 'ALL' }[] = [
  { label: 'Hammasi', value: 'ALL' },
  { label: 'Yangi (scraper)', value: 'DRAFT' },
  { label: 'Moderatsiya', value: 'PENDING_REVIEW' },
  { label: 'Tasdiqlangan', value: 'APPROVED' },
  { label: 'Kanalda', value: 'PUBLISHED' },
  { label: 'To‘lov kutilmoqda', value: 'PENDING_PAYMENT' },
];

export default function ListingsPage() {
  const [status, setStatus] = useState<ListingStatus | 'ALL'>('DRAFT');
  const [q, setQ] = useState('');
  const { data, isLoading } = useListings({
    status: status === 'ALL' ? undefined : status,
    q: q || undefined,
    limit: 20,
  });
  const actions = useListingActions();
  const { data: stats } = useListingStats();
  const [rejectId, setRejectId] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [detailId, setDetailId] = useState<string | null>(null);

  const columns: ColumnsType<Listing> = [
    {
      title: 'Rasm',
      dataIndex: 'photos',
      width: 80,
      render: (photos: Listing['photos']) =>
        photos?.[0] ? (
          <Image src={photos[0].url} width={56} height={42} style={{ objectFit: 'cover', borderRadius: 6 }} />
        ) : (
          <div style={{ width: 56, height: 42, background: '#F0EEF5', borderRadius: 6 }} />
        ),
    },
    {
      title: 'Avtomobil',
      render: (_, r) => (
        <div>
          <Typography.Text strong>
            {[r.make, r.model, r.year].filter(Boolean).join(' ') || '—'}
            {r.isSold && <Tag color="magenta" style={{ marginLeft: 6 }}>SOTILDI</Tag>}
          </Typography.Text>
          <div style={{ color: '#999', fontSize: 12 }}>
            {r.region ?? '—'} · {r.mileage ? `${r.mileage.toLocaleString('ru-RU')} km` : '—'}
            {r.fuelType ? ` · ${r.fuelType}` : ''}
            {r.color ? ` · ${r.color}` : ''}
          </div>
        </div>
      ),
    },
    { title: 'Narx', render: (_, r) => formatPrice(r.price, r.currency) },
    {
      title: 'Telefon',
      dataIndex: 'contactPhone',
      render: (v: string | null) => (v ? <code style={{ fontSize: 12 }}>{v}</code> : '—'),
    },
    {
      title: 'Holat',
      dataIndex: 'status',
      render: (s: ListingStatus) => {
        const cfg = LISTING_STATUS[s];
        return <Tag color={cfg.color}>{cfg.text}</Tag>;
      },
    },
    { title: 'Manba', dataIndex: 'source' },
    {
      title: 'Amal',
      render: (_, r) => (
        <Space onClick={(e) => e.stopPropagation()}>
          {r.status === 'PENDING_REVIEW' && (
            <>
              <Button
                type="primary"
                size="small"
                loading={actions.approve.isPending}
                onClick={() => actions.approve.mutate(r.id)}
              >
                Tasdiqlash
              </Button>
              <Button size="small" danger onClick={() => setRejectId(r.id)}>
                Rad etish
              </Button>
            </>
          )}
          {r.status === 'APPROVED' && (
            <Button size="small" onClick={() => actions.publish.mutate(r.id)}>
              Publish
            </Button>
          )}
        </Space>
      ),
    },
  ];

  const moderationTab = (
    <>
      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col xs={12} md={6}>
          <Card size="small">
            <Statistic title="Jami e‘lon" value={stats?.total ?? 0} />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card size="small">
            <Statistic title="Bugun" value={stats?.today ?? 0} valueStyle={{ color: '#6B46C1' }} />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card size="small">
            <Statistic title="Telefonli" value={stats?.withPhone ?? 0} valueStyle={{ color: '#16A34A' }} />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card size="small">
            <Statistic title="Kanalda" value={stats?.published ?? 0} valueStyle={{ color: '#2DD4A8' }} />
          </Card>
        </Col>
      </Row>
      <Card>
      <Space style={{ marginBottom: 16 }} wrap>
        <Segmented
          options={STATUS_FILTERS}
          value={status}
          onChange={(v) => setStatus(v as ListingStatus | 'ALL')}
        />
        <Input.Search
          placeholder="Qidiruv (model, izoh)"
          allowClear
          onSearch={setQ}
          style={{ width: 260 }}
        />
      </Space>
      <Table
        rowKey="id"
        loading={isLoading}
        dataSource={data?.data ?? []}
        columns={columns}
        pagination={false}
        locale={{ emptyText: 'E‘lon topilmadi' }}
        onRow={(r) => ({
          onClick: () => setDetailId(r.id),
          style: { cursor: 'pointer' },
        })}
      />
      </Card>
    </>
  );

  return (
    <div>
      <Typography.Title level={3}>E‘lonlar (avto-bozor)</Typography.Title>
      <Tabs
        defaultActiveKey="moderation"
        items={[
          { key: 'moderation', label: 'Moderatsiya', children: moderationTab },
          {
            key: 'sources',
            label: 'Manbalar',
            children: (
              <SourcesManager
                purpose="CAR_SALE"
                hint="Ochiq avto-bozor (avtomobil sotuv) guruh/kanalini qo‘shing. CAR_SALE maqsadli aktiv sessiya orqali kuzatiladi."
                placeholder="@avto_bozor yoki -100..."
              />
            ),
          },
        ]}
      />

      <Modal
        title="Rad etish sababi"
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
        <Input.TextArea
          rows={3}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Sabab..."
        />
      </Modal>

      <ListingDetail listingId={detailId} onClose={() => setDetailId(null)} />
    </div>
  );
}
