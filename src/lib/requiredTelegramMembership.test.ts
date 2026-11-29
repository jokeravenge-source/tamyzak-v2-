import { describe, expect, it } from "vitest";
import { allChannelsJoined, checkRequiredChannels, REQUIRED_CHANNELS } from "../../supabase/functions/_shared/required-telegram-membership";

type Options = { first?:string; second?:string; restrictedMember?:boolean; wrongBot?:boolean; botAdmin?:boolean; fail?:boolean; wrongUser?:boolean };
function gateway(o: Options = {}) {
  return async (method:string,body:unknown) => {
    if(method==="getMe") return {ok:true,status:200,error:null,data:{result:{id:42,is_bot:true,username:o.wrongBot?"other_bot":"sovforcejoin_bot"}}};
    const {chat_id,user_id}=body as {chat_id:string;user_id:number};
    if(o.fail&&user_id===99&&chat_id===REQUIRED_CHANNELS[1])return {ok:false,status:503,error:"unavailable",data:null};
    const status=user_id===42?(o.botAdmin===false?"member":"administrator"):(chat_id===REQUIRED_CHANNELS[0]?o.first??"member":o.second??"member");
    return {ok:true,status:200,error:null,data:{result:{status,is_member:o.restrictedMember,user:{id:o.wrongUser&&user_id===99?100:user_id}}}};
  };
}
describe("required Telegram channels",()=>{
  it("accepts both memberships",async()=>expect(allChannelsJoined(await checkRequiredChannels(99,gateway()))).toBe(true));
  it("rejects either missing channel",async()=>{
    expect(allChannelsJoined(await checkRequiredChannels(99,gateway({first:"left"})))).toBe(false);
    expect(allChannelsJoined(await checkRequiredChannels(99,gateway({second:"kicked"})))).toBe(false);
  });
  it("requires restricted users to still be members",async()=>{
    expect(allChannelsJoined(await checkRequiredChannels(99,gateway({first:"restricted",restrictedMember:false})))).toBe(false);
    expect(allChannelsJoined(await checkRequiredChannels(99,gateway({first:"restricted",restrictedMember:true})))).toBe(true);
  });
  it("rejects wrong bot, missing admin rights, gateway failures and wrong account",async()=>{
    for(const options of [{wrongBot:true},{botAdmin:false},{fail:true},{wrongUser:true}])expect(allChannelsJoined(await checkRequiredChannels(99,gateway(options)))).toBe(false);
  });
  it("rejects duplicate channel results and invalid Telegram ID",async()=>{
    const [first]=await checkRequiredChannels(99,gateway());
    expect(allChannelsJoined([first,first])).toBe(false);
    expect(allChannelsJoined(await checkRequiredChannels(0,gateway()))).toBe(false);
  });
});
