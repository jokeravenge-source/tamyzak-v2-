import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const { PGlite } = await import(process.env.PGLITE_MODULE || "@electric-sql/pglite");
const migration = readFileSync(new URL("../../supabase/migrations/20261204140000_study_galaxy.sql", import.meta.url), "utf8");
assert.equal(migration, readFileSync(new URL("../../drizzle/migrations/0107_study_galaxy.sql", import.meta.url), "utf8"));
const [student, other] = [1, 2].map(id => `00000000-0000-4000-8000-00000000000${id}`);
const db = new PGlite();

try {
  await db.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE SCHEMA auth;
    CREATE TABLE auth.users (id uuid PRIMARY KEY);
    CREATE TABLE public.study_sessions (user_id uuid, duration_seconds integer, created_at timestamptz);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
      $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    GRANT USAGE ON SCHEMA auth TO authenticated;
  `);
  await db.query("INSERT INTO auth.users (id) VALUES ($1), ($2)", [student, other]);
  await db.exec(migration);
  await db.exec(migration);

  const asUser = async (account, role = "authenticated") => {
    await db.exec("RESET ROLE");
    await db.query("SELECT set_config('request.jwt.claim.sub', $1, false)", [account ?? ""]);
    await db.exec(`SET ROLE ${role}`);
  };
  const galaxy = async (account, item = null, plot = null) => (
    await db.query("SELECT public.study_galaxy($1, $2, $3) AS world", [account, item, plot])
  ).rows[0].world;
  const unlocked = world => world.items.filter(item => item.unlocked).map(item => item.id);

  await asUser(null, "anon");
  await assert.rejects(galaxy(student), /permission denied/);
  await asUser(student);
  await assert.rejects(galaxy(other), /galaxy_auth_required/);
  await assert.rejects(db.query("SELECT * FROM public.study_galaxy_worlds"), /permission denied/);
  const initial = await galaxy(student);
  assert.ok(["azure", "ember", "glacier", "violet"].includes(initial.biome));
  assert.ok(Number.isInteger(initial.seed));
  assert.deepEqual(unlocked(initial), ["beacon"]);
  assert.deepEqual(await galaxy(student), initial);
  assert.deepEqual((await galaxy(student, "beacon", 1)).placements, { beacon: 1 });
  await assert.rejects(galaxy(student, "solar", 2), /galaxy_item_locked/);
  await assert.rejects(galaxy(student, "invalid", 2), /galaxy_item_locked/);
  await assert.rejects(galaxy(student, "beacon", 9), /galaxy_invalid_plot/);
  await assert.rejects(galaxy(student, null, 2), /galaxy_invalid_plot/);

  await db.exec("RESET ROLE");
  await db.query(
    `INSERT INTO public.study_sessions VALUES
      ($1, 299, '2026-12-01 20:50:00Z'), ($1, 150, '2026-12-01 21:00:00Z'),
      ($1, 150, '2026-12-02 06:00:00Z'), ($1, 300, '2026-12-02 21:10:00Z'),
      ($1, 300, '2026-12-03 21:10:00Z'), ($1, -3600, '2026-12-04 12:00:00Z'),
      ($2, 10800, '2026-12-04 12:00:00Z')`,
    [student, other],
  );
  await asUser(student);
  const progressed = await galaxy(student);
  assert.equal(progressed.studySeconds, 1199);
  assert.equal(progressed.studyDays, 3);
  assert.deepEqual(unlocked(progressed), ["beacon", "solar", "relay"]);
  await assert.rejects(galaxy(student, "solar", 1), /galaxy_plot_occupied/);
  assert.deepEqual((await galaxy(student, "solar", 2)).placements, { beacon: 1, solar: 2 });
  assert.deepEqual((await galaxy(student, "solar", 2)).placements, { beacon: 1, solar: 2 });
  assert.deepEqual((await galaxy(student, "solar", 3)).placements, { beacon: 1, solar: 3 });
  assert.deepEqual((await galaxy(student, "beacon", 0)).placements, { solar: 3 });

  await asUser(other);
  assert.deepEqual((await galaxy(other)).placements, {});
  assert.deepEqual(unlocked(await galaxy(other)), ["beacon", "solar", "greenhouse", "telescope", "habitat"]);
  await db.exec("RESET ROLE");
  await db.query("DELETE FROM public.study_sessions WHERE user_id = $1", [student]);
  await asUser(student);
  const retained = await galaxy(student);
  assert.equal(retained.studySeconds, 0);
  assert.equal(retained.seed, initial.seed);
  assert.deepEqual(unlocked(retained), ["beacon", "solar", "relay"]);
  assert.deepEqual(retained.placements, { solar: 3 });
  console.log("Study Galaxy passed for stable assignments, account isolation, study milestones, and safe placements.");
} finally {
  await db.close();
}
