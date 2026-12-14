import { useState } from 'react';
import { ArrowLeft, Check, Copy, Download, ImageOff } from 'lucide-react';

interface PosterScanViewProps {
  imageSrc: string;
  title: string;
  onOpenEditor: () => void;
}

export function PosterScanView({ imageSrc, title, onOpenEditor }: PosterScanViewProps) {
  const [imgError, setImgError] = useState(false);
  const [copied, setCopied] = useState(false);

  function handleCopyLink() {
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
            onClick={onOpenEditor}
            className="font-display text-xl font-bold tracking-tight text-[#0B4F5C] whitespace-nowrap shrink-0 cursor-pointer"
          >
            AayulCare
          </button>

          <button
            type="button"
            onClick={onOpenEditor}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>QR Editor</span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-10 flex flex-col items-center justify-center">
        <div className="w-full bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="bg-slate-100/70 p-3 sm:p-6 flex items-center justify-center border-b border-slate-200">
            {imgError ? (
              <div className="py-20 text-center text-slate-500">
                <ImageOff className="w-8 h-8 mx-auto mb-2" />
                <p className="text-sm font-medium">{title}</p>
              </div>
            ) : (
              <img
                src={imageSrc}
                alt={title}
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="max-h-[78vh] w-auto max-w-full rounded-lg object-contain shadow-sm"
              />
            )}
          </div>

          <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="min-w-0">
              <h1 className="font-display text-lg sm:text-xl font-semibold text-slate-900 truncate">
                {title}
              </h1>
              <p className="mt-0.5 text-xs text-slate-500">
                All medical care needs · Essential medical equipment at your doorstep
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={handleCopyLink}
                className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-600" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>Share Link</span>
                  </>
                )}
              </button>
              <a
                href={imageSrc}
                download="aayulcare-poster.jpeg"
                className="px-4 py-2.5 text-sm font-medium text-white bg-[#0B4F5C] hover:bg-[#093F4A] rounded-lg flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                <span>Download Poster</span>
              </a>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
