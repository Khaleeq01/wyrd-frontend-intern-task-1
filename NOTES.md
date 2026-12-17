# Design Notes — "All work" 10 AM Triage Redesign

## 1. The 3 Questions at 10:00 AM

When a producer or studio lead opens **All work** at 10:00 AM, they are running a quick morning triage—not auditing an archive. They want three questions answered in **under 5 seconds**:

1. **What needs immediate action right now?**
   How many jobs are **overdue**, **blocked**, or **due today**, and which exact item sits at the top of the fire?
2. **Where are the bottlenecks — on our team or waiting on the client?**
   Who is overloaded (`SD` with 12 active, `MK` with 11 active / 4 late, `PS` with 4 late), what is **blocked** internally/externally, and how much is **waiting on Client Review** (`8` items, `3` already past due)?
3. **Which client accounts are at risk, and what is due next?**
   Which clients (`Sunrise Foods` with 4 late, `Bloom Skincare` with 3 late + 2 blocked) need attention before lunch, and what is scheduled over the next 7 days vs later?

---

## 2. Answering Each Question in Under 5 Seconds

- **Top Triage Strip (4 KPI Cards):** Immediately surfaces `Needs action now (13)` (`10 overdue · 4 blocked`), `Due today (5)`, `Waiting on client (8)` (`3 past due`), and `Studio pipeline (41 active · 9 done)` with one-click filtering.
- **Urgency-First Queue & Relative Time:** Work is reordered into actionable buckets (**Needs immediate action** → **Due today** → **Next 7 days** → **Scheduled later** → **Completed**). Dates show relative urgency first (`4d late`, `Due today`, `Tomorrow`) paired with the exact date (`Nov 16`) so nobody does mental calendar math.
- **Distinct Status Encoding:** In the starting screen, `blocked`, `in_progress`, and `client_review` shared the exact same amber diamond. Each status now uses a distinct color, shape icon, and pill (`Blocked` terracotta-orange with stop icon, `Client review` slate-blue with eye icon, `In progress` amber, `To do` stone, `Done` sage).
- **Client Risk & Team Load Lenses:** Two compact side-by-side panels rank clients by risk (`overdue`, `blocked`) and resolve owner initials via `data/people-and-clients.json` into full names, roles, active load bars, and a `Heavy` indicator.

---

## 3. What Was Removed, Grouped, Moved, and Added (and Why)

- **Removed:**
  - Dead `Internal (Admin / Hiring)` sidebar links (had no backing data and pulled attention away from production triage).
  - Unnecessary repetition of `Normal` priority text on every baseline row (now omitted on normal rows so `Urgent` and `High` stand out immediately; `Normal` remains filterable and visible in the detail drawer).
- **Grouped:**
  - **Client + Brand** columns merged into a compact subtitle under the job title (`WRD-128 · Bloom Skincare · Bloom Men · Shoot Prep`), eliminating horizontal table bloat and preserving full mobile readability.
  - **11 Deliverable Types** grouped into the studio's existing sidebar stages (`Shoots`, `Post`, `Deliveries`) so the navigation links become real working filters on `data/`.
  - **Completed (`done`) & Later (`>7 days`)** items collapsed by default at the bottom so 9 finished jobs and 11 far-future jobs don't bury today's fires (auto-expanded on search/filter or in one click).
- **Moved Behind a Click:**
  - Full metadata grid, exact weekday date, owner workload breakdown, and session status switching live inside the slide-over **Job Detail Drawer** when clicking any row.
  - On phone screens (`<= 720px`), the sidebar becomes a slide-over drawer and the Client/Team lenses collapse behind a compact toggle so the critical queue starts immediately near the top.
- **Added Field (`blocker`, optional):**
  - Added an optional `blocker` note to the 4 `blocked` items in `data/work-items.json` explaining *why* a job is stalled (e.g., `"Awaiting studio lock & talent wardrobe confirmation"`). If another dataset omits `blocker`, the UI falls back cleanly without breaking.

---

## 4. Empty & Overloaded (5x) States

- **Normal (`50` items) / Empty (`0` items) / 5x Load (`250` items)** switcher runs through the exact same fetch/enrichment/filter pipeline:
  - **Empty (`0`)** renders a calm zero-state distinguishing "no items in tracker" from "no items match active filters", with one-click recovery.
  - **5x Load (`250`)** deterministically scales the real `data/work-items.json` set 5x, shows a capacity alert banner (`Focus critical`), and paginates each group (`15` items at a time + `Show all`) so DOM rendering stays fast on phones and laptops.

---

## 5. How AI Tools Were Used

An AI coding assistant (Google Antigravity) was used to analyze dataset distributions across `data/work-items.json` and `data/people-and-clients.json`, scaffold the React + Vite architecture, implement pure triage/grouping logic with Vitest unit/DOM tests, refine CSS layout breakpoints for light/dark themes, and draft/verify documentation against exact workspace counts.
