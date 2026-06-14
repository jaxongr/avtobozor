export type Role = 'SUPERADMIN' | 'ADMIN' | 'OPERATOR' | 'USER';

export interface ApiUser {
  id: string;
  email: string | null;
  name: string | null;
  role: Role;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: ApiUser;
}

export interface ApiError {
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

export interface SettingView {
  key: string;
  value: string | null;
  encrypted: boolean;
  category: string;
  isSet: boolean;
  updatedAt: string | null;
}

export interface FeatureFlag {
  key: string;
  enabled: boolean;
}

export type TelegramSessionStatus =
  | 'PENDING_CODE'
  | 'PENDING_PASSWORD'
  | 'ACTIVE'
  | 'EXPIRED'
  | 'ERROR';

export type TelegramSessionPurpose = 'GENERAL' | 'CAR_SALE' | 'TAXI';

export interface TelegramSession {
  id: string;
  label: string;
  phone: string;
  purpose: TelegramSessionPurpose;
  status: TelegramSessionStatus;
  active: boolean;
  lastError: string | null;
  createdAt: string;
}
