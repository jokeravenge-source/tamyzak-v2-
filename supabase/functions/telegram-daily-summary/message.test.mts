import test from "node:test";
import assert from "node:assert/strict";
import { dailyText, hasPostingRights, inPostingWindow, target } from "./message.ts";
test("Baghdad only, including both time-window edges",()=>{
  for(const [v,w] of [["14:59",false],["15:00",true],["15:14",true],["15:15",false],["21:00",false]] as const)
    assert.equal(inPostingWindow(new Date("2026-12-19T"+v+":00Z")),w);
});
test("only the identified Telegram channel and a bot allowed to post",()=>{
  const admin={status:"administrator",can_post_messages:true};
  assert.equal(hasPostingRights({type:"channel",username:"A6th_DHS"},admin),true);
  assert.equal(hasPostingRights({type:"group",username:"a6th_dhs"},admin),false);
  assert.equal(hasPostingRights({type:"channel",username:"tamayuzak"},admin),false);
  assert.equal(hasPostingRights({type:"channel",username:target.slice(1)},{status:"administrator"}),false);
});
test("formats Arabic plain text and stable public navigation",()=>{
 const out=dailyText({title:"المتسعات\n١",subject:"physics",lead:"راجع ثابت العزل"});
 assert.match(out,/الفيزياء · المتسعات ١/);
 assert.match(out,/https:\/\/tamyzak\.lovable\.app\//);
 assert.match(out,/راجع ثابت العزل/);
 assert.ok(out.includes("https://tamyzak.lovable.app/summaries?lang=ar"));
 assert.ok(out.length < 4096);
});