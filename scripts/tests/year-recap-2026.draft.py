"""Checks public.get_year_recap_2026() against a draft's isolated backend only.

Run inside a draft sandbox: `python3 scripts/tests/year-recap-2026.draft.py`.
It creates three throwaway accounts through the draft auth admin API, loads
fixture rows through the draft's service API and calls the function through the Data API as each
account, as a signed-out visitor and with a spoofed user ID.
"""
import json, os, secrets, sys, urllib.error, urllib.request, uuid
from datetime import datetime, timedelta, timezone

BASE = os.environ["SUPABASE_URL"].rstrip("/")
if "127.0.0.1" not in BASE and "localhost" not in BASE:
    sys.exit("Refusing to run: SUPABASE_URL is not a local draft backend.")
SERVICE = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
ANON = os.environ.get("SUPABASE_PUBLISHABLE_KEY") or os.environ["SUPABASE_ANON_KEY"]
PASSWORD = secrets.token_urlsafe(24)


def http(path, key, token=None, body=None, method="POST"):
    request = urllib.request.Request(BASE + path, method=method, data=None if body is None else json.dumps(body).encode())
    request.add_header("apikey", key)
    request.add_header("Authorization", f"Bearer {token or key}")
    request.add_header("Content-Type", "application/json")
    try:
        with urllib.request.urlopen(request) as response:
            return response.status, json.loads(response.read() or b"null")
    except urllib.error.HTTPError as error:
        return error.code, json.loads(error.read() or b"null")


def account(name):
    email = f"recap-{name}@example.com"
    status, users = http("/auth/v1/admin/users?per_page=200", SERVICE, method="GET")
    assert status == 200, users
    found = next((u for u in users["users"] if u["email"] == email), None)
    if found:
        status, user = http(f"/auth/v1/admin/users/{found['id']}", SERVICE, body={"password": PASSWORD}, method="PUT")
    else:
        status, user = http("/auth/v1/admin/users", SERVICE, body={"email": email, "password": PASSWORD, "email_confirm": True})
    assert status == 200, user
    status, session = http("/auth/v1/token?grant_type=password", ANON, body={"email": email, "password": PASSWORD})
    assert status == 200, session
    return user["id"], session["access_token"]


def rows(table, items):
    status, body = http(f"/rest/v1/{table}", SERVICE, body=items)
    assert status in (200, 201), (table, status, body)


def clear(table, users):
    status, body = http(f"/rest/v1/{table}?user_id=in.({','.join(users)})", SERVICE, method="DELETE")
    assert status in (200, 204), (table, status, body)


def recap(token):
    return http("/rest/v1/rpc/get_year_recap_2026", ANON, token=token, body={})


(a, a_token), (b, b_token), (c, c_token) = account("a"), account("b"), account("c")
for table in ("study_sessions", "study_flight_study_credits", "topic_practice_attempts", "user_points",
              "flashcard_reviews", "notes", "study_flight_visits"):
    clear(table, [a, b, c])


def session(user, subject, saved, periods, seconds):
    return {"user_id": user, "subject": subject, "mission": "", "duration_seconds": seconds,
            "mission_completed": False, "points": 0, "created_at": saved, "study_periods": periods}


def later(hours):
    return (datetime.now(timezone.utc) + timedelta(hours=hours)).isoformat()


# A: boundary, legacy save, Baghdad midnight, out-of-year and future rows.
rows("study_sessions", [
    session(a, "physics", "2026-01-01T02:00:00+03:00", "{[2025-12-31 20:00+03,2026-01-01 02:00+03)}", 21600),
    session(a, "math", "2026-01-02T12:00:00+03:00", "{[2026-01-02 10:00+03,2026-01-02 12:00+03)}", 7200),
    session(a, "chemistry", "2026-01-03T09:00:00+03:00", None, 3600),
    session(a, "physics", "2026-01-04T01:00:00+03:00", "{[2026-01-03 23:00+03,2026-01-04 01:00+03)}", 7200),
    session(a, "general", "2026-01-10T16:00:00+03:00", "{[2026-01-10 15:00+03,2026-01-10 16:00+03)}", 3600),
    session(a, "arabic", "2025-12-20T16:00:00+03:00", "{[2025-12-20 15:00+03,2025-12-20 16:00+03)}", 3600),
    session(a, "arabic", later(48), "{[%s,%s)}" % (later(47), later(48)), 3600),
    session(b, "biology", "2026-02-01T12:00:00+03:00", "{[2026-02-01 11:00+03,2026-02-01 12:00+03)}", 3600),
])
# A flight receipt overlapping A's saved math session by one hour.
status, _ = http("/rest/v1/study_flight_routes?on_conflict=destination_id", SERVICE,
                 body=[{"destination_id": "recap-test", "plan": {}}])
assert status in (200, 201, 409), status
rows("study_flight_visits", [{"user_id": a, "destination_id": "recap-test", "legacy_data": {},
                              "visa_awarded_at": "2026-01-02T13:00:00+03:00"}])
rows("study_flight_study_credits", [{"session_id": str(uuid.uuid4()), "user_id": a, "destination_id": "recap-test",
                                     "period": "[2026-01-02 11:00+03,2026-01-02 13:00+03)"}])


def attempt(user, source, key, correct, at):
    return {"user_id": user, "subject": "physics", "chapter": "1", "category_key": "physics:1:x",
            "source": source, "question_key": key, "correct": correct, "created_at": at}


rows("topic_practice_attempts", [
    attempt(a, "mcq_bank", "k0", True, "2025-12-31T23:59:59+03:00"),
    attempt(a, "mcq_bank", "k1", True, "2026-01-01T00:00:00+03:00"),
    attempt(a, "mcq_bank", "k2", True, "2026-03-01T10:00:00+03:00"),
    attempt(a, "mcq_bank", "k3", True, "2026-03-01T10:01:00+03:00"),
    attempt(a, "mcq_bank", "k4", False, "2026-03-01T10:02:00+03:00"),
    attempt(a, "ministerial_bank", "k5", True, "2026-04-01T10:00:00+03:00"),
    attempt(a, "ministerial_bank", "k6", False, "2026-04-01T10:01:00+03:00"),
    attempt(a, "flashcards", "k7", True, "2026-04-02T10:00:00+03:00"),
    attempt(a, "flashcards", "k8", False, "2026-04-02T10:01:00+03:00"),
    attempt(b, "mcq_bank", "k9", False, "2026-04-02T10:01:00+03:00"),
])


def award(user, source, points, ref, at):
    return {"user_id": user, "source": source, "points": points, "ref_id": ref, "created_at": at}


rows("user_points", [
    award(a, "session", 50, "recap-s1", "2026-01-02T12:00:00+03:00"),
    award(a, "session", 999, "recap-old", "2025-12-31T12:00:00+03:00"),
    award(a, "daily_login", 10, "recap-d1", "2026-01-02T00:30:00+03:00"),
    award(a, "daily_login", 10, "recap-d2", "2026-01-02T23:30:00+03:00"),
    award(a, "daily_login", 10, "recap-d3", "2026-01-03T08:00:00+03:00"),
    award(a, "streak_3", 50, "recap-st", "2026-01-03T08:00:00+03:00"),
    award(a, "live_battle", 4, "ABC", "2026-06-01T08:00:00+03:00"),
    award(a, "live_battle", 1, "ABC:1", "2026-06-01T07:59:00+03:00"),
    award(a, "live_battle", 1, "XYZ:0", "2026-06-02T07:59:00+03:00"),
    award(b, "session", 7, "recap-b", "2026-02-01T12:00:00+03:00"),
])


def card(key, at):
    return {"user_id": a, "card_key": key, "subject": "physics", "chapter": "1", "question": "q", "answer": "a",
            "language": "ar", "due_at": later(1), "created_at": at}


rows("flashcard_reviews", [card("recap-1", "2026-05-01T10:00:00+03:00"), card("recap-2", "2026-05-01T10:01:00+03:00"),
                           card("recap-old", "2025-11-01T10:01:00+03:00")])
rows("notes", [{"user_id": a, "title": "recap", "created_at": "2026-05-01T10:00:00+03:00"}])

failures = []


def check(label, actual, expected):
    ok = actual == expected
    print(("PASS" if ok else "FAIL"), label, "" if ok else f"-> got {actual!r}, expected {expected!r}")
    if not ok:
        failures.append(label)


status, ra = recap(a_token)
check("A status", status, 200)
check("A owner", ra["user_id"], a)
check("A window start", ra["from"][:19], "2025-12-31T21:00:00")
check("A not complete before year end unless past it", ra["complete"], ra["through"][:19] == "2026-12-31T21:00:00")
study = ra["study"]
# Jan 1: 2h (clipped), Jan 2: 10-13 merged = 3h, Jan 3: 1h legacy + 1h, Jan 4: 1h, Jan 10: 1h
check("A seconds: boundary clip + overlap merged once", study["seconds"], 9 * 3600)
check("A saved sessions inside the year", study["sessions"], 5)
check("A study days split at Baghdad midnight", study["days"], 5)
check("A longest streak", study["longest_streak"], 4)
check("A best day", study["best_day"], {"date": "2026-01-02", "seconds": 3 * 3600})
check("A subjects", study["subjects"], [
    {"subject": "physics", "seconds": 4 * 3600}, {"subject": "math", "seconds": 2 * 3600},
    {"subject": "chemistry", "seconds": 3600}, {"subject": "general", "seconds": 3600}])
check("A visas", study["visas"], 1)
check("A mcq correct/graded, inclusive start, exclusive before", ra["questions"]["mcq"], {"answered": 4, "correct": 3})
check("A ministerial", ra["questions"]["ministerial"], {"answered": 2, "correct": 1})
check("A flashcards", ra["flashcards"], {"answers": 2, "cards": 2})
check("A points", ra["points"], {"earned": 136, "login_days": 2, "streak_rewards": 1})
check("A battles counted once per room", ra["compete"]["live_battles"], 2)
check("A notes", ra["made"]["notes"], 1)


def keys(value, prefix=""):
    if isinstance(value, dict):
        return {k2 for k, v in value.items() for k2 in keys(v, f"{prefix}{k}.")} if value else {prefix}
    if isinstance(value, list):
        return {k for item in value for k in keys(item, prefix)} or {prefix}
    return {prefix.rstrip(".")}


# Only totals, dates and subject keys leave the database: no answers, chat text or names.
check("A returns only the documented fields", sorted(keys(ra)), sorted([
    "year", "user_id", "from", "through", "complete",
    "study.seconds", "study.sessions", "study.days", "study.longest_streak", "study.best_day.date",
    "study.best_day.seconds", "study.subjects.subject", "study.subjects.seconds", "study.visas",
    "questions.mcq.answered", "questions.mcq.correct", "questions.ministerial.answered", "questions.ministerial.correct",
    "flashcards.answers", "flashcards.cards",
    "exams.quizzes.count", "exams.quizzes.correct", "exams.quizzes.total",
    "exams.course_exams.count", "exams.course_exams.score", "exams.course_exams.out_of",
    "exams.literature.count", "exams.literature.correct", "exams.literature.total",
    "exams.contests.count", "exams.contests.correct", "exams.contests.total", "exams.paper_reviews",
    "compete.live_battles", "compete.wager_wins", "compete.study_challenges", "compete.eidiytak", "compete.league",
    "points.earned", "points.login_days", "points.streak_rewards",
    "made.podcasts", "made.whiteboards", "made.notes", "made.summaries", "made.malazam"]))

status, rb = recap(b_token)
check("B sees only own study", (status, rb["user_id"], rb["study"]["seconds"], rb["study"]["sessions"]), (200, b, 3600, 1))
check("B sees only own answers and points", (rb["questions"]["mcq"], rb["points"]["earned"]), ({"answered": 1, "correct": 0}, 7))

status, rc = recap(c_token)
check("C no activity is all zero", (status, rc["study"]["seconds"], rc["study"]["sessions"], rc["study"]["days"],
      rc["study"]["longest_streak"], rc["study"]["best_day"], rc["study"]["subjects"], rc["points"]["earned"]),
      (200, 0, 0, 0, 0, None, [], 0))

status, _ = http("/rest/v1/rpc/get_year_recap_2026", ANON, body={})
check("signed-out visitor is refused", status in (401, 403), True)
status, _ = http("/rest/v1/rpc/get_year_recap_2026", ANON, token=b_token, body={"user_id": a})
check("a supplied user ID is rejected", status, 404)
status, _ = http("/rest/v1/rpc/get_year_recap_2026", ANON, token=b_token, body={"_user_id": a})
check("a supplied _user_id is rejected", status, 404)

print("\n%d failure(s)" % len(failures))
sys.exit(1 if failures else 0)
