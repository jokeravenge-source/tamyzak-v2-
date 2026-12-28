// @vitest-environment node
import {test} from "vitest";
import assert from "node:assert/strict";
import {bulkTopicId,bulkTopicTitle,parseStoredTopicZip} from "./questionBankBulk.ts";
const index={"phys-1-1":{subject:"physics" as const,chapterKey:"phys-1",ar:"المكثف",en:"Capacitor"}};
const encoder=new TextEncoder();
function zip(names:string[],method=0){
 const file=new Uint8Array(encoder.encode("%PDF-1.7\n%%EOF"));
 const parts:Uint8Array<ArrayBuffer>[]=[],central:Uint8Array<ArrayBuffer>[]=[];let off=0;
 const b=(size:number)=>new Uint8Array(size);
 for(const name of names){
  const n=encoder.encode(name),h=b(30+n.length),v=new DataView(h.buffer);
  v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(8,method,true);v.setUint32(18,file.length,true);v.setUint32(22,file.length,true);v.setUint16(26,n.length,true);h.set(n,30);
  const c=b(46+n.length),w=new DataView(c.buffer);w.setUint32(0,0x02014b50,true);w.setUint16(4,20,true);w.setUint16(6,20,true);w.setUint16(10,method,true);w.setUint32(20,file.length,true);w.setUint32(24,file.length,true);w.setUint16(28,n.length,true);w.setUint32(42,off,true);c.set(n,46);
  parts.push(h,file);central.push(c);off+=h.length+file.length;
 }
 const end=b(22),v=new DataView(end.buffer);v.setUint32(0,0x06054b50,true);v.setUint16(8,names.length,true);v.setUint16(10,names.length,true);v.setUint32(12,central.reduce((a,c)=>a+c.length,0),true);v.setUint32(16,off,true);
 return new Blob([...parts,...central,end]);
}
const names=["PDFs/physics/ar/phys-1-1/questions.pdf","PDFs/physics/ar/phys-1-1/answers.pdf"];
test("imports both PDFs for an exact topic and uses deterministic track-aware id",async()=>{
 const packs=await parseStoredTopicZip(zip(names),index);
 assert.equal(packs.length,1);assert.equal(packs[0].chapterKey,"phys-1");assert.equal(packs[0].title,"تدريب: المكثف · عربي");
 assert.equal(packs[0].id,await bulkTopicId("physics","ar","phys-1-1"));
 assert.notEqual(packs[0].id,await bulkTopicId("physics","en","phys-1-1"));
 assert.equal(bulkTopicTitle({subject:"arabic",ar:"النداء",en:"Vocative"},"en"),"تدريب: النداء · English");
});
test("blocks incomplete pairs, unknown topics, duplicate files, compression and unsafe paths",async()=>{
 for(const n of [[names[0]], [...names,names[0]], names.map(n=>n.replace("phys-1-1","unknown")),names.map(n=>n.replace("PDFs/","../")),names.map(n=>n.replace("/physics/","/math/"))])await assert.rejects(()=>parseStoredTopicZip(zip(n),index));
 await assert.rejects(()=>parseStoredTopicZip(zip(names,8),index));
});
