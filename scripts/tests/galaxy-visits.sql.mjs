import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const { PGlite } = await import(process.env.PGLITE_MODULE || "@electric-sql/pglite");
const sql = path => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
const visits = sql("supabase/migrations/20261204164500_galaxy_visits.sql");
assert.equal(visits, sql("drizzle/migrations/0109_galaxy_visits.sql"));
const [host, friend, stranger] = [1, 2, 3].map(id => `00000000-0000-4000-8000-00000000000${id}`);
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
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
      $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    GRANT USAGE ON SCHEMA auth TO authenticated;
  `);
  await db.query("INSERT INTO auth.users (id) VALUES ($1), ($2), ($3)", [host, friend, stranger]);
  await db.query("INSERT INTO public.profiles VALUES ($1, 'Host Name'), ($2, 'صديق لطيف'), ($3, 'Visitor')", [host, friend, stranger]);
  await db.exec(sql("supabase/migrations/20261127170000_community_friends.sql"));
  await db.exec(sql("supabase/migrations/20261204140000_study_galaxy.sql"));

  const asUser = async (account, role = "authenticated") => {
    await db.exec("RESET ROLE");
    await db.query("SELECT set_config('request.jwt.claim.sub', $1, false)", [account ?? ""]);
    await db.exec(`SET ROLE ${role}`);
  };
  const social = async (account, action, target = null, value = null) => (
    await db.query("SELECT public.study_galaxy_social($1, $2, $3, $4) AS result", [account, action, target, value])
  ).rows[0].result;

  await asUser(host);
  const world = (await db.query("SELECT public.study_galaxy($1, 'beacon', 4) AS world", [host])).rows[0].world;
  await db.exec("RESET ROLE");
  await db.exec(visits);
  await db.exec(visits);
  await asUser(host);
  assert.deepEqual(await social(host, "guestbook"), { entries: [], visibility: "private" });
  await assert.rejects(social(friend, "guestbook"), /galaxy_auth_required/);
  await assert.rejects(social(host, "visibility", null, "everyone"), /galaxy_invalid_visibility/);
  await asUser(null, "anon");
  await assert.rejects(social(host, "discover"), /permission denied/);

  await asUser(friend);
  await db.query("INSERT INTO public.community_friends (owner_id, friend_id) VALUES ($1, $2)", [friend, host]);
  assert.deepEqual(await social(friend, "discover"), []);
  await assert.rejects(social(friend, "visit", host), /galaxy_world_unavailable/);
  await assert.rejects(social(friend, "stamp", host, "star"), /galaxy_world_unavailable/);

  await asUser(host);
  await social(host, "visibility", null, "friends");
  await asUser(friend);
  await assert.rejects(social(friend, "visit", host), /galaxy_world_unavailable/);

  await asUser(host);
  await db.query("INSERT INTO public.community_friends (owner_id, friend_id) VALUES ($1, $2)", [host, friend]);
  await asUser(friend);
  const found = await social(friend, "discover", null, "HOST");
  assert.deepEqual(found, [{ id: host, name: "Host Name", friend: true, biome: world.biome, seed: world.seed, buildings: 1 }]);
  assert.deepEqual(await social(friend, "visit", host), {
    name: "Host Name", biome: world.biome, seed: world.seed, placements: { beacon: 4 }, stamp: null,
  });
  await assert.rejects(social(friend, "stamp", host, "message"), /galaxy_invalid_stamp/);
  assert.equal(await social(friend, "stamp", host, "star"), "star");
  assert.equal(await social(friend, "stamp", host, "leaf"), "leaf");
  assert.equal((await social(friend, "visit", host)).stamp, "leaf");
  assert.deepEqual((await social(friend, "guestbook")).entries, []);
  await assert.rejects(db.query("SELECT * FROM public.study_galaxy_guestbook"), /permission denied/);

  await asUser(host);
  const book = await social(host, "guestbook");
  assert.equal(book.entries.length, 1);
  assert.equal(book.entries[0].name, "صديق لطيف");
  assert.equal(book.entries[0].stamp, "leaf");
  await assert.rejects(social(host, "stamp", host, "star"), /galaxy_world_unavailable/);
  await asUser(stranger);
  assert.deepEqual(await social(stranger, "discover"), []);
  await asUser(host);
  await social(host, "visibility", null, "public");
  await asUser(stranger);
  assert.equal((await social(stranger, "discover"))[0].friend, false);
  assert.equal((await social(stranger, "visit", host)).name, "Host Name");
  await asUser(host);
  await social(host, "visibility", null, "private");
  await asUser(friend);
  assert.deepEqual(await social(friend, "discover"), []);
  await assert.rejects(social(friend, "stamp", host, "orbit"), /galaxy_world_unavailable/);
  console.log("Galaxy visit tests passed for privacy, friendship direction, visitor stamps, search, and revocation.");
} finally {
  await db.close();
}
