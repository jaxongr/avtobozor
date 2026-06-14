import { Tabs, Typography } from 'antd';
import TemplatesTab from './TemplatesTab';
import SequenceTab from './SequenceTab';
import NumberMapTab from './NumberMapTab';
import LogsTab from './LogsTab';

export default function SmsStudioPage() {
  return (
    <div>
      <Typography.Title level={3}>SMS Studio</Typography.Title>
      <Tabs
        defaultActiveKey="map"
        items={[
          { key: 'map', label: '🗺 Raqamlar xaritasi', children: <NumberMapTab /> },
          { key: 'sequences', label: '🔢 Ketma-ketlik (drip)', children: <SequenceTab /> },
          { key: 'templates', label: '✍️ Shablonlar', children: <TemplatesTab /> },
          { key: 'logs', label: '📜 Loglar', children: <LogsTab /> },
        ]}
      />
    </div>
  );
}
