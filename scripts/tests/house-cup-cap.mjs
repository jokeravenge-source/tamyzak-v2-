import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const { PGlite } = await import(process.env.PGLITE_MODULE || "@electric-sql/pglite");
const db = new PGlite();
const migration = readFileSync("drizzle/migrations/0195_house_cup_registration_cap.sql", "utf8");
assert.equal(migration, readFileSync("supabase/migrations/20270102211700_house_cup_registration_cap.sql", "utf8"));
const prior = readFileSync("drizzle/migrations/0193_restore_house_cup.sql", "utf8");
await db.exec(`create role anon; create role authenticated; create schema auth;
create table auth.users(id uuid primary key, email text,email_confirmed_at timestamptz,deleted_at timestamptz);
create function auth.uid() returns uuid language sql as $$select nullif(current_setting('cup.test_id',true),'')::uuid$$;
create table public.profiles(user_id uuid unique, username text);
create table public.user_points(user_id uuid,points integer,source text,created_at timestamptz default clock_timestamp());
insert into auth.users select ('00000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid,i||'@example.test',now(),null from generate_series(1,208)i;`);
await db.exec(prior);
const id = n => `00000000-0000-0000-0000-${String(n).padStart(12,"0")}`;
const query = async (sql,args=[]) => (await db.query(sql,args)).rows;
const asUser = n => query("select set_config('cup.test_id',$1,false)",[id(n)]);
const call = async action => (await query("select public.house_cup($1) result",[action]))[0].result;
// Preserve 49 existing members per house, with uneven counts at the approach to cap.
await db.exec("insert into public.cup_members(user_id,house,wearing) select ('00000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid,((i-1)%4)+1,true from generate_series(1,196)i;");
const before = await query("select * from public.cup_members order by user_id");
await db.exec(migration);
assert.deepEqual(await query("select * from public.cup_members order by user_id"),before);
const counts = async () => (await query("select house,count(*)::int n from public.cup_members group by house order by house")).map(x=>x.n);
await db.exec("set role anon");await assert.rejects(call("join"));
await db.exec("reset role;set role authenticated");await asUser(197);
await assert.rejects(db.exec("update public.cup_registration set closed_at=null"));
assert.deepEqual((await call("board")).registration,{perHouseLimit:50,closed:false});
for(let n=197;n<=200;n++) {
  await asUser(n);const result=await call("join");assert.ok(result.member);assert.equal(result.registration.closed,n===200);
  assert.deepEqual((await call("join")).member,result.member);
  assert.ok((await call("board")).board.every(row=>row.members<=50));
}
await asUser(201);const full=await call("join");assert.equal(full.member,null);assert.deepEqual(full.registration,{perHouseLimit:50,closed:true});
assert.ok((await call("board")).board.every(row=>row.members===50));
await db.exec("reset role");assert.deepEqual(await counts(),[50,50,50,50]);
assert.ok((await query("select closed_at from public.cup_registration"))[0].closed_at);
// A member can continue using their outfit and points once full.
await asUser(200);await db.exec("set role authenticated");const m=(await call("outfit")).member;assert.ok(m);assert.equal((await call("remove")).member.wearing,false);assert.equal((await call("wear")).member.wearing,true);
await db.exec("reset role; insert into public.user_points values(auth.uid(),10,'mcq',clock_timestamp()),(auth.uid(),100,'admin_grant',clock_timestamp()); set role authenticated");
assert.equal((await call("board")).board.find(x=>x.house===m.house).mine,10);
// A later deletion must never silently reopen registration.
await db.exec("reset role; delete from public.cup_members where user_id='00000000-0000-0000-0000-000000000001'; set role authenticated");
await asUser(201);assert.equal((await call("join")).member,null);assert.equal((await call("board")).registration.closed,true);
// Re-running an idempotent migration must not reset the closure. Only an intentional admin edit can reopen it.
await db.exec("reset role");await db.exec(migration);assert.ok((await query("select closed_at from public.cup_registration"))[0].closed_at);
await db.exec("update public.cup_registration set closed_at=null,per_house_limit=51 where singleton=true; set role authenticated");
assert.ok((await call("join")).member);assert.equal((await call("board")).registration.closed,false);
await db.close();console.log("House Cup cap checks passed: existing membership, 50 per house, 200 total, idempotence, scoring, access and sticky closure.");
