CREATE TABLE public.apishort_health (
 scope_id text PRIMARY KEY,
 status text NOT NULL CHECK (status IN ('ok','quota_exhausted','invalid_key','error')),
 http_status integer,
 limit_count integer,
 used_count integer,
 remaining_count integer,
 reset_at timestamptz,
 observed_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.apishort_health TO authenticated;
GRANT ALL ON public.apishort_health TO service_role;
ALTER TABLE public.apishort_health ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read APIShort health" ON public.apishort_health FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin') AND (scope_id = 'server' OR scope_id = 'local:' || auth.uid()::text));
CREATE OR REPLACE FUNCTION public.import_apishort_series(_series jsonb, _episodes jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE result_id uuid;
BEGIN
 IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Accès réservé aux administrateurs'; END IF;
 IF jsonb_typeof(_episodes) <> 'array' OR jsonb_array_length(_episodes) = 0 THEN RAISE EXCEPTION 'Aucun épisode disponible'; END IF;
 IF EXISTS (SELECT 1 FROM jsonb_array_elements(_episodes) ep WHERE COALESCE(ep->>'videoUrl','') !~ '^https?://') THEN RAISE EXCEPTION 'Un épisode ne contient pas de vidéo valide'; END IF;
 INSERT INTO public.series (source, provider, external_id, title, category, synopsis, poster_url, has_seasons, episode_count, is_published)
 VALUES ('apishort', _series->>'provider', _series->>'externalId', _series->>'title', _series->>'category', _series->>'synopsis', _series->>'poster', false, jsonb_array_length(_episodes), true)
 ON CONFLICT (provider, external_id) DO UPDATE SET title=excluded.title, category=excluded.category, synopsis=excluded.synopsis, poster_url=excluded.poster_url, has_seasons=false, episode_count=excluded.episode_count, is_published=true
 RETURNING id INTO result_id;
 DELETE FROM public.episodes WHERE series_id = result_id;
 INSERT INTO public.episodes (series_id, number, title, video_url, is_free)
 SELECT result_id, ord::integer, COALESCE(NULLIF(ep->>'title',''), 'Épisode ' || ord), ep->>'videoUrl', ord <= 5
 FROM jsonb_array_elements(_episodes) WITH ORDINALITY AS x(ep, ord);
 RETURN result_id;
END;
$$;
REVOKE ALL ON FUNCTION public.import_apishort_series(jsonb,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.import_apishort_series(jsonb,jsonb) TO authenticated;
