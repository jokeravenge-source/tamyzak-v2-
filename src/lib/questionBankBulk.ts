// Import only the deliberately narrow Tamayzak topic-pack ZIP format.
// No new dependencies; stored (uncompressed) PDF entries only.
export type BulkSubject = "physics" | "chemistry" | "biology" | "arabic" | "english" | "islamic" | "french" | "math";
export type BulkTrack = "ar" | "en";
export type TopicIndex = Record<string,{subject:BulkSubject;chapterKey:string;ar:string;en:string}>;
export type BulkTopicPack = {id:string;subject:BulkSubject;track:BulkTrack;topicKey:string;chapterKey:string;title:string;questions:File;answers:File};
const filePattern = /^PDFs\/(physics|chemistry|biology|arabic|english|islamic|french|math)\/(ar|en)\/([a-z0-9-]{1,100})\/(questions|answers)\.pdf$/;
const maxPdfBytes = 50 * 1024 * 1024;
const maxArchiveBytes = 512 * 1024 * 1024;
const decoder = new TextDecoder("utf-8",{fatal:true});
const fail = (reason:string):never => {throw new Error(reason);};
const hex = (bytes:Uint8Array)=>Array.from(bytes,n=>n.toString(16).padStart(2,"0")).join("");
export async function bulkTopicId(subject:string, track:BulkTrack, topicKey:string) {
  const input=new TextEncoder().encode("tamayzak-topic-practice-v1/"+subject+"/"+track+"/"+topicKey);
  const bytes=new Uint8Array(await crypto.subtle.digest("SHA-256",input)).slice(0,16);
  bytes[6]=(bytes[6]&0x0f)|0x50;bytes[8]=(bytes[8]&0x3f)|0x80;
  const h=hex(bytes);return h.slice(0,8)+"-"+h.slice(8,12)+"-"+h.slice(12,16)+"-"+h.slice(16,20)+"-"+h.slice(20);
}
export function bulkTopicTitle(topic:{subject:BulkSubject;ar:string;en:string},track:BulkTrack){
  // The Courses bot uses a terminal Arabic/English label to infer curriculum.
  // Arabic and Islamic content is Arabic in both tracks; English is English in both.
  const sharedArabic=topic.subject==="arabic"||topic.subject==="islamic"||topic.subject==="french";
  const sharedEnglish=topic.subject==="english";
  const text=sharedArabic?topic.ar:sharedEnglish?topic.en:track==="ar"?topic.ar:topic.en;
  const prefix=track==="ar"||sharedArabic?"تدريب: ":"Practice: ";
  const suffix=track==="ar"?" · عربي":" · English";
  return prefix+text.trim().slice(0,150-prefix.length-suffix.length)+suffix;
}
export async function parseStoredTopicZip(archive:Blob,index:TopicIndex):Promise<BulkTopicPack[]> {
  if(archive.size>maxArchiveBytes||archive.size<22)fail("archive_size");
  const buffer=await archive.arrayBuffer(),view=new DataView(buffer),bytes=new Uint8Array(buffer);
  const u16=(p:number)=>view.getUint16(p,true),u32=(p:number)=>view.getUint32(p,true);
  // A no-comment, single-disk, non-Zip64 archive. Our exporter emits this form.
  const end=archive.size-22;
  if(u32(end)!==0x06054b50||u16(end+4)!==0||u16(end+6)!==0||u16(end+20)!==0)fail("archive_structure");
  const count=u16(end+10),centralSize=u32(end+12),centralOffset=u32(end+16);
  if(count!==u16(end+8)||count<2||count>2000||centralOffset+centralSize!==end)fail("archive_structure");
  const entries=new Map<string,{file:File;offset:number;size:number}>();
  let p=0;
  while(p<centralOffset){
    if(p+30>centralOffset||u32(p)!==0x04034b50)fail("local_header");
    const flags=u16(p+6),method=u16(p+8),compressed=u32(p+18),size=u32(p+22),nameLen=u16(p+26),extraLen=u16(p+28);
    // No encryption, descriptors, compression, or external path names.
    if((flags&~0x0800)!==0||method!==0||size!==compressed||size<5||size>maxPdfBytes||nameLen<1||extraLen!==0)fail("unsupported_entry");
    const data=p+30+nameLen+extraLen;
    if(data+size>centralOffset)fail("entry_bounds");
    const name=decoder.decode(bytes.subarray(p+30,p+30+nameLen));
    if(!filePattern.test(name)||entries.has(name))fail("entry_name");
    if(decoder.decode(bytes.subarray(data,data+5))!=="%PDF-")fail("invalid_pdf");
    entries.set(name,{file:new File([archive.slice(data,data+size,"application/pdf")],name.split("/").pop()!,{type:"application/pdf"}),offset:p,size});
    p=data+size;
  }
  if(p!==centralOffset||entries.size!==count)fail("entry_count");
  // Match central directory entries back to their local headers.
  const centralNames=new Set<string>();p=centralOffset;
  while(p<end){
    if(p+46>end||u32(p)!==0x02014b50)fail("central_header");
    const flags=u16(p+8),method=u16(p+10),size=u32(p+24),nameLen=u16(p+28),extra=u16(p+30),comment=u16(p+32),offset=u32(p+42);
    if((flags&~0x0800)!==0||method!==0||u32(p+20)!==size||u16(p+34)!==0||extra!==0||comment!==0||p+46+nameLen>end)fail("central_entry");
    const name=decoder.decode(bytes.subarray(p+46,p+46+nameLen)),local=entries.get(name);
    if(!local||local.offset!==offset||local.size!==size||centralNames.has(name))fail("central_mismatch");
    centralNames.add(name);p+=46+nameLen+extra+comment;
  }
  if(p!==end||centralNames.size!==count)fail("central_count");
  const grouped=new Map<string,{subject:BulkSubject;track:BulkTrack;topicKey:string;questions?:File;answers?:File}>();
  for(const [name,entry] of entries){
    const match=filePattern.exec(name)!;
    const subject=match[1] as BulkSubject,track=match[2] as BulkTrack,topicKey=match[3],kind=match[4] as "questions"|"answers";
    const topic=index[topicKey];
    if(!topic||topic.subject!==subject)fail("unknown_topic");
    const key=subject+"/"+track+"/"+topicKey;
    const group=grouped.get(key)??{subject,track,topicKey};group[kind]=entry.file;grouped.set(key,group);
  }
  const packs:BulkTopicPack[]=[];
  for(const group of grouped.values()){
    if(!group.questions||!group.answers)fail("missing_pair");
    const item=index[group.topicKey];
    packs.push({id:await bulkTopicId(group.subject,group.track,group.topicKey),subject:group.subject,track:group.track,topicKey:group.topicKey,chapterKey:item.chapterKey,title:bulkTopicTitle(item,group.track),questions:group.questions,answers:group.answers});
  }
  return packs;
}
