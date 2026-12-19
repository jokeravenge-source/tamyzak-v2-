-- Pause voice RPCs for students and close active audio without touching room
-- membership or the pending and approved microphone requests.
-- To resume voice, restore EXECUTE on these functions to authenticated.
REVOKE EXECUTE ON FUNCTION public.set_study_room_mic(uuid, text, uuid, uuid),
  public.signal_study_room_voice(uuid, uuid, uuid, uuid, jsonb), public.study_room_voice_ice(uuid)
  FROM PUBLIC, anon, authenticated;

UPDATE public.study_room_mic_requests
SET state = 'approved', connection_id = NULL, live_until = NULL
WHERE state = 'live';
