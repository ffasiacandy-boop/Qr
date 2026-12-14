import QRCode from 'qrcode';
import type { LogoShape, QROptions } from '../types/qr';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

function traceShapePath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  shape: LogoShape,
  roundedRadius: number
) {
  if (shape === 'circle') {
    ctx.beginPath();
    ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
    ctx.closePath();
    return;
  }
  if (shape === 'square') {
    ctx.beginPath();
    ctx.rect(x, y, size, size);
    ctx.closePath();
    return;
  }
  drawRoundedRect(ctx, x, y, size, size, roundedRadius);
}

function loadImg(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load image for QR badge'));
    img.src = src;
  });
}

export function resolveActiveLogo(options: QROptions, thumbSrc?: string): {
  src: string | null;
  isCustom: boolean;
} {
  const mode = options.logoMode ?? (options.showCenterThumb ? 'image' : 'none');
  if (mode === 'custom' && options.customLogoDataUrl) {
    return { src: options.customLogoDataUrl, isCustom: true };
  }
  if (mode === 'image' && thumbSrc) {
    return { src: thumbSrc, isCustom: false };
  }
  return { src: null, isCustom: false };
}

export async function renderQrToCanvas(
  canvas: HTMLCanvasElement,
  url: string,
  options: QROptions,
  thumbSrc?: string,
  size = 840
): Promise<void> {
  const { src: logoSrc, isCustom } = resolveActiveLogo(options, thumbSrc);
  const effectiveLevel = logoSrc ? 'H' : options.errorLevel;
  const hasCardFrame = options.frameStyle === 'card';
  const captionText = options.caption.trim();
  const hasCaption = hasCardFrame && captionText.length > 0;

  const padding = hasCardFrame ? Math.round(size * 0.08) : 0;
  const captionHeight = hasCaption ? Math.round(size * 0.11) : hasCardFrame ? Math.round(size * 0.04) : 0;
  const qrSize = size - padding * 2;
  const totalHeight = size + captionHeight;

  canvas.width = size;
  canvas.height = totalHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = hasCardFrame ? '#FFFFFF' : options.bgColor;
  ctx.fillRect(0, 0, size, totalHeight);

  const qrCanvas = document.createElement('canvas');
  await QRCode.toCanvas(qrCanvas, url, {
    width: qrSize,
    margin: hasCardFrame ? 2 : 3,
    errorCorrectionLevel: effectiveLevel,
    color: {
      dark: options.fgColor,
      light: options.bgColor,
    },
  });

  if (hasCardFrame) {
    ctx.save();
    drawRoundedRect(ctx, padding - 4, padding - 4, qrSize + 8, qrSize + 8, 16);
    ctx.fillStyle = options.bgColor;
    ctx.fill();
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  ctx.drawImage(qrCanvas, padding, padding, qrSize, qrSize);

  if (logoSrc) {
    try {
      const logoImg = await loadImg(logoSrc);
      const ratio = Math.min(0.28, Math.max(0.14, options.logoSizeRatio ?? 0.22));
      const shape: LogoShape = options.logoShape ?? 'rounded';
      const badgeSize = Math.round(qrSize * ratio);
      const badgeX = padding + (qrSize - badgeSize) / 2;
      const badgeY = padding + (qrSize - badgeSize) / 2;
      const borderPad = Math.max(8, Math.round(badgeSize * 0.12));
      const outerSize = badgeSize + borderPad * 2;
      const outerX = badgeX - borderPad;
      const outerY = badgeY - borderPad;

      // Safety knockout backdrop so QR modules never collide with logo edges
      ctx.save();
      traceShapePath(ctx, outerX, outerY, outerSize, shape, Math.round(outerSize * 0.18));
      ctx.fillStyle = options.bgColor;
      ctx.fill();
      if (options.logoBorderRing !== false) {
        ctx.strokeStyle = '#CBD5E1';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.restore();

      // Clip & draw logo
      ctx.save();
      traceShapePath(ctx, badgeX, badgeY, badgeSize, shape, Math.round(badgeSize * 0.14));
      ctx.clip();

      const aspect = logoImg.width / Math.max(1, logoImg.height);
      let drawW = badgeSize;
      let drawH = badgeSize;
      let offsetX = badgeX;
      let offsetY = badgeY;

      if (isCustom) {
        // Contain mode with subtle inner cushion for brand logos
        const innerPad = Math.round(badgeSize * 0.08);
        const targetBox = badgeSize - innerPad * 2;
        if (aspect > 1) {
          drawW = targetBox;
          drawH = targetBox / aspect;
        } else {
          drawH = targetBox;
          drawW = targetBox * aspect;
        }
        offsetX = badgeX + (badgeSize - drawW) / 2;
        offsetY = badgeY + (badgeSize - drawH) / 2;
      } else {
        // Cover mode for target photo thumbnail
        if (aspect > 1) {
          drawW = badgeSize * aspect;
          offsetX = badgeX - (drawW - badgeSize) / 2;
        } else {
          drawH = badgeSize / aspect;
          offsetY = badgeY - (drawH - badgeSize) / 2;
        }
      }

      ctx.drawImage(logoImg, offsetX, offsetY, drawW, drawH);
      ctx.restore();
    } catch {
      // Ignore logo load failures gracefully
    }
  }

  if (hasCaption) {
    ctx.save();
    ctx.fillStyle = '#0F172A';
    ctx.font = `600 ${Math.round(size * 0.038)}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const maxW = size - padding * 2;
    ctx.fillText(captionText, size / 2, size + captionHeight / 2 - Math.round(padding * 0.15), maxW);
    ctx.restore();
  }
}

function toDataUrlForSvg(src: string): Promise<string> {
  if (src.startsWith('data:')) return Promise.resolve(src);
  return fetch(src)
    .then((res) => res.blob())
    .then(
      (blob) =>
        new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () =>
            typeof reader.result === 'string'
              ? resolve(reader.result)
              : reject(new Error('Failed to encode logo'));
          reader.onerror = () => reject(new Error('Failed to encode logo'));
          reader.readAsDataURL(blob);
        })
    );
}

export async function generateQrSvgString(
  url: string,
  options: QROptions,
  thumbSrc?: string
): Promise<string> {
  const { src: logoSrc } = resolveActiveLogo(options, thumbSrc);
  const effectiveLevel = logoSrc ? 'H' : options.errorLevel;
  const svgSize = 512;

  const baseSvg = await QRCode.toString(url, {
    type: 'svg',
    width: svgSize,
    margin: 3,
    errorCorrectionLevel: effectiveLevel,
    color: {
      dark: options.fgColor,
      light: options.bgColor,
    },
  });

  if (!logoSrc) return baseSvg;

  try {
    const embeddedHref = await toDataUrlForSvg(logoSrc);
    const ratio = Math.min(0.28, Math.max(0.14, options.logoSizeRatio ?? 0.22));
    const shape: LogoShape = options.logoShape ?? 'rounded';
    const badgeSize = Math.round(svgSize * ratio);
    const badgePos = (svgSize - badgeSize) / 2;
    const pad = Math.max(6, Math.round(badgeSize * 0.12));
    const outerSize = badgeSize + pad * 2;
    const outerPos = badgePos - pad;
    const strokeAttr = options.logoBorderRing !== false ? ' stroke="#CBD5E1" stroke-width="1.5"' : '';

    const clipShape =
      shape === 'circle'
        ? `<circle cx="${svgSize / 2}" cy="${svgSize / 2}" r="${badgeSize / 2}" />`
        : `<rect x="${badgePos}" y="${badgePos}" width="${badgeSize}" height="${badgeSize}" rx="${shape === 'rounded' ? Math.round(badgeSize * 0.14) : 0}" />`;

    const bgShape =
      shape === 'circle'
        ? `<circle cx="${svgSize / 2}" cy="${svgSize / 2}" r="${outerSize / 2}" fill="${options.bgColor}"${strokeAttr} />`
        : `<rect x="${outerPos}" y="${outerPos}" width="${outerSize}" height="${outerSize}" rx="${shape === 'rounded' ? Math.round(outerSize * 0.18) : 0}" fill="${options.bgColor}"${strokeAttr} />`;

    const injection = `<defs><clipPath id="snapqr-logo-clip">${clipShape}</clipPath></defs>${bgShape}<image href="${embeddedHref.replace(/"/g, '&quot;')}" x="${badgePos}" y="${badgePos}" width="${badgeSize}" height="${badgeSize}" preserveAspectRatio="xMidYMid meet" clip-path="url(#snapqr-logo-clip)" /></svg>`;

    return baseSvg.replace(/<\/svg>\s*$/, injection);
  } catch {
    return baseSvg;
  }
}
