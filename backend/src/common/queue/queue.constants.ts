export const QUEUES = {
  SCRAPE: 'scrape',
  SMS: 'sms',
  PUBLISH: 'publish',
  GROWTH: 'growth',
  PAYMENT: 'payment',
  NOTIFY: 'notify',
} as const;

export type QueueName = (typeof QUEUES)[keyof typeof QUEUES];

export const BULL_CONNECTION = 'BULL_CONNECTION';

/** Standart job opts: retry (exp backoff) + tozalash. */
export const DEFAULT_JOB_OPTS = {
  attempts: 3,
  backoff: { type: 'exponential' as const, delay: 2000 },
  removeOnComplete: 500,
  removeOnFail: 1000,
};
