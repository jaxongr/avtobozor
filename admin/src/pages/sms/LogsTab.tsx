import { useMemo, useState } from 'react';
import { Card, Col, Row, Segmented, Statistic, Table, Tag } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useSmsLogs, useSmsLogStats } from '@/hooks/useSms';
import type { SmsLog, SmsStatus } from '@/types/sms';
import { SMS_STATUS } from './smsStatus';

export default function LogsTab() {
  const { data, isLoading } = useSmsLogs();
  const { data: stats } = useSmsLogStats();
  const [filter, setFilter] = useState<SmsStatus | 'ALL'>('ALL');

  const filtered = useMemo(
    () => (filter === 'ALL' ? (data ?? []) : (data ?? []).filter((l) => l.status === filter)),
    [data, filter],
  );

  const columns: ColumnsType<SmsLog> = [
    { title: 'Telefon', dataIndex: 'phone', render: (v: string) => <code>{v}</code> },
    { title: 'Shablon', dataIndex: 'templateName', render: (v: string | null) => v ?? '—' },
    { title: 'Kampaniya', dataIndex: 'campaignId', render: (v: string | null) => v ?? '—' },
    {
      title: 'Holat',
      dataIndex: 'status',
      render: (s: SmsStatus) => {
        const cfg = SMS_STATUS[s];
        return <Tag color={cfg.color}>{cfg.text}</Tag>;
      },
    },
    { title: 'Xato', dataIndex: 'error', render: (v: string | null) => (v ? <span style={{ color: '#EF4444' }}>{v}</span> : '') },
    {
      title: 'Vaqt',
      dataIndex: 'createdAt',
      render: (v: string) => new Date(v).toLocaleString('ru-RU'),
    },
  ];

  return (
    <div>
      <Row gutter={12} style={{ marginBottom: 16 }}>
        <Col xs={12} md={4}>
          <Card size="small"><Statistic title="Jami" value={stats?.total ?? 0} /></Card>
        </Col>
        <Col xs={12} md={4}>
          <Card size="small"><Statistic title="Bugun" value={stats?.today ?? 0} valueStyle={{ color: '#6B46C1' }} /></Card>
        </Col>
        <Col xs={12} md={4}>
          <Card size="small"><Statistic title="Yuborildi" value={stats?.sent ?? 0} valueStyle={{ color: '#2563EB' }} /></Card>
        </Col>
        <Col xs={12} md={4}>
          <Card size="small"><Statistic title="Yetkazildi" value={stats?.delivered ?? 0} valueStyle={{ color: '#16A34A' }} /></Card>
        </Col>
        <Col xs={12} md={4}>
          <Card size="small"><Statistic title="Xato" value={stats?.failed ?? 0} valueStyle={{ color: '#EF4444' }} /></Card>
        </Col>
        <Col xs={12} md={4}>
          <Card size="small"><Statistic title="STOP" value={stats?.optedOut ?? 0} valueStyle={{ color: '#F59E0B' }} /></Card>
        </Col>
      </Row>

      <Segmented
        style={{ marginBottom: 12 }}
        value={filter}
        onChange={(v) => setFilter(v as SmsStatus | 'ALL')}
        options={[
          { label: 'Hammasi', value: 'ALL' },
          { label: 'Navbatda', value: 'QUEUED' },
          { label: 'Yuborildi', value: 'SENT' },
          { label: 'Yetkazildi', value: 'DELIVERED' },
          { label: 'Xato', value: 'FAILED' },
          { label: 'STOP', value: 'OPTED_OUT' },
        ]}
      />

      <Table
        rowKey="id"
        size="small"
        loading={isLoading}
        dataSource={filtered}
        columns={columns}
        pagination={{ pageSize: 20 }}
        locale={{ emptyText: 'Log yo‘q' }}
      />
    </div>
  );
}
