
import React, { useState, useEffect } from 'react';
import { Transaction } from '../types';

interface ConfirmationDialogProps {
  transaction: Partial<Transaction>;
  onConfirm: () => void;
  onCancel: () => void;
  onPaymentMethodChange: (method: '現金' | '電子支付' | '信用卡') => void;
}

const ConfirmationDialog: React.FC<ConfirmationDialogProps> = ({ 
  transaction, 
  onConfirm, 
  onCancel,
  onPaymentMethodChange 
}) => {
  const [receivedInput, setReceivedInput] = useState<string>('');
  const [showKeypad, setShowKeypad] = useState<boolean>(false);
  
  const needsPaymentMethod = (transaction.amount || 0) > 0;
  const isCash = transaction.paymentMethod === '現金';
  
  const payable = transaction.amount || 0;
  const received = parseFloat(receivedInput) || 0;
  const change = received - payable;
  
  const isShort = isCash && received < payable && receivedInput !== '';
  const canConfirm = !isCash || (received >= payable && receivedInput !== '');

  useEffect(() => {
    if (!isCash) {
      setReceivedInput('');
      setShowKeypad(false);
    }
  }, [transaction.paymentMethod]);

  const handleConfirm = () => {
    if (isCash) {
      transaction.received = received;
      transaction.change = change > 0 ? change : 0;
    }
    setShowKeypad(false);
    onConfirm();
  };

  const handleKeypadPress = (key: string) => {
    if (key === 'clear') {
      setReceivedInput('');
    } else if (key === 'backspace') {
      setReceivedInput(prev => prev.slice(0, -1));
    } else {
      if (receivedInput.length >= 8) return;
      if (receivedInput === '' && key === '0') return;
      setReceivedInput(prev => prev + key);
    }
  };

  const KeypadButton = ({ label, action, className = "" }: { label: React.ReactNode; action: () => void; className?: string; key?: React.Key }) => (
    <button
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        action();
      }}
      className={`h-10 sm:h-12 rounded-xl font-black text-lg sm:text-xl transition-all active:scale-95 flex items-center justify-center shadow-sm border-2 ${className || 'bg-white border-orange-50 text-orange-600 active:bg-orange-50 active:border-orange-200'}`}
    >
      {label}
    </button>
  );

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-md p-4 box-border overflow-hidden">
      <div className="bg-white rounded-[2rem] shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in duration-200 border-4 border-orange-50">
        
        {/* Header - 更緊湊 */}
        <div className="bg-gray-50 border-b border-gray-100 p-4 flex items-center justify-between shrink-0">
          <div className="flex items-center">
             <div className="w-10 h-10 bg-gradient-to-br from-orange-500 to-pink-500 rounded-xl flex items-center justify-center text-white mr-3 shadow-md shadow-orange-100">
               <i className="fas fa-check-double text-lg"></i>
             </div>
             <div>
               <h2 className="text-lg font-black text-gray-800 tracking-tight leading-none">交易核實確認</h2>
               <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest mt-0.5">Transaction Verification</p>
             </div>
          </div>
          <button onClick={onCancel} className="text-gray-300 hover:text-gray-600 transition-colors p-2"><i className="fas fa-times text-xl"></i></button>
        </div>

        {/* Content - 內部滾動保護 */}
        <div className="p-4 sm:p-6 space-y-4 overflow-y-auto custom-scrollbar bg-white flex-1">
          
          <div className="bg-gradient-to-br from-orange-50 to-white rounded-2xl p-4 border-2 border-orange-100 space-y-2 shadow-sm relative overflow-hidden">
            <div className="flex justify-between items-center border-b border-orange-100/50 pb-2">
              <span className="text-gray-500 font-black text-[10px] uppercase tracking-widest">交易項目 / Item</span>
              <span className="text-base font-black text-gray-800">{transaction.item}</span>
            </div>
            <div className="flex justify-between items-center border-b border-orange-100/50 pb-2">
              <span className="text-gray-500 font-black text-[10px] uppercase tracking-widest">代幣數量 / Tokens</span>
              <span className="text-2xl font-black text-orange-600 tabular-nums">{transaction.tokens} <span className="text-xs font-bold">PCS</span></span>
            </div>
            <div className="flex justify-between items-end pt-1">
              <span className="text-gray-500 font-black text-[10px] uppercase tracking-widest mb-1">核算應付 / Total Payable</span>
              <span className="text-3xl font-black text-gray-900 tabular-nums leading-none tracking-tighter">MOP ${payable.toFixed(1)}</span>
            </div>
          </div>

          {needsPaymentMethod && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-2">
                {(['現金', '電子支付', '信用卡'] as const).map((m) => (
                  <button
                    key={m}
                    onClick={() => onPaymentMethodChange(m)}
                    className={`py-3 rounded-xl font-black transition-all border-2 flex flex-col items-center justify-center gap-1 ${
                      transaction.paymentMethod === m 
                      ? 'bg-gradient-to-br from-orange-500 to-orange-400 border-orange-500 text-white shadow-lg scale-[1.02]' 
                      : 'bg-white border-gray-100 text-gray-400 hover:border-orange-100'
                    }`}
                  >
                    <i className={`fas ${m === '現金' ? 'fa-money-bill-wave' : m === '電子支付' ? 'fa-mobile-alt' : 'fa-credit-card'} text-sm`}></i>
                    <span className="text-[10px] font-black uppercase tracking-widest">{m}</span>
                  </button>
                ))}
              </div>

              {isCash && (
                <div className="space-y-4 animate-in slide-in-from-top-4 duration-300">
                  <div className="space-y-2">
                    <div className="flex justify-between items-center px-1">
                      <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">實收金額 / Cash Received</label>
                      {isShort && <span className="text-rose-500 text-[9px] font-black italic bg-rose-50 px-2 py-0.5 rounded-full">金額不足</span>}
                    </div>
                    <div className="relative group" onClick={() => setShowKeypad(true)}>
                      <span className="input-icon-wrapper text-orange-400 font-black text-xl">$</span>
                      <input
                        type="text"
                        readOnly
                        value={receivedInput}
                        placeholder="點擊輸入實收金額"
                        className={`w-full text-3xl font-black py-4 px-10 has-icon border-2 rounded-2xl bg-orange-50/10 cursor-pointer transition-all ${
                          showKeypad ? 'border-orange-400 shadow-sm ring-2 ring-orange-50' : isShort ? 'border-rose-300 text-rose-600' : 'border-orange-100 text-orange-600'
                        }`}
                      />
                    </div>
                  </div>

                  {/* Thinner Numeric Keypad */}
                  {showKeypad && (
                    <div className="grid grid-cols-3 gap-1.5 bg-gray-50/50 p-2 rounded-2xl border-2 border-orange-50 animate-in fade-in zoom-in duration-200">
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(num => (
                        <KeypadButton key={num} label={num.toString()} action={() => handleKeypadPress(num.toString())} />
                      ))}
                      <KeypadButton label="清除" action={() => handleKeypadPress('clear')} className="bg-rose-50 border-rose-100 text-rose-500 active:bg-rose-100" />
                      <KeypadButton label="0" action={() => handleKeypadPress('0')} />
                      <KeypadButton label={<i className="fas fa-backspace"></i>} action={() => handleKeypadPress('backspace')} className="bg-orange-100 border-orange-200 text-orange-600 active:bg-orange-200" />
                    </div>
                  )}

                  {/* 找續金額 - 始終可見 */}
                  <div className="bg-gray-900 rounded-2xl p-4 flex justify-between items-center shadow-lg border-t-2 border-orange-500">
                    <div className="flex flex-col">
                       <span className="text-gray-400 font-black text-[10px] uppercase tracking-widest leading-none mb-1">找續金額</span>
                       <span className="text-[9px] text-orange-400 font-bold italic tracking-tighter opacity-80">Change (MOP)</span>
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-orange-400 text-lg font-black">$</span>
                      <span className={`text-[36px] font-black tabular-nums leading-none ${change >= 0 ? 'text-green-400' : 'text-gray-500'}`}>
                        {change >= 0 ? change.toFixed(1) : '0.0'}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer - 保持固定在底部 */}
        <div className="p-4 sm:p-6 bg-gray-50 border-t border-gray-100 flex gap-3 shrink-0 box-border">
          <button 
            onClick={onCancel} 
            className="flex-1 bg-white border-2 border-gray-200 text-gray-400 font-black py-4 rounded-xl text-lg active:scale-95 transition-all"
          >
            取消
          </button>
          <button
            onClick={handleConfirm}
            disabled={!canConfirm || (needsPaymentMethod && !transaction.paymentMethod)}
            className={`flex-1 font-black py-4 rounded-xl text-lg shadow-xl transition-all active:scale-95 flex items-center justify-center gap-2 ${
              !canConfirm || (needsPaymentMethod && !transaction.paymentMethod)
              ? 'bg-gray-200 text-gray-400 cursor-not-allowed shadow-none' 
              : 'bg-gradient-to-r from-orange-500 to-pink-500 text-white shadow-orange-200'
            }`}
          >
            <i className="fas fa-save"></i>
            <span>確認寫入</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default ConfirmationDialog;
