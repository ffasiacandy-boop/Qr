import { useState } from 'react';
import { Download, ImageOff } from 'lucide-react';

interface PosterScanViewProps {
  imageSrc: string;
  title: string;
}

export function PosterScanView({ imageSrc, title }: PosterScanViewProps) {
  const [imgError, setImgError] = useState(false);

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <header className="w-full bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
          <span className="font-display text-xl font-bold tracking-tight text-[#0B4F5C] whitespace-nowrap shrink-0">
            AayulCare
          </span>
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

            <div className="shrink-0">
              <a
                href={imageSrc}
                download="aayulcare-poster.jpeg"
                className="px-4 py-2.5 text-sm font-medium text-white bg-[#0B4F5C] hover:bg-[#093F4A] rounded-lg inline-flex items-center gap-2 transition-colors whitespace-nowrap"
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
