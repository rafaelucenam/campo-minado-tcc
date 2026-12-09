import { reportFilename, sessionPdf } from './session-pdf.mjs';

const encoder=new TextEncoder();
const table=Uint32Array.from({length:256},(_,index)=>{
  let crc=index;for(let bit=0;bit<8;bit++)crc=crc&1?0xedb88320^(crc>>>1):crc>>>1;
  return crc>>>0;
});
export function crc32(bytes) {
  let crc=0xffffffff;for(const byte of bytes)crc=table[(crc^byte)&255]^(crc>>>8);
  return (crc^0xffffffff)>>>0;
}
const block=length=>{const bytes=new Uint8Array(length);return {bytes,view:new DataView(bytes.buffer)};};

// ZIP sem compressão: PDFs pequenos, sem dependências e sem múltiplos pedidos de download.
export async function pdfArchive(sessions,downloadedAt=new Date(),progress=()=>{}) {
  if(!sessions.length||sessions.length>65535)throw new Error('Selecione entre 1 e 65.535 participações.');
  const local=[];const directory=[];const filenames=[];let offset=0;
  const date=((Math.max(1980,downloadedAt.getFullYear())-1980)<<9)|((downloadedAt.getMonth()+1)<<5)|downloadedAt.getDate();
  const time=(downloadedAt.getHours()<<11)|(downloadedAt.getMinutes()<<5)|(downloadedAt.getSeconds()>>1);
  for(let index=0;index<sessions.length;index++) {
    const session=sessions[index];
    const code=String(session.code).replace(/[^A-Za-z0-9_-]/g,'-').slice(0,48)||'sessao';
    const filename=reportFilename(session,downloadedAt).replace(/\.pdf$/,`_${String(index+1).padStart(3,'0')}_${code}.pdf`);
    const name=encoder.encode(filename);const content=sessionPdf(session,downloadedAt,filename);const crc=crc32(content);
    const header=block(30+name.length);const h=header.view;
    h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x800,true);
    h.setUint16(10,time,true);h.setUint16(12,date,true);h.setUint32(14,crc,true);
    h.setUint32(18,content.length,true);h.setUint32(22,content.length,true);h.setUint16(26,name.length,true);
    header.bytes.set(name,30);
    const central=block(46+name.length);const c=central.view;
    c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x800,true);
    c.setUint16(12,time,true);c.setUint16(14,date,true);c.setUint32(16,crc,true);
    c.setUint32(20,content.length,true);c.setUint32(24,content.length,true);c.setUint16(28,name.length,true);c.setUint32(42,offset,true);
    central.bytes.set(name,46);local.push(header.bytes,content);directory.push(central.bytes);filenames.push(filename);
    offset+=header.bytes.length+content.length;
    progress({done:index+1,total:sessions.length});
    if(index%10===0)await new Promise(resolve=>setTimeout(resolve,0));
  }
  const directorySize=directory.reduce((sum,entry)=>sum+entry.length,0);
  if(offset+directorySize+22>0xffffffff)throw new Error('O lote excede o tamanho permitido para este ZIP.');
  const end=block(22);const e=end.view;
  e.setUint32(0,0x06054b50,true);e.setUint16(8,sessions.length,true);e.setUint16(10,sessions.length,true);
  e.setUint32(12,directorySize,true);e.setUint32(16,offset,true);
  return {blob:new Blob([...local,...directory,end.bytes],{type:'application/zip'}),filenames,
    filename:reportFilename({profile:{nickname:'campo-minado_relatorios'}},downloadedAt).replace(/\.pdf$/,'.zip')};
}
