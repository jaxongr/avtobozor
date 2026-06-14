import { useMemo } from 'react';
import { Button, Card, Col, Form, Input, Row, Space, Tabs, Tag, Typography } from 'antd';
import { CheckCircleOutlined } from '@ant-design/icons';
import { useSettings, useTestBot, useUpdateSetting } from '@/hooks/useSettings';
import { CONFIG_GROUPS, type ConfigField } from './config-fields';
import TelegramSessions from './TelegramSessions';

function FieldRow({
  field,
  isSet,
}: {
  field: ConfigField;
  isSet: boolean;
}) {
  const update = useUpdateSetting();
  const [form] = Form.useForm();

  const onSave = (v: { value: string }) => {
    if (!v.value) return;
    update.mutate({ key: field.key, value: v.value });
    form.resetFields();
  };

  return (
    <Form form={form} layout="vertical" onFinish={onSave} style={{ marginBottom: 8 }}>
      <Form.Item
        label={
          <Space>
            {field.label}
            {isSet && (
              <Tag color="success" icon={<CheckCircleOutlined />}>
                o‘rnatilgan
              </Tag>
            )}
          </Space>
        }
        extra={field.help}
        style={{ marginBottom: 8 }}
      >
        <Space.Compact style={{ width: '100%' }}>
          <Form.Item name="value" noStyle rules={[{ required: true, message: 'Qiymat kiriting' }]}>
            {field.secret ? (
              <Input.Password placeholder={isSet ? '•••••• (o‘zgartirish uchun yangisini kiriting)' : field.placeholder} />
            ) : (
              <Input placeholder={field.placeholder} />
            )}
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={update.isPending}>
            Saqlash
          </Button>
        </Space.Compact>
      </Form.Item>
    </Form>
  );
}

export default function SettingsPage() {
  const { data: settings } = useSettings();
  const testBot = useTestBot();

  const setKeys = useMemo(
    () => new Set((settings ?? []).filter((s) => s.isSet).map((s) => s.key)),
    [settings],
  );

  return (
    <div>
      <Typography.Title level={3}>Sozlamalar / Integratsiyalar</Typography.Title>
      <Typography.Paragraph type="secondary">
        Bot token, kanal, karta raqami, SMS gateway — barchasi shu yerdan boshqariladi. Maxfiy
        qiymatlar shifrlangan holda saqlanadi.
      </Typography.Paragraph>

      <Tabs
        defaultActiveKey="integrations"
        items={[
          {
            key: 'integrations',
            label: 'Integratsiyalar',
            children: (
              <Row gutter={[16, 16]}>
                {CONFIG_GROUPS.map((group) => (
                  <Col key={group.category} xs={24} lg={8}>
                    <Card
                      title={group.title}
                      extra={
                        group.category === 'telegram' ? (
                          <Button size="small" loading={testBot.isPending} onClick={() => testBot.mutate()}>
                            Botni tekshirish
                          </Button>
                        ) : undefined
                      }
                    >
                      {group.fields.map((field) => (
                        <FieldRow key={field.key} field={field} isSet={setKeys.has(field.key)} />
                      ))}
                    </Card>
                  </Col>
                ))}
              </Row>
            ),
          },
          {
            key: 'sessions',
            label: 'Telegram sessiyalar',
            children: <TelegramSessions />,
          },
        ]}
      />
    </div>
  );
}
