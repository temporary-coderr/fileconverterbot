import { useMemo, useRef, useState } from 'react';
import { FileUp, Image as ImageIcon, FileText, ShieldCheck, Zap, X, Download, ArrowRight, Files, CheckCircle2, AlertCircle } from 'lucide-react';
import { PDFDocument } from 'pdf-lib';

const pretty = n => n < 1024 ? n + ' B' : n < 1048576 ? (n/1024).toFixed(1)+' KB' : (n/1048576).toFixed(1)+' MB';
const saveBlob = (blob, name) => {
  const url = URL.createObjectURL(blob); const a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
};
const safeName = name => name.replace(/\\.[^.]+$/, '').replace(/[^a-z0-9_-]/gi, '_').slice(0,80) || 'converted';

export default function App() {
  const [files, setFiles] = useState([]);
  const [mode, setMode] = useState('image');
  const [format, setFormat] = useState('image/png');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const input = useRef(null);
  const accepted = mode === 'image' ? 'image/*' : 'application/pdf';
  const canConvert = files.length > 0 && !busy;
  const total = useMemo(() => files.reduce((n,f)=>n+f.size,0),[files]);

  function choose(list) {
    const picked = Array.from(list || []);
    setError(''); setStatus('');
    const valid = picked.filter(f => mode === 'image' ? f.type.startsWith('image/') : f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'));
    if (valid.length !== picked.length) setError(mode === 'image' ? 'Please choose image files.' : 'Please choose PDF files only.');
    setFiles(valid.slice(0,20));
  }
  async function convertImages() {
    for (const file of files) {
      const bitmap = await createImageBitmap(file);
      const canvas = document.createElement('canvas'); canvas.width = bitmap.width; canvas.height = bitmap.height;
      const ctx = canvas.getContext('2d', { alpha: format !== 'image/jpeg' });
      if (format === 'image/jpeg') { ctx.fillStyle = '#ffffff'; ctx.fillRect(0,0,canvas.width,canvas.height); }
      ctx.drawImage(bitmap,0,0); bitmap.close();
      const blob = await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('This image format is not supported by this device.')),format,0.92));
      const ext = format.split('/')[1].replace('jpeg','jpg');
      saveBlob(blob, safeName(file.name)+'.'+ext);
    }
  }
  async function mergePdfs() {
    if (files.length < 2) throw new Error('Select at least two PDF files to merge.');
    const merged = await PDFDocument.create();
    for (const file of files) {
      const doc = await PDFDocument.load(await file.arrayBuffer());
      const pages = await merged.copyPages(doc, doc.getPageIndices());
      pages.forEach(page => merged.addPage(page));
    }
    saveBlob(new Blob([await merged.save()],{type:'application/pdf'}),'merged.pdf');
  }
  async function run() {
    setBusy(true); setError(''); setStatus('');
    try {
      if (mode === 'image') await convertImages(); else await mergePdfs();
      setStatus('Conversion complete. Your file was created on this device.');
      window.Telegram?.WebApp?.HapticFeedback?.notificationOccurred?.('success');
    } catch(e) {
      setError(e?.message || 'Conversion failed. Try another file.');
      window.Telegram?.WebApp?.HapticFeedback?.notificationOccurred?.('error');
    } finally { setBusy(false); }
  }
  return <main className="shell">
    <header className="top"><div className="brandmark"><Files size={21}/></div><div><div className="brand">FileConverter</div><div className="subbrand">Your files. Your device. Your privacy.</div></div><span className="local-pill"><span/> LOCAL</span></header>
    <section className="hero"><div className="eyebrow">PRIVATE FILE TOOLS</div><h1>Convert files.<br/><em>Keep them yours.</em></h1><p>Fast conversions that run right here on your device. Your files are not uploaded to our servers.</p></section>
    <section className="trust"><div><ShieldCheck/><span><b>On-device</b><small>Processing</small></span></div><div><Zap/><span><b>No waiting</b><small>Server queue</small></span></div><div><CheckCircle2/><span><b>Private</b><small>By design</small></span></div></section>
    <section className="workspace">
      <div className="section-head"><div><div className="eyebrow">CHOOSE A TOOL</div><h2>What do you need?</h2></div></div>
      <div className="modes">
        <button className={mode==='image'?'mode active':'mode'} onClick={()=>{setMode('image');setFiles([]);setError('');setStatus('')}}><ImageIcon/><span><b>Image converter</b><small>PNG · JPG · WEBP</small></span></button>
        <button className={mode==='pdf'?'mode active':'mode'} onClick={()=>{setMode('pdf');setFiles([]);setError('');setStatus('')}}><FileText/><span><b>PDF tools</b><small>Merge PDF files</small></span></button>
      </div>
      <div className="dropzone" onClick={()=>input.current?.click()} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();choose(e.dataTransfer.files)}} role="button" tabIndex="0" onKeyDown={e=>e.key==='Enter'&&input.current?.click()}>
        <input ref={input} type="file" accept={accepted} multiple onChange={e=>choose(e.target.files)}/>
        <div className="upload-icon"><FileUp size={25}/></div><b>Tap to select {mode==='image'?'images':'PDF files'}</b><span>or drag and drop files here</span><small>Up to 20 files · Processed locally</small>
      </div>
      {files.length>0 && <div className="file-list"><div className="file-summary"><b>{files.length} selected</b><span>{pretty(total)}</span></div>{files.map((f,i)=><div className="file-row" key={f.name+i}><div className="file-icon">{mode==='image'?<ImageIcon/>:<FileText/>}</div><div className="file-info"><b>{f.name}</b><small>{pretty(f.size)}</small></div><button className="remove" aria-label="Remove file" onClick={()=>setFiles(old=>old.filter((_,j)=>j!==i))}><X size={17}/></button></div>)}</div>}
      {mode==='image' && <div className="format-control"><label>Convert images to</label><div className="format-grid">{[['image/png','PNG'],['image/jpeg','JPG'],['image/webp','WEBP']].map(([v,l])=><button key={v} className={format===v?'format selected':'format'} onClick={()=>setFormat(v)}>{l}</button>)}</div></div>}
      {mode==='pdf' && <div className="pdf-note"><Files size={17}/> Combine selected PDFs into one document, in the order shown above.</div>}
      {error && <div className="message error"><AlertCircle size={17}/>{error}</div>}
      {status && <div className="message success"><CheckCircle2 size={17}/>{status}</div>}
      <button className="convert" disabled={!canConvert} onClick={run}>{busy?'Converting on your device…':mode==='pdf'?'Merge PDF files':'Convert files'}<ArrowRight size={18}/></button>
      <p className="privacy-note"><ShieldCheck size={14}/> Files are processed in this Mini App and are not sent to our backend.</p>
    </section>
    <footer>Made for Telegram <span>·</span> Private by design</footer>
  </main>;
}