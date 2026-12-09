import test from 'node:test';
import assert from 'node:assert/strict';
import { pdfArchive, crc32 } from '../pdf-archive.mjs';
import { createSession } from '../study.mjs';
import { sessionPdf, reportLines } from '../session-pdf.mjs';
const decoder=new TextDecoder();

test('ZIP com um PDF válido por sessão, sem colisão de apelidos e com diretório consistente',async()=>{
  const at=new Date('2026-12-09T21:00:00Z');
  const sessions=[0,1,2].map(index=>createSession({code:'P-'+String(index).padStart(36,'0'),mode:'piloto',
    profile:{nickname:index===2?'Água Rosa':'Mesmo apelido',played:'nao',gridTypes:[]}},[],at.toISOString()));
  const progress=[];const archive=await pdfArchive(sessions,at,value=>progress.push(value.done));
  const data=new Uint8Array(await archive.blob.arrayBuffer());const view=new DataView(data.buffer);
  assert.equal(new Set(archive.filenames).size,3);
  assert.match(archive.filename,/2026-12-09_18-00-00\.zip$/);
  assert.deepEqual(progress,[1,2,3]);
  let offset=0;const starts=[];
  for(let index=0;index<3;index++) {
    starts.push(offset);
    assert.equal(view.getUint32(offset,true),0x04034b50);
    const size=view.getUint32(offset+18,true),length=view.getUint16(offset+26,true);
    const name=decoder.decode(data.subarray(offset+30,offset+30+length));
    assert.equal(name,archive.filenames[index]);
    assert.equal(name.includes('/'),false);
    const pdf=data.subarray(offset+30+length,offset+30+length+size);
    assert.match(decoder.decode(pdf),/^%PDF-1\.4/);
    assert.match(decoder.decode(pdf),/%%EOF\s*$/);
    assert.equal(crc32(pdf),view.getUint32(offset+14,true));
    assert.deepEqual(pdf,sessionPdf(sessions[index],at,name));
    assert.equal(reportLines(sessions[index],at,name).includes('Arquivo: '+name),true);
    offset+=30+length+size;
  }
  const directoryStart=offset;
  for(let index=0;index<3;index++) {
    assert.equal(view.getUint32(offset,true),0x02014b50);
    assert.equal(view.getUint32(offset+42,true),starts[index]);
    offset+=46+view.getUint16(offset+28,true);
  }
  assert.equal(view.getUint32(offset,true),0x06054b50);
  assert.equal(view.getUint16(offset+10,true),3);
  assert.equal(view.getUint32(offset+16,true),directoryStart);
  assert.equal(offset+22,data.length);
  assert.equal(crc32(new TextEncoder().encode('123456789')),0xcbf43926);
});
