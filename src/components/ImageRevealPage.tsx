import { useEffect, useState } from 'react';
import { ArrowLeft, Check, Copy, Download, ImageOff } from 'lucide-react';
import { formatBytes } from '../utils/imageHelpers';

interface ImageRevealData {
  id: string;
  title: string;
  mimeType: string;
  size: number;
  width: number;
  height: number;
  createdAt: string;
  imageUrl: string;
}

interface ImageRevealPageProps {
  imageId: string;
  onBackToStudio: () => void;
}

export function ImageRevealPage({ imageId, onBackToStudio }: ImageRevealPageProps) {
  const [data, setData] = useState<ImageRevealData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setImgFailed(false);

    fetch(`/api/images/${encodeURIComponent(imageId)}`)
      .then(async (res) => {
        const body = await res.json();
        if (!res.ok) {
          throw new Error(body.error || 'Image not found.');
        }
        return body as ImageRevealData;
      })
      .then((meta) => {
        if (!cancelled) {
          setData(meta);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load image.');
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [imageId]);

  function handleCopyUrl() {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <header className="w-full bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={onBackToStudio}
            className="font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            SnapQR
          </button>

          <button
            type="button"
            onClick={onBackToStudio}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Create New QR</span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 flex flex-col items-center justify-center">
        {loading ? (
          <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="aspect-[4/3] w-full bg-slate-100 rounded-lg animate-pulse" />
            <div className="h-6 w-48 bg-slate-100 rounded animate-pulse" />
            <div className="h-4 w-64 bg-slate-100 rounded animate-pulse" />
          </div>
        ) : error || !data ? (
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-8 text-center">
            <div className="w-12 h-12 mx-auto rounded-lg bg-slate-100 flex items-center justify-center mb-4">
              <ImageOff className="w-5 h-5 text-slate-500" />
            </div>
            <h1 className="font-display text-xl font-semibold text-slate-900">
              Image unavailable
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              {error || 'This QR image could not be found or has been removed.'}
            </p>
            <button
              type="button"
              onClick={onBackToStudio}
              className="mt-6 px-5 py-2.5 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer transition-colors"
            >
              Generate a New QR Code
            </button>
          </div>
        ) : (
          <div className="w-full max-w-3xl bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="bg-slate-950/5 p-4 sm:p-6 flex items-center justify-center border-b border-slate-200">
              {imgFailed ? (
                <div className="py-16 text-center text-slate-500">
                  <ImageOff className="w-8 h-8 mx-auto mb-2" />
                  <p className="text-sm font-medium">{data.title}</p>
                </div>
              ) : (
                <img
                  src={data.imageUrl}
                  alt={data.title}
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="max-h-[70vh] w-auto max-w-full rounded-lg object-contain"
                />
              )}
            </div>

            <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="min-w-0">
                <h1 className="font-display text-xl font-semibold text-slate-900 truncate">
                  {data.title}
                </h1>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 font-mono">
                  {data.width > 0 && data.height > 0 && (
                    <>
                      <span>
                        {data.width} × {data.height} px
                      </span>
                      <span aria-hidden="true">·</span>
                    </>
                  )}
                  <span>{formatBytes(data.size)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{data.mimeType.replace('image/', '').toUpperCase()}</span>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
                >
                  {copied ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-600" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span>Copy Link</span>
                    </>
                  )}
                </button>
                <a
                  href={data.imageUrl}
                  download={`${data.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'image'}.${data.mimeType.includes('png') ? 'png' : 'jpg'}`}
                  className="px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg flex items-center gap-2 transition-colors whitespace-nowrap"
                >
                  <Download className="w-4 h-4" />
                  <span>Download Image</span>
                </a>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
