import { Button, Card, Form, Input, Select, Space, Steps, Tag, Typography } from 'antd';
import { MinusCircleOutlined, PlusOutlined, SendOutlined } from '@ant-design/icons';
import { useSequenceActions, useSequences, useStartSequence, useTemplates } from '@/hooks/useSms';
import type { SequenceStep, SmsSequence } from '@/types/sms';

const CONDITIONS = [
  { value: 'always', label: 'Har doim' },
  { value: 'not_joined_bot', label: 'Botga kirmagan bo‘lsa' },
  { value: 'not_paid', label: 'To‘lamagan bo‘lsa' },
];

function SequenceMap({ seq, templateName }: { seq: SmsSequence; templateName: (id: string) => string }) {
  const steps = [...seq.steps].sort((a, b) => a.order - b.order);
  return (
    <Card
      size="small"
      title={
        <Space>
          {seq.name}
          {seq.active ? <Tag color="green">aktiv</Tag> : <Tag>nofaol</Tag>}
          <Typography.Text type="secondary">{steps.length} qadam</Typography.Text>
        </Space>
      }
      style={{ marginBottom: 12 }}
    >
      <Steps
        direction="horizontal"
        responsive
        current={-1}
        items={steps.map((s) => ({
          title: templateName(s.templateId),
          description: `${s.delayHours === 0 ? 'darhol' : `+${s.delayHours} soat`} · ${
            CONDITIONS.find((c) => c.value === (s.condition ?? 'always'))?.label
          }`,
        }))}
      />
    </Card>
  );
}

export default function SequenceTab() {
  const { data: sequences } = useSequences();
  const { data: templates } = useTemplates();
  const actions = useSequenceActions();
  const startSeq = useStartSequence();
  const [createForm] = Form.useForm();
  const [testForm] = Form.useForm();

  const templateName = (id: string) => templates?.find((t) => t.id === id)?.name ?? id;
  const templateOptions = (templates ?? []).map((t) => ({ value: t.id, label: `${t.name}` }));
  const seqOptions = (sequences ?? []).map((s) => ({ value: s.id, label: s.name }));

  const onCreate = (v: { name: string; steps: Omit<SequenceStep, 'order'>[] }) => {
    const steps: SequenceStep[] = (v.steps ?? []).map((s, i) => ({
      order: i + 1,
      templateId: s.templateId,
      delayHours: Number(s.delayHours) || 0,
      condition: s.condition ?? 'always',
    }));
    actions.create.mutate({ name: v.name, steps }, { onSuccess: () => createForm.resetFields() });
  };

  const onTest = (v: { phone: string; sequenceId: string }) => {
    startSeq.mutate({ ...v, campaignId: `test_${Date.now()}` });
  };

  return (
    <div>
      <Typography.Paragraph type="secondary">
        Ketma-ketlik = bir raqamga qaysi shablon, qaysi tartibda, qancha kechikish bilan va qaysi
        shartda yuborilishi. Maqsadga yetsa (botga kirdi/to‘ladi) keyingi qadamlar yuborilmaydi.
      </Typography.Paragraph>

      {/* Mavjud sequencelar — vizual xarita */}
      {(sequences ?? []).map((seq) => (
        <SequenceMap key={seq.id} seq={seq} templateName={templateName} />
      ))}

      {/* Test yuborish */}
      <Card size="small" title="Test yuborish (raqamga drip boshlash)" style={{ marginTop: 16 }}>
        <Form form={testForm} layout="inline" onFinish={onTest}>
          <Form.Item name="phone" rules={[{ required: true }]}>
            <Input placeholder="+998901234567" />
          </Form.Item>
          <Form.Item name="sequenceId" rules={[{ required: true }]}>
            <Select placeholder="Sequence tanlang" options={seqOptions} style={{ width: 220 }} />
          </Form.Item>
          <Form.Item>
            <Button type="primary" htmlType="submit" icon={<SendOutlined />} loading={startSeq.isPending}>
              Boshlash
            </Button>
          </Form.Item>
        </Form>
      </Card>

      {/* Yangi sequence builder */}
      <Card size="small" title="Yangi ketma-ketlik yaratish" style={{ marginTop: 16 }}>
        <Form form={createForm} layout="vertical" onFinish={onCreate}>
          <Form.Item name="name" label="Nom" rules={[{ required: true }]}>
            <Input placeholder="bot_reklama_drip" style={{ maxWidth: 320 }} />
          </Form.Item>
          <Form.List name="steps">
            {(fields, { add, remove }) => (
              <>
                {fields.map((field) => (
                  <Space key={field.key} align="baseline" style={{ display: 'flex', marginBottom: 8 }}>
                    <Typography.Text type="secondary">#{field.name + 1}</Typography.Text>
                    <Form.Item name={[field.name, 'templateId']} rules={[{ required: true }]} noStyle>
                      <Select placeholder="Shablon" options={templateOptions} style={{ width: 180 }} />
                    </Form.Item>
                    <Form.Item name={[field.name, 'delayHours']} initialValue={0} noStyle>
                      <Input type="number" addonAfter="soat" style={{ width: 130 }} />
                    </Form.Item>
                    <Form.Item name={[field.name, 'condition']} initialValue="always" noStyle>
                      <Select options={CONDITIONS} style={{ width: 200 }} />
                    </Form.Item>
                    <MinusCircleOutlined onClick={() => remove(field.name)} />
                  </Space>
                ))}
                <Button type="dashed" onClick={() => add()} icon={<PlusOutlined />} block>
                  Qadam qo‘shish
                </Button>
              </>
            )}
          </Form.List>
          <Button type="primary" htmlType="submit" style={{ marginTop: 12 }} loading={actions.create.isPending}>
            Saqlash
          </Button>
        </Form>
      </Card>
    </div>
  );
}
