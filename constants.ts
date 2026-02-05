
import { Settings } from './types';

export const DEFAULT_SETTINGS: Settings = {
  retailPrice: 10,
  purchaseOptions: [
    { amount: 100, tokens: 10 },
    { amount: 200, tokens: 22 },
    { amount: 300, tokens: 34 },
    { amount: 400, tokens: 48 },
    { amount: 500, tokens: 62 },
  ],
  redemptionRatio: 20,
  googleSheetsConfig: {
    // 請在此處填入您測試成功的網址與 ID
    webappUrl: 'https://script.google.com/macros/s/AKfycbx42qqe2rsCQ_ByxHo1OecAxQkd3gCGMZ3_h7ffG_dE1KAx6fi2BMES1FBKoHcNiMkf/exec', 
    spreadsheetId: '1igIneokNcpsPjvMvqxZ_q8lmeXnnmsH_jKsDgQ068So',
    isConnected: true,
    lastSyncAt: null
  }
};

export const MANAGER_PIN = '2826';

export const STORAGE_KEYS = {
  TRANSACTIONS: 'token_app_transactions',
  SETTINGS: 'token_app_settings',
  DAILY_OPENING: 'token_app_daily_opening',
};

export const ONEDRIVE_CLIENT_ID = '00000000-0000-0000-0000-000000000000';
export const ONEDRIVE_FILE_NAME = 'BarraMarketTransactions';
