# sandbox-shop

A tiny demo project that slackbar's **eve** agent works on. It ships with a planted
off-by-one bug in `src/cart.js` (`cartTotal` loops with `i <= items.length`), so
`npm test` fails until it's fixed.

```bash
npm test
```

When you `@eve` a task in slackbar, the coding runner makes a fresh working copy of
this repo, applies the fix (real eve with API keys, or a deterministic simulated fix
in DEMO mode), and shows you the resulting `git diff` + a screenshot.
