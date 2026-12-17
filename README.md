# Frontend assignment: "What do I do first?"

This repo is a React JS redesign of a production studio's **All work** screen (`data/work-items.json` — 50 jobs across 5 clients, plus `data/people-and-clients.json`).

For the 1-page design rationale (3 morning questions, what was cut/grouped/moved, added field, and AI usage note), see [`NOTES.md`](NOTES.md).

## Run it

```bash
npm install
npm run dev
```

Build and preview the production bundle (automatically copies `data/` into `dist/data/`):

```bash
npm run build
npm run preview
```

Run the test suite (domain logic + React DOM integration tests):

```bash
npm test
```

## Features implemented

- **10 AM Triage Hierarchy:** KPI strip (`Needs action now`, `Due today`, `Waiting on client`, `Studio pipeline`), Client Risk & Team Load lenses, and action-first grouped queue (`Needs immediate action` → `Due today` → `Next 7 days` → `Scheduled later` → `Completed`).
- **Real `data/` integration:** Fetches `data/work-items.json` and `data/people-and-clients.json` at runtime; stage, client, owner, status, priority, search, grouping, and sorting operate directly on loaded data.
- **Three states:** Built-in switcher for `Normal (50)`, `Empty (0)`, and `5x Load (250)` with group pagination and zero-match vs zero-data empty states.
- **Responsive & Accessible:** Works on desktop/laptop (`>= 1040px`), tablet, and mobile (`375px` card layout, slide-over nav drawer), in both **Light** and **Dark** themes.
