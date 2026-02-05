
import React, { useState } from 'react';
import { DailyOpening } from '../types';
import { MANAGER_PIN } from '../constants';

interface DailyOpeningModalProps {
  onConfirm: (opening: DailyOpening) => void;
  onSkipToManager: () => void;
}

const DailyOpeningModal: React.FC<DailyOpeningModalProps> = ({ onConfirm, onSkipToManager }) => {
  const [pettyCash, setPettyCash] = useState<string>('');
  const [initialTokens, setInitialTokens] = useState<string>('');
  const [staffName, setStaffName] = useState<string>('員工1');
  const [pin, setPin] = useState<string>('');
  const [error, setError] = useState<string>('');

  const handleConfirm = () => {
    const pc = parseFloat(pettyCash);
    const it = parseInt(initialTokens);
    
    if (isNaN(pc) || isNaN(it)) {
      setError('請輸入有效的數字');
      return;
    }

    if (pin !== MANAGER_PIN) {
      setError('經理密碼錯誤');
      setPin('');
      return;
    }

    onConfirm({
      date: new Date().toISOString().split('T')[0],
      pettyCash: pc,
      initialTokens: it,
      staffName: staffName
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-md p-4">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-300 border-4 border-orange-100">
        <div className="bg-gradient-to-r from-orange-400 to-pink-500 p-6 text-white text-center">
          <h2 className="text-2xl font-black">每日開盤紀錄</h2>
          <p className="text-orange-50 text-xs font-bold uppercase tracking-widest opacity-80 mt-1">Daily Session Start</p>
        </div>
        
        <div className="p-8 space-y-5">
          {error && <div className="bg-red-50 text-red-500 p-3 rounded-xl text-xs font-bold">{error}</div>}

          <div className="space-y-1">
            <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">選擇值班員工</label>
            <select 
              value={staffName} 
              onChange={(e) => setStaffName(e.target.value)}
              className="w-full font-black text-gray-700 bg-white border-2 border-orange-100 p-4 rounded-2xl outline-none"
            >
              <option value="員工1">員工1 (Staff A)</option>
              <option value="員工2">員工2 (Staff B)</option>
              <option value="員工3">員工3 (Staff C)</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">今日預備金 (MOP)</label>
            <input type="number" value={pettyCash} onChange={(e) => setPettyCash(e.target.value)} placeholder="0.00" className="w-full font-black text-gray-700 p-4 border-2 border-orange-50 rounded-2xl" />
          </div>
          
          <div className="space-y-1">
            <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">初始代幣庫存 (PCS)</label>
            <input type="number" value={initialTokens} onChange={(e) => setInitialTokens(e.target.value)} placeholder="0" className="w-full font-black text-gray-700 p-4 border-2 border-orange-50 rounded-2xl" />
          </div>

          <div className="pt-2 border-t border-gray-100 mt-2 space-y-1">
            <label className="block text-[10px] font-black text-pink-500 uppercase tracking-widest ml-1">管理員授權</label>
            <input type="password" value={pin} onChange={(e) => setPin(e.target.value)} placeholder="••••" className="w-full text-center font-black p-4 border-2 border-pink-50 rounded-2xl" maxLength={4} />
          </div>

          <button onClick={handleConfirm} className="w-full bg-gradient-to-r from-orange-500 to-pink-500 text-white font-black py-5 rounded-2xl text-xl shadow-xl active:scale-95 transition-all">確認開盤並開始營業</button>
          <button onClick={onSkipToManager} className="w-full text-gray-400 font-bold py-2 text-sm">直接進入後台</button>
        </div>
      </div>
    </div>
  );
};

export default DailyOpeningModal;
