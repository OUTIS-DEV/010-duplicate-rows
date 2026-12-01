# CompileFox — Duplicate Rows

Pantry Lane's warehouse team packs orders from the back-office orders list. Since the Fieldmarket marketplace integration went live, people scrolling the list have noticed the same order turning up twice, while other orders never appear at all, so they only get packed when a customer chases them. The count at the top of the screen is always right. Find out why the list is unreliable and fix it without changing what the API returns.

This project is intentionally broken. Every page loads, every order is in the database, and the total is correct; the problem is in which orders each page contains.

## Requirements

- Node.js 20+
- npm
- Docker with Compose, or PostgreSQL 16

The supplied database credentials and local API are for this challenge on your own machine only. Do not reuse them for a shared or production service.

## Start locally with Docker

From this project root:

```bash
npm ci
cp .env.example .env
docker compose up -d --wait
npm run db:setup
npm run api
```

`db:setup` creates an isolated `challenge_010` schema with 200 orders from one Tuesday morning (11 March 2025). Rerunning it resets that schema only. The API and the orders screen listen on `127.0.0.1:3010`: open `http://127.0.0.1:3010` and scroll down.

For a local PostgreSQL installation, create a dedicated database and user for this challenge, set `DATABASE_URL` in `.env`, then run `npm run db:setup`.

## Incident

From the warehouse team's message:

> Scrolling the orders list, I packed FM-48259 and then it showed up again further down. FM-48262 and FM-48265, from the same 11:00 Fieldmarket batch, never appeared at all; we only found them when the customers rang. The counter still says 200 orders.

Reproduce it with the API running in one terminal and, in a second terminal:

```bash
npm run scroll              # walks every page, 20 orders at a time, like the screen does
npm run scroll -- 25        # another page size
npm run scroll -- 10 new    # only new orders
```

`npm run scroll` prints the ids on every page and then a summary:

```
total reported by the API: 200
rows shown while scrolling: 200
different orders seen:      197
  order 164 appeared on pages 2 and 3
  …
```

The API also logs the ids it returns for each page. Compare the orders that appear twice with the rows around them in the database (`psql "$DATABASE_URL"`, then query `challenge_010.orders`).

To see how new marketplace orders arrive, run `npm run import` (optionally `npm run import -- 10`): it saves a batch the same way the Fieldmarket integration does.

## API

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/orders` | `?page=` (from 1), `?pageSize=` (1–100, default 20), `?status=new\|packed\|despatched` → `{ orders, page, pageSize, total, totalPages }`, newest first; `400` for a bad query |
| GET | `/api/orders/:reference` | one order, `404` if unknown |
| GET | `/api/health` | `{ ok: true }` |

Keep these responses as they are: the screen asks for pages by number.

## Tests

```bash
npm test
```

The suite needs PostgreSQL and `DATABASE_URL` (it loads the schema and seed itself). The orders API contract tests pass on the starter. The scrolling tests are expected to fail until the bug is fixed: they walk every page at several page sizes and filters, and check that each order appears exactly once.

## Project map

- `server/orders/` — the orders endpoints, query validation and the SQL
- `server/database/` — schema and deterministic seed
- `web/` — the back-office orders screen (infinite scroll)
- `scripts/scroll-orders.ts` — walks every page of the running API and reports repeats and gaps
- `scripts/import-batch.ts` — saves one marketplace batch
- `tests/` — public API and scrolling contracts

## Hints

1. Look at the `createdAt` of an order that appears twice, and at the orders next to it. What do they have in common?
2. Each page is a separate query. If several rows are equal on everything in the `ORDER BY`, does SQL promise to return them in the same order every time?
3. Give the sort a unique tie-breaker so every row has exactly one position in the list.
