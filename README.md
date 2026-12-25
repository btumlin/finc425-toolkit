# FINC 425 Toolkit

Calculators, charts and practice for FINC 425. Every answer shows the formula, the numbers plugged in and, for time-value problems, the calculator keys. Unofficial student project.

## Run it

Needs Node 24 or newer.

```
npm install
npm run dev
```

| Command | What it does |
|---|---|
| `npm test` | Runs all tests, including the 48-row class answer key |
| `npm run build` | Type-checks and builds the site into `dist/` |
| `npm run preview` | Serves the built site, including offline support |

## Put it online

1. Push this folder to a GitHub repository with a `main` branch.
2. In the repository, open Settings, then Pages, and set Source to **GitHub Actions**.
3. Every push to `main` then runs the tests and publishes the site (`.github/workflows/deploy.yml`).

## Where things are

| Folder | Contents |
|---|---|
| `src/finance/` | All the math, as pure functions. Rates are decimals. |
| `src/finance/__tests__/` | Answer key, round-trip checks and practice-problem checks |
| `src/tools/` | One folder per tool page |
| `src/components/` | Shared inputs, charts, step viewer and Present mode |
| `src/content/` | Concept cards, quiz questions and problem generators |

To add a tool, create its folder in `src/tools/` and add one line to `src/app/registry.ts`.

Choices the spec left open are in [DECISIONS.md](DECISIONS.md). Do not commit lecture slides.
