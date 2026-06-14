import type { SmsStatus } from '@/types/sms';

export const SMS_STATUS: Record<SmsStatus, { color: string; text: string }> = {
  QUEUED: { color: 'default', text: 'Navbatda' },
  SENT: { color: 'blue', text: 'Yuborildi' },
  DELIVERED: { color: 'green', text: 'Yetkazildi' },
  FAILED: { color: 'red', text: 'Xato' },
  OPTED_OUT: { color: 'orange', text: 'STOP' },
};
