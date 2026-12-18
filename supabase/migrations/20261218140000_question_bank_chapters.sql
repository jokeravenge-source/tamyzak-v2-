ALTER TABLE public.question_bank_pdfs
ADD COLUMN chapter_key text CHECK (
  chapter_key IS NULL OR chapter_key ~ CASE subject
    WHEN 'physics' THEN '^phys-[a-z0-9-]{1,35}$'
    WHEN 'chemistry' THEN '^chem-[a-z0-9-]{1,35}$'
    WHEN 'biology' THEN '^bio-[a-z0-9-]{1,36}$'
    WHEN 'math' THEN '^math-[a-z0-9-]{1,35}$'
    WHEN 'english' THEN '^eng-[a-z0-9-]{1,36}$'
    WHEN 'french' THEN '^fr-[a-z0-9-]{1,37}$'
    WHEN 'arabic' THEN '^ar-[a-z0-9-]{1,37}$'
    WHEN 'islamic' THEN '^isl-[a-z0-9-]{1,36}$'
    ELSE '^$'
  END AND chapter_key <> ''
);

GRANT UPDATE (chapter_key) ON public.question_bank_pdfs TO authenticated;
