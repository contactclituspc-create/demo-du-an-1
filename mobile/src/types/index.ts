export type UserRole = 'MEMBER' | 'CASHIER' | 'MERCHANT_OWNER' | 'ADMIN';

export type Language = 'vi' | 'en' | 'zh';

export type ActiveScreen = 
  | 'B01_HOME'
  | 'B02_TOPUP'
  | 'B05_DISCOVER'
  | 'B09_SCAN_QR'
  | 'B10_CONFIRM_PAY'
  | 'B12_RECEIPT'
  | 'B16_MY_QR'
  | 'B14_HISTORY'
  | 'A01_DASHBOARD'
  | 'A03_CREATE_INTENT'
  | 'A04_WAITING_INTENT'
  | 'A07_COUNTER_QR'
  | 'PROFILE'
  | 'AUTH_LOGIN'
  | 'AUTH_REGISTER';

export interface TranslationsMap {
  vi?: string;
  en?: string;
  zh?: string;
  [key: string]: string | undefined;
}

export interface User {
  id: string;
  phone?: string;
  email: string;
  fullName: string;
  avatarUrl?: string;
  preferredLocale?: Language;
  status: 'ACTIVE' | 'LOCKED' | 'PENDING';
  merchantName?: string;
  merchantTranslations?: TranslationsMap;
  branchName?: string;
  branchTranslations?: TranslationsMap;
  createdAt?: string;
}

export interface Wallet {
  id: string;
  userId: string;
  balance: number;
  promotionalBalance: number;
  status: 'ACTIVE' | 'LOCKED';
}

export interface TopupPackage {
  id: string;
  name: string;
  amount: number;
  bonusAmount: number;
  translations?: {
    vi?: string;
    en?: string;
    zh?: string;
  };
}

export interface Branch {
  id: string;
  merchantId: string;
  name: string;
  translations?: TranslationsMap;
  address: string;
  addressTranslations?: TranslationsMap;
  phone?: string;
  counterQrToken?: string;
}

export interface Merchant {
  id: string;
  name: string;
  translations?: TranslationsMap;
  categoryId: string;
  categoryCode?: string;
  categoryName?: string;
  categoryTranslations?: TranslationsMap;
  address: string;
  addressTranslations?: TranslationsMap;
  coverImage?: string;
  phone?: string;
  branches?: Branch[];
}

export interface PaymentIntent {
  intentCode: string;
  merchantId: string;
  branchId: string;
  cashierId: string;
  memberId?: string;
  memberName?: string;
  memberPhone?: string;
  originalAmount: number;
  discountAmount: number;
  finalAmount: number;
  status: 'PENDING' | 'CONFIRMED' | 'REJECTED' | 'EXPIRED';
  expiresAt: string;
  branchName?: string;
  branchTranslations?: TranslationsMap;
  merchantName?: string;
  merchantTranslations?: TranslationsMap;
  tableName?: string;
  paymentMethod?: string;
  createdAt?: string;
}

export interface Transaction {
  id: string;
  code: string;
  type: 'TOPUP' | 'PAYMENT' | 'REFUND';
  amount: number;
  promotionalAmount?: number;
  description: string;
  descriptionTranslations?: TranslationsMap;
  merchantName?: string;
  merchantTranslations?: TranslationsMap;
  branchName?: string;
  branchTranslations?: TranslationsMap;
  status: 'SUCCESS' | 'PENDING' | 'FAILED';
  createdAt: string;
}

export interface DeviceSimulationMode {
  enabled: boolean;
  device: 'realme' | 'iphone' | 'auto';
}
