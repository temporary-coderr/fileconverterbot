# FileConverterBot — Telegram Mini App

Privacy-first file tools designed to run in Telegram's embedded webview. File bytes are processed locally by browser APIs and pdf-lib; this app has no file-upload or server-side conversion endpoint.

## Included tools
- Image conversion: PNG, JPG/JPEG and WEBP (limited by browser codec support)
- Image compression/quality control for JPG and WEBP, plus resize by maximum width
- Images to PDF: A4 or fit-to-image pages
- Merge multiple PDFs in selected order
- Split one PDF into one-page PDF files
- Rotate all pages in a PDF by 90, 180 or 270 degrees
- Multi-file selection, per-operation progress text and local downloads

## Device-aware file guidance
The app reads `navigator.deviceMemory` when the browser exposes it and chooses cautious starting limits. Current profiles:
- Higher-memory (8 GB+ reported): image 50 MB/file and 200 MB total; PDF 100 MB/file and 300 MB total
- Standard (4–7 GB reported or default): image 25 MB/file and 100 MB total; PDF 50 MB/file and 150 MB total
- Memory-conscious (under 4 GB reported): image 12 MB/file and 50 MB total; PDF 25 MB/file and 75 MB total

These are suggested safety limits, not a guaranteed maximum. Browser memory reporting is approximate and may be unavailable; actual capacity depends on image dimensions, PDF page count, free RAM, browser/webview and other apps. The app also limits selection to 20 files (single-file tools accept one). Users should try smaller batches if a device struggles.

## Not included yet
DOCX/XLSX/PPTX conversion, PDF OCR/editing, PDF-to-image export, audio/video transcoding and archive tools are not claimed as supported. These need larger format-specific WebAssembly engines and device testing before being advertised as reliable.

## Run locally
```bash
npm install
npm run dev
npm run build
```

Host the production `dist/` folder over HTTPS, then configure the Telegram bot's Main Mini App URL in @BotFather. The Telegram bot process itself needs `BOT_TOKEN` and `MINI_APP_URL` configured separately.

## Privacy and limitations
- Selected files are read in the Mini App; there is no application upload endpoint.
- Browser codec support varies by device.
- Password-protected PDFs and malformed PDFs may fail to load.
- Splitting a large PDF may initiate many downloads; browsers can ask the user to allow multiple downloads.
- This app uses Telegram's embedded webview, which is browser technology inside Telegram; users do not need to leave Telegram for normal use.
