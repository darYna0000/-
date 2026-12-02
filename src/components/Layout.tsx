import React from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  Camera,
  Code2,
  Home,
  PieChart,
  Plus,
  Sparkles,
  Target,
  Wallet,
} from 'lucide-react';
import { AppTab } from '../types/fintrack';

interface LayoutProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  onQuickAdd: () => void;
  userName: string;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{
  id: AppTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'home', label: 'Головна', icon: Home },
  { id: 'transactions', label: 'Операції', icon: ArrowLeftRight },
  { id: 'analytics', label: 'Аналітика', icon: BarChart3 },
  { id: 'budget', label: 'Бюджет', icon: PieChart },
  { id: 'receipt', label: 'Сканувати чек', icon: Camera },
  { id: 'assistant', label: 'ШІ-Помічник', icon: Sparkles },
  { id: 'goals', label: 'Фінансові цілі', icon: Target },
  { id: 'wallets', label: 'Гаманці', icon: Wallet },
  { id: 'ml-python', label: 'Python ML + Ollama', icon: Code2 },
];

export function Layout({
  activeTab,
  onSelectTab,
  onQuickAdd,
  userName,
  children,
}: LayoutProps) {
  return (
    <div className="min-h-screen bg-[#F3F5F4] text-[#1F2937] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-[#E5E5E5] z-30">
        <div className="px-6 py-5 border-b border-[#F0F2F1] flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#1D4D3E] text-white flex items-center justify-center font-extrabold text-lg">
            F
          </div>
          <span className="text-lg font-extrabold tracking-tight text-[#1D4D3E] whitespace-nowrap">
            FinTrack
          </span>
        </div>

        <div className="px-4 pt-4 pb-2">
          <button
            type="button"
            onClick={onQuickAdd}
            className="w-full py-2.5 px-4 rounded-xl bg-[#1D4D3E] text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#163B2F] transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Нова операція</span>
          </button>
        </div>

        <nav className="flex-1 px-3 py-2 space-y-1 overflow-y-auto" aria-label="Головна навігація">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#E8F4EE] text-[#1D4D3E] font-bold'
                    : 'text-[#4B5563] hover:bg-[#F3F5F4] hover:text-[#1F2937]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#F0F2F1] flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-[#1D4D3E] text-white flex items-center justify-center text-sm font-bold shrink-0">
            {userName.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-[#1F2937] truncate">{userName}</p>
            <p className="text-xs text-[#6B7280] truncate">Локальний профіль</p>
          </div>
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="lg:hidden sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-[#E5E5E5] px-4 h-14 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => onSelectTab('home')}
          className="flex items-center gap-2.5 font-extrabold text-base text-[#1D4D3E] whitespace-nowrap"
        >
          <span className="w-7 h-7 rounded-lg bg-[#1D4D3E] text-white flex items-center justify-center text-sm">
            F
          </span>
          <span>FinTrack</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onSelectTab('receipt')}
            aria-label="Сканувати чек"
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
              activeTab === 'receipt'
                ? 'bg-[#1D4D3E] text-white'
                : 'bg-[#FFF8E3] text-[#92400E]'
            }`}
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Чек</span>
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('assistant')}
            aria-label="ШІ-Помічник"
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
              activeTab === 'assistant'
                ? 'bg-[#1D4D3E] text-white'
                : 'bg-[#E8F4EE] text-[#1D4D3E]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>FinAI</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 lg:pl-64 pb-20 lg:pb-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 lg:py-8">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Мобільна навігація"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E5E5E5] h-16 px-2 grid grid-cols-5 items-center"
      >
        <button
          type="button"
          onClick={() => onSelectTab('home')}
          className={`flex flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-medium ${
            activeTab === 'home' ? 'text-[#1D4D3E] font-bold' : 'text-[#6B7280]'
          }`}
        >
          <Home className="w-5 h-5" />
          <span>Головна</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('transactions')}
          className={`flex flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-medium ${
            activeTab === 'transactions'
              ? 'text-[#1D4D3E] font-bold'
              : 'text-[#6B7280]'
          }`}
        >
          <ArrowLeftRight className="w-5 h-5" />
          <span>Операції</span>
        </button>

        <div className="flex items-center justify-center">
          <button
            type="button"
            onClick={onQuickAdd}
            aria-label="Додати транзакцію"
            className="w-11 h-11 rounded-full bg-[#1D4D3E] text-white flex items-center justify-center shadow-md active:scale-95 transition-transform"
          >
            <Plus className="w-6 h-6" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => onSelectTab('analytics')}
          className={`flex flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-medium ${
            activeTab === 'analytics'
              ? 'text-[#1D4D3E] font-bold'
              : 'text-[#6B7280]'
          }`}
        >
          <BarChart3 className="w-5 h-5" />
          <span>Аналітика</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('budget')}
          className={`flex flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-medium ${
            activeTab === 'budget'
              ? 'text-[#1D4D3E] font-bold'
              : 'text-[#6B7280]'
          }`}
        >
          <PieChart className="w-5 h-5" />
          <span>Бюджет</span>
        </button>
      </nav>
    </div>
  );
}
