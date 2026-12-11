# Receptionist speed and reliability: rules for every business

Written after the Brothers Wholesale slowdown (December 2026). The receptionist got slower as the
business added knowledge, and less sharp when the knowledge was long product lists. Nothing here
is specific to Brothers; each rule holds for every tenant, at any size, and a test holds it.

## What went wrong

| Problem | Cause | Rule now | Test |
|---|---|---|---|
| Long pauses before answers | Database lookups ran on the call's own loop, freezing listening and the voice while they waited | Every tool runs on a worker thread, with a 6 second limit that ends in "can I take a message" | `TestNothingFreezesTheCall` |
| First question slowest | All knowledge (330 KB for Brothers) was downloaded during the first question | Knowledge is read while the greeting plays, shared by all calls of a worker, refreshed every 60 seconds | `TestKnowledgeIsReadOnce` |
| Slower with more knowledge | Every question re-read every word of every entry | Word index built once per business per minute; a question looks up only its own words | `TestLargeKnowledge` (5,000 long entries) |
| Vague answers | Product lists came back as 2,000 characters of item codes | Lists are recognised and summarised: count plus up to five matching entries; all results together at most 1,400 characters; the model is told never to read codes aloud | `TestListsAreSummarized` |
| Lists beating real answers | A catalog contains almost every word | Lists rank below direct answers unless the caller's words are in the list's title; weak matches are dropped | `test_direct_answers_beat_product_lists` |
| Over 1,000 entries | The database returns at most 1,000 rows per request | Knowledge is read in pages, approved rows and needed columns only | `TestKnowledgeReading` |
| No transcripts or summaries | The summary was written before saving, and the worker was stopped first | Words saved first, summary second with an 8 second limit; worker given 20 seconds to close | `TestCallRecordIsKept` |
| Wrong voice (guard) | A voice offered in the dashboard but missing from the receptionist would be silently replaced | Build fails if the dashboard offers a voice the receptionist does not have; unknown names are logged | `test_voice_sync.py` |
| Slow greeting | Five start-of-call lookups ran one after another | They run together | (call start) |
| Outbound calls | Same summary-before-save order | Same fix: words first | `save_call_end` |

## Next steps (not built yet)

1. Save how long each answer took on the call record, and show slow calls in the admin panel.
2. A knowledge health check in the dashboard: duplicate answers, very long entries, lists with no
   title, questions with no answer.
3. A nightly test call per tenant with five standard questions, timed, before customers notice.
