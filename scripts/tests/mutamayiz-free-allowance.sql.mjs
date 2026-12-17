import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const { PGlite } = await import(process.env.PGLITE_MODULE || "@electric-sql/pglite");
const db = new PGlite();
const first = "00000000-0000-4000-8000-000000000001";
const second = "00000000-0000-4000-8000-000000000002";
const migrate = async (name) => db.exec(await readFile(new URL(`../../drizzle/migrations/${name}.sql`, import.meta.url), "utf8"));
const value = async (sql, params = []) => (await db.query(sql, params)).rows[0]?.value;
const reserve = (user, micros) => value("SELECT public.reserve_mutamayiz_credits($1,$2) AS value", [user, micros]);
const usage = (user) => value("SELECT used_micros::int AS value FROM public.mutamayiz_free_credit_usage WHERE user_id=$1", [user]);
const windowStart = (user) => value("SELECT window_started_at::text AS value FROM public.mutamayiz_free_credit_usage WHERE user_id=$1", [user]);

try {
  await db.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE TABLE auth.users(id uuid PRIMARY KEY);
  `);
  await db.query("INSERT INTO auth.users VALUES ($1),($2)", [first, second]);
  await migrate("0079_mutamayiz_free_credit_budget");
  await migrate("0080_mutamayiz_daily_credit_budget");

  const existing = await reserve(first, 200_000);
  const startingWindow = await windowStart(first);
  assert.ok(existing);
  assert.equal(await reserve(first, 1), null);
  await migrate("0125_mutamayiz_free_daily_allowance");

  await db.exec("SET ROLE authenticated");
  await assert.rejects(() => reserve(first, 1), /permission denied/);
  await db.exec("RESET ROLE; SET ROLE service_role");
  const extra = await reserve(first, 600_000);
  assert.ok(extra);
  assert.equal(await reserve(first, 1), null);
  assert.equal(await reserve(second, 800_001), null);
  assert.ok(await reserve(second, 800_000));
  await db.query("SELECT public.settle_mutamayiz_credits($1,190000)", [existing]);
  assert.ok(await reserve(first, 10_000));
  await db.exec("RESET ROLE");
  assert.equal(await usage(first), 800_000);
  assert.equal(await windowStart(first), startingWindow);

  await db.query("UPDATE public.mutamayiz_free_credit_usage SET window_started_at=now()-interval '25 hours' WHERE user_id=$1", [first]);
  assert.ok(await reserve(first, 800_000));
  await db.query("SELECT public.settle_mutamayiz_credits($1,700000)", [extra]);
  assert.equal(await usage(first), 800_000);
  assert.notEqual(await windowStart(first), startingWindow);
  const claim = (user) => value("SELECT public.claim_mutamayiz_message($1) AS value", [user]);
  await migrate("0130_mutamayiz_five_daily_messages");
  await db.exec("SET ROLE service_role");
  for (let index = 0; index < 3; index++) assert.equal(await claim(first), true);
  await db.exec("RESET ROLE");
  await migrate("0154_mutamayiz_three_daily_messages");
  await migrate("0156_mutamayiz_five_daily_messages");

  await db.exec("SET ROLE authenticated");
  await assert.rejects(() => claim(first), /permission denied/);
  await db.exec("RESET ROLE; SET ROLE service_role");
  // `first` already used 3 of its 5 claims under the restored limit.
  assert.deepEqual(await Promise.all([claim(first), claim(first), claim(first)]), [true, true, false]);
  assert.deepEqual(await Promise.all([claim(second), claim(second), claim(second), claim(second), claim(second), claim(second)]), [true, true, true, true, true, false]);
  await db.exec("RESET ROLE");
  await db.query("UPDATE public.mutamayiz_free_credit_usage SET message_day = (clock_timestamp() AT TIME ZONE 'Asia/Baghdad')::date - 1 WHERE user_id=$1", [first]);
  await db.exec("SET ROLE service_role");
  assert.equal(await claim(first), true);
  await db.exec("RESET ROLE");
  assert.equal(await value("SELECT message_count AS value FROM public.mutamayiz_free_credit_usage WHERE user_id=$1", [first]), 1);
  console.log("Mutamayiz allowance passed: credit settlement, five daily claims, Baghdad reset, and permission checks.");
} finally { await db.close(); }
