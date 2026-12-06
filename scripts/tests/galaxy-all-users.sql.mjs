import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const { PGlite } = await import(process.env.PGLITE_MODULE || "@electric-sql/pglite");
const sql = path => readFileSync(new URL("../../" + path, import.meta.url), "utf8");
const release = sql("supabase/migrations/20261206101100_galaxy_all_users.sql");
assert.equal(release, sql("drizzle/migrations/0114_galaxy_all_users.sql"));
const [admin, student, visitor] = [1, 2, 3].map(id => "00000000-0000-4000-8000-00000000000" + id);
const db = new PGlite();

try {
  await db.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE TABLE auth.users (id uuid PRIMARY KEY);
    CREATE TABLE public.profiles (user_id uuid UNIQUE NOT NULL, display_name text);
    CREATE TABLE public.study_sessions (user_id uuid, duration_seconds integer, created_at timestamptz);
    CREATE TABLE public.user_progress (user_id uuid PRIMARY KEY, lifetime_points integer NOT NULL);
    CREATE TYPE public.app_role AS ENUM ('admin', 'student');
    CREATE TABLE public.user_roles (user_id uuid, role public.app_role);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
      $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    GRANT USAGE ON SCHEMA auth TO authenticated;
  `);
  await db.query("INSERT INTO auth.users VALUES ($1), ($2), ($3)", [admin, student, visitor]);
  await db.query("INSERT INTO public.profiles VALUES ($1, 'Admin'), ($2, 'Student'), ($3, 'Visitor')", [admin, student, visitor]);
  await db.query("INSERT INTO public.user_roles VALUES ($1, 'admin'), ($2, 'student')", [admin, student]);
  await db.query("INSERT INTO public.user_progress VALUES ($1, 200), ($2, 150)", [admin, student]);
  for (const name of [
    "20261127170000_community_friends",
    "20261204140000_study_galaxy",
    "20261204164500_galaxy_visits",
    "20261204205000_galaxy_shop",
    "20261204223000_galaxy_admin_only",
  ]) await db.exec(sql("supabase/migrations/" + name + ".sql"));

  const asUser = async (account, role = "authenticated") => {
    await db.exec("RESET ROLE");
    await db.query("SELECT set_config('request.jwt.claim.sub', $1, false)", [account ?? ""]);
    await db.exec("SET ROLE " + role);
  };
  const world = async (account, item = null, plot = null) => (
    await db.query("SELECT public.study_galaxy($1, $2, $3) AS data", [account, item, plot])
  ).rows[0].data;
  const shop = async (account, action = "read", item = null, slot = null, revision = null) => (
    await db.query("SELECT public.study_galaxy_shop($1, $2, $3, $4, NULL, $5) AS data", [account, action, item, slot, revision])
  ).rows[0].data;
  const social = async (account, action, target = null, value = null) => (
    await db.query("SELECT public.study_galaxy_social($1, $2, $3, $4) AS data", [account, action, target, value])
  ).rows[0].data;

  await asUser(admin);
  const betaWorld = await world(admin, "beacon", 1);
  const betaShop = await shop(admin, "decorate", "road", 1, 0);
  const betaGuestbook = await social(admin, "guestbook");
  await asUser(student);
  await assert.rejects(world(student), /galaxy_admin_only/);
  await assert.rejects(shop(student), /galaxy_admin_only/);
  await assert.rejects(social(student, "guestbook"), /galaxy_admin_only/);

  await db.exec("RESET ROLE");
  await db.exec(release);
  await db.exec(release);
  await asUser(admin);
  assert.deepEqual(await world(admin), betaWorld);
  assert.deepEqual(await shop(admin), betaShop);
  assert.deepEqual(await social(admin, "guestbook"), betaGuestbook);

  await asUser(null, "anon");
  await assert.rejects(world(student), /permission denied/);
  await assert.rejects(shop(student), /permission denied/);
  await assert.rejects(social(student, "discover"), /permission denied/);
  await asUser(null);
  await assert.rejects(world(student), /galaxy_auth_required/);

  await asUser(student);
  assert.deepEqual((await world(student)).placements, {});
  assert.deepEqual((await world(student, "beacon", 7)).placements, { beacon: 7 });
  await assert.rejects(world(student, "solar", 6), /galaxy_item_locked/);
  assert.equal((await shop(student)).balance, 150);
  const purchase = await shop(student, "decorate", "lamp", 2, 0);
  assert.equal(purchase.balance, 60);
  assert.deepEqual(purchase.decor, { 2: { item: "lamp", rotation: 0 } });
  await assert.rejects(shop(student, "decorate", "road", 3, 0), /galaxy_stale/);
  assert.deepEqual(await shop(student), purchase);
  assert.deepEqual(await social(student, "guestbook"), { visibility: "private", entries: [] });
  await assert.rejects(world(admin), /galaxy_auth_required/);
  await assert.rejects(shop(admin), /galaxy_auth_required/);
  await assert.rejects(social(admin, "visibility", null, "public"), /galaxy_auth_required/);
  await assert.rejects(db.query("SELECT * FROM public.study_galaxy_worlds"), /permission denied/);

  await asUser(visitor);
  const guestWorld = await world(visitor);
  assert.deepEqual(guestWorld.placements, {});
  assert.deepEqual(await social(visitor, "discover"), []);
  await assert.rejects(social(visitor, "visit", student), /galaxy_world_unavailable/);
  await asUser(student);
  await social(student, "visibility", null, "public");
  await asUser(visitor);
  assert.deepEqual((await social(visitor, "visit", student)).placements, { beacon: 7 });
  assert.equal(await social(visitor, "stamp", student, "orbit"), "orbit");
  await asUser(student);
  await social(student, "visibility", null, "private");
  await asUser(visitor);
  await assert.rejects(social(visitor, "visit", student), /galaxy_world_unavailable/);
  await db.exec("RESET ROLE");
  assert.equal((await db.query("SELECT lifetime_points FROM public.user_progress WHERE user_id = $1", [student])).rows[0].lifetime_points, 150);
  console.log("Galaxy release verified for signed-in accounts, beta data, building, shop credits, and planet privacy.");
} finally {
  await db.close();
}
