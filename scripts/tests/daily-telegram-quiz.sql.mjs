import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const {PGlite}=await import(process.env.PGLITE_MODULE||"@electric-sql/pglite");
const db=new PGlite();
const read=path=>readFile(new URL("../../"+path,import.meta.url),"utf8");
try {
 await db.exec(`create role anon;create role authenticated;create role service_role;
 create table public.mcq_banks(id uuid default gen_random_uuid(),subject text,chapter int,chapter_title text,language text,question text,choices jsonb,answer_index int);
 create table public.teacher_topic_mcqs(id uuid default gen_random_uuid(),teacher_id text,topic_key text,title text,questions jsonb);`);
 await db.exec(await read("supabase/migrations/20261219124700_telegram_weekly_quiz.sql"));
 await db.exec(await read("supabase/migrations/20261223075200_daily_telegram_quiz.sql"));
 const seed=await read("supabase/migrations/20261223075201_daily_telegram_quiz_packs.sql");
 const packs=JSON.parse(seed.split("$reviewed$")[1]);
 for(const p of packs) {
   if(p.source==="mcq_banks"){
     for(const q of p.questions)await db.query("insert into public.mcq_banks(subject,chapter,language,question,choices,answer_index,id,chapter_title) values ($1,$2,$3,$4,$5::jsonb,$6,coalesce($7::uuid,gen_random_uuid()),$8)",[p.subject,p.chapter,p.language,q.stem,JSON.stringify(q.options),q.correct,q.id??null,p.chapter_title??null]);
   } else {
     const by=new Map();
     for(const q of p.questions){
       const x=by.get(q.topic)??{title:q.title,questions:[]};x.questions[q.ordinal]={question:q.stem,choices:q.options,answer_index:q.correct};by.set(q.topic,x);
     }
     for(const [topic,x] of by)await db.query("insert into public.teacher_topic_mcqs(teacher_id,topic_key,title,questions) values ($1,$2,$3,$4::jsonb)",["nadia-al-nuaimy",topic,x.title,JSON.stringify(x.questions)]);
   }
 }
 await db.exec(seed);
 const rows=(await db.query("select key,jsonb_array_length(questions) n from public.telegram_daily_quiz_packs order by key")).rows;
 assert.equal(rows.length,packs.length);
 for(const p of packs)assert.equal(rows.find(x=>x.key===p.key)?.n,p.questions.length,p.key);
 await db.exec("delete from public.telegram_daily_quiz_packs; update public.teacher_topic_mcqs set questions='[]'::jsonb where topic_key='nadia-en-ch3-lec1-exam';");
 await db.exec(seed);
 const remaining=(await db.query("select key from public.telegram_daily_quiz_packs order by key")).rows;
 assert.equal(remaining.length,packs.length-1);
 assert.equal(remaining.some(x=>x.key==="biology_en_ch3"),false);
 await db.exec(await read("tests/telegram-daily-quiz.sql"));
 console.log("Daily Telegram quiz migration, exact seed, changed-bank rejection, private grants, idempotent poll/round and tie/no-vote/unknown fixtures passed.");
} finally {await db.close();}
