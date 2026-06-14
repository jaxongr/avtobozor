import { useState } from 'react';
import {
  Button,
  Card,
  Col,
  Input,
  message,
  Modal,
  Row,
  Select,
  Space,
  Statistic,
  Table,
  Tabs,
  Tag,
  Typography,
} from 'antd';
import { DownloadOutlined, SendOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import {
  useLeads,
  useLeadsStats,
  useRides,
  useRidesStats,
  useSendAd,
} from '@/hooks/useMonitoring';
import { useTemplates } from '@/hooks/useSms';
import { monitoringApi } from '@/api/endpoints/monitoring';
import { apiClient, extractError } from '@/api/client';
import SourcesManager from '@/components/common/SourcesManager';
import LiveFeed from './LiveFeed';
import type { Lead, RidePost } from '@/types/monitoring';

function RidesTab() {
  const [filter, setFilter] = useState<{ from?: string; to?: string }>({});
  const { data, isLoading } = useRides(filter);
  const { data: stats } = useRidesStats();
  const [detailId, setDetailId] = useState<string | null>(null);
  const [detail, setDetail] = useState<Awaited<ReturnType<typeof monitoringApi.rideOne>> | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const openDetail = async (id: string) => {
    setDetailId(id);
    setDetailLoading(true);
    try {
      setDetail(await monitoringApi.rideOne(id));
    } catch {
      setDetail(null);
    } finally {
      setDetailLoading(false);
    }
  };

  const columns: ColumnsType<RidePost> = [
    {
      title: 'Marshrut',
      render: (_, r) => (
        <Typography.Text strong>
          {r.fromCity ?? '—'} → {r.toCity ?? '—'}
        </Typography.Text>
      ),
    },
    { title: 'Telefon', dataIndex: 'phone', render: (v: string | null) => (v ? <code>{v}</code> : '—') },
    { title: 'Qachon', dataIndex: 'departText', render: (v: string | null) => v ?? '—' },
    { title: 'Mashina', dataIndex: 'carModel', render: (v: string | null) => v ?? '—' },
    { title: 'Joy', dataIndex: 'seats', render: (v: number | null) => v ?? '—' },
    {
      title: 'Vaqt',
      dataIndex: 'createdAt',
      render: (v: string) => new Date(v).toLocaleString('ru-RU'),
    },
  ];

  return (
    <div>
      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={6}>
          <Card size="small">
            <Statistic title="Jami e‘lon" value={stats?.total ?? 0} />
          </Card>
        </Col>
        <Col span={6}>
          <Card size="small">
            <Statistic title="Bugun" value={stats?.today ?? 0} />
          </Card>
        </Col>
        <Col span={6}>
          <Card size="small">
            <Statistic title="Raqamli" value={stats?.withPhone ?? 0} />
          </Card>
        </Col>
        <Col span={6}>
          <Card size="small" title="Top marshrutlar" styles={{ body: { padding: '8px 12px' } }}>
            {(stats?.topRoutes ?? []).slice(0, 3).map((r) => (
              <div key={r.route} style={{ fontSize: 12 }}>
                {r.route} — <b>{r.count}</b>
              </div>
            ))}
          </Card>
        </Col>
      </Row>

      <Space style={{ marginBottom: 12 }}>
        <Input
          placeholder="Qayerdan"
          allowClear
          onChange={(e) => setFilter((p) => ({ ...p, from: e.target.value || undefined }))}
          style={{ width: 160 }}
        />
        <Input
          placeholder="Qayerga"
          allowClear
          onChange={(e) => setFilter((p) => ({ ...p, to: e.target.value || undefined }))}
          style={{ width: 160 }}
        />
      </Space>

      <Table
        rowKey="id"
        size="small"
        loading={isLoading}
        dataSource={data?.data ?? []}
        columns={columns}
        pagination={false}
        locale={{ emptyText: 'E‘lon yo‘q — manba qo‘shing va monitoring ishga tushiring' }}
        onRow={(r) => ({ onClick: () => openDetail(r.id), style: { cursor: 'pointer' } })}
      />

      <Modal
        title="Taksi e‘loni"
        open={!!detailId}
        onCancel={() => { setDetailId(null); setDetail(null); }}
        footer={null}
        width={620}
      >
        {detailLoading || !detail ? (
          <div style={{ textAlign: 'center', padding: 30 }}>Yuklanmoqda...</div>
        ) : (
          <div>
            <p>
              <b>{detail.fromCity ?? '—'} → {detail.toCity ?? '—'}</b>{' '}
              {detail.carModel && <Tag color="blue">{detail.carModel}</Tag>}
              {detail.departText && <Tag>{detail.departText}</Tag>}
            </p>
            <p>📞 Telefon: <code>{detail.phone ?? '—'}</code></p>
            {detail.price && <p>💵 Narx: {Number(detail.price).toLocaleString('ru-RU')} {detail.currency}</p>}
            <Typography.Text type="secondary">E‘lon matni (manba):</Typography.Text>
            <pre style={{ background: '#FAF9FE', padding: 12, borderRadius: 8, whiteSpace: 'pre-wrap', fontSize: 13, maxHeight: 320, overflow: 'auto', marginTop: 4 }}>
              {detail.rawText ?? '(matn yo‘q)'}
            </pre>
          </div>
        )}
      </Modal>
    </div>
  );
}

function LeadsTab() {
  const [seg, setSeg] = useState<{ fromCity?: string; toCity?: string; carModel?: string }>({});
  const { data, isLoading } = useLeads(seg);
  const { data: stats } = useLeadsStats();
  const { data: templates } = useTemplates();
  const sendAd = useSendAd();
  const [bulkOpen, setBulkOpen] = useState(false);
  const [tplId, setTplId] = useState<string>();
  const [bulkLoading, setBulkLoading] = useState(false);
  const [exporting, setExporting] = useState(false);

  const handleExport = async () => {
    setExporting(true);
    try {
      const blob = await monitoringApi.exportLeads();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `leads_${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      message.success('Yuklab olindi');
    } catch (e) {
      message.error(extractError(e).message);
    } finally {
      setExporting(false);
    }
  };

  const handleBulk = async () => {
    if (!tplId) return;
    setBulkLoading(true);
    try {
      const { data: res } = await apiClient.post('/monitoring/leads/bulk-ad', { templateId: tplId, ...seg });
      message.success(`${res.data.sent} ta yuborildi (${res.data.candidates} nomzod)`);
      setBulkOpen(false);
    } catch (e) {
      message.error(extractError(e).message);
    } finally {
      setBulkLoading(false);
    }
  };

  const hasSegment = !!(seg.fromCity || seg.toCity || seg.carModel);

  const columns: ColumnsType<Lead> = [
    { title: 'Telefon', dataIndex: 'phone', render: (v: string) => <code>{v}</code> },
    { title: 'Marshrut', dataIndex: 'route' },
    { title: 'Mashina rusumi', dataIndex: 'carModel', render: (v: string | null) => v ?? '—' },
    { title: 'E‘lon soni', dataIndex: 'ridePostCount' },
    {
      title: 'A‘zo',
      render: (_, r) =>
        r.joinedBot || r.joinedGroup ? <Tag color="green">A‘zo</Tag> : <Tag>Yo‘q</Tag>,
    },
    {
      title: 'Reklama',
      render: (_, r) => (
        <span>
          <Tag>{r.adSmsCount} ta</Tag>
          {r.optOut && <Tag color="red">STOP</Tag>}
        </span>
      ),
    },
    {
      title: 'Amal',
      render: (_, r) => (
        <Button
          size="small"
          disabled={r.joinedBot || r.joinedGroup || r.optOut}
          loading={sendAd.isPending}
          onClick={() => sendAd.mutate(r.id)}
        >
          Reklama yuborish
        </Button>
      ),
    },
  ];

  return (
    <div>
      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={6}>
          <Card size="small">
            <Statistic title="Jami raqam" value={stats?.total ?? 0} />
          </Card>
        </Col>
        <Col span={6}>
          <Card size="small">
            <Statistic title="A‘zo bo‘lgan" value={stats?.joined ?? 0} valueStyle={{ color: '#16A34A' }} />
          </Card>
        </Col>
        <Col span={6}>
          <Card size="small">
            <Statistic title="Reklama olgan" value={stats?.adSent ?? 0} />
          </Card>
        </Col>
        <Col span={6}>
          <Card size="small">
            <Statistic title="Opt-out (STOP)" value={stats?.optedOut ?? 0} valueStyle={{ color: '#EF4444' }} />
          </Card>
        </Col>
      </Row>

      <Space style={{ marginBottom: 12 }} wrap>
        <Input
          placeholder="Qayerdan"
          allowClear
          style={{ width: 130 }}
          onChange={(e) => setSeg((p) => ({ ...p, fromCity: e.target.value || undefined }))}
        />
        <Input
          placeholder="Qayerga"
          allowClear
          style={{ width: 130 }}
          onChange={(e) => setSeg((p) => ({ ...p, toCity: e.target.value || undefined }))}
        />
        <Input
          placeholder="Mashina (Cobalt)"
          allowClear
          style={{ width: 150 }}
          onChange={(e) => setSeg((p) => ({ ...p, carModel: e.target.value || undefined }))}
        />
        <Button icon={<DownloadOutlined />} loading={exporting} onClick={handleExport}>
          CSV yuklab olish
        </Button>
        <Button type="primary" icon={<SendOutlined />} onClick={() => setBulkOpen(true)}>
          {hasSegment ? 'Segmentga reklama' : 'Ommaviy reklama'}
        </Button>
      </Space>

      <Table
        rowKey="id"
        size="small"
        loading={isLoading}
        dataSource={data ?? []}
        columns={columns}
        pagination={{ pageSize: 20 }}
        locale={{ emptyText: 'Hali raqam yig‘ilmagan' }}
      />

      <Modal
        title="Ommaviy reklama SMS"
        open={bulkOpen}
        onCancel={() => setBulkOpen(false)}
        onOk={handleBulk}
        confirmLoading={bulkLoading}
        okText="Yuborish"
        okButtonProps={{ disabled: !tplId }}
      >
        <Typography.Paragraph type="secondary">
          Barcha loyiq raqamlarga (a‘zo bo‘lmagan, STOP qilmagan, 2 kun ichida yuborilmagan)
          tanlangan SMS shabloni yuboriladi. Xizmatlaringizni (sug‘urta, tanirovka...) reklama qiling.
        </Typography.Paragraph>
        <Select
          style={{ width: '100%' }}
          placeholder="SMS shablonini tanlang"
          value={tplId}
          onChange={setTplId}
          options={(templates ?? []).map((t) => ({ value: t.id, label: t.name }))}
        />
      </Modal>
    </div>
  );
}

export default function MonitoringPage() {
  return (
    <div>
      <Typography.Title level={3}>Maqsadli auditoriya</Typography.Title>
      <Typography.Paragraph type="secondary">
        Ulangan sessiya orqali shaharlararo taksi guruhlari avtomatik kuzatiladi: e‘lon ma‘lumotlari
        yig‘iladi, maqsadli auditoriya (haydovchilar) raqamlariga real vaqtda reklama SMS yuboriladi
        (2 kunda 1 marta, a‘zo bo‘lsa yuborilmaydi).
      </Typography.Paragraph>
      <LiveFeed />
      <Tabs
        defaultActiveKey="rides"
        items={[
          { key: 'rides', label: '🚕 Taksi e‘lonlari', children: <RidesTab /> },
          { key: 'leads', label: '📇 Yig‘ilgan raqamlar', children: <LeadsTab /> },
          {
            key: 'sources',
            label: '📡 Manbalar',
            children: (
              <SourcesManager
                purpose="TAXI"
                hint="Ochiq taksi guruh/kanalini qo‘shing. Monitoring TAXI maqsadli aktiv sessiya orqali ishlaydi."
                placeholder="@taksi_toshkent yoki -100..."
              />
            ),
          },
        ]}
      />
    </div>
  );
}
