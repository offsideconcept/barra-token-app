
export type PaymentMethod = '現金' | '電子支付' | '信用卡';
export type TransactionType = 'IN' | 'OPEN' | 'ADJUST' | 'SETTLE';

export interface Transaction {
  id: string;
  time: string;
  date: string;
  type: TransactionType;
  item: string; 
  tokens: number; 
  amount: number;
  receiptTotal?: number;
  paymentMethod: PaymentMethod | 'N/A';
  received?: number;
  change?: number;
  staffName?: string; // 新增：經辦員工
  isVoid?: boolean;
  isSyncedToCloud?: boolean;
  // Added: trigger to handle pending transaction state updates in UI
  _trigger?: number;
  settlementData?: {
    systemCash: number;
    actualCash: number;
    systemEpay: number;
    actualEpay: number;
    systemCredit: number;
    actualCredit: number;
    tokensRemaining: number; // 新增：結算時的剩餘代幣
    variance: number;
  };
}

export interface GoogleSheetsConfig {
  webappUrl: string;
  spreadsheetId?: string;
  isConnected: boolean;
  lastSyncAt: number | null;
}

// Fix: Added missing OneDriveConfig interface to resolve "has no exported member 'OneDriveConfig'" error in services/oneDriveService.ts
export interface OneDriveConfig {
  accessToken?: string;
  workbookId?: string;
  tableId?: string;
}

export interface Settings {
  retailPrice: number;
  purchaseOptions: { amount: number; tokens: number }[];
  redemptionRatio: number;
  googleSheetsConfig?: GoogleSheetsConfig;
}

export interface DailyOpening {
  date: string;
  pettyCash: number;
  initialTokens: number;
  staffName: string; // 新增：開盤員工
}

export enum AppView {
  STAFF = 'staff',
  MANAGER = 'manager',
  CONFIRMATION = 'confirmation'
}
