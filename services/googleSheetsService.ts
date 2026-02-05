
import { Transaction } from '../types';

export const googleSheetsService = {
  testConnection: async (url: string): Promise<boolean> => {
    if (!url) return false;
    try {
      const cleanUrl = url.trim();
      const separator = cleanUrl.includes('?') ? '&' : '?';
      await fetch(`${cleanUrl}${separator}action=ping&_t=${Date.now()}`, {
        method: 'GET',
        mode: 'no-cors'
      });
      return true;
    } catch (err) {
      console.error("GAS Connection Error:", err);
      return false;
    }
  },

  fetchTransactions: async (url: string, spreadsheetId: string, date: string): Promise<Transaction[]> => {
    if (!url) return [];
    try {
      const params = new URLSearchParams({
        action: 'get_data',
        date: date,
        targetSpreadsheetId: (spreadsheetId || '').trim(),
        _t: Date.now().toString() // 防快取時間戳記
      });

      const cleanUrl = url.trim();
      const separator = cleanUrl.includes('?') ? '&' : '?';
      const fullUrl = `${cleanUrl}${separator}${params.toString()}`;

      const response = await fetch(fullUrl);
      const text = await response.text();
      
      try {
        const data = JSON.parse(text);
        if (Array.isArray(data)) {
          return data;
        }
        return [];
      } catch (jsonErr) {
        console.warn("GAS returned non-JSON:", text.substring(0, 50));
        return [];
      }
    } catch (err) {
      console.error("GAS Fetch Error:", err);
      return [];
    }
  },

  syncTransaction: async (tx: Transaction, url: string, spreadsheetId?: string): Promise<boolean> => {
    if (!url) return false;
    try {
      const payload = JSON.stringify({
        ...tx,
        targetSpreadsheetId: (spreadsheetId || '').trim()
      });
      
      await fetch(url.trim(), {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: payload
      });
      return true;
    } catch (err) {
      return false;
    }
  },

  voidTransaction: async (id: string, date: string, reason: string, url: string, spreadsheetId?: string, newId?: string): Promise<boolean> => {
    if (!url) return false;
    try {
      const payload = JSON.stringify({
        action: 'void',
        id: id,
        date: date,
        reason: reason,
        newId: newId, // 新增：同步前端生成的 ID
        targetSpreadsheetId: (spreadsheetId || '').trim()
      });
      
      await fetch(url.trim(), {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: payload
      });
      return true;
    } catch (err) {
      return false;
    }
  }
};
