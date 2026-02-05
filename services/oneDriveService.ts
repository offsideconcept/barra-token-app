
import { Transaction, OneDriveConfig } from '../types';
import { ONEDRIVE_CLIENT_ID, ONEDRIVE_FILE_NAME } from '../constants';

const GRAPH_ENDPOINT = 'https://graph.microsoft.com/v1.0';
const SCOPES = 'Files.ReadWrite User.Read';

export const oneDriveService = {
  /**
   * 獲取目前環境的標準重定向 URI。
   * 透過 URL 對象解析 origin 與 pathname，避免直接操作字串導致的協議重複問題。
   */
  getRedirectUri: () => {
    try {
      const url = new URL(window.location.href);
      // 只取協議+域名 (origin) 與 路徑 (pathname)，排除搜尋參數與 Hash
      let cleanPath = url.pathname.split('#')[0].split('?')[0];
      
      // 確保路徑結尾沒有斜槓
      if (cleanPath.endsWith('/')) {
        cleanPath = cleanPath.slice(0, -1);
      }

      // 組合結果，如果 origin 是 blob: 則需處理
      const base = url.origin.startsWith('blob:') ? url.origin.replace('blob:', '') : url.origin;
      return base + cleanPath;
    } catch (e) {
      console.error("Redirect URI Error:", e);
      return window.location.origin + window.location.pathname;
    }
  },

  // 驗證手動輸入的 Token 是否有效
  validateToken: async (token: string): Promise<boolean> => {
    try {
      const res = await fetch(`${GRAPH_ENDPOINT}/me`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      return res.ok;
    } catch (err) {
      return false;
    }
  },

  // 生成 Microsoft OAuth2 登入連結
  getLoginUrl: () => {
    const redirectUri = oneDriveService.getRedirectUri();
    const url = new URL('https://login.microsoftonline.com/common/oauth2/v2.0/authorize');
    url.searchParams.append('client_id', ONEDRIVE_CLIENT_ID);
    url.searchParams.append('response_type', 'token');
    url.searchParams.append('redirect_uri', redirectUri);
    url.searchParams.append('scope', SCOPES);
    url.searchParams.append('response_mode', 'fragment');
    url.searchParams.append('prompt', 'select_account');
    return url.toString();
  },

  parseAuthResponse: (): { token: string; expires: number } | null => {
    const hash = window.location.hash;
    if (!hash || !hash.includes('access_token')) return null;
    
    const params = new URLSearchParams(hash.substring(1));
    const token = params.get('access_token');
    const expiresIn = params.get('expires_in');
    
    if (token && expiresIn) {
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
      return {
        token,
        expires: Date.now() + parseInt(expiresIn) * 1000
      };
    }
    return null;
  },

  initializeWorkbook: async (accessToken: string): Promise<{ workbookId: string; tableId: string }> => {
    const headers = {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json'
    };

    const searchRes = await fetch(`${GRAPH_ENDPOINT}/me/drive/root/search(q='${ONEDRIVE_FILE_NAME}')`, { headers });
    const searchData = await searchRes.json();
    
    if (searchData.error) {
      throw new Error(`API 錯誤: ${searchData.error.message}`);
    }

    let file = searchData.value.find((f: any) => f.name === ONEDRIVE_FILE_NAME + '.xlsx');

    if (!file) {
      throw new Error(`找不到檔案 "${ONEDRIVE_FILE_NAME}.xlsx"。請手動在 OneDrive 根目錄建立該 Excel 檔案並命名。`);
    }

    const workbookId = file.id;

    const tableRes = await fetch(`${GRAPH_ENDPOINT}/me/drive/items/${workbookId}/workbook/tables`, { headers });
    const tableData = await tableRes.json();
    let table = tableData.value?.find((t: any) => t.name === 'Transactions');

    if (!table) {
      throw new Error("Excel 內找不到 'Transactions' 表格。請開啟 Excel 選取數據區域並『插入表格』並命名為 Transactions。");
    }

    return { workbookId, tableId: table.id };
  },

  syncTransaction: async (tx: Transaction, config: OneDriveConfig): Promise<boolean> => {
    if (!config.accessToken || !config.workbookId || !config.tableId) return false;

    const headers = {
      'Authorization': `Bearer ${config.accessToken}`,
      'Content-Type': 'application/json'
    };

    const rowData = [
      tx.date, tx.time, tx.type, tx.item, tx.tokens, tx.amount, 
      tx.paymentMethod, tx.receiptTotal || 0, tx.isVoid ? 'Yes' : 'No', tx.id
    ];

    try {
      const res = await fetch(
        `${GRAPH_ENDPOINT}/me/drive/items/${config.workbookId}/workbook/tables/${config.tableId}/rows`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify({ values: [rowData] })
        }
      );
      return res.ok;
    } catch (err) {
      return false;
    }
  }
};
