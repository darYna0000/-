/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { AnalyticsView } from './components/AnalyticsView';
import { AssistantView } from './components/AssistantView';
import { BudgetView } from './components/BudgetView';
import { GoalsView } from './components/GoalsView';
import { HomeView } from './components/HomeView';
import { Layout } from './components/Layout';
import { MlGuideView } from './components/MlGuideView';
import { ReceiptScanView } from './components/ReceiptScanView';
import { TransactionModal } from './components/TransactionModal';
import { TransactionsView } from './components/TransactionsView';
import { WalletsView } from './components/WalletsView';
import { useFinTrackStore } from './store/useFinTrackStore';
import { AppTab, TransactionType } from './types/fintrack';

export default function App() {
  const store = useFinTrackStore();
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txModalType, setTxModalType] = useState<TransactionType>('expense');

  const openAddModal = (type: TransactionType) => {
    setTxModalType(type);
    setTxModalOpen(true);
  };

  return (
    <Layout
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      onQuickAdd={() => openAddModal('expense')}
      userName={store.userName}
    >
      {activeTab === 'home' && (
        <HomeView
          userName={store.userName}
          accounts={store.accounts}
          transactions={store.transactions}
          budgets={store.budgets}
          onNavigate={setActiveTab}
          onOpenAddModal={openAddModal}
        />
      )}

      {activeTab === 'transactions' && (
        <TransactionsView
          transactions={store.transactions}
          onAdd={openAddModal}
          onDelete={store.deleteTransaction}
        />
      )}

      {activeTab === 'analytics' && (
        <AnalyticsView transactions={store.transactions} />
      )}

      {activeTab === 'budget' && (
        <BudgetView
          budgets={store.budgets}
          transactions={store.transactions}
          onUpsert={store.upsertBudget}
          onRemove={store.removeBudget}
        />
      )}

      {activeTab === 'goals' && (
        <GoalsView
          goals={store.goals}
          onAddGoal={store.addGoal}
          onContribute={store.contributeGoal}
          onRemoveGoal={store.removeGoal}
        />
      )}

      {activeTab === 'wallets' && (
        <WalletsView
          accounts={store.accounts}
          transactions={store.transactions}
          onAddAccount={store.addAccount}
          onResetDemo={store.resetDemoData}
        />
      )}

      {activeTab === 'receipt' && (
        <ReceiptScanView
          accounts={store.accounts}
          history={store.transactions}
          onSaveReceipt={(tx) => {
            store.addTransaction(tx);
          }}
        />
      )}

      {activeTab === 'assistant' && (
        <AssistantView
          accounts={store.accounts}
          transactions={store.transactions}
          budgets={store.budgets}
          onReplaceBudgets={store.replaceBudgets}
          onDeductBudget={store.deductFromBudget}
          onAddExpense={store.addTransaction}
        />
      )}

      {activeTab === 'ml-python' && <MlGuideView />}

      <TransactionModal
        open={txModalOpen}
        initialType={txModalType}
        accounts={store.accounts}
        history={store.transactions}
        onClose={() => setTxModalOpen(false)}
        onSave={store.addTransaction}
      />
    </Layout>
  );
}
