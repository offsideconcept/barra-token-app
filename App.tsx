
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Header from './components/Header';
import StaffInterface from './components/StaffInterface';
import ManagerInterface from './components/ManagerInterface';
import DailyOpeningModal from './components/DailyOpeningModal';
import ConfirmationDialog from './components/ConfirmationDialog';
import { storageService } from './services/storageService';
import { googleSheetsService } from './services/googleSheetsService';
import { Transaction, Settings, AppView, DailyOpening } from './types';

const App: React.FC = () => {
  const [view, setView] = useState<AppView>(AppView.STAFF);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [settings, setSettings] = useState<Settings>(storageService.getSettings());
  const [dailyOpening, setDailyOpening] = useState<DailyOpening | null>(null);
  const [isDailyOpen, setIsDailyOpen] = useState<boolean>(false); 
  const [isReady, setIsReady] = useState<boolean>(false); // 系統初始化狀態
  const [pendingTransaction, setPendingTransaction] = useState<Partial<Transaction> | null>(null);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);

  // 使用本地時間 YYYY-MM-DD (避免 UTC 時差問題)
  const today = useMemo(() => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }, []);

  /**
   * 檢查當前營運階段狀態
   * 以交易 ID 中的時間戳進行數值降序排序，確保精準判斷最後一次營運動作。
   */
  const getSessionStatus = useCallback((txs: Transaction[]) => {
    const todayCritical = txs
      .filter(t => t.date === today && (t.type === 'SETTLE' || t.type === 'OPEN'))
      .sort((a, b) => {
        const timeA = parseInt(a.id.split('-')[1]) || 0;
        const timeB = parseInt(b.id.split('-')[1]) || 0;
        return timeB - timeA; // 降序：最新的在索引 0
      });
    
    if (todayCritical.length > 0 && todayCritical[0].type === 'OPEN') {
      return { isOpen: true, lastOpenTx: todayCritical[0] };
    }
    return { isOpen: false, lastOpenTx: null };
  }, [today]);

  const refreshData = useCallback(async (pullFromCloud: boolean = false) => {
    let localTxs = storageService.getTransactions();
    const config = settings.googleSheetsConfig;
    
    if (pullFromCloud && config?.webappUrl) {
      setIsSyncing(true);
      try {
        const cloudTxs = await googleSheetsService.fetchTransactions(config.webappUrl, config.spreadsheetId || '', today);
        if (cloudTxs && cloudTxs.length > 0) {
          const cloudIds = new Set(cloudTxs.map(t => t.id));
          // 保留今天尚未同步的本地交易，以及其他日期的所有紀錄
          const unsyncedLocals = localTxs.filter(t => !cloudIds.has(t.id) && t.date === today);
          const otherDays = localTxs.filter(t => t.date !== today);
          const merged = [...otherDays, ...cloudTxs, ...unsyncedLocals];
          localStorage.setItem('token_app_transactions', JSON.stringify(merged));
          localTxs = merged;
        }
      } catch (e) { 
        console.error("Cloud sync failed", e); 
      } finally { 
        setIsSyncing(false); 
      }
    }
    
    setTransactions(localTxs);
    const status = getSessionStatus(localTxs);
    setIsDailyOpen(status.isOpen);
    
    if (status.isOpen && status.lastOpenTx) {
      setDailyOpening({
        date: status.lastOpenTx.date,
        pettyCash: status.lastOpenTx.amount,
        initialTokens: status.lastOpenTx.tokens,
        staffName: status.lastOpenTx.staffName || '未指定'
      });
    } else {
      setDailyOpening(null);
    }
    setIsReady(true); // 標記系統已就緒
  }, [today, settings.googleSheetsConfig, getSessionStatus]);

  useEffect(() => {
    refreshData(true);
  }, [refreshData]);

  const handleOpening = async (opening: DailyOpening) => {
    // 儲存開盤資訊並生成 OPEN 交易
    storageService.saveDailyOpening(opening);
    
    // 立即更新狀態，確保 UI 反應
    const updatedTxs = storageService.getTransactions();
    setTransactions(updatedTxs);
    
    const status = getSessionStatus(updatedTxs);
    setIsDailyOpen(status.isOpen);
    setDailyOpening(opening);
    
    // 背景重新整理（同步雲端等）
    refreshData(false);
  };

  const handleInitiateTransaction = (transaction: Partial<Transaction>) => {
    if (!isDailyOpen) {
      alert('當前營運已結算或尚未開盤。若需交易，請先執行「開盤」。');
      return;
    }
    setPendingTransaction({ ...transaction, _trigger: Date.now() });
  };

  const handleConfirmTransaction = () => {
    if (!pendingTransaction || !isDailyOpen) return;
    const fullTransaction: Transaction = {
      id: `TX-${Date.now()}`,
      time: new Date().toLocaleTimeString('zh-HK', { hour12: false }),
      date: today,
      type: pendingTransaction.type || 'IN',
      item: pendingTransaction.item || '未知項目',
      tokens: pendingTransaction.tokens || 0,
      amount: pendingTransaction.amount || 0,
      receiptTotal: pendingTransaction.receiptTotal,
      paymentMethod: pendingTransaction.paymentMethod || 'N/A',
      received: pendingTransaction.received,
      change: pendingTransaction.change,
      staffName: dailyOpening?.staffName || '未指定',
      isVoid: false
    };
    storageService.saveTransaction(fullTransaction);
    setTransactions(storageService.getTransactions());
    setPendingTransaction(null);
  };

  const handleVoidTransaction = async (id: string, reason: string) => {
    const allTransactions = storageService.getTransactions();
    const targetTx = allTransactions.find(t => t.id === id);
    if (!targetTx) return;

    // 產生本地撤銷交易物件
    const voidTxId = `VOID-${Date.now()}`;
    const voidTransaction: Transaction = {
      ...targetTx,
      id: voidTxId,
      time: new Date().toLocaleTimeString('zh-HK', { hour12: false }),
      item: `【撤銷】${reason} | ${targetTx.item}`,
      tokens: -targetTx.tokens,
      amount: -targetTx.amount,
      receiptTotal: targetTx.receiptTotal ? -targetTx.receiptTotal : 0,
      received: targetTx.received ? -targetTx.received : 0,
      change: targetTx.change ? -targetTx.change : 0,
      staffName: dailyOpening?.staffName || '未指定',
      isVoid: true 
    };

    const updated = [...allTransactions, voidTransaction];
    localStorage.setItem('token_app_transactions', JSON.stringify(updated));
    setTransactions(updated);

    const config = settings.googleSheetsConfig;
    if (config?.webappUrl) {
      setIsSyncing(true);
      try {
        // 關鍵：將前端生成的 voidTxId 傳給後端，確保 ID 一致
        await googleSheetsService.voidTransaction(id, targetTx.date, reason, config.webappUrl, config.spreadsheetId, voidTxId);
        // 執行同步拉取，這時 cloudTxs[].id 會等於本地的 voidTxId，不再重複顯示
        await refreshData(true);
      } catch (e) { 
        console.error("Cloud void failed", e); 
      } finally { 
        setIsSyncing(false); 
      }
    }
  };

  const handleAddAdjustment = (tokens: number, reason: string) => {
    const adjTransaction: Transaction = {
      id: `ADJ-${Date.now()}`,
      time: new Date().toLocaleTimeString('zh-HK', { hour12: false }),
      date: today,
      type: 'ADJUST',
      item: reason,
      tokens: tokens,
      amount: 0,
      paymentMethod: 'N/A',
      staffName: dailyOpening?.staffName || '未指定',
      isVoid: false
    };
    storageService.saveTransaction(adjTransaction);
    setTransactions(storageService.getTransactions());
  };

  const handleSaveSettlement = (transaction: Transaction) => {
    const fullTx = { ...transaction, staffName: dailyOpening?.staffName || '未指定' };
    storageService.saveTransaction(fullTx);
    
    setIsDailyOpen(false);
    setDailyOpening(null);
    setTransactions(storageService.getTransactions());
    setView(AppView.STAFF);
  };

  const updateSettings = (newSettings: Settings) => {
    storageService.saveSettings(newSettings);
    setSettings(newSettings);
  };

  // 如果系統尚未就緒，顯示簡易載入畫面
  if (!isReady) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-orange-50">
        <div className="w-12 h-12 border-4 border-orange-500 border-t-transparent rounded-full animate-spin mb-4"></div>
        <p className="text-orange-600 font-black tracking-widest animate-pulse">系統初始化中...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-12 box-border">
      <Header currentView={view} onViewChange={setView} />
      <main className="max-w-4xl mx-auto p-4 md:p-6 lg:p-8 box-border">
        {isSyncing && (
          <div className="fixed top-20 right-4 z-[60] bg-white/80 backdrop-blur px-3 py-1 rounded-full border border-orange-100 shadow-sm animate-pulse flex items-center gap-2">
            <i className="fas fa-sync-alt fa-spin text-orange-500 text-[10px]"></i>
            <span className="text-[10px] font-black text-orange-600 uppercase tracking-widest">同步中...</span>
          </div>
        )}

        {/* 只有在未開盤且不是後端視圖時才顯示開盤彈窗 */}
        {(!isDailyOpen && view !== AppView.MANAGER) && (
          <DailyOpeningModal 
            onConfirm={handleOpening} 
            onSkipToManager={() => setView(AppView.MANAGER)}
          />
        )}

        {/* 開盤後或在後端視圖時才顯示主介面 */}
        {(isDailyOpen || view === AppView.MANAGER) && (
          <>
            {view === AppView.STAFF && (
              <StaffInterface settings={settings} onInitiateTransaction={handleInitiateTransaction} />
            )}
            {view === AppView.MANAGER && (
              <ManagerInterface 
                transactions={transactions} 
                settings={settings} 
                dailyOpening={dailyOpening}
                onUpdateSettings={updateSettings} 
                onAddAdjustment={handleAddAdjustment}
                onVoidTransaction={handleVoidTransaction}
                onSaveSettlement={handleSaveSettlement}
                onRefresh={() => refreshData(true)}
              />
            )}
          </>
        )}

        {pendingTransaction && (
          <ConfirmationDialog
            transaction={pendingTransaction}
            onCancel={() => setPendingTransaction(null)}
            onConfirm={handleConfirmTransaction}
            onPaymentMethodChange={(m) => setPendingTransaction({...pendingTransaction, paymentMethod: m})}
          />
        )}
      </main>
    </div>
  );
};

export default App;
