export type ErrorCorrectionLevel = 'L' | 'M' | 'Q' | 'H';
export type FrameStyle = 'minimal' | 'card';
export type LogoMode = 'none' | 'image' | 'custom';
export type LogoShape = 'rounded' | 'circle' | 'square';
export type AppTab = 'generate' | 'scan' | 'vault';

export interface QROptions {
  fgColor: string;
  bgColor: string;
  errorLevel: ErrorCorrectionLevel;
  showCenterThumb?: boolean;
  logoMode: LogoMode;
  customLogoDataUrl?: string;
  logoShape: LogoShape;
  logoSizeRatio: number;
  logoBorderRing: boolean;
  frameStyle: FrameStyle;
  caption: string;
}

export interface StoredImageRecord {
  id: string;
  title: string;
  mimeType: string;
  size: number;
  width: number;
  height: number;
  createdAt: string;
  imageUrl: string;
  qrUrl: string;
  options: QROptions;
}

export interface DecodedScanResult {
  rawPayload: string;
  kind: 'snapqr-id' | 'direct-image' | 'external-url' | 'text';
  imageId?: string;
  imageUrl?: string;
  title?: string;
  mimeType?: string;
  size?: number;
  width?: number;
  height?: number;
  createdAt?: string;
}
