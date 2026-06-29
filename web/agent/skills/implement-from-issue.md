---
name: implement-from-issue
description: Implement a change described by a GitHub issue.
---

# Implement from a GitHub issue

1. If the message contains a GitHub issue URL and the body isn't already inlined,
   call `fetch_github_issue` to get the title, body, and labels.
2. Distill the issue into concrete acceptance criteria — what must be true when
   you're done.
3. Call `run_coding_task` with a self-contained prompt: the acceptance criteria, any
   constraints from the issue, and an instruction to add/adjust tests and run them.
4. Reply with the **approach**, the **key changes**, and **verification**. Note
   anything from the issue you intentionally left out of scope.
