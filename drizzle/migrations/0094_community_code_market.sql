-- Marketplace listings are advertisements only; never store the actual redeemable code.
CREATE TABLE IF NOT EXISTS public.community_code_listings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 2000),
  telegram_username text NOT NULL CHECK (telegram_username ~ '^[a-zA-Z][a-zA-Z0-9_]{4,31}$'),
  price_iqd integer CHECK (price_iqd IS NULL OR price_iqd BETWEEN 1 AND 100000000),
  created_at timestamptz NOT NULL DEFAULT now(),
  sold_at timestamptz
);
CREATE INDEX IF NOT EXISTS community_code_listings_feed_idx ON public.community_code_listings(created_at DESC,id DESC);
CREATE INDEX IF NOT EXISTS community_code_listings_author_idx ON public.community_code_listings(author_id);
ALTER TABLE public.community_code_listings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.community_code_listings FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.community_code_listings TO service_role;

CREATE OR REPLACE FUNCTION public.create_community_code_listing(_id uuid,_body text,_telegram_username text,_price_iqd integer DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $create$
DECLARE
  uid uuid := auth.uid();
  handle text := regexp_replace(btrim(coalesce(_telegram_username,'')), '^@', '');
  linked_handle text;
  existing_id uuid;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  IF _id IS NULL OR _body IS NULL OR char_length(btrim(_body)) NOT BETWEEN 1 AND 2000
    OR handle !~ '^[a-zA-Z][a-zA-Z0-9_]{4,31}$'
    OR (_price_iqd IS NOT NULL AND _price_iqd NOT BETWEEN 1 AND 100000000) THEN
    RAISE EXCEPTION 'INVALID_LISTING';
  END IF;
  SELECT v.telegram_username INTO linked_handle FROM public.telegram_verifications v
    WHERE v.user_id=uid AND v.verified=true AND v.telegram_user_id IS NOT NULL;
  IF linked_handle IS NULL OR lower(linked_handle) <> lower(handle) THEN RAISE EXCEPTION 'TELEGRAM_USERNAME_MISMATCH'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(uid::text,94));
  SELECT l.id INTO existing_id FROM public.community_code_listings l WHERE l.id=_id AND l.author_id=uid;
  IF FOUND THEN RETURN existing_id; END IF;
  IF (SELECT count(*) FROM public.community_code_listings l WHERE l.author_id=uid AND l.created_at>now()-interval '1 minute')>=3 THEN
    RAISE EXCEPTION 'LISTING_RATE_LIMIT';
  END IF;
  INSERT INTO public.community_code_listings(id,author_id,body,telegram_username,price_iqd)
    VALUES(_id,uid,btrim(_body),linked_handle,_price_iqd);
  RETURN _id;
END;
$create$;

CREATE OR REPLACE FUNCTION public.list_community_code_listings(_before_at timestamptz DEFAULT NULL,_before_id uuid DEFAULT NULL)
RETURNS TABLE(id uuid,author_id uuid,author_name text,body text,telegram_username text,price_iqd integer,created_at timestamptz,sold_at timestamptz,contact_available boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $list$
  SELECT l.id,l.author_id,coalesce(p.display_name,'Student'),l.body,l.telegram_username,l.price_iqd,l.created_at,l.sold_at,
    coalesce(v.verified AND v.telegram_user_id IS NOT NULL AND lower(v.telegram_username)=lower(l.telegram_username),false)
  FROM public.community_code_listings l
  LEFT JOIN public.profiles p ON p.user_id=l.author_id
  LEFT JOIN public.telegram_verifications v ON v.user_id=l.author_id
  WHERE auth.uid() IS NOT NULL AND (_before_at IS NULL OR (l.created_at,l.id)<(_before_at,_before_id))
  ORDER BY l.created_at DESC,l.id DESC LIMIT 21
$list$;

CREATE OR REPLACE FUNCTION public.manage_community_code_listing(_id uuid,_action text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $manage$
DECLARE uid uuid := auth.uid();
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  IF _action='sold' THEN
    UPDATE public.community_code_listings SET sold_at=coalesce(sold_at,now()) WHERE id=_id AND author_id=uid;
  ELSIF _action='delete' THEN
    DELETE FROM public.community_code_listings WHERE id=_id AND (author_id=uid OR public.has_role(uid,'admin'::public.app_role) OR public.has_role(uid,'moderator'::public.app_role));
  ELSE RAISE EXCEPTION 'INVALID_ACTION';
  END IF;
  RETURN FOUND;
END;
$manage$;
REVOKE ALL ON FUNCTION public.create_community_code_listing(uuid,text,text,integer),public.list_community_code_listings(timestamptz,uuid),public.manage_community_code_listing(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.create_community_code_listing(uuid,text,text,integer),public.list_community_code_listings(timestamptz,uuid),public.manage_community_code_listing(uuid,text) TO authenticated;
