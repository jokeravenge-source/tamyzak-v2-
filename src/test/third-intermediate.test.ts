import {handleForcedJoin} from "../../supabase/functions/telegram-webhook/force-join";
import {describe,it,expect,vi} from "vitest";
import {handleThird, THIRD_MENU} from "../../supabase/functions/telegram-webhook/third-intermediate";
const uuid="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const actor=(id=11)=>({id,is_bot:false});
const message=(text:string,id=11)=>({message:{chat:{id,type:"private"},from:actor(id),text}});
const doc=(id=11,extra:object={})=>({message:{chat:{id,type:"private"},from:actor(id),forward_origin:{type:"channel",chat:{username:"A3rdDHS"},message_id:200},document:{file_id:"telegram_file_id",file_unique_id:"unique_id",file_name:"Physics.pdf",mime_type:"application/pdf",file_size:220000000},...extra}});
const setup=()=>({tg:vi.fn(async(_method:string,_body:unknown)=>({ok:true})),owner:vi.fn(async()=>11),open:vi.fn(async()=>{}),close:vi.fn(async()=>{}),add:vi.fn(async()=> "added"),publish:vi.fn(async()=>1),counts:vi.fn(async()=>[]),page:vi.fn(async()=>[{id:uuid,title:"Physics.pdf"}]),get:vi.fn(async()=>({id:uuid,subject:"physics" as const,title:"Physics.pdf",telegram_file_id:"telegram_file_id",source_url:"https://t.me/A3rdDHS/200"}))});
describe("third intermediate archive",()=>{
 it("opens separate student menu without admin route",async()=>{const d=setup();expect(await handleThird(message(THIRD_MENU),d,true)).toBe(false);expect(await handleThird(message(THIRD_MENU),d)).toBe(true);expect(d.tg).toHaveBeenCalledWith("sendMessage",expect.objectContaining({text:expect.stringContaining("الثالث المتوسط")}));});
 it("requires owner for import",async()=>{const d=setup();expect(await handleThird(message("/thirdimport physics",22),d,true)).toBe(true);expect(d.open).not.toHaveBeenCalled();await handleThird(message("/thirdimport physics"),d,true);expect(d.open).toHaveBeenCalledWith("physics");});
 it("owner import records private forwarded PDF without sender or message text",async()=>{const d=setup();await handleThird(doc(),d,true);expect(d.add).toHaveBeenCalledWith({file_id:"telegram_file_id",unique_id:"unique_id",title:"Physics.pdf",size:220000000,source_url:"https://t.me/A3rdDHS/200"});});
 it("private sender and unapproved channel are never exposed",async()=>{const d=setup();await handleThird(doc(11,{forward_origin:{type:"user",sender_user:{id:123,username:"private"}}}),d,true);expect(d.add.mock.calls).toHaveLength(1);expect(d.add).toHaveBeenCalledWith(expect.objectContaining({source_url:null}));});
 it("never imports a nonowner or direct personal file",async()=>{const d=setup();expect(await handleThird(doc(22),d,true)).toBe(false);expect(await handleThird(doc(11,{forward_origin:undefined}),d,true)).toBe(false);expect(d.add).not.toHaveBeenCalled();});
 it("duplicate is not republished as new",async()=>{const d=setup();d.add.mockResolvedValue("duplicate");await handleThird(doc(),d,true);expect(d.tg).toHaveBeenCalledWith("sendMessage",expect.objectContaining({text:expect.stringContaining("موجود مسبقاً")}));});
 it("only owner publishes, without forwarding automatically",async()=>{const d=setup();await handleThird(message("/thirdpublish",22),d,true);expect(d.publish).not.toHaveBeenCalled();await handleThird(message("/thirdpublish"),d,true);expect(d.publish).toHaveBeenCalledTimes(1);});
 it("subject and document deep links are ordinary gated start messages",async()=>{const d=setup();expect(await handleThird(message("/start third_s_physics_0"),d,true)).toBe(false);await handleThird(message("/start third_s_physics_0"),d);expect(d.page).toHaveBeenCalledWith("physics",0,9);await handleThird(message("/start third_f_"+uuid,22),d);expect(d.tg).toHaveBeenCalledWith("sendDocument",expect.objectContaining({chat_id:22,document:"telegram_file_id"}));});
 it("forged invalid callback and missing unpublished file cannot send",async()=>{const d=setup();await handleThird(message("/start third_f_bad"),d);expect(d.get).not.toHaveBeenCalled();d.get.mockResolvedValue(null as never);await handleThird(message("/start third_f_"+uuid),d);expect(d.tg.mock.calls.filter(x=>x[0]==="sendDocument")).toHaveLength(0);});
});

describe("third deep links use the existing subscription gate",()=>{
 for(const member of [true,false])it(member?"eligible student can open archive":"cold non-member cannot read catalogue",async()=>{
  const d=setup(),update=message("/start third_s_physics_0",22);
  const gateway=vi.fn(async(method:string,_body:unknown)=>({ok:true,data:method==="getChatMember"?{result:{status:member?"member":"left"}}:null}));
  const blocked=await handleForcedJoin(update as never,gateway);
  if(!blocked)await handleThird(update,d);
  expect(blocked).toBe(!member);
  expect(d.page).toHaveBeenCalledTimes(member?1:0);
  expect(gateway.mock.calls.filter(x=>x[0]==="getChatMember")).toHaveLength(2);
 });
});