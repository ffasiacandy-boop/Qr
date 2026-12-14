import { useState } from 'react';
import { Check, Copy, ExternalLink, QrCode, Trash2 } from 'lucide-react';
import type { StoredImageRecord } from '../types/qr';
import { formatBytes } from '../utils/imageHelpers';

interface VaultViewProps {
  records: StoredImageRecord[];
  onOpenInStudio: (record: StoredImageRecord) => void;
  onPreviewReveal: (id: string) => void;
  onDeleteRecord: (id: string) => void;
  onCreateFirst: () => void;
}

export function VaultView({
  records,
  onOpenInStudio,
  onPreviewReveal,
  onDeleteRecord,
  onCreateFirst,
}: VaultViewProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  function handleCopy(id: string, url: string) {
    navigator.clipboard.writeText(url);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1600);
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900">
            Saved QR Vault
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Quick access to the image QR codes you generated on this browser.
          </p>
        </div>
      </div>

      {records.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl py-16 px-6 text-center max-w-xl mx-auto">
          <div className="w-12 h-12 mx-auto rounded-lg bg-slate-100 flex items-center justify-center mb-4">
            <QrCode className="w-6 h-6 text-slate-500" />
          </div>
          <h2 className="font-display text-lg font-semibold text-slate-900">
            No saved QR codes yet
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            Upload an image in the studio to generate your first scannable QR code.
          </p>
          <button
            type="button"
            onClick={onCreateFirst}
            className="mt-6 px-5 py-2.5 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer transition-colors"
          >
            Create Image QR
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {records.map((item) => (
            <article
              key={item.id}
              className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
            >
              <button
                type="button"
                onClick={() => onOpenInStudio(item)}
                className="aspect-[16/10] w-full bg-slate-100 overflow-hidden cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                <img
                  src={item.imageUrl}
                  alt={item.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover hover:scale-[1.02] transition-transform duration-200"
                />
              </button>

              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div>
                  <h3 className="font-semibold text-slate-900 truncate">{item.title}</h3>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 font-mono">
                    <span>ID {item.id}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatBytes(item.size)}</span>
                    {item.width > 0 && item.height > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>
                          {item.width}×{item.height}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-200 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenInStudio(item)}
                      className="px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md cursor-pointer transition-colors whitespace-nowrap"
                    >
                      Edit QR
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopy(item.id, item.qrUrl)}
                      className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
                    >
                      {copiedId === item.id ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Link</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onPreviewReveal(item.id)}
                      title="Open scan destination view"
                      className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100 cursor-pointer"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteRecord(item.id)}
                      title="Remove from vault"
                      className="p-1.5 text-slate-500 hover:text-red-600 rounded-md hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
