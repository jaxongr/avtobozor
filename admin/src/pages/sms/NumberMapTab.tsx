import { Card, Col, Empty, Row, Tag, Timeline, Typography } from 'antd';
import { useSmsMap } from '@/hooks/useSms';
import { SMS_STATUS } from './smsStatus';

export default function NumberMapTab() {
  const { data, isLoading } = useSmsMap();

  if (!isLoading && (!data || data.length === 0)) {
    return <Empty description="Hali SMS yuborilmagan" />;
  }

  return (
    <div>
      <Typography.Paragraph type="secondary">
        Har bir raqamga (maxfiylik uchun faqat hash ko‘rsatiladi) qaysi SMS, qaysi tartibda va
        qaysi holatda yuborilgani.
      </Typography.Paragraph>
      <Row gutter={[16, 16]}>
        {(data ?? []).map((entry) => (
          <Col key={entry.phoneRef} xs={24} md={12} lg={8}>
            <Card
              size="small"
              title={
                <span>
                  📱 Raqam <code>{entry.phoneRef}</code>{' '}
                  <Tag>{entry.total} SMS</Tag>
                </span>
              }
            >
              <Timeline
                items={entry.steps.map((s) => {
                  const cfg = SMS_STATUS[s.status];
                  return {
                    color: cfg.color === 'default' ? 'gray' : cfg.color,
                    children: (
                      <div>
                        <Typography.Text strong>{s.templateName ?? '—'}</Typography.Text>{' '}
                        <Tag color={cfg.color}>{cfg.text}</Tag>
                        <div style={{ fontSize: 12, color: '#999' }}>
                          {new Date(s.sentAt ?? s.at).toLocaleString('ru-RU')}
                        </div>
                      </div>
                    ),
                  };
                })}
              />
            </Card>
          </Col>
        ))}
      </Row>
    </div>
  );
}
