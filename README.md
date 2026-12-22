# FileConverterBot — Telegram Mini App

A privacy-first file converter designed to run inside Telegram. Conversion runs in the user's browser/webview; files are not uploaded to an application server.

## Current MVP
- Telegram Mini App bootstrap and mobile-first interface
- Local image conversion: PNG, JPEG, WebP (browser-supported codecs)
- Local PNG/JPEG/WEBP to PDF conversion (one image per page, with page size/orientation/margin settings; WEBP is locally rasterized to PNG before embedding)\n- Local PDF merge using pdf-lib
- Drag/drop and multi-file selection
- No file upload API or server-side conversion endpoint

## Run locally
```bash
npm install
npm run dev
```

## Build
```bash
npm run build
```
The production output is in `dist/`. Host it on an HTTPS static host (for example GitHub Pages, Cloudflare Pages, or Vercel), then configure the Telegram bot's Main Mini App URL to that address.

## Telegram setup
1. Create/manage the bot with @BotFather.
2. Host the built app over HTTPS.
3. Set the app URL as the bot's Main Mini App URL.
4. Open the app from the bot's menu button.

The frontend calls Telegram WebApp APIs when available and also works in a normal browser for development.

## Privacy and limitations
- Selected files are read locally with browser APIs. There is no upload endpoint in this app.
- Image output depends on the browser's supported canvas encoders.
- PDF merge is local; password-protected PDFs and malformed PDFs may fail.
- Very large files can exceed a phone's available memory.
- Office document conversion (DOCX/XLSX/PPTX) is not part of this initial MVP; faithful conversion needs additional specialized engines and format-specific testing.
