export interface LoadedImageData {
  dataUrl: string;
  width: number;
  height: number;
  size: number;
  mimeType: string;
  title: string;
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb < 10 ? 1 : 0)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MB`;
}

export function cleanFileTitle(filename: string): string {
  const base = filename.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
  return base || 'Untitled Image';
}

export function loadImageDimensions(src: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => reject(new Error('Could not read image dimensions.'));
    img.src = src;
  });
}

export async function readFileAsImageData(file: File): Promise<LoadedImageData> {
  const allowed = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif', 'image/svg+xml'];
  if (!allowed.includes(file.type)) {
    throw new Error('Unsupported format. Please choose PNG, JPG, WebP, GIF, or SVG.');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Image exceeds the 10 MB limit.');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read file.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsDataURL(file);
  });

  const { width, height } = await loadImageDimensions(dataUrl);
  return {
    dataUrl,
    width,
    height,
    size: file.size,
    mimeType: file.type === 'image/jpg' ? 'image/jpeg' : file.type,
    title: cleanFileTitle(file.name),
  };
}

export async function loadAssetAsImageData(assetUrl: string, title: string): Promise<LoadedImageData> {
  const response = await fetch(assetUrl);
  if (!response.ok) {
    throw new Error('Could not load sample image.');
  }
  const blob = await response.blob();
  const mimeType = blob.type || 'image/jpeg';

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read sample image.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read sample image.'));
    reader.readAsDataURL(blob);
  });

  const { width, height } = await loadImageDimensions(dataUrl);
  return {
    dataUrl,
    width,
    height,
    size: blob.size,
    mimeType,
    title,
  };
}

function hexToRgb(hex: string): [number, number, number] | null {
  const normalized = hex.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(normalized)) return null;
  const r = parseInt(normalized.slice(0, 2), 16);
  const g = parseInt(normalized.slice(2, 4), 16);
  const b = parseInt(normalized.slice(4, 6), 16);
  return [r, g, b];
}

function relativeLuminance(rgb: [number, number, number]): number {
  const [r, g, b] = rgb.map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function getContrastRatio(hex1: string, hex2: string): number {
  const rgb1 = hexToRgb(hex1);
  const rgb2 = hexToRgb(hex2);
  if (!rgb1 || !rgb2) return 21;
  const l1 = relativeLuminance(rgb1);
  const l2 = relativeLuminance(rgb2);
  const brightest = Math.max(l1, l2);
  const darkest = Math.min(l1, l2);
  return (brightest + 0.05) / (darkest + 0.05);
}

export function parseQrPayload(payload: string): {
  kind: 'snapqr-id' | 'direct-image' | 'external-url' | 'text';
  imageId?: string;
  url?: string;
} {
  const trimmed = payload.trim();
  if (!trimmed) return { kind: 'text' };

  if (/^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml);base64,/i.test(trimmed)) {
    return { kind: 'direct-image', url: trimmed };
  }

  try {
    const parsed = new URL(trimmed);
    const imgParam = parsed.searchParams.get('img');
    if (imgParam && /^[a-zA-Z0-9_-]{4,24}$/.test(imgParam)) {
      return { kind: 'snapqr-id', imageId: imgParam, url: trimmed };
    }

    const rawApiMatch = parsed.pathname.match(/^\/api\/images\/([a-zA-Z0-9_-]{4,24})(?:\/raw)?$/);
    if (rawApiMatch) {
      return { kind: 'snapqr-id', imageId: rawApiMatch[1], url: trimmed };
    }

    if (/\.(png|jpe?g|webp|gif|svg)(\?.*)?$/i.test(parsed.pathname)) {
      return { kind: 'direct-image', url: trimmed };
    }

    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return { kind: 'external-url', url: trimmed };
    }
  } catch {
    // Not a full URL; check relative ?img= match
    const relMatch = trimmed.match(/[?&]img=([a-zA-Z0-9_-]{4,24})/);
    if (relMatch) {
      return { kind: 'snapqr-id', imageId: relMatch[1], url: trimmed };
    }
  }

  return { kind: 'text' };
}
