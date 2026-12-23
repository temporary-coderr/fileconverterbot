import { useMemo, useRef, useState } from 'react';
import { FileUp, Image as ImageIcon, FileText, ShieldCheck, Zap, X, ArrowRight, Files, CheckCircle2, AlertCircle, Scissors, RotateCw, Gauge, Smartphone } from 'lucide-react';
import { PDFDocument, degrees } from 'pdf-lib';

const MB=1024*1024;
const pretty=n=>n<1024?n+' B':n<MB?(n/1024).toFixed(1)+' KB':(n/MB).toFixed(1)+' MB';
const safeName=name=>name.replace(/\.[^.]+$/,'').replace(/[^a-z0-9_-]/gi,'_').slice(0,80)||'converted';
const imageTypes=['image/png','image/jpeg','image/webp'];
const isImage=f=>imageTypes.includes(f.type)||/\.(png|jpe?g|webp)$/i.test(f.name);
const isPdfFile=f=>f.type==='application/pdf'||f.name.toLowerCase().endsWith('.pdf');

export default function App(){
 const [mode,setMode]=useState('image'),[files,setFiles]=useState([]),[format,setFormat]=useState('image/webp');
 const [quality,setQuality]=useState(80),[maxWidth,setMaxWidth]=useState('original'),[pageSize,setPageSize]=useState('a4');
 const [rotation,setRotation]=useState('90'),[busy,setBusy]=useState(false),[status,setStatus]=useState(''),[error,setError]=useState(''),[outputs,setOutputs]=useState([]),[forceBrowserDownload,setForceBrowserDownload]=useState(false);
 const input=useRef(null);
 function addOutput(blob,name){const url=URL.createObjectURL(blob);setOutputs(old=>[...old,{blob,name,url}]);}
 function clearOutputs(){setOutputs(old=>{old.forEach(item=>URL.revokeObjectURL(item.url));return [];});}
 function openBrowserVersion(){
  const appUrl='https://temporary-coderr.github.io/fileconverterbot/';
  const message='Browser version opened. Select the original file and convert it again there; the current result stays inside Telegram to keep processing private and local.';
  try{
   if(window.Telegram?.WebApp?.openLink){
    window.Telegram.WebApp.openLink(appUrl);
    setStatus(message);
    return;
   }
   const tab=window.open(appUrl,'_blank','noopener,noreferrer');
   setStatus(tab?message:'Pop-up blocked. Open '+appUrl+' in your browser.');
  }catch{
   setStatus('Open '+appUrl+' in your browser, then select the original file and convert again.');
  }
 }
 function saveOutput(item,event){
  const file=new File([item.blob],item.name,{type:item.blob.type||'application/octet-stream'});
  const isAndroidTelegram=!!window.Telegram?.WebApp&&(/Android/i.test(navigator.userAgent)||window.Telegram?.WebApp?.platform==='android');

  // Android Telegram: first try opening the in-memory file in a new browser tab.
  // This keeps the Blob local and avoids the unreliable share/save-picker prompts.
  if(isAndroidTelegram){
   event.preventDefault();
   const opened=window.open(item.url,'_blank');
   setStatus(opened
    ? 'Opened '+item.name+' in a new tab. Use the browser menu to download or save it.'
    : 'Telegram blocked the file tab. Use Open in browser below, then select the original file and convert again.');
   return;
  }

  // Desktop and ordinary browsers retain their existing save-picker/download behavior.
  // This writes the local Blob directly; no file is uploaded or re-downloaded.
  if(!forceBrowserDownload&&typeof window.showSaveFilePicker==='function'){
   const extension=item.name.match(/\.[^.]+$/)?.[0];
   const options={suggestedName:item.name};
   if(extension&&item.blob.type){
    options.types=[{description:'Converted file',accept:{[item.blob.type]:[extension]}}];
   }
   let pickerRequest;
   try{
    // Invoke before awaiting anything so the user gesture remains valid.
    pickerRequest=window.showSaveFilePicker(options);
   }catch(e){
    setForceBrowserDownload(true);
    setStatus('Device save picker is unavailable. Tap Save file again to use browser download.');
    return;
   }
   event.preventDefault();
   setStatus('Choose where to save '+item.name+' on your device…');
   Promise.resolve(pickerRequest).then(async handle=>{
    const writable=await handle.createWritable();
    await writable.write(item.blob);
    await writable.close();
    setStatus('Saved '+item.name+' to your selected device location.');
    setForceBrowserDownload(false);
   }).catch(e=>{
    if(e?.name==='AbortError'){
     setStatus('Save cancelled. Your converted file is still ready.');
    }else{
     setForceBrowserDownload(true);
     setStatus('Device save failed. Tap Save file again to use browser download.');
    }
   });
   return;
  }
  // In unsupported browsers, leave the anchor's native download untouched.
  setStatus('Browser download started for '+item.name+'. Check your Downloads.');
 }
 const pdfMode=['merge','split','rotate'].includes(mode), total=useMemo(()=>files.reduce((s,f)=>s+f.size,0),[files]);
 const deviceMemory=navigator.deviceMemory||4;
 const profile=deviceMemory>=8?{image:50,total:200,pdf:100,pdfTotal:300,label:'Higher-memory device'}:deviceMemory>=4?{image:25,total:100,pdf:50,pdfTotal:150,label:'Standard device'}:{image:12,total:50,pdf:25,pdfTotal:75,label:'Memory-conscious mode'};
 const limit=pdfMode?profile.pdf:profile.image, totalLimit=pdfMode?profile.pdfTotal:profile.total;
 const guidance=mode==='image'?'Each image':mode==='image-pdf'?'All images together':'Each PDF';
 const accepted=pdfMode?'application/pdf':'image/png,image/jpeg,image/webp';
 const titles={image:'Convert & compress images','image-pdf':'Images to PDF',merge:'Merge PDFs',split:'Split PDF into pages',rotate:'Rotate PDF pages'};
 function choose(list){
  const picked=Array.from(list||[]),valid=picked.filter(f=>pdfMode?isPdfFile(f):isImage(f));
  setError('');setStatus('');
  if(valid.length!==picked.length)setError(pdfMode?'Choose PDF files only.':'Choose PNG, JPG/JPEG, or WEBP images only.');
  if(valid.length>20)setError('Maximum 20 files per operation.'); 
  const selected=valid.slice(0,20);
  const tooLarge=selected.find(f=>f.size>limit*MB);
  const sum=selected.reduce((s,f)=>s+f.size,0);
  if(tooLarge)setError(tooLarge.name+' is larger than the suggested '+limit+' MB per-file limit for this device.');
  else if(sum>totalLimit*MB)setError('Selected files total '+pretty(sum)+'. Suggested total limit for this operation is '+totalLimit+' MB on this device.');
  setFiles(tooLarge||sum>totalLimit*MB?[]:selected);
 }
 async function imageCanvas(file){
  const bitmap=await createImageBitmap(file);let w=bitmap.width,h=bitmap.height;
  if(maxWidth!=='original'){const bound=Number(maxWidth);if(w>bound){h=Math.round(h*bound/w);w=bound;}}
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d');if(format==='image/jpeg'){ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);}
  ctx.drawImage(bitmap,0,0,w,h);bitmap.close();return canvas;
 }
 async function convertImages(){
  for(let i=0;i<files.length;i++){setStatus('Converting image '+(i+1)+' of '+files.length+'…');const f=files[i],canvas=await imageCanvas(f);
   const blob=await new Promise((res,rej)=>canvas.toBlob(b=>b?res(b):rej(Error('This image encoder is not supported on this device.')),format,quality/100));
   addOutput(blob,safeName(f.name)+'.'+format.split('/')[1].replace('jpeg','jpg'));canvas.width=canvas.height=1;
  }
 }
 async function imagesToPdf(){
  const pdf=await PDFDocument.create();
  for(let i=0;i<files.length;i++){setStatus('Building PDF page '+(i+1)+' of '+files.length+'…');const f=files[i];let img;
   if(f.type==='image/png'||f.name.toLowerCase().endsWith('.png'))img=await pdf.embedPng(await f.arrayBuffer());
   else if(f.type==='image/jpeg'||/\.jpe?g$/i.test(f.name))img=await pdf.embedJpg(await f.arrayBuffer());
   else{const bitmap=await createImageBitmap(f),c=document.createElement('canvas');c.width=bitmap.width;c.height=bitmap.height;c.getContext('2d').drawImage(bitmap,0,0);bitmap.close();const b=await new Promise(r=>c.toBlob(r,'image/png'));img=await pdf.embedPng(await b.arrayBuffer());c.width=c.height=1;}
   let pw=595.28,ph=841.89;if(img.width>img.height)[pw,ph]=[ph,pw];if(pageSize==='fit'){pw=img.width;ph=img.height;}
   const page=pdf.addPage([pw,ph]),scale=Math.min((pw-40)/img.width,(ph-40)/img.height),w=img.width*scale,h=img.height*scale;page.drawImage(img,{x:(pw-w)/2,y:(ph-h)/2,width:w,height:h});
  }
  addOutput(new Blob([await pdf.save()],{type:'application/pdf'}),'images.pdf');
 }
 async function mergePdfs(){if(files.length<2)throw Error('Select at least two PDFs to merge.');const out=await PDFDocument.create();for(let i=0;i<files.length;i++){setStatus('Adding PDF '+(i+1)+' of '+files.length+'…');const doc=await PDFDocument.load(await files[i].arrayBuffer());const pages=await out.copyPages(doc,doc.getPageIndices());pages.forEach(p=>out.addPage(p));}addOutput(new Blob([await out.save()],{type:'application/pdf'}),'merged.pdf');}
 async function splitPdf(){if(files.length!==1)throw Error('Select one PDF to split.');const src=await PDFDocument.load(await files[0].arrayBuffer());for(let i=0;i<src.getPageCount();i++){setStatus('Exporting page '+(i+1)+' of '+src.getPageCount()+'…');const out=await PDFDocument.create();const [page]=await out.copyPages(src,[i]);out.addPage(page);addOutput(new Blob([await out.save()],{type:'application/pdf'}),safeName(files[0].name)+'_page_'+(i+1)+'.pdf');}}
 async function rotatePdf(){if(files.length!==1)throw Error('Select one PDF to rotate.');const doc=await PDFDocument.load(await files[0].arrayBuffer());doc.getPages().forEach(p=>p.setRotation(degrees((p.getRotation().angle+Number(rotation))%360)));addOutput(new Blob([await doc.save()],{type:'application/pdf'}),safeName(files[0].name)+'_rotated.pdf');}
 async function run(){setBusy(true);setError('');clearOutputs();setStatus('Starting…');try{if(mode==='image')await convertImages();else if(mode==='image-pdf')await imagesToPdf();else if(mode==='merge')await mergePdfs();else if(mode==='split')await splitPdf();else await rotatePdf();setStatus('Conversion complete. Your files are ready to download.');window.Telegram?.WebApp?.HapticFeedback?.notificationOccurred?.('success');}catch(e){setError(e?.message||'Conversion failed. Try a smaller file.');setStatus('');window.Telegram?.WebApp?.HapticFeedback?.notificationOccurred?.('error');}finally{setBusy(false);}}
 const oneFile=['split','rotate'].includes(mode);
 function switchMode(next){setMode(next);setFiles([]);setError('');setStatus('');clearOutputs();}
 return <main className="shell">
  <header className="top"><div className="brandmark"><Files size={23}/></div><div className="brand">FileConverter</div><span className="local-pill"><span/> PRIVATE</span></header>
  <section className="workspace"><div className="section-head"><div><div className="eyebrow">CHOOSE A TOOL</div><h2>What do you need?</h2></div></div>
   <div className="modes">
    <button className={mode==='image'?'mode active':'mode'} onClick={()=>switchMode('image')}><ImageIcon/><span><b>Image tools</b><small>Convert · compress · resize</small></span></button>
    <button className={mode==='image-pdf'?'mode active':'mode'} onClick={()=>switchMode('image-pdf')}><FileText/><span><b>Images to PDF</b><small>Multi-image document</small></span></button>
    <button className={mode==='merge'?'mode active':'mode'} onClick={()=>switchMode('merge')}><Files/><span><b>Merge PDFs</b><small>Combine documents</small></span></button>
    <button className={mode==='split'?'mode active':'mode'} onClick={()=>switchMode('split')}><Scissors/><span><b>Split PDF</b><small>One PDF per page</small></span></button>
    <button className={mode==='rotate'?'mode active':'mode'} onClick={()=>switchMode('rotate')}><RotateCw/><span><b>Rotate PDF</b><small>Rotate every page</small></span></button>
   </div>
   <div className="dropzone" onClick={()=>input.current?.click()} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();choose(e.dataTransfer.files)}} role="button" tabIndex="0" onKeyDown={e=>e.key==='Enter'&&input.current?.click()}><input ref={input} type="file" accept={accepted} multiple={!oneFile} onChange={e=>choose(e.target.files)}/><div className="upload-icon"><FileUp size={25}/></div><b>Tap to select {pdfMode?'PDF':'image'} {oneFile?'file':'files'}</b><span>or drag and drop files here</span><small>Up to {oneFile?'1':'20'} files · processed locally</small></div>
   {files.length>0&&<div className="file-list"><div className="file-summary"><b>{files.length} selected</b><span>{pretty(total)}</span></div>{files.map((f,i)=><div className="file-row" key={f.name+i}><div className="file-icon">{pdfMode?<FileText/>:<ImageIcon/>}</div><div className="file-info"><b>{f.name}</b><small>{pretty(f.size)}</small></div><button className="remove" aria-label="Remove file" onClick={()=>setFiles(old=>old.filter((_,j)=>j!==i))}><X size={17}/></button></div>)}</div>}
   {mode==='image'&&<div className="format-control"><label>Output format</label><div className="format-grid">{[['image/png','PNG'],['image/jpeg','JPG'],['image/webp','WEBP']].map(([v,l])=><button key={v} className={format===v?'format selected':'format'} onClick={()=>setFormat(v)}>{l}</button>)}</div><label className="option-label">Maximum width</label><div className="format-grid">{[['original','Original'],['1920','1920 px'],['1280','1280 px'],['800','800 px']].map(([v,l])=><button key={v} className={maxWidth===v?'format selected':'format'} onClick={()=>setMaxWidth(v)}>{l}</button>)}</div><label className="option-label">Quality: {quality}%</label><input className="quality" type="range" min="30" max="100" step="5" value={quality} onChange={e=>setQuality(Number(e.target.value))}/><p className="pdf-note"><Gauge size={16}/> Quality mainly affects JPG and WEBP. PNG is lossless.</p></div>}
   {mode==='image-pdf'&&<div className="format-control"><label>PDF page size</label><div className="format-grid">{[['a4','A4'],['fit','Fit image']].map(([v,l])=><button key={v} className={pageSize===v?'format selected':'format'} onClick={()=>setPageSize(v)}>{l}</button>)}</div><p className="pdf-note">Each image becomes one page, in the selected order.</p></div>}
   {mode==='rotate'&&<div className="format-control"><label>Rotate pages</label><div className="format-grid">{[['90','90°'],['180','180°'],['270','270°']].map(([v,l])=><button key={v} className={rotation===v?'format selected':'format'} onClick={()=>setRotation(v)}>{l}</button>)}</div></div>}
   {mode==='merge'&&<p className="pdf-note">PDFs are merged in the order shown above. Select at least two.</p>}
   {mode==='split'&&<p className="pdf-note">Every page is saved as a separate PDF. Large page counts may trigger multiple browser downloads.</p>}
   {error&&<div className="message error"><AlertCircle size={17}/>{error}</div>}{status&&<div className="message success"><CheckCircle2 size={17}/>{status}</div>}
   <button className="convert" disabled={!files.length||busy} onClick={run}>{busy?'Working on your device…':titles[mode]}<ArrowRight size={18}/></button>
   {outputs.length>0&&<div className="downloads"><div className="download-heading"><CheckCircle2 size={19}/> {outputs.length} file{outputs.length===1?'':'s'} ready</div>{outputs.map((item,i)=><div className="download-row" key={item.name+i}><div className="download-name"><FileText size={18}/><span><b>{item.name}</b><small>{pretty(item.blob.size)} · {item.blob.type||'File'}</small></span></div><a className="download-button" href={item.url} download={item.name} onClick={e=>saveOutput(item,e)}>{window.Telegram?.WebApp&&/Android/i.test(navigator.userAgent)?'Open file':'Save file'}</a></div>)}
    {window.Telegram?.WebApp&&<div className="format-control"><p className="pdf-note"><Smartphone size={16}/> Having trouble inside Telegram? Open the browser version. For privacy, the converted file is not uploaded or transferred; select the original file and convert it again in your browser.</p><button className="download-button" type="button" onClick={openBrowserVersion}>Open in browser</button></div>}
   </div>}
   <p className="privacy-note"><ShieldCheck size={15}/> Files stay on your device.</p>
  </section>
 </main>;
}
