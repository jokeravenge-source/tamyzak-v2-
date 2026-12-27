import test from "node:test";
import assert from "node:assert/strict";
import {formatQuizSnapshot,quizAction} from "./weekly-quiz.ts";

test("bilingual contest has separate start links and one shared base slug",()=>{
  const message=formatQuizSnapshot({state:"choose_language",slug:"physics_test",title:"Physics",total:30,limit_seconds:1800});
  const buttons=(message.reply_markup as {inline_keyboard:{url:string}[][]}).inline_keyboard;
  assert.equal(buttons.length,2);
  for(const [index,lang] of ["ar","en"].entries()){
    assert.ok(buttons[index][0].url.endsWith("tq_physics_test_"+lang));
    assert.equal(quizAction({message:{chat:{id:1,type:"private"},from:{id:1},text:"/start tq_physics_test_"+lang}})?.slug,"physics_test_"+lang);
  }
  const completed=formatQuizSnapshot({state:"completed",slug:"physics_test",title:"Physics (English)",total:30,score:25,elapsed_ms:1000,alias:"Player test"});
  assert.equal((completed.reply_markup as {inline_keyboard:{callback_data:string}[][]}).inline_keyboard[0][0].callback_data,"tq:b:physics_test");
});
