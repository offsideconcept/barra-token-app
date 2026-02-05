
import React, { useState, useRef } from 'react';
import { Transaction, Settings, DailyOpening } from '../types.ts';
import { MANAGER_PIN } from '../constants.ts';

interface ManagerInterfaceProps {
  transactions: Transaction[];
  settings: Settings;
  dailyOpening: DailyOpening | null;
  onUpdateSettings: (settings: Settings) => void;
  onAddAdjustment: (tokens: number, reason: string) => void;
  onVoidTransaction: (id: string, reason: string) => void;
  onSaveSettlement: (transaction: Transaction) => void;
  onRefresh: () => void;
}

const ManagerInterface: React.FC<ManagerInterfaceProps> = ({ 
  transactions, settings, dailyOpening, onUpdateSettings, onAddAdjustment, onVoidTransaction, onSaveSettlement, onRefresh
}) => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [pin, setPin] = useState('');
  
  // UI 狀態
  const [tempSettings, setTempSettings] = useState<Settings>(settings);
  const [showAdjPanel, setShowAdjPanel] = useState<'NONE' | 'ADD' | 'SUB'>('NONE');
  const [adjValue, setAdjValue] = useState('');
  const [adjReason, setAdjReason] = useState('');
  const [showSettlementModal, setShowSettlementModal] = useState(false);
  
  // 結算輸入狀態
  const [actualCash, setActualCash] = useState('');
  const [actualEpay, setActualEpay] = useState('');
  const [actualCredit, setActualCredit] = useState('');

  // 撤銷確認狀態
  const [voidingId, setVoidingId] = useState<string | null>(null);
  const [voidReason, setVoidReason] = useState('');

  // 區塊引用
  const dashboardRef = useRef<HTMLDivElement>(null);
  const settingsRef = useRef<HTMLDivElement>(null);
  const historyRef = useRef<HTMLDivElement>(null);

  const scrollTo = (ref: React.RefObject<HTMLDivElement>) => {
    ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const today = new Date().toISOString().split('T')[0];
  const getTs = (id: string) => parseInt(id.split('-')[1]) || 0;
  
  // 核心數據計算
  const todayTxs = transactions.filter(t => t.date === today);
  const criticalTxs = todayTxs
    .filter(t => t.type === 'OPEN' || t.type === 'SETTLE')
    .sort((a, b) => getTs(b.id) - getTs(a.id));
  
  const latestCritical = criticalTxs[0];
  const isCurrentlyOpen = latestCritical?.type === 'OPEN';

  const sessionTxs = (latestCritical && latestCritical.type === 'OPEN')
    ? todayTxs.filter(t => getTs(t.id) >= getTs(latestCritical.id))
    : [];

  const cashNet = sessionTxs.filter(t => t.paymentMethod === '現金').reduce((s, t) => s + (t.amount || 0), 0);
  const epayNet = sessionTxs.filter(t => t.paymentMethod === '電子支付').reduce((s, t) => s + (t.amount || 0), 0);
  const creditNet = sessionTxs.filter(t => t.paymentMethod === '信用卡').reduce((s, t) => s + (t.amount || 0), 0);
  const totalSales = cashNet + epayNet + creditNet;
  
  const currentPettyCash = isCurrentlyOpen ? latestCritical.amount : 0;
  const expectedCashTotal = currentPettyCash + cashNet;
  
  // 所有代幣變動都是帶符號的 (Sale/Redeem 是負數)，直接加總即可計算剩餘庫存
  const currentInventory = isCurrentlyOpen 
    ? sessionTxs.reduce((sum, t) => sum + (t.tokens || 0), 0)
    : 0;

  const totalInTransactions = sessionTxs.filter(t => t.type === 'IN' && !t.isVoid).length;
  const avgOrderValue = totalInTransactions > 0 ? totalSales / totalInTransactions : 0;
  const receiptsTotalSum = sessionTxs.reduce((s, t) => s + (t.receiptTotal || 0), 0);
  
  /**
   * 修正：代幣淨流出計算
   * 不應過濾掉 isVoid，因為 Void 交易本身就是「正數」的抵消項。
   * 加總所有 'IN' 類型的 tokens (Sale 是 -10, Void 是 +10)，結果 0 才是正確的淨流出。
   */
  const netTokensOut = Math.abs(sessionTxs.filter(t => t.type === 'IN').reduce((s, t) => s + (t.tokens || 0), 0));

  // 結算差異計算
  const varCash = (parseFloat(actualCash) || 0) - expectedCashTotal;
  const varEpay = (parseFloat(actualEpay) || 0) - epayNet;
  const varCredit = (parseFloat(actualCredit) || 0) - creditNet;
  const totalVariance = varCash + varEpay + varCredit;

  const handleAuth = () => {
    if (pin === MANAGER_PIN) setIsAuthenticated(true);
    else { alert('授權密碼錯誤'); setPin(''); }
  };

  const submitAdjustment = () => {
    const val = parseInt(adjValue);
    if (isNaN(val) || val <= 0) return;
    onAddAdjustment(showAdjPanel === 'ADD' ? val : -val, adjReason || (showAdjPanel === 'ADD' ? '手動加帳' : '手動扣帳'));
    setShowAdjPanel('NONE'); setAdjValue(''); setAdjReason('');
  };

  const confirmVoid = () => {
    if (!voidingId || !voidReason.trim()) {
      alert('請輸入撤銷原因');
      return;
    }
    onVoidTransaction(voidingId, voidReason);
    setVoidingId(null);
    setVoidReason('');
  };

  const confirmSettlement = () => {
    const settlementTx: Transaction = {
      id: `SETTLE-${Date.now()}`,
      time: new Date().toLocaleTimeString('zh-HK', { hour12: false }),
      date: today,
      type: 'SETTLE',
      item: `日結作業 (${dailyOpening?.staffName})`,
      tokens: 0,
      amount: 0, 
      paymentMethod: 'N/A',
      isVoid: false,
      settlementData: {
        systemCash: expectedCashTotal,
        actualCash: parseFloat(actualCash) || 0,
        systemEpay: epayNet,
        actualEpay: parseFloat(actualEpay) || 0,
        systemCredit: creditNet,
        actualCredit: parseFloat(actualCredit) || 0,
        tokensRemaining: currentInventory,
        variance: totalVariance
      }
    };
    onSaveSettlement(settlementTx);
    setShowSettlementModal(false);
  };

  if (!isAuthenticated) {
    return (
      <div className="flex flex-col items-center justify-center py-20 px-4">
        <div className="app-card shadow-2xl p-10 text-center border-4 border-pink-50">
          <h2 className="text-2xl font-black mb-8 text-gray-800">管理授權登入</h2>
          <input type="password" value={pin} onChange={(e) => setPin(e.target.value)} className="w-full text-center text-4xl font-black mb-6 border-2 border-pink-100 rounded-2xl p-4" placeholder="••••" maxLength={4} />
          <button onClick={handleAuth} className="w-full bg-pink-500 hover:bg-pink-600 text-white font-black py-4 rounded-2xl shadow-lg transition-all">進入管理系統</button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-40 max-w-[800px] mx-auto animate-in fade-in duration-500">
      
      {/* 快速導覽吸附列 */}
      <div className="sticky top-20 z-40 px-2">
        <div className="flex bg-white/90 backdrop-blur-xl p-1.5 rounded-full border border-orange-100 shadow-xl overflow-x-auto no-scrollbar">
          <button onClick={() => scrollTo(dashboardRef)} className="flex-1 whitespace-nowrap px-4 py-2.5 rounded-full font-black text-[11px] text-orange-600 hover:bg-orange-50 transition-all">營運數據</button>
          <button onClick={() => scrollTo(historyRef)} className="flex-1 whitespace-nowrap px-4 py-2.5 rounded-full font-black text-[11px] text-orange-600 hover:bg-orange-50 transition-all">交易流水</button>
          <button onClick={() => scrollTo(settingsRef)} className="flex-1 whitespace-nowrap px-4 py-2.5 rounded-full font-black text-[11px] text-orange-600 hover:bg-orange-50 transition-all">系統設定</button>
          <button onClick={onRefresh} className="px-4 py-2 rounded-full text-orange-400"><i className="fas fa-sync-alt"></i></button>
        </div>
      </div>

      {/* 頂部核心卡片區 */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4 px-2">
        <div className="bg-[#1a1c23] rounded-[2.5rem] p-8 text-white shadow-2xl flex flex-col justify-between border-b-8 border-orange-500/20 min-h-[260px]">
          <div>
            <div className="flex items-center gap-3 mb-6">
              <i className="fas fa-cash-register text-orange-500"></i>
              <h3 className="text-lg font-black text-orange-100">錢箱預計金額</h3>
            </div>
            <div className="space-y-3 px-1">
              <div className="flex justify-between items-center text-sm">
                <span className="text-gray-400 font-bold">初始備用金</span>
                <span className="font-black tabular-nums">$ {currentPettyCash.toFixed(1)}</span>
              </div>
              <div className="flex justify-between items-center text-sm">
                <span className="text-green-400 font-bold">今日現金(淨)</span>
                <span className="font-black text-green-400 tabular-nums">+ $ {cashNet.toFixed(1)}</span>
              </div>
            </div>
          </div>
          <div className="text-right border-t border-white/5 pt-4">
            <p className="text-[9px] font-black text-gray-500 tracking-[0.2em] mb-1">EXPECTED TOTAL</p>
            <p className="text-5xl font-black text-orange-400 tabular-nums tracking-tighter">${expectedCashTotal.toFixed(1)}</p>
          </div>
        </div>

        <div className="bg-gradient-to-br from-pink-500 to-rose-400 rounded-[2.5rem] p-8 text-white shadow-2xl flex flex-col justify-between border-b-8 border-rose-700/20 min-h-[260px]">
          <div className="flex items-center gap-3">
            <i className="fas fa-coins text-white/50"></i>
            <h3 className="text-lg font-black">剩餘代幣庫存</h3>
          </div>
          <div className="flex-1 flex items-center justify-center">
             <div className="flex items-baseline gap-2">
                <span className="text-7xl font-black tracking-tighter drop-shadow-xl">{currentInventory}</span>
                <span className="text-xs font-black opacity-60">PCS</span>
             </div>
          </div>
          <div className="grid grid-cols-2 gap-3 mt-4">
            <button disabled={!isCurrentlyOpen} onClick={() => setShowAdjPanel('ADD')} className="bg-white/20 hover:bg-white/30 text-white font-black py-3 rounded-2xl transition-all disabled:opacity-30">+ 加帳</button>
            <button disabled={!isCurrentlyOpen} onClick={() => setShowAdjPanel('SUB')} className="bg-white/10 hover:bg-white/20 text-white font-black py-3 rounded-2xl transition-all disabled:opacity-30">- 扣帳</button>
          </div>
        </div>
      </section>

      {/* 數據統計 Dashboard */}
      <section ref={dashboardRef} className="px-2 scroll-mt-32">
        <div className="bg-white rounded-[2.5rem] shadow-xl p-8 border-2 border-orange-50 space-y-6">
          <div className="flex justify-between items-center mb-2">
            <h2 className="text-xl font-black text-gray-800 flex items-center gap-3">
              <i className="fas fa-chart-pie text-orange-500"></i> 營運統計 Dashboard
            </h2>
            <button onClick={onRefresh} className="text-[10px] font-black text-orange-400 border border-orange-100 px-3 py-1.5 rounded-full bg-orange-50/30">重新整理</button>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="bg-green-50/50 p-6 rounded-[1.5rem] border border-green-100 text-center">
              <span className="text-[10px] font-black text-green-500 block mb-1">現金淨計</span>
              <span className="text-3xl font-black text-gray-700">${cashNet.toFixed(0)}</span>
            </div>
            <div className="bg-blue-50/50 p-6 rounded-[1.5rem] border border-blue-100 text-center">
              <span className="text-[10px] font-black text-blue-500 block mb-1">電子支付</span>
              <span className="text-3xl font-black text-gray-700">${epayNet.toFixed(0)}</span>
            </div>
            <div className="bg-purple-50/50 p-6 rounded-[1.5rem] border border-purple-100 text-center">
              <span className="text-[10px] font-black text-purple-500 block mb-1">信用卡</span>
              <span className="text-3xl font-black text-gray-700">${creditNet.toFixed(0)}</span>
            </div>
          </div>

          <div className="bg-gradient-to-br from-green-100 to-green-50/30 rounded-[2.5rem] p-12 text-center border-2 border-green-100 shadow-inner">
             <p className="text-[11px] font-black text-green-700 tracking-[0.3em] mb-3 opacity-60">今日交易總額 (MOP)</p>
             <p className="text-[80px] font-black text-gray-700 tabular-nums tracking-tighter leading-none">${totalSales.toFixed(1)}</p>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="bg-gray-50 p-6 rounded-[1.5rem] border border-gray-100 text-center">
              <span className="text-[10px] font-black text-gray-400 block mb-1">總筆數</span>
              <span className="text-3xl font-black text-gray-700">{totalInTransactions}</span>
            </div>
            <div className="bg-pink-50 p-6 rounded-[1.5rem] border border-pink-100 text-center">
              <span className="text-[10px] font-black text-pink-400 block mb-1">平均客單</span>
              <span className="text-3xl font-black text-gray-700">${avgOrderValue.toFixed(0)}</span>
            </div>
            <div className="bg-orange-50 p-6 rounded-[1.5rem] border border-orange-100 text-center">
              <span className="text-[10px] font-black text-orange-400 block mb-1">銷售總額</span>
              <span className="text-3xl font-black text-gray-700">${totalSales.toFixed(0)}</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="bg-pink-50/30 p-8 rounded-[2rem] border border-pink-50 text-center">
              <span className="text-[11px] font-black text-pink-500 block mb-2 uppercase tracking-widest opacity-70">收據換領累計總額</span>
              <span className="text-4xl font-black text-pink-600">${receiptsTotalSum.toFixed(0)}</span>
            </div>
            <div className="bg-green-50/30 p-8 rounded-[2rem] border border-green-50 text-center">
              <span className="text-[11px] font-black text-green-500 block mb-2 uppercase tracking-widest opacity-70">代幣淨流出</span>
              <div className="flex items-baseline justify-center gap-2">
                <span className="text-4xl font-black text-green-600">{netTokensOut}</span>
                <span className="text-[11px] font-black text-green-400">PCS</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 今日交易流水 */}
      <section ref={historyRef} className="px-2 scroll-mt-32">
        <div className="bg-white rounded-[2.5rem] shadow-xl border-2 border-orange-50 overflow-hidden">
          <div className="p-8 border-b border-gray-50 flex items-center gap-3">
            <i className="fas fa-list-ul text-orange-500"></i>
            <h2 className="text-xl font-black text-gray-800">今日交易流水</h2>
          </div>
          <div className="overflow-x-auto scroll-y-container custom-scrollbar min-h-[400px]">
            <table className="fixed-table w-full">
              <thead className="bg-gray-50/50 sticky top-0 z-10">
                <tr>
                  <th className="w-14">時間</th>
                  <th>項目</th>
                  <th className="w-16 text-center">支付</th>
                  <th className="text-center w-16">代幣</th>
                  <th className="text-right w-20">金額</th>
                  <th className="text-center w-14">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {transactions.filter(t => t.date === today).sort((a,b) => getTs(b.id) - getTs(a.id)).map(tx => (
                  <tr key={tx.id} className={`${tx.isVoid ? 'voided-row text-rose-500' : ''}`}>
                    <td className="text-center opacity-40 text-[9px] tabular-nums">{tx.time.substring(0, 5)}</td>
                    <td className="font-black text-[10px]">{tx.item}</td>
                    <td className="text-center">
                      <span className="text-[8px] font-black bg-gray-100 text-gray-400 px-2 py-0.5 rounded">{tx.paymentMethod === 'N/A' ? 'N/' : tx.paymentMethod.substring(0, 2)}</span>
                    </td>
                    <td className={`text-center font-black ${tx.tokens < 0 ? 'text-rose-500' : tx.tokens > 0 ? 'text-green-500' : 'text-gray-300'}`}>
                      {tx.tokens > 0 ? `+${tx.tokens}` : tx.tokens}
                    </td>
                    <td className="text-right font-black tabular-nums">$ {tx.amount.toFixed(0)}</td>
                    <td className="text-center">
                      {!tx.isVoid && tx.type === 'IN' && (
                        <button onClick={() => setVoidingId(tx.id)} className="text-gray-300 hover:text-rose-500"><i className="fas fa-trash-alt"></i></button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 系統參數設定 */}
      <section ref={settingsRef} className="px-2 scroll-mt-32">
        <div className="bg-white rounded-[2.5rem] shadow-xl p-8 border-2 border-pink-50 space-y-8">
          <h2 className="text-xl font-black text-pink-600 flex items-center gap-3">
            <i className="fas fa-cog text-pink-400"></i> 系統參數設定
          </h2>
          
          <div className="space-y-3">
            <label className="text-[11px] font-black text-pink-500 uppercase tracking-widest ml-1">零售代幣單價 (單位價格)</label>
            <div className="relative">
              <span className="input-icon-wrapper text-pink-300 font-black text-xl">$</span>
              <input 
                type="number" 
                value={tempSettings.retailPrice} 
                onChange={(e) => setTempSettings({...tempSettings, retailPrice: parseInt(e.target.value) || 0})} 
                className="w-full !border-pink-50 !rounded-[1.5rem] py-5 px-12 has-icon font-black text-2xl text-gray-700" 
              />
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex justify-between items-center px-1">
              <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">現金購買價格映射表</label>
              <button onClick={() => setTempSettings({...tempSettings, purchaseOptions: [...tempSettings.purchaseOptions, { amount: 0, tokens: 0 }]})} className="bg-pink-50 text-pink-600 px-4 py-2 rounded-full font-black text-[10px]">+ 新增選項</button>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {tempSettings.purchaseOptions.map((opt, idx) => (
                <div key={idx} className="flex gap-2 items-center">
                  <div className="relative flex-1">
                    <span className="input-icon-wrapper text-pink-200 text-sm">$</span>
                    <input 
                      type="number" 
                      value={opt.amount} 
                      onChange={(e) => { const n = [...tempSettings.purchaseOptions]; n[idx].amount = parseInt(e.target.value) || 0; setTempSettings({...tempSettings, purchaseOptions: n}); }} 
                      className="w-full !py-3 !px-10 has-icon font-black text-gray-600" 
                    />
                  </div>
                  <div className="relative flex-1">
                    <span className="input-icon-wrapper text-pink-200 text-sm"><i className="fas fa-coins"></i></span>
                    <input 
                      type="number" 
                      value={opt.tokens} 
                      onChange={(e) => { const n = [...tempSettings.purchaseOptions]; n[idx].tokens = parseInt(e.target.value) || 0; setTempSettings({...tempSettings, purchaseOptions: n}); }} 
                      className="w-full !py-3 !px-10 has-icon font-black text-gray-600" 
                    />
                  </div>
                  <button onClick={() => { const n = [...tempSettings.purchaseOptions]; n.splice(idx, 1); setTempSettings({...tempSettings, purchaseOptions: n}); }} className="w-10 h-10 text-rose-200"><i className="fas fa-trash-alt"></i></button>
                </div>
              ))}
            </div>
          </div>

          <button onClick={() => onUpdateSettings(tempSettings)} className="w-full bg-[#1a1c23] text-white font-black py-6 rounded-2xl shadow-xl hover:bg-black transition-all text-lg">
            儲存並更新所有設定
          </button>
        </div>
      </section>

      {/* 底部全寬結算按鈕 */}
      {isCurrentlyOpen && (
        <div className="px-2">
          <button onClick={() => setShowSettlementModal(true)} className="w-full bg-green-500 hover:bg-green-600 text-white font-black py-6 rounded-3xl text-2xl shadow-xl shadow-green-100 flex items-center justify-center gap-4 transition-all active:scale-[0.98]">
            <i className="fas fa-file-invoice-dollar"></i> 執行每日結算 (Daily Settlement)
          </button>
        </div>
      )}

      {/* 加減庫存 Modal */}
      {showAdjPanel !== 'NONE' && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="bg-white rounded-[2.5rem] shadow-2xl w-full max-sm overflow-hidden border-4 border-pink-50">
            <div className={`p-6 text-white text-center ${showAdjPanel === 'ADD' ? 'bg-emerald-500' : 'bg-rose-500'}`}><h3 className="text-xl font-black">{showAdjPanel === 'ADD' ? '手動加帳' : '手動扣帳'}</h3></div>
            <div className="p-8 space-y-4">
              <input type="number" value={adjValue} onChange={(e) => setAdjValue(e.target.value)} className="w-full text-4xl font-black text-center py-4 rounded-2xl" placeholder="0" />
              <input type="text" value={adjReason} onChange={(e) => setAdjReason(e.target.value)} className="w-full font-bold text-center py-4 rounded-2xl" placeholder="調整原因" />
              <div className="flex gap-3 pt-4"><button onClick={() => setShowAdjPanel('NONE')} className="flex-1 bg-gray-100 text-gray-400 font-black py-4 rounded-2xl">取消</button><button onClick={submitAdjustment} className={`flex-1 text-white font-black py-4 rounded-2xl ${showAdjPanel === 'ADD' ? 'bg-emerald-500' : 'bg-rose-500'}`}>確認執行</button></div>
            </div>
          </div>
        </div>
      )}

      {/* 撤銷核准 Modal */}
      {voidingId && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="bg-white rounded-[2.5rem] shadow-2xl w-full max-sm overflow-hidden border-4 border-rose-50">
            <div className="p-6 bg-rose-500 text-white text-center">
              <h3 className="text-xl font-black">確認撤銷交易？</h3>
              <p className="text-[10px] font-bold opacity-80 mt-1 uppercase tracking-widest">Transaction Deletion</p>
            </div>
            <div className="p-8 space-y-4">
              <input type="text" autoFocus value={voidReason} onChange={(e) => setVoidReason(e.target.value)} className="w-full font-bold text-center py-5 rounded-2xl text-rose-600 border-rose-100" placeholder="請輸入撤銷原因" />
              <div className="flex gap-3 pt-4"><button onClick={() => {setVoidingId(null); setVoidReason('');}} className="flex-1 bg-gray-100 text-gray-400 font-black py-4 rounded-2xl">取消</button><button onClick={confirmVoid} disabled={!voidReason.trim()} className={`flex-1 bg-rose-500 text-white font-black py-4 rounded-2xl shadow-xl transition-all ${!voidReason.trim() ? 'opacity-30' : ''}`}>確認撤銷</button></div>
            </div>
          </div>
        </div>
      )}

      {/* 結算作業 Modal */}
      {showSettlementModal && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="bg-white rounded-[2rem] shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col border-4 border-green-50 animate-in zoom-in duration-200">
            <div className="bg-[#4aa072] p-8 text-white relative">
              <h2 className="text-3xl font-black tracking-tight">每日結算作業</h2>
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] opacity-80 mt-1">END-OF-DAY SETTLEMENT</p>
              <button onClick={() => setShowSettlementModal(false)} className="absolute top-8 right-8 text-white/50 hover:text-white transition-all">
                <i className="fas fa-times text-2xl"></i>
              </button>
            </div>

            <div className="p-8 space-y-8 bg-white overflow-y-auto max-h-[70vh]">
              <div className="grid grid-cols-2 gap-8">
                <div className="space-y-6">
                  <h3 className="text-sm font-black text-gray-400 uppercase tracking-widest border-b border-gray-100 pb-2">系統預期</h3>
                  <div className="space-y-4">
                    {[
                      { label: '現金淨計', val: expectedCashTotal },
                      { label: '電子支付', val: epayNet },
                      { label: '信用卡', val: creditNet }
                    ].map((item, i) => (
                      <div key={i} className="bg-gray-50/50 p-6 rounded-2xl border border-gray-100 shadow-sm">
                        <span className="text-[10px] font-black text-gray-400 block mb-1">{item.label}</span>
                        <span className="text-3xl font-black text-gray-700 tracking-tight">$ {item.val.toFixed(1)}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-6">
                  <h3 className="text-sm font-black text-gray-400 uppercase tracking-widest border-b border-gray-100 pb-2">實際輸入</h3>
                  <div className="space-y-4">
                    {[
                      { label: '實收現金', val: actualCash, set: setActualCash },
                      { label: '實收電子支付', val: actualEpay, set: setActualEpay },
                      { label: '實收信用卡', val: actualCredit, set: setActualCredit }
                    ].map((item, i) => (
                      <div key={i} className="bg-white p-2 rounded-2xl border-2 border-green-100 shadow-sm focus-within:border-green-400 transition-all">
                        <span className="text-[10px] font-black text-green-600 block mb-1 ml-4 mt-2">{item.label}</span>
                        <div className="relative">
                          <span className="input-icon-wrapper text-green-300 font-black text-xl">$</span>
                          <input 
                            type="number" 
                            value={item.val} 
                            onChange={(e) => item.set(e.target.value)} 
                            placeholder="0.0" 
                            className="w-full !border-pink-50/50 !rounded-xl py-3 px-10 has-icon font-black text-2xl text-gray-500 placeholder:opacity-30" 
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="bg-[#1a1c23] rounded-[2.5rem] p-8 text-white shadow-2xl space-y-6">
                <h3 className="text-sm font-black text-gray-400 uppercase tracking-widest flex items-center gap-2">
                  結算差異 <span className="opacity-50">ANALYSIS / VARIANCE</span>
                </h3>
                <div className="grid grid-cols-3 gap-4 border-b border-white/5 pb-8">
                  <div className="text-center">
                    <span className="text-[9px] font-black text-gray-500 block mb-2 uppercase tracking-widest">現金差異</span>
                    <span className={`text-2xl font-black tabular-nums ${varCash < 0 ? 'text-rose-400' : 'text-gray-400'}`}>{varCash.toFixed(1)}</span>
                  </div>
                  <div className="text-center">
                    <span className="text-[9px] font-black text-gray-500 block mb-2 uppercase tracking-widest">電子差異</span>
                    <span className={`text-2xl font-black tabular-nums ${varEpay < 0 ? 'text-rose-400' : 'text-gray-400'}`}>{varEpay.toFixed(1)}</span>
                  </div>
                  <div className="text-center">
                    <span className="text-[9px] font-black text-gray-500 block mb-2 uppercase tracking-widest">信用差異</span>
                    <span className={`text-2xl font-black tabular-nums ${varCredit < 0 ? 'text-rose-400' : 'text-gray-400'}`}>{varCredit.toFixed(1)}</span>
                  </div>
                </div>
                <div className="flex justify-between items-end">
                   <p className="text-[11px] font-black text-green-400 uppercase tracking-widest">總計差異 (VARIANCE TOTAL)</p>
                   <p className={`text-5xl font-black tabular-nums tracking-tighter ${totalVariance < 0 ? 'text-rose-400' : 'text-green-400'}`}>
                      MOP {totalVariance.toFixed(1)}
                   </p>
                </div>
              </div>
            </div>

            <div className="p-8 bg-gray-50 border-t border-gray-100 flex gap-4">
              <button onClick={() => setShowSettlementModal(false)} className="flex-1 bg-white border-2 border-gray-200 text-gray-400 font-black py-5 rounded-2xl text-lg hover:bg-gray-100 transition-all">取消</button>
              <button onClick={confirmSettlement} className="flex-[1.5] bg-[#4aa072] text-white font-black py-5 rounded-2xl shadow-xl text-lg hover:bg-[#3d855e] transition-all flex items-center justify-center gap-3 active:scale-95">
                <i className="fas fa-cloud-upload-alt"></i> 確認結算並同步
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ManagerInterface;
