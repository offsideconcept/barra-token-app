
import { Transaction, Settings, DailyOpening } from '../types';
import { DEFAULT_SETTINGS, STORAGE_KEYS } from '../constants';
import { googleSheetsService } from './googleSheetsService';

export const storageService = {
  getTransactions: (): Transaction[] => {
    const data = localStorage.getItem(STORAGE_KEYS.TRANSACTIONS);
    return data ? JSON.parse(data) : [];
  },

  saveTransaction: (transaction: Transaction) => {
    const transactions = storageService.getTransactions();
    transactions.push(transaction);
    localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(transactions));
    
    // Google Sheets Sync
    const settings = storageService.getSettings();
    const config = settings.googleSheetsConfig;
    
    if (config?.webappUrl) {
      // 傳送整個 transaction 對象，GAS 會解析其內部的 settlementData
      googleSheetsService.syncTransaction(
        transaction, 
        config.webappUrl, 
        config.spreadsheetId
      ).then(() => {
        const currentTxs = storageService.getTransactions();
        const idx = currentTxs.findIndex(t => t.id === transaction.id);
        if (idx !== -1) {
          currentTxs[idx].isSyncedToCloud = true;
          localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(currentTxs));
        }
      });
    }
  },

  getSettings: (): Settings => {
    const data = localStorage.getItem(STORAGE_KEYS.SETTINGS);
    if (!data) return DEFAULT_SETTINGS;
    
    const storedSettings = JSON.parse(data) as Settings;
    
    return {
      ...DEFAULT_SETTINGS,
      ...storedSettings,
      googleSheetsConfig: {
        ...DEFAULT_SETTINGS.googleSheetsConfig,
        ...(storedSettings.googleSheetsConfig || {}),
        webappUrl: storedSettings.googleSheetsConfig?.webappUrl || DEFAULT_SETTINGS.googleSheetsConfig?.webappUrl || '',
        spreadsheetId: storedSettings.googleSheetsConfig?.spreadsheetId || DEFAULT_SETTINGS.googleSheetsConfig?.spreadsheetId || '',
        isConnected: storedSettings.googleSheetsConfig?.isConnected ?? DEFAULT_SETTINGS.googleSheetsConfig?.isConnected ?? false
      }
    };
  },

  saveSettings: (settings: Settings) => {
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
  },

  getDailyOpening: (date: string): DailyOpening | null => {
    const data = localStorage.getItem(STORAGE_KEYS.DAILY_OPENING);
    if (!data) return null;
    const openings: DailyOpening[] = JSON.parse(data);
    return openings.find(o => o.date === date) || null;
  },

  saveDailyOpening: (opening: DailyOpening) => {
    const data = localStorage.getItem(STORAGE_KEYS.DAILY_OPENING);
    const openings: DailyOpening[] = data ? JSON.parse(data) : [];
    openings.push(opening);
    localStorage.setItem(STORAGE_KEYS.DAILY_OPENING, JSON.stringify(openings));
    
    const openTransaction: Transaction = {
      id: `OPEN-${Date.now()}`,
      time: new Date().toLocaleTimeString('zh-HK', { hour12: false }),
      date: opening.date,
      type: 'OPEN',
      item: `今日開盤 (${opening.staffName})`,
      tokens: opening.initialTokens,
      amount: opening.pettyCash,
      paymentMethod: 'N/A',
      staffName: opening.staffName 
    };
    storageService.saveTransaction(openTransaction);
  }
};
