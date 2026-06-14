import { Badge, Card, Col, Empty, List, Row, Tag, Typography } from 'antd';
import { useRealtime } from '@/hooks/useRealtime';

const DIRECTION: Record<string, string> = {
  DRIVER_OFFER: 'Haydovchi',
  PASSENGER_REQUEST: 'Yo‘lovchi',
  PARCEL: 'Pochta',
  UNKNOWN: '—',
};

/** Real-time WebSocket jonli oqim — topilgan e'lonlar darhol ko'rinadi. */
export default function LiveFeed() {
  const { connected, rides, cars, adCount } = useRealtime();

  return (
    <Card
      size="small"
      style={{ marginBottom: 16 }}
      title={
        <span>
          <Badge status={connected ? 'processing' : 'default'} />
          Jonli oqim (WebSocket){' '}
          <Tag color={connected ? 'green' : 'default'}>{connected ? 'ULANGAN' : 'uzilgan'}</Tag>
          {adCount > 0 && <Tag color="purple">{adCount} reklama yuborildi</Tag>}
        </span>
      }
    >
      <Row gutter={16}>
        <Col xs={24} md={12}>
          <Typography.Text strong>🚕 Taksi e‘lonlari</Typography.Text>
          {rides.length === 0 ? (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Kutilmoqda..." />
          ) : (
            <List
              size="small"
              dataSource={rides}
              style={{ maxHeight: 220, overflow: 'auto' }}
              renderItem={(r) => (
                <List.Item>
                  <span>
                    <b>
                      {r.fromCity ?? '—'} → {r.toCity ?? '—'}
                    </b>{' '}
                    <Tag>{DIRECTION[r.direction ?? 'UNKNOWN']}</Tag>
                    {r.carModel && <Tag color="blue">{r.carModel}</Tag>}
                    {r.adSent && <Tag color="purple">reklama ✓</Tag>}
                    <code style={{ fontSize: 11 }}>{r.phoneRef}</code>
                  </span>
                </List.Item>
              )}
            />
          )}
        </Col>
        <Col xs={24} md={12}>
          <Typography.Text strong>🚗 Avto-sotuv e‘lonlari</Typography.Text>
          {cars.length === 0 ? (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Kutilmoqda..." />
          ) : (
            <List
              size="small"
              dataSource={cars}
              style={{ maxHeight: 220, overflow: 'auto' }}
              renderItem={(c) => (
                <List.Item>
                  <span>
                    <b>{[c.make, c.year].filter(Boolean).join(' ') || 'Avto'}</b>{' '}
                    {c.price && <Tag color="green">{Number(c.price).toLocaleString('ru-RU')}</Tag>}
                    {c.region && <Tag>{c.region}</Tag>}
                  </span>
                </List.Item>
              )}
            />
          )}
        </Col>
      </Row>
    </Card>
  );
}
