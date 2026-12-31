-- Bot-only, distinct third-intermediate catalogue. Anonymous/authenticated site users have no access.
CREATE TABLE public.telegram_third_import_state (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 subject text NOT NULL CHECK(subject IN ('arabic','english','math','physics','chemistry','biology','social','islamic','french')),
 expires_at timestamptz NOT NULL
);
--> statement-breakpoint
CREATE TABLE public.telegram_third_files (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 subject text NOT NULL CHECK(subject IN ('arabic','english','math','physics','chemistry','biology','social','islamic','french')),
 title text NOT NULL CHECK(length(title) BETWEEN 1 AND 180),
 telegram_file_id text NOT NULL CHECK(length(telegram_file_id) BETWEEN 4 AND 1024 AND telegram_file_id ~ '^[A-Za-z0-9_-]+,
 telegram_file_unique_id text NOT NULL UNIQUE CHECK(length(telegram_file_unique_id) BETWEEN 4 AND 1024 AND telegram_file_unique_id ~ '^[A-Za-z0-9_-]+,
 file_size bigint CHECK(file_size > 0),
 source_url text CHECK(source_url ~ '^https://t[.]me/A3rdDHS/[1-9][0-9]*$'),
 published boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
ALTER TABLE public.telegram_third_import_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.telegram_third_import_state FORCE ROW LEVEL SECURITY;
ALTER TABLE public.telegram_third_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.telegram_third_files FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.telegram_third_import_state, public.telegram_third_files FROM public, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.telegram_third_import_state, public.telegram_third_files TO service_role;
--> statement-breakpoint
CREATE INDEX telegram_third_files_listing ON public.telegram_third_files(subject,published,title,id);
--> statement-breakpoint
CREATE FUNCTION public.telegram_third_stage(_file_id text,_unique_id text,_title text,_size bigint,_source_url text)
RETURNS text LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE s text;
BEGIN
 SELECT subject INTO s FROM public.telegram_third_import_state WHERE singleton AND expires_at > now() FOR UPDATE;
 IF NOT FOUND THEN RETURN 'closed'; END IF;
 INSERT INTO public.telegram_third_files(subject,title,telegram_file_id,telegram_file_unique_id,file_size,source_url)
 VALUES(s,_title,_file_id,_unique_id,_size,_source_url)
 ON CONFLICT(telegram_file_unique_id) DO NOTHING;
 IF FOUND THEN RETURN 'added'; END IF;
 RETURN 'duplicate';
END; $;
--> statement-breakpoint
CREATE FUNCTION public.telegram_third_publish()
RETURNS integer LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE n integer;
BEGIN
 -- Same lock order as staging prevents late documents from slipping into publication.
 PERFORM singleton FROM public.telegram_third_import_state WHERE singleton FOR UPDATE;
 DELETE FROM public.telegram_third_import_state WHERE singleton;
 UPDATE public.telegram_third_files SET published=true WHERE NOT published;
 GET DIAGNOSTICS n=ROW_COUNT;
 RETURN n;
END; $;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.telegram_third_stage(text,text,text,bigint,text),public.telegram_third_publish() FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.telegram_third_stage(text,text,text,bigint,text),public.telegram_third_publish() TO service_role;
),
 telegram_file_unique_id text NOT NULL UNIQUE CHECK(telegram_file_unique_id ~ '^[A-Za-z0-9_-]{4,1024}$'),
 file_size bigint CHECK(file_size > 0),
 source_url text CHECK(source_url ~ '^https://t[.]me/A3rdDHS/[1-9][0-9]*$'),
 published boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.telegram_third_import_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.telegram_third_import_state FORCE ROW LEVEL SECURITY;
ALTER TABLE public.telegram_third_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.telegram_third_files FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.telegram_third_import_state, public.telegram_third_files FROM public, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.telegram_third_import_state, public.telegram_third_files TO service_role;
CREATE INDEX telegram_third_files_listing ON public.telegram_third_files(subject,published,title,id);
CREATE FUNCTION public.telegram_third_stage(_file_id text,_unique_id text,_title text,_size bigint,_source_url text)
RETURNS text LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE s text;
BEGIN
 SELECT subject INTO s FROM public.telegram_third_import_state WHERE singleton AND expires_at > now() FOR UPDATE;
 IF NOT FOUND THEN RETURN 'closed'; END IF;
 INSERT INTO public.telegram_third_files(subject,title,telegram_file_id,telegram_file_unique_id,file_size,source_url)
 VALUES(s,_title,_file_id,_unique_id,_size,_source_url)
 ON CONFLICT(telegram_file_unique_id) DO NOTHING;
 IF FOUND THEN RETURN 'added'; END IF;
 RETURN 'duplicate';
END; $$;
CREATE FUNCTION public.telegram_third_publish()
RETURNS integer LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE n integer;
BEGIN
 -- Same lock order as staging prevents late documents from slipping into publication.
 PERFORM singleton FROM public.telegram_third_import_state WHERE singleton FOR UPDATE;
 DELETE FROM public.telegram_third_import_state WHERE singleton;
 UPDATE public.telegram_third_files SET published=true WHERE NOT published;
 GET DIAGNOSTICS n=ROW_COUNT;
 RETURN n;
END; $$;
REVOKE ALL ON FUNCTION public.telegram_third_stage(text,text,text,bigint,text),public.telegram_third_publish() FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.telegram_third_stage(text,text,text,bigint,text),public.telegram_third_publish() TO service_role;
),
 file_size bigint CHECK(file_size > 0),
 source_url text CHECK(source_url ~ '^https://t[.]me/A3rdDHS/[1-9][0-9]*$'),
 published boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.telegram_third_import_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.telegram_third_import_state FORCE ROW LEVEL SECURITY;
ALTER TABLE public.telegram_third_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.telegram_third_files FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.telegram_third_import_state, public.telegram_third_files FROM public, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.telegram_third_import_state, public.telegram_third_files TO service_role;
CREATE INDEX telegram_third_files_listing ON public.telegram_third_files(subject,published,title,id);
CREATE FUNCTION public.telegram_third_stage(_file_id text,_unique_id text,_title text,_size bigint,_source_url text)
RETURNS text LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE s text;
BEGIN
 SELECT subject INTO s FROM public.telegram_third_import_state WHERE singleton AND expires_at > now() FOR UPDATE;
 IF NOT FOUND THEN RETURN 'closed'; END IF;
 INSERT INTO public.telegram_third_files(subject,title,telegram_file_id,telegram_file_unique_id,file_size,source_url)
 VALUES(s,_title,_file_id,_unique_id,_size,_source_url)
 ON CONFLICT(telegram_file_unique_id) DO NOTHING;
 IF FOUND THEN RETURN 'added'; END IF;
 RETURN 'duplicate';
END; $$;
CREATE FUNCTION public.telegram_third_publish()
RETURNS integer LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE n integer;
BEGIN
 -- Same lock order as staging prevents late documents from slipping into publication.
 PERFORM singleton FROM public.telegram_third_import_state WHERE singleton FOR UPDATE;
 DELETE FROM public.telegram_third_import_state WHERE singleton;
 UPDATE public.telegram_third_files SET published=true WHERE NOT published;
 GET DIAGNOSTICS n=ROW_COUNT;
 RETURN n;
END; $$;
REVOKE ALL ON FUNCTION public.telegram_third_stage(text,text,text,bigint,text),public.telegram_third_publish() FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.telegram_third_stage(text,text,text,bigint,text),public.telegram_third_publish() TO service_role;
),
 telegram_file_unique_id text NOT NULL UNIQUE CHECK(telegram_file_unique_id ~ '^[A-Za-z0-9_-]{4,1024}$'),
 file_size bigint CHECK(file_size > 0),
 source_url text CHECK(source_url ~ '^https://t[.]me/A3rdDHS/[1-9][0-9]*$'),
 published boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.telegram_third_import_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.telegram_third_import_state FORCE ROW LEVEL SECURITY;
ALTER TABLE public.telegram_third_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.telegram_third_files FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.telegram_third_import_state, public.telegram_third_files FROM public, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.telegram_third_import_state, public.telegram_third_files TO service_role;
CREATE INDEX telegram_third_files_listing ON public.telegram_third_files(subject,published,title,id);
CREATE FUNCTION public.telegram_third_stage(_file_id text,_unique_id text,_title text,_size bigint,_source_url text)
RETURNS text LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE s text;
BEGIN
 SELECT subject INTO s FROM public.telegram_third_import_state WHERE singleton AND expires_at > now() FOR UPDATE;
 IF NOT FOUND THEN RETURN 'closed'; END IF;
 INSERT INTO public.telegram_third_files(subject,title,telegram_file_id,telegram_file_unique_id,file_size,source_url)
 VALUES(s,_title,_file_id,_unique_id,_size,_source_url)
 ON CONFLICT(telegram_file_unique_id) DO NOTHING;
 IF FOUND THEN RETURN 'added'; END IF;
 RETURN 'duplicate';
END; $$;
CREATE FUNCTION public.telegram_third_publish()
RETURNS integer LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE n integer;
BEGIN
 -- Same lock order as staging prevents late documents from slipping into publication.
 PERFORM singleton FROM public.telegram_third_import_state WHERE singleton FOR UPDATE;
 DELETE FROM public.telegram_third_import_state WHERE singleton;
 UPDATE public.telegram_third_files SET published=true WHERE NOT published;
 GET DIAGNOSTICS n=ROW_COUNT;
 RETURN n;
END; $$;
REVOKE ALL ON FUNCTION public.telegram_third_stage(text,text,text,bigint,text),public.telegram_third_publish() FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.telegram_third_stage(text,text,text,bigint,text),public.telegram_third_publish() TO service_role;
