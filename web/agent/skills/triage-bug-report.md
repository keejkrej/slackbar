---
name: triage-bug-report
description: Diagnose and fix a bug report or stack trace, then verify the fix.
---

# Triage a bug report

1. Read the report and any attached screenshot/log carefully. Identify the
   observable symptom (what's wrong) before guessing the cause.
2. Form a single hypothesis about the root cause. State it in one sentence.
3. Call `run_coding_task` with a precise prompt: the symptom, your hypothesis, and an
   instruction to fix it and run the tests. Point it at the relevant file/area if
   you know it.
4. In your reply, lead with the **root cause**, then the **one-line fix**, then
   the **verification** (tests passing). Keep it under ~5 lines; the diff and
   screenshot are attached automatically.
