import { useEffect, useState } from 'react';
import { PosterScanView } from './components/PosterScanView';
import {
  DEFAULT_POSTER_TITLE,
  DEFAULT_POSTER_URL,
  QrEditorStudio,
  type DestinationMode,
} from './components/QrEditorStudio';
import type { QROptions } from './types/qr';

const OPTIONS_STORAGE_KEY = 'aayulcare_qr_options_v1';

const DEFAULT_OPTIONS: QROptions = {
  fgColor: '#0B4F5C',
  bgColor: '#FFFFFF',
  errorLevel: 'H',
  logoMode: 'none',
  logoShape: 'rounded',
  logoSizeRatio: 0.22,
  logoBorderRing: true,
  frameStyle: 'card',
  caption: 'Scan for AayulCare Services',
};

function isPosterScanRoute(): boolean {
  const params = new URLSearchParams(window.location.search);
  const view = params.get('view');
  const img = params.get('img');
  return view === 'poster' || img === 'poster' || img === 'aayulcare';
}

function loadSavedOptions(): QROptions {
  try {
    const raw = localStorage.getItem(OPTIONS_STORAGE_KEY);
    if (!raw) return DEFAULT_OPTIONS;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? { ...DEFAULT_OPTIONS, ...parsed } : DEFAULT_OPTIONS;
  } catch {
    return DEFAULT_OPTIONS;
  }
}

function getCurrentBaseUrl(): string {
  const { origin, pathname } = window.location;
  const cleanPath = pathname.endsWith('/index.html')
    ? pathname.slice(0, -'/index.html'.length)
    : pathname;
  return `${origin}${cleanPath}`.replace(/\/+$/, '');
}

export default function App() {
  const [showScanView, setShowScanView] = useState<boolean>(() => isPosterScanRoute());
  const [baseUrl, setBaseUrl] = useState<string>(() => getCurrentBaseUrl());
  const [destinationMode, setDestinationMode] = useState<DestinationMode>('poster-page');
  const [options, setOptions] = useState<QROptions>(() => loadSavedOptions());

  useEffect(() => {
    function handlePopState() {
      setShowScanView(isPosterScanRoute());
    }
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  function handleOptionsChange(next: QROptions) {
    setOptions(next);
    try {
      localStorage.setItem(OPTIONS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
  }

  function handleOpenScanView() {
    const url = new URL(window.location.href);
    url.searchParams.set('view', 'poster');
    window.history.pushState({}, '', url.toString());
    setShowScanView(true);
  }

  function handleOpenEditor() {
    const url = new URL(window.location.href);
    url.searchParams.delete('view');
    url.searchParams.delete('img');
    window.history.pushState({}, '', url.toString());
    setShowScanView(false);
  }

  if (showScanView) {
    return (
      <PosterScanView
        imageSrc={DEFAULT_POSTER_URL}
        title={DEFAULT_POSTER_TITLE}
        onOpenEditor={handleOpenEditor}
      />
    );
  }

  return (
    <QrEditorStudio
      options={options}
      baseUrl={baseUrl}
      destinationMode={destinationMode}
      onBaseUrlChange={setBaseUrl}
      onDestinationModeChange={setDestinationMode}
      onOptionsChange={handleOptionsChange}
      onPreviewScanView={handleOpenScanView}
    />
  );
}
