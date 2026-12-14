import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Image as ImageIcon,
  ScanLine,
  Upload,
  AlertTriangle,
  X,
} from 'lucide-react';
import type {
  ErrorCorrectionLevel,
  LogoMode,
  LogoShape,
  QROptions,
  StoredImageRecord,
} from '../types/qr';
import {
  formatBytes,
  getContrastRatio,
  loadAssetAsImageData,
  readFileAsImageData,
} from '../utils/imageHelpers';
import { generateQrSvgString, renderQrToCanvas } from '../utils/qrRenderer';

const SAMPLE_IMAGES = [
  {
    id: 'coffee',
    title: 'Filter Coffee',
    url: '/src/assets/images/sample_filter_coffee_1797235003106.jpg',
  },
  {
    id: 'desk',
    title: 'Studio Desk',
    url: '/src/assets/images/sample_architectural_desk_1797235004030.jpg',
  },
  {
    id: 'hills',
    title: 'Nilgiri Dawn',
    url: '/src/assets/images/sample_misty_hills_1797235001951.jpg',
  },
];

const COLOR_PRESETS = [
  { name: 'Ink', fg: '#0F172A', bg: '#FFFFFF' },
  { name: 'Cobalt', fg: '#1D4ED8', bg: '#FFFFFF' },
  { name: 'Forest', fg: '#14532D', bg: '#FFFFFF' },
  { name: 'Burgundy', fg: '#881337', bg: '#FFFFFF' },
  { name: 'Inverted', fg: '#FFFFFF', bg: '#0F172A' },
];

function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const STUDIO_LOGO_PRESETS = [
  {
    id: 'camera',
    name: 'Camera',
    dataUrl: svgToDataUrl(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#0F172A"/><path d="M23 20l3-4h12l3 4h6a5 5 0 015 5v18a5 5 0 01-5 5H17a5 5 0 01-5-5V25a5 5 0 015-5h6z" fill="none" stroke="#FFFFFF" stroke-width="3.5" stroke-linejoin="round"/><circle cx="32" cy="34" r="7" fill="none" stroke="#FFFFFF" stroke-width="3.5"/></svg>'
    ),
  },
  {
    id: 'prism',
    name: 'Studio Mark',
    dataUrl: svgToDataUrl(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#1D4ED8"/><polygon points="32,14 50,32 32,50 14,32" fill="none" stroke="#FFFFFF" stroke-width="3.5" stroke-linejoin="round"/><circle cx="32" cy="32" r="5" fill="#FFFFFF"/></svg>'
    ),
  },
  {
    id: 'bag',
    name: 'Storefront',
    dataUrl: svgToDataUrl(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#14532D"/><path d="M20 26h24l2 22H18l2-22z" fill="none" stroke="#FFFFFF" stroke-width="3.5" stroke-linejoin="round"/><path d="M25 26v-4a7 7 0 0114 0v4" fill="none" stroke="#FFFFFF" stroke-width="3.5" stroke-linecap="round"/></svg>'
    ),
  },
  {
    id: 'star',
    name: 'Verified',
    dataUrl: svgToDataUrl(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#881337"/><path d="M32 14l5.2 10.6 11.7 1.7-8.5 8.3 2 11.7L32 40.8l-10.4 5.5 2-11.7-8.5-8.3 11.7-1.7z" fill="none" stroke="#FFFFFF" stroke-width="3.2" stroke-linejoin="round"/></svg>'
    ),
  },
];

interface GenerateStudioProps {
  activeRecord: StoredImageRecord | null;
  options: QROptions;
  baseOrigin: string;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  onImageUploaded: (record: StoredImageRecord) => void;
  onUpdateRecordTitle: (id: string, title: string) => void;
  onOptionsChange: (options: QROptions) => void;
  onClearActive: () => void;
  onTestScanQrImage: (qrDataUrl: string) => void;
  onPreviewRevealPage: (id: string) => void;
}

export function GenerateStudio({
  activeRecord,
  options,
  baseOrigin,
  fileInputRef,
  onImageUploaded,
  onUpdateRecordTitle,
  onOptionsChange,
  onClearActive,
  onTestScanQrImage,
  onPreviewRevealPage,
}: GenerateStudioProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [titleDraft, setTitleDraft] = useState(activeRecord?.title ?? '');
  const [failedSamples, setFailedSamples] = useState<Record<string, boolean>>({});
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  const hasCenterLogo =
    options.logoMode === 'image' ||
    (options.logoMode === 'custom' && Boolean(options.customLogoDataUrl));

  useEffect(() => {
    setTitleDraft(activeRecord?.title ?? '');
  }, [activeRecord?.id, activeRecord?.title]);

  const effectiveQrUrl = activeRecord
    ? `${baseOrigin || window.location.origin}/?img=${activeRecord.id}`
    : '';

  const contrastRatio = getContrastRatio(options.fgColor, options.bgColor);
  const lowContrastWarning = contrastRatio < 4.5;

  // Render live QR onto canvas whenever record or options change
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !activeRecord || !effectiveQrUrl) return;

    let cancelled = false;
    renderQrToCanvas(canvas, effectiveQrUrl, options, activeRecord.imageUrl, 840).catch((err) => {
      if (!cancelled) {
        console.error('QR render error:', err);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [activeRecord, effectiveQrUrl, options]);

  async function uploadLoadedImage(loaded: {
    dataUrl: string;
    width: number;
    height: number;
    size: number;
    mimeType: string;
    title: string;
  }) {
    setIsUploading(true);
    setErrorMsg(null);
    try {
      const response = await fetch('/api/images', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dataUrl: loaded.dataUrl,
          title: loaded.title,
          width: loaded.width,
          height: loaded.height,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Upload failed.');
      }

      const origin = baseOrigin || window.location.origin;
      const newRecord: StoredImageRecord = {
        id: data.id,
        title: data.title,
        mimeType: data.mimeType,
        size: data.size,
        width: data.width,
        height: data.height,
        createdAt: data.createdAt,
        imageUrl: data.imageUrl,
        qrUrl: `${origin}/?img=${data.id}`,
        options,
      };
      onImageUploaded(newRecord);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to upload image.');
    } finally {
      setIsUploading(false);
    }
  }

  async function handleFileSelect(file: File) {
    try {
      setErrorMsg(null);
      const loaded = await readFileAsImageData(file);
      await uploadLoadedImage(loaded);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not read image.');
    }
  }

  async function handleSampleSelect(sample: { title: string; url: string }) {
    try {
      setErrorMsg(null);
      const loaded = await loadAssetAsImageData(sample.url, sample.title);
      await uploadLoadedImage(loaded);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not load sample.');
    }
  }

  // Support Ctrl+V image paste anywhere in the studio
  useEffect(() => {
    function handlePaste(e: ClipboardEvent) {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            handleFileSelect(file);
            break;
          }
        }
      }
    }
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  });

  async function handleSaveTitle() {
    if (!activeRecord) return;
    const trimmed = titleDraft.trim() || 'Untitled Image';
    if (trimmed === activeRecord.title) return;
    onUpdateRecordTitle(activeRecord.id, trimmed);
    try {
      await fetch(`/api/images/${activeRecord.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: trimmed }),
      });
    } catch {
      // Non-blocking
    }
  }

  async function handleDownloadPng() {
    if (!canvasRef.current || !activeRecord) return;
    const dataUrl = canvasRef.current.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `snapqr-${activeRecord.id}.png`;
    a.click();
  }

  async function handleLogoFileSelect(file: File) {
    try {
      setErrorMsg(null);
      const loaded = await readFileAsImageData(file);
      onOptionsChange({
        ...options,
        logoMode: 'custom',
        customLogoDataUrl: loaded.dataUrl,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not load logo file.');
    }
  }

  async function handleDownloadSvg() {
    if (!activeRecord || !effectiveQrUrl) return;
    const svg = await generateQrSvgString(effectiveQrUrl, options, activeRecord.imageUrl);
    const blob = new Blob([svg], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `snapqr-${activeRecord.id}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleCopyLink() {
    if (!effectiveQrUrl) return;
    navigator.clipboard.writeText(effectiveQrUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  function handleTriggerTestScan() {
    if (!canvasRef.current) return;
    const qrDataUrl = canvasRef.current.toDataURL('image/png');
    onTestScanQrImage(qrDataUrl);
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFileSelect(file);
          e.target.value = '';
        }}
      />
      <input
        ref={logoInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleLogoFileSelect(file);
          e.target.value = '';
        }}
      />

      <div className="mb-8 max-w-2xl">
        <h1
          className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900"
          style={{ textWrap: 'balance' }}
        >
          Turn any image into a scannable QR code
        </h1>
        <p className="mt-2 text-base text-slate-600 leading-relaxed">
          Upload a photo, poster, or receipt to generate a high-contrast QR code. Scanning the code on any phone or inside our scanner immediately opens the image.
        </p>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="mb-6 flex items-center justify-between gap-4 px-4 py-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800"
        >
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-red-600 hover:text-red-800 p-1 cursor-pointer"
            aria-label="Dismiss error"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Image Source + QR Customization */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-8">
          {/* Section 1: Image Upload or Active Image */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-slate-900">1. Image Source</h2>
              {activeRecord && (
                <div className="flex items-center gap-4">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="text-sm font-medium text-blue-600 hover:text-blue-700 cursor-pointer whitespace-nowrap"
                  >
                    Replace image
                  </button>
                  <button
                    type="button"
                    onClick={onClearActive}
                    className="text-sm font-medium text-slate-500 hover:text-slate-800 cursor-pointer whitespace-nowrap"
                  >
                    Clear
                  </button>
                </div>
              )}
            </div>

            {!activeRecord ? (
              <div className="space-y-6">
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    const file = e.dataTransfer.files?.[0];
                    if (file) handleFileSelect(file);
                  }}
                  onClick={() => !isUploading && fileInputRef.current?.click()}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if ((e.key === 'Enter' || e.key === ' ') && !isUploading) {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  className={`border-2 border-dashed rounded-xl px-6 py-12 text-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    isDragging
                      ? 'border-blue-600 bg-blue-50/50'
                      : 'border-slate-300 bg-slate-50/60 hover:border-slate-400 hover:bg-slate-50'
                  }`}
                >
                  <div className="w-12 h-12 mx-auto rounded-lg bg-white border border-slate-200 flex items-center justify-center mb-4">
                    <Upload className="w-5 h-5 text-slate-700" />
                  </div>
                  <p className="text-sm font-semibold text-slate-900">
                    {isUploading ? 'Uploading and generating QR...' : 'Drop an image here, click to browse, or paste (Ctrl+V)'}
                  </p>
                  <p className="mt-1.5 text-xs text-slate-500">
                    PNG, JPG, WebP, GIF, or SVG up to 10 MB
                  </p>
                </div>

                <div>
                  <p className="text-xs font-medium text-slate-500 mb-3">
                    Or try instantly with a sample photo
                  </p>
                  <div className="grid grid-cols-3 gap-3">
                    {SAMPLE_IMAGES.map((sample) => (
                      <button
                        key={sample.id}
                        type="button"
                        disabled={isUploading}
                        onClick={() => handleSampleSelect(sample)}
                        className="group text-left rounded-lg overflow-hidden border border-slate-200 hover:border-blue-600 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-50"
                      >
                        <div className="aspect-[4/3] bg-slate-100 overflow-hidden flex items-center justify-center">
                          {failedSamples[sample.id] ? (
                            <div className="flex flex-col items-center justify-center p-2 text-slate-400">
                              <ImageIcon className="w-5 h-5 mb-1" />
                              <span className="text-xs">{sample.title}</span>
                            </div>
                          ) : (
                            <img
                              src={sample.url}
                              alt={sample.title}
                              referrerPolicy="no-referrer"
                              onError={() =>
                                setFailedSamples((prev) => ({ ...prev, [sample.id]: true }))
                              }
                              className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                            />
                          )}
                        </div>
                        <div className="px-2.5 py-2 bg-white text-xs font-medium text-slate-800 truncate">
                          {sample.title}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row gap-5 items-start">
                <div className="w-full sm:w-40 aspect-[4/3] rounded-lg overflow-hidden bg-slate-100 border border-slate-200 shrink-0 flex items-center justify-center">
                  <img
                    src={activeRecord.imageUrl}
                    alt={activeRecord.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0 w-full space-y-3">
                  <div>
                    <label
                      htmlFor="image-title-input"
                      className="block text-xs font-medium text-slate-500 mb-1"
                    >
                      Image title (shown after scanning)
                    </label>
                    <input
                      id="image-title-input"
                      type="text"
                      value={titleDraft}
                      maxLength={120}
                      onChange={(e) => setTitleDraft(e.target.value)}
                      onBlur={handleSaveTitle}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleSaveTitle();
                      }}
                      className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-transparent"
                      placeholder="Enter a title for this image"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-mono">
                    {activeRecord.width > 0 && activeRecord.height > 0 && (
                      <>
                        <span>
                          {activeRecord.width} × {activeRecord.height} px
                        </span>
                        <span aria-hidden="true">·</span>
                      </>
                    )}
                    <span>{formatBytes(activeRecord.size)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeRecord.mimeType.replace('image/', '').toUpperCase()}</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          <hr className="border-slate-200" />

          {/* Section 2: QR Customization Controls */}
          <div className="space-y-6">
            <h2 className="text-base font-semibold text-slate-900">2. QR Code Styling</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {/* Color Presets & Pickers */}
              <div className="space-y-3">
                <span className="block text-xs font-medium text-slate-600">Color palette</span>
                <div className="flex items-center gap-2">
                  {COLOR_PRESETS.map((preset) => {
                    const selected =
                      options.fgColor.toLowerCase() === preset.fg.toLowerCase() &&
                      options.bgColor.toLowerCase() === preset.bg.toLowerCase();
                    return (
                      <button
                        key={preset.name}
                        type="button"
                        title={preset.name}
                        onClick={() =>
                          onOptionsChange({ ...options, fgColor: preset.fg, bgColor: preset.bg })
                        }
                        className={`w-9 h-9 rounded-lg border flex items-center justify-center cursor-pointer transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                          selected ? 'border-blue-600 ring-2 ring-blue-600/20' : 'border-slate-200'
                        }`}
                        style={{ backgroundColor: preset.bg }}
                      >
                        <span
                          className="w-4 h-4 rounded-sm"
                          style={{ backgroundColor: preset.fg }}
                        />
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <label className="flex items-center justify-between gap-2 px-3 py-2 border border-slate-200 rounded-lg text-xs text-slate-700 cursor-pointer">
                    <span>Code</span>
                    <input
                      type="color"
                      value={options.fgColor}
                      onChange={(e) =>
                        onOptionsChange({ ...options, fgColor: e.target.value })
                      }
                      className="w-6 h-6 rounded border-0 bg-transparent cursor-pointer"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-2 px-3 py-2 border border-slate-200 rounded-lg text-xs text-slate-700 cursor-pointer">
                    <span>Background</span>
                    <input
                      type="color"
                      value={options.bgColor}
                      onChange={(e) =>
                        onOptionsChange({ ...options, bgColor: e.target.value })
                      }
                      className="w-6 h-6 rounded border-0 bg-transparent cursor-pointer"
                    />
                  </label>
                </div>

                {lowContrastWarning && (
                  <p className="text-xs text-amber-700 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>Low contrast ({contrastRatio.toFixed(1)}:1). Cameras scan best above 4.5:1.</span>
                  </p>
                )}
              </div>

              {/* Error Correction & Frame Style */}
              <div className="space-y-4">
                <div>
                  <span className="block text-xs font-medium text-slate-600 mb-2">
                    Error correction {hasCenterLogo ? '(Locked to High for logo)' : ''}
                  </span>
                  <div className="grid grid-cols-4 gap-1 p-1 bg-slate-100 rounded-lg">
                    {(['L', 'M', 'Q', 'H'] as ErrorCorrectionLevel[]).map((lvl) => {
                      const active = (hasCenterLogo ? 'H' : options.errorLevel) === lvl;
                      return (
                        <button
                          key={lvl}
                          type="button"
                          disabled={hasCenterLogo}
                          onClick={() => onOptionsChange({ ...options, errorLevel: lvl })}
                          className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer disabled:cursor-not-allowed ${
                            active
                              ? 'bg-white text-slate-900 shadow-sm'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {lvl}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-medium text-slate-600 mb-2">Frame layout</span>
                  <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
                    <button
                      type="button"
                      onClick={() => onOptionsChange({ ...options, frameStyle: 'card' })}
                      className={`py-1.5 px-3 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                        options.frameStyle === 'card'
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Studio Card
                    </button>
                    <button
                      type="button"
                      onClick={() => onOptionsChange({ ...options, frameStyle: 'minimal' })}
                      className={`py-1.5 px-3 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                        options.frameStyle === 'minimal'
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Minimal Square
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {options.frameStyle === 'card' && (
              <div>
                <label
                  htmlFor="qr-caption-input"
                  className="block text-xs font-medium text-slate-600 mb-1"
                >
                  Printed card label (optional)
                </label>
                <input
                  id="qr-caption-input"
                  type="text"
                  maxLength={42}
                  value={options.caption}
                  onChange={(e) => onOptionsChange({ ...options, caption: e.target.value })}
                  placeholder="e.g. Scan to view photo"
                  className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-transparent"
                />
              </div>
            )}
          </div>

          <hr className="border-slate-200" />

          {/* Section 3: Center Brand Logo */}
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">3. Center Brand Logo</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Add your company logo or emblem inside the QR with automatic scan-safe padding.
                </p>
              </div>
              <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg self-start sm:self-auto shrink-0">
                {(
                  [
                    { id: 'none', label: 'None' },
                    { id: 'custom', label: 'Custom Logo' },
                    { id: 'image', label: 'Target Photo' },
                  ] as { id: LogoMode; label: string }[]
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => onOptionsChange({ ...options, logoMode: mode.id })}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      options.logoMode === mode.id
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </div>

            {options.logoMode === 'custom' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-4">
                  {options.customLogoDataUrl ? (
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-lg border border-slate-200 bg-slate-50 p-1.5 flex items-center justify-center shrink-0">
                        <img
                          src={options.customLogoDataUrl}
                          alt="Selected QR center logo"
                          className="w-full h-full object-contain"
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => logoInputRef.current?.click()}
                          className="px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap"
                        >
                          Replace Logo
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onOptionsChange({
                              ...options,
                              customLogoDataUrl: undefined,
                              logoMode: 'none',
                            })
                          }
                          className="px-3 py-1.5 text-xs font-medium text-slate-500 hover:text-red-600 rounded-lg cursor-pointer whitespace-nowrap"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => logoInputRef.current?.click()}
                      className="px-4 py-2.5 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
                    >
                      <Upload className="w-4 h-4" />
                      <span>Upload Brand Logo (PNG / SVG)</span>
                    </button>
                  )}
                </div>

                <div>
                  <span className="block text-xs font-medium text-slate-500 mb-2">
                    Or pick a studio emblem
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {STUDIO_LOGO_PRESETS.map((preset) => {
                      const active = options.customLogoDataUrl === preset.dataUrl;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() =>
                            onOptionsChange({
                              ...options,
                              logoMode: 'custom',
                              customLogoDataUrl: preset.dataUrl,
                            })
                          }
                          className={`px-2.5 py-1.5 rounded-lg border flex items-center gap-2 text-xs font-medium cursor-pointer transition-colors ${
                            active
                              ? 'border-blue-600 bg-blue-50 text-blue-700'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <img
                            src={preset.dataUrl}
                            alt={preset.name}
                            className="w-5 h-5 rounded"
                          />
                          <span>{preset.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {hasCenterLogo && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2">
                <div>
                  <span className="block text-xs font-medium text-slate-600 mb-2">
                    Logo frame shape
                  </span>
                  <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
                    {(
                      [
                        { id: 'rounded', label: 'Rounded' },
                        { id: 'circle', label: 'Circle' },
                        { id: 'square', label: 'Square' },
                      ] as { id: LogoShape; label: string }[]
                    ).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => onOptionsChange({ ...options, logoShape: s.id })}
                        className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                          options.logoShape === s.id
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3">
                  <div>
                    <div className="flex items-center justify-between text-xs font-medium text-slate-600 mb-1.5">
                      <label htmlFor="logo-size-slider">Logo size</label>
                      <span className="font-mono text-slate-900">
                        {Math.round((options.logoSizeRatio ?? 0.22) * 100)}%
                      </span>
                    </div>
                    <input
                      id="logo-size-slider"
                      type="range"
                      min={16}
                      max={26}
                      step={1}
                      value={Math.round((options.logoSizeRatio ?? 0.22) * 100)}
                      onChange={(e) =>
                        onOptionsChange({
                          ...options,
                          logoSizeRatio: Number(e.target.value) / 100,
                        })
                      }
                      className="w-full accent-blue-600 cursor-pointer"
                    />
                  </div>

                  <label className="flex items-center gap-2.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={options.logoBorderRing !== false}
                      onChange={(e) =>
                        onOptionsChange({ ...options, logoBorderRing: e.target.checked })
                      }
                      className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                    />
                    <span className="text-xs font-medium text-slate-700">
                      Add subtle border ring around logo
                    </span>
                  </label>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Dominant Visual Anchor — Live QR Output */}
        <div className="lg:col-span-5 lg:sticky lg:top-6 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900">Scannable QR Output</h2>
            {activeRecord && (
              <span className="font-mono text-xs text-slate-500">ID {activeRecord.id}</span>
            )}
          </div>

          {!activeRecord ? (
            <div className="aspect-square rounded-xl bg-slate-50 border border-slate-200 flex flex-col items-center justify-center p-8 text-center">
              <div className="w-16 h-16 rounded-xl bg-white border border-slate-200 flex items-center justify-center mb-4">
                <ScanLine className="w-7 h-7 text-slate-400" />
              </div>
              <p className="text-sm font-medium text-slate-900">Your QR code will appear here</p>
              <p className="mt-1.5 text-xs text-slate-500 max-w-xs leading-relaxed">
                Upload an image or pick a sample photo on the left to generate a live scannable QR code.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="rounded-xl bg-slate-100/80 border border-slate-200 p-6 flex items-center justify-center">
                <canvas
                  ref={canvasRef}
                  className="max-w-full h-auto rounded-lg shadow-sm"
                  style={{ maxHeight: '340px', width: 'auto' }}
                />
              </div>

              {/* Encoded URL Bar */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-2">
                  <div className="flex-1 min-w-0 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono text-xs text-slate-700 truncate">
                    {effectiveQrUrl}
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>

                {effectiveQrUrl.includes('ais-dev-') && (
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 leading-relaxed flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>
                      You are in private Dev Preview (<span className="font-mono">ais-dev-</span>). Phone cameras will prompt for AI Studio login unless you publish the app first and generate QR codes from the public URL, or verify via <strong>Test Scan This QR</strong> below.
                    </span>
                  </div>
                )}
              </div>

              {/* Export & Test Controls */}
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={handleDownloadPng}
                  className="px-4 py-2.5 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg flex items-center justify-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
                >
                  <Download className="w-4 h-4" />
                  <span>Download PNG</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadSvg}
                  className="px-4 py-2.5 text-sm font-medium text-slate-800 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg flex items-center justify-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
                >
                  <Download className="w-4 h-4" />
                  <span>Download SVG</span>
                </button>
              </div>

              <div className="pt-2 border-t border-slate-200 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={handleTriggerTestScan}
                  className="flex-1 px-4 py-2.5 text-sm font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg flex items-center justify-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
                >
                  <ScanLine className="w-4 h-4" />
                  <span>Test Scan This QR</span>
                </button>
                <button
                  type="button"
                  onClick={() => onPreviewRevealPage(activeRecord.id)}
                  className="px-3.5 py-2.5 text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                  title="Open scan destination view"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>Open View</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
