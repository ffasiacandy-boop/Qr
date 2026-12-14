import { useEffect, useRef, useState } from 'react';
import { GenerateStudio } from './components/GenerateStudio';
import { ImageRevealPage } from './components/ImageRevealPage';
import { QrScannerView } from './components/QrScannerView';
import { TopBar } from './components/TopBar';
import { VaultView } from './components/VaultView';
import type { AppTab, QROptions, StoredImageRecord } from './types/qr';

const VAULT_STORAGE_KEY = 'snapqr_vault_v1';

const DEFAULT_OPTIONS: QROptions = {
  fgColor: '#0F172A',
  bgColor: '#FFFFFF',
  errorLevel: 'M',
  logoMode: 'none',
  logoShape: 'rounded',
  logoSizeRatio: 0.22,
  logoBorderRing: true,
  frameStyle: 'card',
  caption: 'Scan to view image',
};

function readInitialImageId(): string | null {
  const params = new URLSearchParams(window.location.search);
  const imgParam = params.get('img');
  if (imgParam && /^[a-zA-Z0-9_-]{4,24}$/.test(imgParam)) {
    return imgParam;
  }
  return null;
}

function loadVaultRecords(): StoredImageRecord[] {
  try {
    const raw = localStorage.getItem(VAULT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [revealImageId, setRevealImageId] = useState<string | null>(() => readInitialImageId());
  const [activeTab, setActiveTab] = useState<AppTab>('generate');
  const [baseOrigin, setBaseOrigin] = useState<string>(() => window.location.origin);
  const [vault, setVault] = useState<StoredImageRecord[]>(() => loadVaultRecords());
  const [activeRecord, setActiveRecord] = useState<StoredImageRecord | null>(() => {
    const existing = loadVaultRecords();
    return existing.length > 0 ? existing[0] : null;
  });
  const [options, setOptions] = useState<QROptions>(() => {
    const existing = loadVaultRecords();
    return existing.length > 0 && existing[0].options
      ? { ...DEFAULT_OPTIONS, ...existing[0].options }
      : DEFAULT_OPTIONS;
  });
  const [pendingScanQrDataUrl, setPendingScanQrDataUrl] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const isLocalhost =
      window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    if (!isLocalhost) {
      setBaseOrigin(window.location.origin);
      return;
    }

    fetch('/api/config')
      .then((res) => res.json())
      .then((cfg) => {
        if (cfg && typeof cfg.appUrl === 'string' && cfg.appUrl.startsWith('http')) {
          setBaseOrigin(cfg.appUrl.replace(/\/$/, ''));
        }
      })
      .catch(() => {
        // Fallback to window.location.origin
      });
  }, []);

  useEffect(() => {
    if (!activeRecord) return;
    fetch(`/api/images/${encodeURIComponent(activeRecord.id)}`)
      .then((res) => {
        if (res.status === 404) {
          setActiveRecord(null);
          setVault((prev) => {
            const next = prev.filter((item) => item.id !== activeRecord.id);
            try {
              localStorage.setItem(VAULT_STORAGE_KEY, JSON.stringify(next));
            } catch {
              // ignore
            }
            return next;
          });
        }
      })
      .catch(() => {});
  }, [activeRecord?.id]);

  useEffect(() => {
    function handlePopState() {
      setRevealImageId(readInitialImageId());
    }
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  function saveVault(next: StoredImageRecord[]) {
    setVault(next);
    try {
      localStorage.setItem(VAULT_STORAGE_KEY, JSON.stringify(next.slice(0, 30)));
    } catch {
      // Ignore storage quota errors
    }
  }

  function handleImageUploaded(record: StoredImageRecord) {
    setActiveRecord(record);
    const updated = [record, ...vault.filter((v) => v.id !== record.id)];
    saveVault(updated);
  }

  function handleUpdateRecordTitle(id: string, title: string) {
    if (activeRecord && activeRecord.id === id) {
      setActiveRecord({ ...activeRecord, title });
    }
    const updated = vault.map((v) => (v.id === id ? { ...v, title } : v));
    saveVault(updated);
  }

  function handleOptionsChange(nextOptions: QROptions) {
    setOptions(nextOptions);
    if (activeRecord) {
      const updatedRecord = { ...activeRecord, options: nextOptions };
      setActiveRecord(updatedRecord);
      const updatedVault = vault.map((v) => (v.id === activeRecord.id ? updatedRecord : v));
      saveVault(updatedVault);
    }
  }

  function handleOpenRevealPage(id: string) {
    const nextUrl = `${window.location.pathname}?img=${encodeURIComponent(id)}`;
    window.history.pushState({}, '', nextUrl);
    setRevealImageId(id);
  }

  function handleBackToStudio() {
    window.history.pushState({}, '', window.location.pathname);
    setRevealImageId(null);
    setActiveTab('generate');
  }

  function handleDeleteRecord(id: string) {
    const updated = vault.filter((v) => v.id !== id);
    saveVault(updated);
    if (activeRecord?.id === id) {
      setActiveRecord(updated[0] ?? null);
    }
    fetch(`/api/images/${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {});
  }

  if (revealImageId) {
    return <ImageRevealPage imageId={revealImageId} onBackToStudio={handleBackToStudio} />;
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onQuickUploadClick={() => {
          setActiveTab('generate');
          requestAnimationFrame(() => {
            fileInputRef.current?.click();
          });
        }}
        vaultCount={vault.length}
      />

      <main className="flex-1">
        {activeTab === 'generate' && (
          <GenerateStudio
            activeRecord={activeRecord}
            options={options}
            baseOrigin={baseOrigin}
            fileInputRef={fileInputRef}
            onImageUploaded={handleImageUploaded}
            onUpdateRecordTitle={handleUpdateRecordTitle}
            onOptionsChange={handleOptionsChange}
            onClearActive={() => setActiveRecord(null)}
            onTestScanQrImage={(qrDataUrl) => {
              setPendingScanQrDataUrl(qrDataUrl);
              setActiveTab('scan');
            }}
            onPreviewRevealPage={handleOpenRevealPage}
          />
        )}

        {activeTab === 'scan' && (
          <QrScannerView
            pendingQrDataUrl={pendingScanQrDataUrl}
            onClearPendingQr={() => setPendingScanQrDataUrl(null)}
            onCreateNew={() => setActiveTab('generate')}
          />
        )}

        {activeTab === 'vault' && (
          <VaultView
            records={vault}
            onOpenInStudio={(record) => {
              setActiveRecord(record);
              setOptions(record.options ? { ...DEFAULT_OPTIONS, ...record.options } : DEFAULT_OPTIONS);
              setActiveTab('generate');
            }}
            onPreviewReveal={handleOpenRevealPage}
            onDeleteRecord={handleDeleteRecord}
            onCreateFirst={() => setActiveTab('generate')}
          />
        )}
      </main>
    </div>
  );
}
