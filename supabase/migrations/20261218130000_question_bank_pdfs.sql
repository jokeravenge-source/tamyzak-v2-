CREATE TABLE public.question_bank_pdfs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 150),
  subject text NOT NULL CHECK (subject IN ('general', 'physics', 'chemistry', 'biology', 'math', 'english', 'french', 'arabic', 'islamic')),
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.question_bank_pdfs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.question_bank_pdfs FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.question_bank_pdfs TO authenticated;
GRANT UPDATE (is_published) ON public.question_bank_pdfs TO authenticated;
GRANT ALL ON public.question_bank_pdfs TO service_role;

CREATE POLICY "Students read published question sets"
ON public.question_bank_pdfs FOR SELECT TO authenticated
USING (is_published OR public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY "Admins add question sets"
ON public.question_bank_pdfs FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY "Admins change question set visibility"
ON public.question_bank_pdfs FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('question-bank-pdfs', 'question-bank-pdfs', false, 52428800, ARRAY['application/pdf']);

CREATE POLICY "Students open published question PDFs"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'question-bank-pdfs' AND (
    public.has_role(auth.uid(), 'admin'::public.app_role) OR EXISTS (
      SELECT 1 FROM public.question_bank_pdfs AS pack
      WHERE pack.is_published
        AND storage.objects.name IN (pack.id::text || '/questions.pdf', pack.id::text || '/answers.pdf')
    )
  )
);

CREATE POLICY "Admins upload question and answer PDFs"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'question-bank-pdfs'
  AND public.has_role(auth.uid(), 'admin'::public.app_role)
  AND name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/(questions|answers)[.]pdf$'
);

CREATE POLICY "Admins clean up incomplete question uploads"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'question-bank-pdfs'
  AND public.has_role(auth.uid(), 'admin'::public.app_role)
  AND NOT EXISTS (
    SELECT 1 FROM public.question_bank_pdfs AS pack
    WHERE storage.objects.name IN (pack.id::text || '/questions.pdf', pack.id::text || '/answers.pdf')
  )
);

CREATE FUNCTION public.require_question_bank_pdf_pair()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF (
    SELECT count(*) FROM storage.objects AS file
    WHERE file.bucket_id = 'question-bank-pdfs'
      AND file.name IN (NEW.id::text || '/questions.pdf', NEW.id::text || '/answers.pdf')
  ) <> 2 THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'A question set requires both PDFs';
  END IF;
  RETURN NULL;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.require_question_bank_pdf_pair() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER question_bank_requires_both_pdfs
AFTER INSERT ON public.question_bank_pdfs
FOR EACH ROW EXECUTE FUNCTION public.require_question_bank_pdf_pair();
