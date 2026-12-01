-- Deterministic seed: one Tuesday morning of orders (07:00–11:59 UTC, 11 March 2025).
-- Every quarter of an hour the Fieldmarket import brings in a batch of
-- marketplace orders; web orders arrive one at a time in between.
WITH slots AS (
  SELECT s,
         timestamptz '2025-03-11 07:00:00+00' + s * interval '15 minutes' AS slot_start,
         5 + (s * 7) % 5 AS batch_size
  FROM generate_series(0, 19) AS s
),
raw AS (
  -- marketplace batch: every order in it carries the import's timestamp
  SELECT s, 0 AS kind, n, 'marketplace' AS channel, slot_start AS created_at
  FROM slots, generate_series(1, batch_size) AS n
  UNION ALL
  -- web orders: their own timestamps between the imports
  SELECT s, 1 AS kind, n, 'web' AS channel,
         slot_start + (n * 4 - 1) * interval '1 minute' + (s * 7 + n * 13) % 60 * interval '1 second'
  FROM slots, generate_series(1, 3) AS n
),
numbered AS (
  SELECT row_number() OVER (ORDER BY created_at, kind, n)::int AS id, *
  FROM raw
),
first_names(i, name) AS (
  SELECT i, (ARRAY['Amira', 'Jon', 'Priya', 'Tomasz', 'Grace', 'Kwame', 'Elin', 'Mateo', 'Sofia', 'Callum', 'Hana', 'Rory'])[i + 1]
  FROM generate_series(0, 11) AS i
),
last_names(i, name) AS (
  SELECT i, (ARRAY['Khan', 'Reyes', 'Shah', 'Nowak', 'Okafor', 'Mensah', 'Jones', 'Silva', 'Rossi', 'Fraser', 'Sato', 'Doyle', 'Byrne'])[i + 1]
  FROM generate_series(0, 12) AS i
)
INSERT INTO challenge_010.orders (id, reference, channel, customer_name, item_count, total_pence, status, created_at)
SELECT numbered.id,
       CASE WHEN channel = 'marketplace' THEN 'FM-' ELSE 'PL-' END || (48100 + numbered.id),
       channel,
       first_names.name || ' ' || last_names.name,
       1 + (numbered.id * 5) % 7,
       850 + (numbered.id * 1379) % 6400,
       'new',
       created_at
FROM numbered
JOIN first_names ON first_names.i = (numbered.id * 5) % 12
JOIN last_names ON last_names.i = (numbered.id * 7) % 13
ORDER BY numbered.id;

SELECT setval(pg_get_serial_sequence('challenge_010.orders', 'id'), (SELECT max(id) FROM challenge_010.orders));

-- The warehouse has been working through the morning's orders.
UPDATE challenge_010.orders SET status = 'packed'
WHERE created_at < timestamptz '2025-03-11 10:30:00+00' AND id % 4 <> 0;
UPDATE challenge_010.orders SET status = 'despatched'
WHERE created_at < timestamptz '2025-03-11 09:00:00+00' AND id % 5 <> 0;
