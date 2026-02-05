
import React from 'react';
import { AppView } from '../types';

interface HeaderProps {
  currentView: AppView;
  onViewChange: (view: AppView) => void;
}

const Header: React.FC<HeaderProps> = ({ currentView, onViewChange }) => {
  return (
    <header className="bg-gradient-to-r from-orange-500 to-pink-500 text-white p-4 shadow-lg flex justify-between items-center sticky top-0 z-10">
      <div className="flex items-center space-x-2">
        <i className="fas fa-store text-2xl"></i>
        <div className="flex flex-col">
          <h1 className="text-xl font-black tracking-tight leading-tight">Barra 年年好市集</h1>
          <span className="text-[10px] font-bold opacity-80 uppercase tracking-widest">Token Counter Pro</span>
        </div>
      </div>
      <div className="flex space-x-2">
        <button
          onClick={() => onViewChange(AppView.STAFF)}
          className={`px-4 py-2 rounded-full text-sm font-bold transition-all ${
            currentView === AppView.STAFF ? 'bg-white text-orange-600 shadow-md scale-105' : 'bg-orange-400/50 hover:bg-orange-400'
          }`}
        >
          <i className="fas fa-cash-register mr-1"></i>職員
        </button>
        <button
          onClick={() => onViewChange(AppView.MANAGER)}
          className={`px-4 py-2 rounded-full text-sm font-bold transition-all ${
            currentView === AppView.MANAGER ? 'bg-white text-pink-600 shadow-md scale-105' : 'bg-pink-400/50 hover:bg-pink-400'
          }`}
        >
          <i className="fas fa-cog mr-1"></i>後台
        </button>
      </div>
    </header>
  );
};

export default Header;
