
import React, { useState, useEffect, useRef } from 'react';
import { Settings, Transaction } from '../types';

interface StaffInterfaceProps {
  settings: Settings;
  onInitiateTransaction: (transaction: Partial<Transaction>) => void;
}

const StaffInterface: React.FC<StaffInterfaceProps> = ({ settings, onInitiateTransaction }) => {
  const [receiptInput, setReceiptInput] = useState<string>('');
  const [accumulatedReceipts, setAccumulatedReceipts] = useState<number[]>([]);
  const [calculatedTokens, setCalculatedTokens] = useState<number>(0);
  
  // 零售代幣相關狀態
  const [isRetailModalOpen, setIsRetailModalOpen] = useState<boolean>(false);
  const [retailQuantity, setRetailQuantity] = useState<number>(1);

  // 自定義金額購買狀態
  const [customAmount, setCustomAmount] = useState<string>('');
  const [calculatedCustomTokens, setCalculatedCustomTokens] = useState<number>(0);
  const [actualPayable, setActualPayable] = useState<number>(0);
  const [calculationBreakdown, setCalculationBreakdown] = useState<string>('請輸入金額以計算代幣');
  const [showKeypad, setShowKeypad] = useState<boolean>(false);
  
  const keypadRef = useRef<HTMLDivElement>(null);
  const totalReceiptAmount = accumulatedReceipts.reduce((sum, val) => sum + val, 0);

  // 點擊外部自動隱藏鍵盤邏輯
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (keypadRef.current && !keypadRef.current.contains(event.target as Node)) {
        setShowKeypad(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // 收據換領計算
  useEffect(() => {
    if (totalReceiptAmount > 0) {
      setCalculatedTokens(Math.floor(totalReceiptAmount / settings.redemptionRatio));
    } else {
      setCalculatedTokens(0);
    }
  }, [totalReceiptAmount, settings.redemptionRatio]);

  // 自定義金額代幣換算邏輯
  useEffect(() => {
    const amount = parseFloat(customAmount);
    if (!isNaN(amount) && amount > 0) {
      const sortedOptions = [...settings.purchaseOptions].sort((a, b) => b.amount - a.amount);
      const bestTier = sortedOptions.find(opt => opt.amount <= amount);
      const unitPrice = settings.retailPrice || 10;

      if (bestTier) {
        const remainingAmount = amount - bestTier.amount;
        const extraTokens = Math.floor(remainingAmount / unitPrice);
        const totalTokens = bestTier.tokens + extraTokens;
        const reCalculatedAmount = bestTier.amount + (extraTokens * unitPrice);
        
        setCalculatedCustomTokens(totalTokens);
        setActualPayable(reCalculatedAmount);
        
        if (extraTokens > 0) {
          setCalculationBreakdown(`套用 $${bestTier.amount} 組合 (${bestTier.tokens}枚) + ${extraTokens} 枚零售 ($${extraTokens * unitPrice})`);
        } else {
          setCalculationBreakdown(`完全匹配 $${bestTier.amount} 組合優惠 (${bestTier.tokens}枚)`);
        }
      } else {
        const extraTokens = Math.floor(amount / unitPrice);
        const reCalculatedAmount = extraTokens * unitPrice;
        
        setCalculatedCustomTokens(extraTokens);
        setActualPayable(reCalculatedAmount);
        setCalculationBreakdown(`依零售單價 $${unitPrice}/枚計算 (${extraTokens}枚)`);
      }
    } else {
      setCalculatedCustomTokens(0);
      setActualPayable(0);
      setCalculationBreakdown('請輸入金額以計算代幣');
    }
  }, [customAmount, settings.retailPrice, settings.purchaseOptions]);

  const handleKeypadPress = (target: 'custom' | 'receipt', key: string) => {
    const setter = target === 'custom' ? setCustomAmount : setReceiptInput;
    const value = target === 'custom' ? customAmount : receiptInput;

    if (key === 'clear') {
      setter('');
    } else if (key === 'backspace') {
      setter(prev => prev.slice(0, -1));
    } else {
      if (value.length >= 8) return;
      if (value === '' && key === '0') return;
      setter(prev => prev + key);
    }
  };

  const handlePurchase = (amount: number, tokens: number, itemName?: string) => {
    onInitiateTransaction({
      item: itemName || `現金購買 $${amount}`,
      amount: amount,
      tokens: -tokens, // 修改：賣出代幣應為負數 (流出庫存)
      paymentMethod: undefined,
      type: 'IN'
    });
  };

  const handleCustomPurchase = () => {
    if (calculatedCustomTokens <= 0) return;
    handlePurchase(actualPayable, calculatedCustomTokens, `自定義購買 $${actualPayable}`);
    setCustomAmount('');
    setShowKeypad(false);
  };

  const addReceipt = () => {
    const val = parseFloat(receiptInput);
    if (!isNaN(val) && val > 0) {
      setAccumulatedReceipts([...accumulatedReceipts, val]);
      setReceiptInput('');
    }
  };

  const clearReceipts = () => {
    setAccumulatedReceipts([]);
    setReceiptInput('');
  };

  const handleRedemption = () => {
    if (calculatedTokens <= 0) return;
    onInitiateTransaction({
      item: `消費換領`,
      amount: 0,
      receiptTotal: totalReceiptAmount,
      tokens: -calculatedTokens, // 修改：換領代幣應為負數 (流出庫存)
      paymentMethod: 'N/A',
      type: 'IN'
    });
    clearReceipts();
  };

  const confirmRetailPurchase = () => {
    const unitPrice = settings.retailPrice || 10;
    handlePurchase(retailQuantity * unitPrice, retailQuantity, `零售代幣 x ${retailQuantity}`);
    setIsRetailModalOpen(false);
    setRetailQuantity(1);
  };

  // 鍵盤按鈕組件 - 統一風格
  const KeypadButton = ({ label, action, colorClass, className = "" }: { label: React.ReactNode; action: () => void; colorClass: string; className?: string; key?: React.Key }) => (
    <button
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); action(); }}
      className={`h-10 rounded-xl font-black text-lg transition-all active:scale-95 flex items-center justify-center shadow-sm border-2 ${className || `bg-white border-${colorClass}-50 text-${colorClass}-600 active:bg-${colorClass}-50 active:border-${colorClass}-200`}`}
    >
      {label}
    </button>
  );

  return (
    <div className="space-y-8 pb-24 animate-in fade-in slide-in-from-bottom-4 duration-500 w-full px-2 sm:px-0 box-border overflow-x-hidden">
      
      {/* 1. 快捷現金購買 */}
      <section className="app-card rounded-[2rem] shadow-xl p-6 border-2 border-orange-100 bg-white">
        <h2 className="text-xl font-black mb-6 flex items-center text-orange-600">
          <i className="fas fa-bolt mr-3"></i>快捷現金購買
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <button
            onClick={() => setIsRetailModalOpen(true)}
            className="h-24 sm:h-28 flex flex-col items-center justify-center bg-gradient-to-br from-pink-50 to-white border-2 border-pink-100 active:border-pink-500 rounded-2xl transition-all active:scale-95 shadow-sm hover:shadow-md px-2"
          >
            <div className="text-[26px] font-black text-pink-600 leading-none">零售代幣</div>
            <div className="text-sm font-bold text-pink-400 mt-2">${settings.retailPrice || 10} / 枚</div>
          </button>

          {settings.purchaseOptions.map((opt) => (
            <button
              key={`${opt.amount}-${opt.tokens}`}
              onClick={() => handlePurchase(opt.amount, opt.tokens)}
              className="h-24 sm:h-28 flex flex-col items-center justify-center bg-gradient-to-br from-orange-50 to-white border-2 border-orange-100 active:border-orange-500 rounded-2xl transition-all active:scale-95 shadow-sm hover:shadow-md px-2"
            >
              <div className="text-[26px] font-black text-orange-600 leading-none">MOP {opt.amount}</div>
              <div className="text-sm font-bold text-orange-400 mt-2">{opt.tokens} 枚代幣</div>
            </button>
          ))}
        </div>
      </section>

      {/* 2. 自定義現金購買 */}
      <section ref={keypadRef} className="app-card rounded-[2rem] shadow-xl p-6 border-2 border-orange-100 bg-white transition-all duration-300">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xl font-black flex items-center text-orange-600">
            <i className="fas fa-keyboard mr-3"></i>自定義現金購買
          </h2>
          {actualPayable > 0 && (
            <div className="bg-orange-500 text-white px-3 py-1 rounded-full text-[10px] font-black animate-pulse">
              核算應付：${actualPayable}
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="flex gap-4 items-center">
            <div className="relative flex-1" onClick={() => setShowKeypad(true)}>
              <span className="input-icon-wrapper text-orange-400 font-black text-xl">$</span>
              <input
                type="text"
                readOnly
                value={customAmount}
                placeholder="請輸入購買金額 (MOP)"
                className={`w-full font-black text-orange-600 text-2xl sm:text-4xl py-5 sm:py-6 has-icon transition-all cursor-pointer bg-orange-50/10 focus:outline-none !border-[1.5px] !border-orange-200 ${showKeypad ? 'ring-2 ring-orange-50' : ''}`}
              />
            </div>
            <div className="flex flex-col items-center justify-center bg-orange-50 px-4 sm:px-6 py-4 rounded-2xl border-2 border-orange-100 min-w-[100px] sm:min-w-[130px] shadow-inner">
              <span className="text-3xl sm:text-4xl font-black text-orange-600 tabular-nums leading-none mb-1 animate-in zoom-in duration-200">
                {calculatedCustomTokens}
              </span>
              <span className="text-[10px] font-black text-orange-300 uppercase tracking-widest">Tokens</span>
            </div>
          </div>

          {showKeypad && (
            <div className="grid grid-cols-3 gap-1.5 bg-gray-50/50 p-2 sm:p-3 rounded-2xl border-2 border-orange-50 animate-in fade-in slide-in-from-top-2 duration-300">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(num => (
                <KeypadButton key={num} label={num.toString()} action={() => handleKeypadPress('custom', num.toString())} colorClass="orange" />
              ))}
              <KeypadButton label="清除" action={() => handleKeypadPress('custom', 'clear')} colorClass="orange" className="bg-pink-50 border-pink-100 text-pink-500 active:bg-pink-100" />
              <KeypadButton label="0" action={() => handleKeypadPress('custom', '0')} colorClass="orange" />
              <KeypadButton label={<i className="fas fa-backspace"></i>} action={() => handleKeypadPress('custom', 'backspace')} colorClass="orange" className="bg-orange-100 border-orange-200 text-orange-600 active:bg-orange-200" />
            </div>
          )}
          
          <button
            onClick={handleCustomPurchase}
            disabled={calculatedCustomTokens <= 0}
            className={`w-full font-black py-5 sm:py-6 rounded-[1.25rem] text-lg sm:text-xl shadow-xl transition-all active:scale-95 flex items-center justify-center space-x-3 ${
              calculatedCustomTokens > 0 
              ? 'bg-gradient-to-r from-orange-600 to-orange-500 text-white shadow-orange-100' 
              : 'bg-gray-100 text-gray-300 cursor-not-allowed shadow-none'
            }`}
          >
            <i className="fas fa-shopping-cart"></i>
            <span>確認寫入交易</span>
          </button>

          <div className="bg-orange-50/50 p-3 sm:p-4 rounded-2xl border border-dashed border-orange-100">
             <div className="flex flex-col items-center gap-1">
               <p className="text-center text-orange-600 text-[11px] font-black uppercase tracking-widest flex items-center justify-center">
                 <i className="fas fa-info-circle mr-2 opacity-50"></i>
                 {calculationBreakdown}
               </p>
             </div>
          </div>
        </div>
      </section>

      {/* 3. 消費收據換領 */}
      <section className="app-card rounded-[2rem] shadow-xl p-6 border-2 border-pink-100 bg-white">
        <h2 className="text-xl font-black mb-6 flex items-center text-pink-600">
          <i className="fas fa-receipt mr-3"></i>消費收據換領
        </h2>
        
        <div className="flex flex-col md:flex-row gap-6">
          <div className="flex-[0.6] space-y-4">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <span className="input-icon-wrapper text-pink-300 font-bold">$</span>
                <input
                  type="text"
                  readOnly
                  value={receiptInput}
                  placeholder="0.00"
                  className="w-full font-black text-pink-600 text-2xl py-4 has-icon bg-pink-50/10 !border-[1.5px] !border-pink-200 focus:outline-none"
                />
              </div>
              <button
                onClick={addReceipt}
                className="bg-pink-500 hover:bg-pink-600 text-white px-6 rounded-2xl shadow-lg active:scale-95 transition-all font-black text-sm whitespace-nowrap"
              >
                加入單據
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1.5 bg-gray-50/50 p-2 rounded-2xl border-2 border-pink-50">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(num => (
                <KeypadButton key={num} label={num.toString()} action={() => handleKeypadPress('receipt', num.toString())} colorClass="pink" />
              ))}
              <KeypadButton label="清除" action={() => handleKeypadPress('receipt', 'clear')} colorClass="pink" className="bg-pink-50 border-pink-100 text-pink-500 active:bg-pink-100" />
              <KeypadButton label="0" action={() => handleKeypadPress('receipt', '0')} colorClass="pink" />
              <KeypadButton label={<i className="fas fa-backspace"></i>} action={() => handleKeypadPress('receipt', 'backspace')} colorClass="pink" className="bg-pink-100 border-pink-200 text-pink-600 active:bg-pink-200" />
            </div>
          </div>

          <div className="flex-[0.4] bg-pink-50/20 rounded-2xl border-2 border-pink-50 p-4 flex flex-col h-[280px]">
            <div className="flex justify-between items-center border-b border-pink-100 pb-2 mb-3 shrink-0">
              <span className="text-[10px] font-black text-pink-600 uppercase tracking-widest">已加入 ({accumulatedReceipts.length})</span>
              <button onClick={clearReceipts} className="text-[10px] font-black text-rose-400 hover:text-rose-600 uppercase tracking-widest">清除</button>
            </div>
            <div className="flex-1 overflow-y-auto custom-scrollbar flex flex-wrap content-start gap-2">
              {accumulatedReceipts.length === 0 ? (
                <div className="w-full h-full flex flex-col items-center justify-center text-gray-300 opacity-50">
                  <i className="fas fa-receipt text-3xl mb-2"></i>
                  <span className="text-[10px] font-bold">待加入單據</span>
                </div>
              ) : (
                accumulatedReceipts.map((amt, idx) => (
                  <span key={idx} className="bg-white px-3 py-1.5 rounded-xl border border-pink-100 text-xs font-black text-pink-600 shadow-sm animate-in zoom-in">
                    ${amt.toFixed(1)}
                  </span>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="mt-8 space-y-4">
          <div className="bg-gray-900 rounded-2xl p-5 flex justify-between items-center shadow-xl border-t-4 border-pink-500">
            <div className="space-y-1">
              <span className="text-pink-400 font-black text-[10px] uppercase tracking-widest block">累積總額 (MOP)</span>
              <span className="text-2xl font-black text-white tabular-nums">${totalReceiptAmount.toFixed(1)}</span>
            </div>
            <div className="text-right">
              <span className="text-pink-400 font-black text-[10px] uppercase tracking-widest block text-right">可換領代幣 (Tokens)</span>
              <div className="flex items-baseline gap-2 justify-end">
                <span className="text-3xl font-black text-pink-500 tabular-nums">{calculatedTokens}</span>
                <span className="text-xs font-bold text-pink-600">PCS</span>
              </div>
            </div>
          </div>

          <button
            onClick={handleRedemption}
            disabled={calculatedTokens <= 0}
            className={`w-full font-black py-6 rounded-2xl text-2xl shadow-xl transition-all active:scale-95 flex items-center justify-center space-x-3 ${
              calculatedTokens > 0 
              ? 'bg-gradient-to-r from-pink-600 to-pink-500 text-white shadow-pink-100' 
              : 'bg-gray-100 text-gray-300 cursor-not-allowed shadow-none'
            }`}
          >
            <i className="fas fa-check-circle"></i>
            <span>確認換領</span>
          </button>
          
          <p className="text-center text-pink-400 text-[10px] font-black uppercase tracking-widest">每一 $ {settings.redemptionRatio} MOP = 1 代幣</p>
        </div>
      </section>

      {/* 零售代幣 Modal */}
      {isRetailModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-md p-4 box-border">
          <div className="bg-white rounded-[2.5rem] shadow-2xl w-full max-w-sm overflow-hidden animate-in zoom-in duration-200 border-4 border-pink-50">
            <div className="bg-gradient-to-r from-pink-500 to-rose-400 p-6 text-white text-center">
              <h3 className="text-xl font-black">選取零售代幣數量</h3>
              <p className="text-[10px] font-bold uppercase tracking-widest opacity-80 mt-1">${settings.retailPrice || 10} MOP / 枚</p>
            </div>
            
            <div className="p-8 space-y-6 bg-white">
              <div className="grid grid-cols-3 gap-3">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
                  <button
                    key={num}
                    onClick={() => setRetailQuantity(num)}
                    className={`h-16 rounded-2xl font-black text-xl transition-all border-2 ${
                      retailQuantity === num
                      ? 'bg-pink-500 border-pink-500 text-white shadow-lg scale-105'
                      : 'bg-white border-pink-50 text-pink-300 hover:border-pink-200 active:bg-pink-50'
                    }`}
                  >
                    {num}
                  </button>
                ))}
              </div>

              <div className="bg-pink-50 rounded-2xl p-5 flex justify-between items-center border border-pink-100 shadow-inner">
                <div className="flex flex-col">
                  <span className="text-pink-400 font-bold text-[9px] uppercase tracking-widest">總應付金額</span>
                  <span className="text-gray-400 text-[8px] font-bold italic">Total Payable</span>
                </div>
                <span className="text-3xl font-black text-pink-600 tabular-nums">
                  $ {retailQuantity * (settings.retailPrice || 10)}
                </span>
              </div>

              <div className="flex gap-3 pt-2">
                <button 
                  onClick={() => setIsRetailModalOpen(false)} 
                  className="flex-1 bg-gray-100 text-gray-500 font-bold py-4 rounded-xl active:scale-95 transition-all"
                >
                  取消
                </button>
                <button 
                  onClick={confirmRetailPurchase} 
                  className="flex-1 bg-pink-500 text-white font-black py-4 rounded-xl shadow-lg active:scale-95 transition-all"
                >
                  確認
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default StaffInterface;
