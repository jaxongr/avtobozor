export interface SmsResult {
  success: boolean;
  providerMessageId?: string;
  error?: string;
}

export interface SendOpts {
  sender?: string;
}

/** Almashtiriladigan SMS provider (o'z gateway / Eskiz / Playmobile). */
export interface SmsProvider {
  send(to: string, text: string, opts?: SendOpts): Promise<SmsResult>;
  balance(): Promise<number | null>;
}

export const SMS_PROVIDER = 'SMS_PROVIDER';
