import type { AppTab } from '../types/qr';

interface TopBarProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  onQuickUploadClick: () => void;
  vaultCount: number;
}

export function TopBar({ activeTab, onSelectTab, onQuickUploadClick, vaultCount }: TopBarProps) {
  return (
    <header className="w-full bg-white border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onSelectTab('generate');
          }}
          className="font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
        >
          SnapQR
        </a>

        <nav aria-label="Primary" className="flex items-center gap-6 sm:gap-8">
          <button
            type="button"
            onClick={() => onSelectTab('generate')}
            className={`py-2 text-sm font-medium transition-colors border-b-2 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
              activeTab === 'generate'
                ? 'border-blue-600 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            Generate
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('scan')}
            className={`py-2 text-sm font-medium transition-colors border-b-2 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
              activeTab === 'scan'
                ? 'border-blue-600 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            Scan QR
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('vault')}
            className={`py-2 text-sm font-medium transition-colors border-b-2 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
              activeTab === 'vault'
                ? 'border-blue-600 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            Vault{vaultCount > 0 ? ` (${vaultCount})` : ''}
          </button>
        </nav>

        <div className="shrink-0">
          <button
            type="button"
            onClick={onQuickUploadClick}
            className="px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            Upload Image
          </button>
        </div>
      </div>
    </header>
  );
}
