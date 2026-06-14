import { useQuery } from '@tanstack/react-query';
import { Card, Input, Table, Tag, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useMemo, useState } from 'react';
import { listingsApi } from '@/api/endpoints/listings';

interface Row {
  make: string;
  model: string | null;
  count: number;
  avg: number;
  min: number;
  max: number;
}

const fmt = (n: number) => `$${n.toLocaleString('ru-RU')}`;

export default function AnalyticsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['price-analytics'],
    queryFn: listingsApi.priceAnalytics,
    refetchInterval: 60_000,
  });
  const [q, setQ] = useState('');

  const filtered = useMemo(() => {
    const list = data ?? [];
    if (!q) return list;
    const s = q.toLowerCase();
    return list.filter((r) => `${r.make} ${r.model ?? ''}`.toLowerCase().includes(s));
  }, [data, q]);

  const columns: ColumnsType<Row> = [
    {
      title: 'Avtomobil',
      render: (_, r) => (
        <Typography.Text strong>{[r.make, r.model].filter(Boolean).join(' ')}</Typography.Text>
      ),
    },
    { title: 'E‘lonlar', dataIndex: 'count', sorter: (a, b) => a.count - b.count, render: (v: number) => <Tag>{v} ta</Tag> },
    {
      title: 'O‘rtacha narx',
      dataIndex: 'avg',
      sorter: (a, b) => a.avg - b.avg,
      defaultSortOrder: 'descend',
      render: (v: number) => <b style={{ color: '#6B46C1' }}>{fmt(v)}</b>,
    },
    { title: 'Eng arzon', dataIndex: 'min', render: (v: number) => <span style={{ color: '#16A34A' }}>{fmt(v)}</span> },
    { title: 'Eng qimmat', dataIndex: 'max', render: (v: number) => <span style={{ color: '#EF4444' }}>{fmt(v)}</span> },
  ];

  return (
    <div>
      <Typography.Title level={3}>Avto-narx analitikasi</Typography.Title>
      <Typography.Paragraph type="secondary">
        Yig‘ilgan e‘lonlar asosida model bo‘yicha bozor narxi (USD). Kamida 2 e‘lonli modellar.
      </Typography.Paragraph>
      <Card>
        <Input.Search
          placeholder="Model qidiruv (Cobalt, Nexia...)"
          allowClear
          onChange={(e) => setQ(e.target.value)}
          style={{ width: 280, marginBottom: 16 }}
        />
        <Table
          rowKey={(r) => `${r.make}-${r.model}`}
          size="small"
          loading={isLoading}
          dataSource={filtered}
          columns={columns}
          pagination={{ pageSize: 20 }}
          locale={{ emptyText: 'Ma‘lumot yetarli emas' }}
        />
      </Card>
    </div>
  );
}
