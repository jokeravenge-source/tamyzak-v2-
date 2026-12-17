ALTER TABLE public.malazam
  DROP CONSTRAINT malazam_library_section_check,
  ADD CONSTRAINT malazam_library_section_check
  CHECK (library_section IN ('malazam', 'marked_book', 'curriculum_book'));