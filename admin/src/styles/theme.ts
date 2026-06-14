import type { ThemeConfig } from 'antd';

export const theme: ThemeConfig = {
  token: {
    colorPrimary: '#6B46C1',
    colorSuccess: '#16A34A',
    colorError: '#EF4444',
    colorWarning: '#F59E0B',
    colorInfo: '#6B46C1',
    borderRadius: 8,
    fontFamily: "'Outfit', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  },
  components: {
    Layout: {
      siderBg: '#1A1A2E',
      headerBg: '#FFFFFF',
      bodyBg: '#FAF9FE',
    },
    Menu: {
      darkItemBg: '#1A1A2E',
      darkItemSelectedBg: '#6B46C1',
    },
  },
};
