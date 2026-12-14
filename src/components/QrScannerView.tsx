import { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  Camera,
  CameraOff,
  Check,
  Copy,
  Download,
  ExternalLink,
  Image as ImageIcon,
  RotateCcw,
  ScanLine,
  Upload,
  AlertTriangle,
} from 'lucide-react';
import type { DecodedScanResult } from '../types/qr';
import { formatBytes, parseQrPayload } from '../utils/imageHelpers';

interface QrScannerViewProps {
  pendingQrDataUrl: string | null;
  onClearPendingQr: () => void;
  onCreateNew: () => void;
}

type ScanInputMode = 'file' | 'camera';

export function QrScannerView({
  pendingQrDataUrl,
  onClearPendingQr,
  onCreateNew,
}: QrScannerViewProps) {
  const [inputMode, setInputMode] = useState<ScanInputMode>('file');
  const [isDragging, setIsDragging] = useState(false);
  const [isDecoding, setIsDecoding] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [result, setResult] = useState<DecodedScanResult | null>(null);
  const [scannedQrPreview, setScannedQrPreview] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const cameraCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const resolveDecodedPayload = useCallback(async (payload: string) => {
    setIsDecoding(true);
    setScanError(null);
    const parsed = parseQrPayload(payload);

    if (parsed.kind === 'snapqr-id' && parsed.imageId) {
      try {
        const res = await fetch(`/api/images/${encodeURIComponent(parsed.imageId)}`);
        const meta = await res.json();
        if (!res.ok) {
          throw new Error(meta.error || 'Linked image could not be found.');
        }
        setResult({
          rawPayload: payload,
          kind: 'snapqr-id',
          imageId: meta.id,
          imageUrl: meta.imageUrl,
          title: meta.title,
          mimeType: meta.mimeType,
          size: meta.size,
          width: meta.width,
          height: meta.height,
          createdAt: meta.createdAt,
        });
      } catch (err) {
        setScanError(err instanceof Error ? err.message : 'Failed to fetch decoded image.');
      } finally {
        setIsDecoding(false);
      }
      return;
    }

    if (parsed.kind === 'direct-image' && parsed.url) {
      setResult({
        rawPayload: payload,
        kind: 'direct-image',
        imageUrl: parsed.url,
        title: 'Decoded Image',
      });
      setIsDecoding(false);
      return;
    }

    if (parsed.kind === 'external-url' && parsed.url) {
      setResult({
        rawPayload: payload,
        kind: 'external-url',
        imageUrl: parsed.url,
      });
      setIsDecoding(false);
      return;
    }

    setResult({
      rawPayload: payload,
      kind: 'text',
    });
    setIsDecoding(false);
  }, []);

  const decodeQrFromImageSrc = useCallback(
    async (src: string) => {
      setIsDecoding(true);
      setScanError(null);
      setScannedQrPreview(src);

      try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = () => reject(new Error('Could not open QR image file.'));
          el.src = src;
        });

        const canvas = document.createElement('canvas');
        const maxDim = 1400;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));

        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas context unavailable.');

        // Paint solid white backdrop first so transparent QR PNGs decode cleanly
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: 'attemptBoth',
        });

        if (!decoded || !decoded.data) {
          setScanError(
            'No readable QR code was detected in that image. Try cropping closer or using a sharper photo.'
          );
          setIsDecoding(false);
          return;
        }

        await resolveDecodedPayload(decoded.data);
      } catch (err) {
        setScanError(err instanceof Error ? err.message : 'Failed to decode QR code.');
        setIsDecoding(false);
      }
    },
    [resolveDecodedPayload]
  );

  // Handle auto test-scan passed from Generate Studio
  useEffect(() => {
    if (pendingQrDataUrl) {
      stopCamera();
      setInputMode('file');
      decodeQrFromImageSrc(pendingQrDataUrl);
      onClearPendingQr();
    }
  }, [pendingQrDataUrl, decodeQrFromImageSrc, onClearPendingQr, stopCamera]);

  async function handleFileUpload(file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        decodeQrFromImageSrc(reader.result);
      }
    };
    reader.onerror = () => setScanError('Unable to read selected file.');
    reader.readAsDataURL(file);
  }

  async function startCamera() {
    setCameraError(null);
    setScanError(null);
    setResult(null);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Camera access is not supported in this browser. Please upload a QR image instead.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });

      streamRef.current = stream;
      setCameraActive(true);

      // Attach stream after state renders video element
      requestAnimationFrame(() => {
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        video.setAttribute('playsinline', 'true');
        video.play().catch(() => {
          setCameraError('Unable to start camera playback.');
        });

        const scanFrame = () => {
          if (!streamRef.current || !videoRef.current || !cameraCanvasRef.current) return;
          const vid = videoRef.current;
          const cvs = cameraCanvasRef.current;

          if (vid.readyState === vid.HAVE_ENOUGH_DATA && vid.videoWidth > 0) {
            cvs.width = vid.videoWidth;
            cvs.height = vid.videoHeight;
            const ctx = cvs.getContext('2d');
            if (ctx) {
              ctx.drawImage(vid, 0, 0, cvs.width, cvs.height);
              const imgData = ctx.getImageData(0, 0, cvs.width, cvs.height);
              const code = jsQR(imgData.data, imgData.width, imgData.height, {
                inversionAttempts: 'attemptBoth',
              });

              if (code && code.data) {
                // Highlight detected QR outline
                ctx.strokeStyle = '#2563EB';
                ctx.lineWidth = 4;
                ctx.beginPath();
                ctx.moveTo(code.location.topLeftCorner.x, code.location.topLeftCorner.y);
                ctx.lineTo(code.location.topRightCorner.x, code.location.topRightCorner.y);
                ctx.lineTo(code.location.bottomRightCorner.x, code.location.bottomRightCorner.y);
                ctx.lineTo(code.location.bottomLeftCorner.x, code.location.bottomLeftCorner.y);
                ctx.closePath();
                ctx.stroke();

                const snapshot = cvs.toDataURL('image/png');
                setScannedQrPreview(snapshot);
                stopCamera();
                resolveDecodedPayload(code.data);
                return;
              }
            }
          }
          rafRef.current = requestAnimationFrame(scanFrame);
        };

        rafRef.current = requestAnimationFrame(scanFrame);
      });
    } catch (err) {
      stopCamera();
      const message =
        err instanceof Error && err.name === 'NotAllowedError'
          ? 'Camera permission was denied. Allow camera access or upload a QR code image.'
          : 'Could not access camera on this device. You can upload a QR code image instead.';
      setCameraError(message);
    }
  }

  function handleResetScan() {
    setResult(null);
    setScanError(null);
    setScannedQrPreview(null);
    if (inputMode === 'camera') {
      startCamera();
    }
  }

  function handleCopyPayload() {
    if (!result?.rawPayload) return;
    navigator.clipboard.writeText(result.rawPayload);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 1800);
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFileUpload(file);
          e.target.value = '';
        }}
      />

      <div className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h1
            className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900"
            style={{ textWrap: 'balance' }}
          >
            Scan a QR code to reveal its image
          </h1>
          <p className="mt-2 text-base text-slate-600 leading-relaxed">
            Use your device camera or drop any QR code PNG/photo below to decode and display the linked image immediately.
          </p>
        </div>

        {/* Mode Segmented Control */}
        <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start sm:self-auto shrink-0">
          <button
            type="button"
            onClick={() => {
              stopCamera();
              setInputMode('file');
              setScanError(null);
            }}
            className={`px-3.5 py-2 text-sm font-medium rounded-md flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
              inputMode === 'file'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Upload className="w-4 h-4" />
            <span>Upload QR</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setInputMode('camera');
              setResult(null);
              startCamera();
            }}
            className={`px-3.5 py-2 text-sm font-medium rounded-md flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
              inputMode === 'camera'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Camera className="w-4 h-4" />
            <span>Live Camera</span>
          </button>
        </div>
      </div>

      {scanError && (
        <div
          role="alert"
          className="mb-6 flex items-center gap-2.5 px-4 py-3 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-900"
        >
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
          <span>{scanError}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Scanner Input */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">
              {inputMode === 'camera' ? 'Camera Viewfinder' : 'QR Image Input'}
            </h2>
            {scannedQrPreview && inputMode === 'file' && (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="text-sm font-medium text-blue-600 hover:text-blue-700 cursor-pointer whitespace-nowrap"
              >
                Choose another QR
              </button>
            )}
          </div>

          {inputMode === 'camera' ? (
            <div className="space-y-4">
              {cameraError ? (
                <div className="aspect-square rounded-xl bg-slate-50 border border-slate-200 p-6 flex flex-col items-center justify-center text-center">
                  <CameraOff className="w-8 h-8 text-slate-400 mb-3" />
                  <p className="text-sm font-medium text-slate-900">Camera unavailable</p>
                  <p className="mt-1.5 text-xs text-slate-600 max-w-xs">{cameraError}</p>
                  <button
                    type="button"
                    onClick={() => setInputMode('file')}
                    className="mt-4 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
                  >
                    Upload QR File Instead
                  </button>
                </div>
              ) : (
                <div className="relative aspect-square rounded-xl overflow-hidden bg-slate-950 border border-slate-200 flex items-center justify-center">
                  <video
                    ref={videoRef}
                    muted
                    playsInline
                    className="w-full h-full object-cover"
                  />
                  <canvas ref={cameraCanvasRef} className="hidden" />
                  {cameraActive && (
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                      <div className="w-56 h-56 border-2 border-blue-500/80 rounded-2xl shadow-[0_0_0_9999px_rgba(15,23,42,0.38)]" />
                    </div>
                  )}
                  {!cameraActive && !result && (
                    <span className="text-xs text-slate-300">Starting camera...</span>
                  )}
                </div>
              )}

              {cameraActive && (
                <button
                  type="button"
                  onClick={stopCamera}
                  className="w-full py-2.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer transition-colors"
                >
                  Stop Camera
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-4">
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
                  if (file) handleFileUpload(file);
                }}
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                className={`border-2 border-dashed rounded-xl p-6 text-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  isDragging
                    ? 'border-blue-600 bg-blue-50/50'
                    : 'border-slate-300 bg-slate-50/60 hover:border-slate-400 hover:bg-slate-50'
                }`}
              >
                {scannedQrPreview ? (
                  <div className="space-y-3">
                    <img
                      src={scannedQrPreview}
                      alt="Uploaded QR code"
                      className="max-h-56 mx-auto rounded-lg border border-slate-200 bg-white p-2"
                    />
                    <p className="text-xs text-slate-500">Click or drop a different QR image</p>
                  </div>
                ) : (
                  <div className="py-8">
                    <div className="w-12 h-12 mx-auto rounded-lg bg-white border border-slate-200 flex items-center justify-center mb-4">
                      <ScanLine className="w-5 h-5 text-slate-700" />
                    </div>
                    <p className="text-sm font-semibold text-slate-900">
                      {isDecoding ? 'Decoding QR code...' : 'Drop a QR code image or click to browse'}
                    </p>
                    <p className="mt-1.5 text-xs text-slate-500">
                      Supports PNG, JPG, WebP, or screenshots containing a QR code
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Revealed Image Stage */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900">Decoded Image Result</h2>
            {result && (
              <button
                type="button"
                onClick={handleResetScan}
                className="text-sm font-medium text-slate-600 hover:text-slate-900 flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Scan another</span>
              </button>
            )}
          </div>

          {!result ? (
            <div className="min-h-[360px] rounded-xl bg-slate-50 border border-slate-200 flex flex-col items-center justify-center p-8 text-center">
              <div className="w-16 h-16 rounded-xl bg-white border border-slate-200 flex items-center justify-center mb-4">
                <ImageIcon className="w-7 h-7 text-slate-400" />
              </div>
              <p className="text-sm font-medium text-slate-900">
                {isDecoding ? 'Reading QR data and fetching image...' : 'Waiting for a QR code scan'}
              </p>
              <p className="mt-1.5 text-xs text-slate-500 max-w-sm leading-relaxed">
                Once a QR code is scanned, the hidden image will appear right here in full clarity.
              </p>
            </div>
          ) : result.kind === 'snapqr-id' || result.kind === 'direct-image' ? (
            <div className="space-y-5">
              <div className="rounded-xl bg-slate-950/5 border border-slate-200 p-4 flex items-center justify-center">
                <img
                  src={result.imageUrl}
                  alt={result.title || 'Decoded image'}
                  referrerPolicy="no-referrer"
                  className="max-h-[420px] w-auto max-w-full rounded-lg object-contain"
                />
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="min-w-0">
                  <h3 className="font-display text-lg font-semibold text-slate-900 truncate">
                    {result.title || 'Decoded Image'}
                  </h3>
                  {(result.width || result.size || result.mimeType) && (
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 font-mono">
                      {result.width && result.height ? (
                        <>
                          <span>
                            {result.width} × {result.height} px
                          </span>
                          <span aria-hidden="true">·</span>
                        </>
                      ) : null}
                      {result.size ? (
                        <>
                          <span>{formatBytes(result.size)}</span>
                          <span aria-hidden="true">·</span>
                        </>
                      ) : null}
                      {result.mimeType && (
                        <span>{result.mimeType.replace('image/', '').toUpperCase()}</span>
                      )}
                    </div>
                  )}
                </div>

                {result.imageUrl && (
                  <a
                    href={result.imageUrl}
                    download={`decoded-${result.imageId || 'image'}.png`}
                    className="px-4 py-2.5 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg flex items-center justify-center gap-2 shrink-0 transition-colors whitespace-nowrap"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download Image</span>
                  </a>
                )}
              </div>

              <div className="pt-4 border-t border-slate-200 flex items-center gap-2">
                <div className="flex-1 min-w-0 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono text-xs text-slate-600 truncate">
                  {result.rawPayload}
                </div>
                <button
                  type="button"
                  onClick={handleCopyPayload}
                  className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  {copiedUrl ? (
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
            </div>
          ) : (
            <div className="space-y-4 p-6 rounded-xl bg-slate-50 border border-slate-200">
              <p className="text-xs font-medium text-slate-500">
                This QR code points to {result.kind === 'external-url' ? 'an external link' : 'plain text'} rather than a SnapQR image:
              </p>
              <div className="p-3 bg-white border border-slate-200 rounded-lg font-mono text-xs text-slate-800 break-all">
                {result.rawPayload}
              </div>
              <div className="flex flex-wrap items-center gap-3">
                {result.kind === 'external-url' && result.imageUrl && (
                  <a
                    href={result.imageUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg inline-flex items-center gap-2"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>Open Link</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={onCreateNew}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer"
                >
                  Create an Image QR
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
