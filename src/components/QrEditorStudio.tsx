import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  ExternalLink,
  Image as ImageIcon,
  RotateCcw,
  Upload,
} from 'lucide-react';
import type {
  ErrorCorrectionLevel,
  LogoMode,
  LogoShape,
  QROptions,
} from '../types/qr';
import { getContrastRatio, readFileAsImageData } from '../utils/imageHelpers';
import { generateQrSvgString, renderQrToCanvas } from '../utils/qrRenderer';

export const DEFAULT_POSTER_URL = './aayulcare-poster.jpeg';
export const DEFAULT_POSTER_TITLE = 'AayulCare — Recover at Home';

const COLOR_PRESETS = [
  { name: 'AayulCare Teal', fg: '#0B4F5C', bg: '#FFFFFF' },
  { name: 'Ink Black', fg: '#0F172A', bg: '#FFFFFF' },
  { name: 'Cobalt', fg: '#1D4ED8', bg: '#FFFFFF' },
  { name: 'Burgundy', fg: '#881337', bg: '#FFFFFF' },
  { name: 'Teal Card', fg: '#FFFFFF', bg: '#0B4F5C' },
];

function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const BRAND_MARK_PRESETS = [
  {
    id: 'aayul-care',
    name: 'Care Cross',
    dataUrl: svgToDataUrl(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#0B4F5C"/><path d="M27 16h10v11h11v10H37v11H27V37H16V27h11V16z" fill="#FBBF24"/></svg>'
    ),
  },
  {
    id: 'medical-heart',
    name: 'Medical Pulse',
    dataUrl: svgToDataUrl(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#FFFFFF" stroke="#0B4F5C" stroke-width="4"/><path d="M14 34h10l4-10 7 20 5-13 4 3h6" fill="none" stroke="#0B4F5C" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>'
    ),
  },
  {
    id: 'shield',
    name: 'Trusted Care',
    dataUrl: svgToDataUrl(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#0F172A"/><path d="M32 14l15 6v12c0 10-6.5 16.5-15 19-8.5-2.5-15-9-15-19V20l15-6z" fill="none" stroke="#FFFFFF" stroke-width="3.5" stroke-linejoin="round"/><path d="M26 32l4 4 8-8" fill="none" stroke="#FBBF24" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></svg>'
    ),
  },
];

export type DestinationMode = 'poster-page' | 'direct-image';

interface QrEditorStudioProps {
  imageSrc: string;
  imageTitle: string;
  isCustomImage: boolean;
  options: QROptions;
  baseUrl: string;
  destinationMode: DestinationMode;
  onBaseUrlChange: (url: string) => void;
  onDestinationModeChange: (mode: DestinationMode) => void;
  onOptionsChange: (options: QROptions) => void;
  onReplaceImage: (dataUrl: string, title: string) => void;
  onResetDefaultImage: () => void;
  onPreviewScanView: () => void;
}

export function QrEditorStudio({
  imageSrc,
  imageTitle,
  isCustomImage,
  options,
  baseUrl,
  destinationMode,
  onBaseUrlChange,
  onDestinationModeChange,
  onOptionsChange,
  onReplaceImage,
  onResetDefaultImage,
  onPreviewScanView,
}: QrEditorStudioProps) {
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  const normalizedBase = baseUrl.trim().replace(/\/+$/, '') || window.location.origin;
  const encodedQrTarget =
    destinationMode === 'direct-image'
      ? `${normalizedBase}/aayulcare-poster.jpeg`
      : `${normalizedBase}/?view=poster`;

  const hasCenterLogo =
    options.logoMode === 'image' ||
    (options.logoMode === 'custom' && Boolean(options.customLogoDataUrl));

  const contrastRatio = getContrastRatio(options.fgColor, options.bgColor);
  const lowContrastWarning = contrastRatio < 4.5;
  const isPrivatePreviewUrl = normalizedBase.includes('ais-dev-');

  useEffect(() => {
    setImgFailed(false);
  }, [imageSrc]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    renderQrToCanvas(canvas, encodedQrTarget, options, imageSrc, 960).catch((err) => {
      if (!cancelled) {
        console.error('QR render failed:', err);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [encodedQrTarget, options, imageSrc]);

  async function handleImageUpload(file: File) {
    try {
      setErrorMsg(null);
      const loaded = await readFileAsImageData(file);
      onReplaceImage(loaded.dataUrl, loaded.title);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load image.');
    }
  }

  async function handleLogoUpload(file: File) {
    try {
      setErrorMsg(null);
      const loaded = await readFileAsImageData(file);
      onOptionsChange({
        ...options,
        logoMode: 'custom',
        customLogoDataUrl: loaded.dataUrl,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load logo.');
    }
  }

  function handleDownloadPng() {
    if (!canvasRef.current) return;
    const dataUrl = canvasRef.current.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = 'aayulcare-qr-code.png';
    a.click();
  }

  async function handleDownloadSvg() {
    const svg = await generateQrSvgString(encodedQrTarget, options, imageSrc);
    const blob = new Blob([svg], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'aayulcare-qr-code.svg';
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleCopyUrl() {
    navigator.clipboard.writeText(encodedQrTarget);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      {/* Strict 3-Zone Top Bar */}
      <header className="w-full bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <span className="font-display text-xl font-bold tracking-tight text-[#0B4F5C] whitespace-nowrap shrink-0">
            AayulCare QR
          </span>

          <nav aria-label="Primary" className="flex items-center gap-6 sm:gap-8">
            <span className="py-2 text-sm font-medium border-b-2 border-[#0B4F5C] text-slate-900 whitespace-nowrap shrink-0">
              QR Editor
            </span>
            <button
              type="button"
              onClick={onPreviewScanView}
              className="py-2 text-sm font-medium border-b-2 border-transparent text-slate-500 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Scan Preview
            </button>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={handleDownloadPng}
              className="px-4 py-2 text-sm font-medium text-white bg-[#0B4F5C] hover:bg-[#093F4A] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4F5C] focus-visible:ring-offset-2"
            >
              Download PNG
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <input
          ref={imageInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleImageUpload(file);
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
            if (file) handleLogoUpload(file);
            e.target.value = '';
          }}
        />

        <div className="mb-8 max-w-2xl">
          <h1
            className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900"
            style={{ textWrap: 'balance' }}
          >
            Customize your AayulCare poster QR code
          </h1>
          <p className="mt-2 text-base text-slate-600 leading-relaxed">
            Edit colors, frame, center brand logo, and your live GitHub Pages or deployed URL. Scanning the generated QR code opens the AayulCare poster directly.
          </p>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="mb-6 flex items-center gap-2.5 px-4 py-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800"
          >
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: QR Code Editor */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-8">
            {/* 1. Target Poster & Live URL */}
            <div className="space-y-5">
              <div className="flex items-center justify-between gap-4">
                <h2 className="text-base font-semibold text-slate-900">1. Poster & Scan Link</h2>
                <div className="flex items-center gap-3">
                  {isCustomImage && (
                    <button
                      type="button"
                      onClick={onResetDefaultImage}
                      className="text-xs font-medium text-slate-500 hover:text-slate-900 flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reset to AayulCare</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => imageInputRef.current?.click()}
                    className="text-xs font-medium text-[#0B4F5C] hover:underline cursor-pointer whitespace-nowrap"
                  >
                    Change image
                  </button>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center">
                <div className="w-24 aspect-[3/4] rounded-lg overflow-hidden bg-slate-100 border border-slate-200 shrink-0 flex items-center justify-center">
                  {imgFailed ? (
                    <ImageIcon className="w-5 h-5 text-slate-400" />
                  ) : (
                    <img
                      src={imageSrc}
                      alt={imageTitle}
                      referrerPolicy="no-referrer"
                      onError={() => setImgFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>

                <div className="flex-1 min-w-0 w-full space-y-3">
                  <div>
                    <span className="block text-sm font-semibold text-slate-900 truncate">
                      {imageTitle}
                    </span>
                    <span className="block text-xs text-slate-500 mt-0.5">
                      Bundled statically in <span className="font-mono">public/aayulcare-poster.jpeg</span> for GitHub deployment
                    </span>
                  </div>

                  <div>
                    <span className="block text-xs font-medium text-slate-600 mb-1.5">
                      When scanned, open:
                    </span>
                    <div className="inline-grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
                      <button
                        type="button"
                        onClick={() => onDestinationModeChange('poster-page')}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                          destinationMode === 'poster-page'
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Poster Viewer Page
                      </button>
                      <button
                        type="button"
                        onClick={() => onDestinationModeChange('direct-image')}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                          destinationMode === 'direct-image'
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Direct JPEG File
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label
                    htmlFor="deployed-base-url"
                    className="block text-xs font-medium text-slate-600"
                  >
                    Live Deployed URL (set your GitHub Pages / Vercel / Netlify URL before printing)
                  </label>
                  {(() => {
                    const currentPath = window.location.pathname.endsWith('/index.html')
                      ? window.location.pathname.slice(0, -'/index.html'.length)
                      : window.location.pathname;
                    const currentFullBase = `${window.location.origin}${currentPath}`.replace(/\/+$/, '');
                    return baseUrl !== currentFullBase ? (
                      <button
                        type="button"
                        onClick={() => onBaseUrlChange(currentFullBase)}
                        className="text-xs font-medium text-[#0B4F5C] hover:underline cursor-pointer whitespace-nowrap"
                      >
                        Use current URL
                      </button>
                    ) : null;
                  })()}
                </div>
                <input
                  id="deployed-base-url"
                  type="url"
                  value={baseUrl}
                  onChange={(e) => onBaseUrlChange(e.target.value)}
                  placeholder="https://yourname.github.io/aayulcare-qr"
                  className="w-full px-3 py-2 text-sm font-mono text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B4F5C] focus:border-transparent"
                />
              </div>
            </div>

            <hr className="border-slate-200" />

            {/* 2. QR Code Styling */}
            <div className="space-y-6">
              <h2 className="text-base font-semibold text-slate-900">2. QR Code Styling</h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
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
                          className={`w-9 h-9 rounded-lg border flex items-center justify-center cursor-pointer transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4F5C] ${
                            selected ? 'border-[#0B4F5C] ring-2 ring-[#0B4F5C]/20' : 'border-slate-200'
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
                      <span>
                        Low contrast ({contrastRatio.toFixed(1)}:1). Cameras scan best above 4.5:1.
                      </span>
                    </p>
                  )}
                </div>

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
                    <span className="block text-xs font-medium text-slate-600 mb-2">
                      Frame layout
                    </span>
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
                    placeholder="e.g. Scan for AayulCare Services"
                    className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B4F5C] focus:border-transparent"
                  />
                </div>
              )}
            </div>

            <hr className="border-slate-200" />

            {/* 3. Center Brand Logo */}
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">3. Center Brand Logo</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Embed the AayulCare logo or a clean emblem with scan-safe knockout padding.
                  </p>
                </div>
                <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg self-start sm:self-auto shrink-0">
                  {(
                    [
                      { id: 'none', label: 'None' },
                      { id: 'custom', label: 'Custom Logo' },
                      { id: 'image', label: 'Poster Thumb' },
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
                      Or pick a care emblem
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      {BRAND_MARK_PRESETS.map((preset) => {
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
                                ? 'border-[#0B4F5C] bg-teal-50 text-[#0B4F5C]'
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
                        className="w-full accent-[#0B4F5C] cursor-pointer"
                      />
                    </div>

                    <label className="flex items-center gap-2.5 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={options.logoBorderRing !== false}
                        onChange={(e) =>
                          onOptionsChange({ ...options, logoBorderRing: e.target.checked })
                        }
                        className="w-4 h-4 rounded border-slate-300 text-[#0B4F5C] focus:ring-[#0B4F5C]"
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
          <div className="lg:col-span-5 lg:sticky lg:top-6 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">Scannable QR Output</h2>
              <span className="font-mono text-xs text-slate-500">High DPI</span>
            </div>

            <div className="rounded-xl bg-slate-100/80 border border-slate-200 p-6 flex items-center justify-center">
              <canvas
                ref={canvasRef}
                className="max-w-full h-auto rounded-lg shadow-sm"
                style={{ maxHeight: '360px', width: 'auto' }}
              />
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center gap-2">
                <div className="flex-1 min-w-0 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono text-xs text-slate-700 truncate">
                  {encodedQrTarget}
                </div>
                <button
                  type="button"
                  onClick={handleCopyUrl}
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

              {isPrivatePreviewUrl && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 leading-relaxed flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    Currently pointing to private preview (<span className="font-mono">ais-dev-</span>). Once you push to GitHub and deploy (GitHub Pages / Vercel / Netlify), paste your public site URL above or open the deployed site to download the final print QR.
                  </span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleDownloadPng}
                className="px-4 py-2.5 text-sm font-medium text-white bg-[#0B4F5C] hover:bg-[#093F4A] rounded-lg flex items-center justify-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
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

            <div className="pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={onPreviewScanView}
                className="w-full px-4 py-2.5 text-sm font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg flex items-center justify-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
              >
                <ExternalLink className="w-4 h-4" />
                <span>Preview What Phone Scanners See</span>
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
