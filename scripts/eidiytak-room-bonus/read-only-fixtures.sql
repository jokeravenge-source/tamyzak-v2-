-- Read-only synthetic segment and score fixture queries (no real user rows).
WITH cases(name,_previous_at,_previous_timer,_previous_running,_observed_at,_started_at,_running,_seed_lease,_membership,expected) AS (VALUES
('regular','2026-12-30 15:00:00+00'::timestamptz,'2026-12-30 14:50:00+00'::timestamptz,true,'2026-12-30 15:10:00+00'::timestamptz,'2026-12-30 14:50:00+00'::timestamptz,true,true,'{["2026-12-30 15:00:00+00","2026-12-30 15:30:00+00")}'::tstzmultirange,600),
('seed_stale','2026-12-30 14:44:00+00'::timestamptz,'2026-12-30 14:00:00+00'::timestamptz,true,'2026-12-30 15:01:00+00'::timestamptz,'2026-12-30 14:00:00+00'::timestamptz,true,true,'{["2026-12-30 15:00:00+00","2026-12-30 15:30:00+00")}'::tstzmultirange,0),
('seed_absent_old_timer',NULL,NULL,false,'2026-12-30 15:01:00+00'::timestamptz,'2026-12-30 14:00:00+00'::timestamptz,true,true,'{["2026-12-30 15:00:00+00","2026-12-30 15:30:00+00")}'::tstzmultirange,0),
('first_trusted_lease',NULL,NULL,false,'2026-12-30 15:01:00+00'::timestamptz,'2026-12-30 15:00:00+00'::timestamptz,true,true,'{["2026-12-30 15:00:00+00","2026-12-30 15:30:00+00")}'::tstzmultirange,60),
('no_first_observation',NULL,NULL,false,'2026-12-30 15:01:00+00'::timestamptz,'2026-12-30 15:00:00+00'::timestamptz,true,false,'{["2026-12-30 15:00:00+00","2026-12-30 15:30:00+00")}'::tstzmultirange,0),
('no_future','2026-12-30 15:00:00+00'::timestamptz,'2026-12-30 14:30:00+00'::timestamptz,true,'2026-12-30 15:00:10+00'::timestamptz,'2026-12-30 14:30:00+00'::timestamptz,true,true,'{["2026-12-30 15:00:00+00","2026-12-30 16:00:00+00")}'::tstzmultirange,10),
('join_leave_gap','2026-12-30 15:00:00+00'::timestamptz,'2026-12-30 14:30:00+00'::timestamptz,true,'2026-12-30 15:15:00+00'::timestamptz,'2026-12-30 14:30:00+00'::timestamptz,true,true,'{["2026-12-30 15:00:00+00","2026-12-30 15:05:00+00"),["2026-12-30 15:10:00+00","2026-12-30 15:15:00+00")}'::tstzmultirange,600),
('stale_gap','2026-12-30 15:00:00+00'::timestamptz,'2026-12-30 14:50:00+00'::timestamptz,true,'2026-12-30 15:15:01+00'::timestamptz,'2026-12-30 14:50:00+00'::timestamptz,true,true,'{["2026-12-30 15:00:00+00","2026-12-30 15:30:00+00")}'::tstzmultirange,0),
('pause_transition','2026-12-30 15:00:00+00'::timestamptz,'2026-12-30 14:50:00+00'::timestamptz,true,'2026-12-30 15:05:00+00'::timestamptz,'2026-12-30 14:50:00+00'::timestamptz,false,true,'{["2026-12-30 15:00:00+00","2026-12-30 15:30:00+00")}'::tstzmultirange,300),
('paused_no_bridge','2026-12-30 15:05:00+00'::timestamptz,'2026-12-30 14:50:00+00'::timestamptz,false,'2026-12-30 15:10:00+00'::timestamptz,'2026-12-30 14:50:00+00'::timestamptz,true,true,'{["2026-12-30 15:00:00+00","2026-12-30 15:30:00+00")}'::tstzmultirange,0),
('timer_restart','2026-12-30 15:03:00+00'::timestamptz,'2026-12-30 14:50:00+00'::timestamptz,true,'2026-12-30 15:10:00+00'::timestamptz,'2026-12-30 15:08:00+00'::timestamptz,true,true,'{["2026-12-30 15:00:00+00","2026-12-30 15:30:00+00")}'::tstzmultirange,120),
('late_stop_clipped','2026-12-30 20:55:00+00'::timestamptz,'2026-12-30 20:30:00+00'::timestamptz,true,'2026-12-30 21:05:00+00'::timestamptz,'2026-12-30 20:30:00+00'::timestamptz,false,false,'{["2026-12-30 20:00:00+00","2026-12-30 21:05:00+00")}'::tstzmultirange,300),
('start_boundary','2026-12-30 14:55:00+00'::timestamptz,'2026-12-30 14:50:00+00'::timestamptz,true,'2026-12-30 15:05:00+00'::timestamptz,'2026-12-30 14:50:00+00'::timestamptz,true,true,'{["2026-12-30 14:55:00+00","2026-12-30 15:05:00+00")}'::tstzmultirange,300),
('before_event','2026-12-30 14:40:00+00'::timestamptz,'2026-12-30 14:20:00+00'::timestamptz,true,'2026-12-30 14:45:00+00'::timestamptz,'2026-12-30 14:20:00+00'::timestamptz,true,true,'{["2026-12-30 14:00:00+00","2026-12-30 15:00:00+00")}'::tstzmultirange,0),
('wrong_room','2026-12-30 15:00:00+00'::timestamptz,'2026-12-30 14:50:00+00'::timestamptz,true,'2026-12-30 15:05:00+00'::timestamptz,'2026-12-30 14:50:00+00'::timestamptz,true,true,'{}'::tstzmultirange,0),
('duplicate_heartbeat','2026-12-30 15:00:00+00'::timestamptz,'2026-12-30 14:50:00+00'::timestamptz,true,'2026-12-30 15:00:00+00'::timestamptz,'2026-12-30 14:50:00+00'::timestamptz,true,true,'{["2026-12-30 15:00:00+00","2026-12-30 15:30:00+00")}'::tstzmultirange,0)
),
results AS (
 SELECT c.name,c.expected,coalesce((SELECT sum(extract(epoch FROM upper(p)-lower(p)))::int FROM unnest(segment.periods) p),0) AS actual
 FROM cases c
 CROSS JOIN LATERAL (WITH candidate AS (
    SELECT CASE
      WHEN _previous_timer = _started_at AND _previous_running THEN _previous_at
      -- A server-created new lease followed by a timely running heartbeat is
      -- also two observations. Never seed a resumed or paused existing timer.
      WHEN _previous_timer IS DISTINCT FROM _started_at AND _seed_lease AND _running THEN _started_at
      ELSE NULL END AS begins
  )
  SELECT CASE
    WHEN begins IS NOT NULL AND _observed_at > begins
      AND _observed_at - begins <= interval '15 minutes'
    THEN _membership * tstzmultirange(tstzrange(begins, _observed_at, '[)'))
      * tstzmultirange(tstzrange('2026-12-30 15:00+00'::timestamptz, '2026-12-30 21:00+00'::timestamptz, '[)'))
    ELSE '{}'::tstzmultirange END
  FROM candidate) segment(periods)
)
SELECT *, actual=expected AS passed FROM results ORDER BY name;

WITH fixtures(name,timer,flight,proof,joined_at,cutoff,correction,expected_total,expected_bonus) AS (VALUES
('requested_example',ARRAY[tstzrange('2026-12-30 14:50+00'::timestamptz,'2026-12-30 15:40+00'::timestamptz,'[)')],ARRAY[]::tstzrange[],tstzmultirange(tstzrange('2026-12-30 14:55+00'::timestamptz,'2026-12-30 15:10+00'::timestamptz,'[)'),tstzrange('2026-12-30 15:30+00'::timestamptz,'2026-12-30 15:50+00'::timestamptz,'[)')),'2026-12-30 14:00+00'::timestamptz,'2026-12-30 22:00+00'::timestamptz,0,4200,1200),
('double_full_hour',ARRAY[tstzrange('2026-12-30 15:00+00'::timestamptz,'2026-12-30 16:00+00'::timestamptz,'[)')],ARRAY[]::tstzrange[],tstzmultirange(tstzrange('2026-12-30 15:00+00'::timestamptz,'2026-12-30 16:00+00'::timestamptz,'[)')),'2026-12-30 14:00+00'::timestamptz,'2026-12-30 22:00+00'::timestamptz,0,7200,3600),
('duplicate_timer_ranges',ARRAY[tstzrange('2026-12-30 15:00+00'::timestamptz,'2026-12-30 15:30+00'::timestamptz,'[)'),tstzrange('2026-12-30 15:00+00'::timestamptz,'2026-12-30 15:30+00'::timestamptz,'[)'),tstzrange('2026-12-30 15:15+00'::timestamptz,'2026-12-30 15:45+00'::timestamptz,'[)')],ARRAY[]::tstzrange[],tstzmultirange(tstzrange('2026-12-30 15:00+00'::timestamptz,'2026-12-30 15:45+00'::timestamptz,'[)')),'2026-12-30 14:00+00'::timestamptz,'2026-12-30 22:00+00'::timestamptz,0,5400,2700),
('outside_room',ARRAY[tstzrange('2026-12-30 15:00+00'::timestamptz,'2026-12-30 16:00+00'::timestamptz,'[)')],ARRAY[]::tstzrange[],'{}'::tstzmultirange,'2026-12-30 14:00+00'::timestamptz,'2026-12-30 22:00+00'::timestamptz,0,3600,0),
('flight_only',ARRAY[]::tstzrange[],ARRAY[tstzrange('2026-12-30 15:00+00'::timestamptz,'2026-12-30 16:00+00'::timestamptz,'[)')],tstzmultirange(tstzrange('2026-12-30 15:00+00'::timestamptz,'2026-12-30 16:00+00'::timestamptz,'[)')),'2026-12-30 14:00+00'::timestamptz,'2026-12-30 22:00+00'::timestamptz,0,3600,0),
('flight_overlap',ARRAY[tstzrange('2026-12-30 15:00+00'::timestamptz,'2026-12-30 16:00+00'::timestamptz,'[)')],ARRAY[tstzrange('2026-12-30 15:30+00'::timestamptz,'2026-12-30 16:30+00'::timestamptz,'[)')],tstzmultirange(tstzrange('2026-12-30 15:00+00'::timestamptz,'2026-12-30 16:00+00'::timestamptz,'[)')),'2026-12-30 14:00+00'::timestamptz,'2026-12-30 22:00+00'::timestamptz,0,7200,1800),
('correction_undoubled',ARRAY[tstzrange('2026-12-30 15:00+00'::timestamptz,'2026-12-30 15:10+00'::timestamptz,'[)')],ARRAY[]::tstzrange[],tstzmultirange(tstzrange('2026-12-30 15:00+00'::timestamptz,'2026-12-30 15:10+00'::timestamptz,'[)')),'2026-12-30 14:00+00'::timestamptz,'2026-12-30 22:00+00'::timestamptz,3600,4800,600),
('joined_late',ARRAY[tstzrange('2026-12-30 14:50+00'::timestamptz,'2026-12-30 15:40+00'::timestamptz,'[)')],ARRAY[]::tstzrange[],tstzmultirange(tstzrange('2026-12-30 15:00+00'::timestamptz,'2026-12-30 15:40+00'::timestamptz,'[)')),'2026-12-30 15:20+00'::timestamptz,'2026-12-30 22:00+00'::timestamptz,0,2400,1200),
('window_end',ARRAY[tstzrange('2026-12-30 20:50+00'::timestamptz,'2026-12-30 21:20+00'::timestamptz,'[)')],ARRAY[]::tstzrange[],tstzmultirange(tstzrange('2026-12-30 20:50+00'::timestamptz,'2026-12-30 21:20+00'::timestamptz,'[)')),'2026-12-30 14:00+00'::timestamptz,'2026-12-30 22:00+00'::timestamptz,0,2400,600),
('cutoff',ARRAY[tstzrange('2026-12-30 15:00+00'::timestamptz,'2026-12-30 16:00+00'::timestamptz,'[)')],ARRAY[]::tstzrange[],tstzmultirange(tstzrange('2026-12-30 15:00+00'::timestamptz,'2026-12-30 16:00+00'::timestamptz,'[)')),'2026-12-30 14:00+00'::timestamptz,'2026-12-30 15:20+00'::timestamptz,0,2400,1200),
('no_proof_before_window',ARRAY[tstzrange('2026-12-30 14:00+00'::timestamptz,'2026-12-30 15:00+00'::timestamptz,'[)')],ARRAY[]::tstzrange[],tstzmultirange(tstzrange('2026-12-30 14:00+00'::timestamptz,'2026-12-30 15:00+00'::timestamptz,'[)')),'2026-12-30 14:00+00'::timestamptz,'2026-12-30 22:00+00'::timestamptz,0,3600,0),
('correction_only',ARRAY[]::tstzrange[],ARRAY[]::tstzrange[],tstzmultirange(tstzrange('2026-12-30 15:00+00'::timestamptz,'2026-12-30 16:00+00'::timestamptz,'[)')),'2026-12-30 14:00+00'::timestamptz,'2026-12-30 22:00+00'::timestamptz,3600,3600,0)
), timer_clipped AS (
 SELECT name,greatest(lower(p),joined_at) begins,least(upper(p),cutoff) finishes FROM fixtures CROSS JOIN LATERAL unnest(timer) p
), flight_clipped AS (
 SELECT name,greatest(lower(p),joined_at) begins,least(upper(p),cutoff) finishes FROM fixtures CROSS JOIN LATERAL unnest(flight) p
), clipped AS (SELECT * FROM timer_clipped UNION ALL SELECT * FROM flight_clipped),
merged AS (SELECT name,range_agg(tstzrange(begins,finishes,'[)')) periods FROM clipped WHERE finishes>begins GROUP BY name),
timer_merged AS (SELECT name,range_agg(tstzrange(begins,finishes,'[)')) periods FROM timer_clipped WHERE finishes>begins GROUP BY name),
flight_merged AS (SELECT name,range_agg(tstzrange(begins,finishes,'[)')) periods FROM flight_clipped WHERE finishes>begins GROUP BY name),
room_bonus AS (
 SELECT t.name,floor(sum(extract(epoch FROM upper(span.period)-lower(span.period))))::int seconds
 FROM timer_merged t JOIN fixtures e USING(name) LEFT JOIN flight_merged flight USING(name)
 CROSS JOIN LATERAL unnest((t.periods * e.proof * tstzmultirange(tstzrange('2026-12-30 15:00+00'::timestamptz,'2026-12-30 21:00+00'::timestamptz,'[)'))) - coalesce(flight.periods,'{}'::tstzmultirange)) span(period)
 GROUP BY t.name
), recorded_base AS (
 SELECT m.name,floor(sum(extract(epoch FROM upper(span.period)-lower(span.period))))::int seconds
 FROM merged m CROSS JOIN LATERAL unnest(m.periods) span(period) GROUP BY m.name
), results AS (
 SELECT f.name,expected_total,expected_bonus,
   coalesce(b.seconds,0)+coalesce(x.seconds,0)+correction actual_total,coalesce(x.seconds,0) actual_bonus
 FROM fixtures f LEFT JOIN recorded_base b USING(name) LEFT JOIN room_bonus x USING(name)
)
SELECT *, actual_total=expected_total AND actual_bonus=expected_bonus AS passed FROM results ORDER BY name;
