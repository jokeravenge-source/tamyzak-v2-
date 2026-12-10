-- Archive the reviewed off-topic set so it no longer appears in the lecture exam.
UPDATE public.teacher_topic_mcqs
SET topic_key = 'archive:anzi-en-ch4-lec1-exam'
WHERE id = 'f8aa9b53-f099-4f6c-9404-0ee887ec0cf7'
  AND teacher_id = 'mohammed-anzi-ch4'
  AND topic_key = 'anzi-en-ch4-lec1-exam'
  AND jsonb_path_query_array(questions, '$[*].question') = $questions$
    [
      "According to the provided text, what is the primary target geographic region of the educational network (@SadsHelp)?",
      "What is the specific username of the helper Bot mentioned in the source?",
      "Which of the following services is explicitly listed on Page 2 as an offering of the network?",
      "According to Page 3 of the text, what is the specific handle listed for the helper bot?",
      "Which website domain is listed on Page 2 and Page 3 as part of the educational helper services?",
      "Based on the text, what country's students are the target of the study resources provided by the network?"
    ]
  $questions$::jsonb;
