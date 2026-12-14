# AayulCare QR Studio

Static-ready React + Vite app for customizing a branded QR code for the **AayulCare** poster (`public/aayulcare-poster.jpeg`). When anyone scans the generated QR code, the AayulCare poster opens directly in their mobile browser.

## Features

- **Preloaded AayulCare Poster**: Bundled directly in `public/aayulcare-poster.jpeg` so it works on any static host without an external database.
- **QR Code Editor**: Customize foreground/background colors, error correction level (`L`, `M`, `Q`, `H`), studio card frame & printed label, and center brand logo (PNG/SVG upload or built-in emblems).
- **High-DPI Exports**: Download print-ready **PNG** or vector **SVG** QR codes.
- **Scan Destination View**: Opening `/?view=poster` (or `/aayulcare-poster.jpeg`) displays the poster cleanly on mobile and desktop with a direct download button.

## Local Development

```bash
npm install
npm run dev
```

## Deploy via GitHub Pages (Automatic)

This repository includes `.github/workflows/deploy.yml` to build and deploy automatically:

1. Push this repository to GitHub (`main` branch).
2. In your GitHub repo, go to **Settings → Pages → Build and deployment → Source** and select **GitHub Actions** (not "Deploy from a branch", otherwise GitHub serves raw unbuilt files and shows a blank page).
3. Wait ~1 minute for the **Deploy to GitHub Pages** action to finish, then open your live Pages URL and download your final print QR code.

## Deploy via Vercel or Netlify

- **Build command**: `npm run build`
- **Output directory**: `dist`

