import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const db = new PGlite();
const sql = readFileSync("drizzle/migrations/0189_house_cup.sql","utf8");
assert.equal(sql, readFileSync("supabase/migrations/20261231170000_house_cup.sql","utf8"));
const recovery = readFileSync("drizzle/migrations/0193_restore_house_cup.sql", "utf8");
const journal = JSON.parse(readFileSync("drizzle/migrations/meta/_journal.json", "utf8"));
const entry = journal.entries.find(e => e.tag === "0193_restore_house_cup");
assert.ok(entry && entry.when > journal.entries.find(e => e.idx === 192).when);
assert.ok(recovery.includes(sql.trim()), "Recovery must also support installations missing 0189");
await db.exec(`
create role anon; create role authenticated;
create schema auth;
create table auth.users(id uuid primary key, email text,email_confirmed_at timestamptz,deleted_at timestamptz);
create function auth.uid() returns uuid language sql as $$select current_setting('cup.test_id',true)::uuid$$;
create table public.profiles(user_id uuid unique, username text);
create table public.user_points(user_id uuid,points integer,source text,created_at timestamptz default clock_timestamp());
insert into auth.users select gen_random_uuid(),i||'@example.test',now(),null from generate_series(1,12)i;
`);
const users=(await db.query("select id from auth.users order by length(email),email")).rows;
const fixture=sql.replace(/[a-f0-9]{64}/, (await db.query("select encode(sha256(convert_to('1@example.test','UTF8')),'hex') as hash")).rows[0].hash);
// Simulate the live database where 0189 never ran.
const replay = recovery.replace(sql.trim(), () => fixture.trim());
await db.exec(replay);
await db.exec(fixture);
async function call(action) {
  return (await db.query("select public.house_cup($1) result",[action])).rows[0].result;
}
await db.exec("set role anon");
await assert.rejects(call('join'));
await db.exec("set role authenticated");
await assert.rejects(call("board"));
for(const {id} of users){
  await db.query("select set_config('cup.test_id',$1,false)",[id]);
  await assert.rejects(call("wear"));
  const {member}=await call("join");
  assert.deepEqual((await call("join")).member,member);
  assert.equal((await call("remove")).member.wearing,false);
  assert.equal((await call("outfit")).member.wearing,false);
  assert.equal((await call("wear")).member.house,member.house);
}
await assert.rejects(db.exec("update public.cup_members set house=1"));
await assert.rejects(call("switch_house"));
await db.exec("reset role");
const before = (await db.query("select * from public.cup_members order by user_id")).rows;
await db.exec(replay);
assert.deepEqual((await db.query("select * from public.cup_members order by user_id")).rows, before);
await db.exec("reset role; insert into public.user_points values(auth.uid(),10,'mcq',clock_timestamp()),(auth.uid(),500,'admin_grant',now()),(auth.uid(),-5,'mcq',now()),(auth.uid(),99,'session',now()-interval '1 day'); set role authenticated");
const {member,board}=await call("board");
assert.equal(board.length,4);
assert.ok(board.every(r=>r.members===3 && !r.isCaptain));
assert.equal(board[0].house,member.house);
assert.equal(board[0].points,10);
assert.equal(board[0].mine,10);
await db.query("select set_config('cup.test_id',$1,false)",[users[0].id]);
assert.ok((await call('board')).board.every(r=>r.isCaptain && !r.mine));
await db.exec("reset role");
const teammate = (await db.query("select user_id from public.cup_members where house=$1 and user_id<>$2 limit 1",[member.house,users.at(-1).id])).rows[0];
await db.query("insert into public.user_points values ($1,7,'session',clock_timestamp())",[teammate.user_id]);
await db.exec("set role authenticated");
await db.query("select set_config('cup.test_id',$1,false)",[users.at(-1).id]);
const standings = (await call("board")).board;
assert.equal(standings[0].house, member.house);
assert.equal(standings[0].points,17);
assert.equal(standings[0].mine,10);
assert.ok(standings.slice(1).every(h=>h.points===0));
await db.close();
console.log("House Cup SQL checks passed");
