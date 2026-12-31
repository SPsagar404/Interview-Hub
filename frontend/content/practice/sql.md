# SQL interview questions
topic: SQL
kind: Questions
about: Ranking, duplicates, joins, indexes, running totals and locking.
checked: The queries were run on PostgreSQL 16.

### Write a query for the second highest salary. What should it return when there is no second salary?

Ask about ties first. "Second highest salary" normally means the second different value, so three people on the top salary still count as one.

```sql
CREATE TABLE employee (id int PRIMARY KEY, name text, salary int);
INSERT INTO employee VALUES (1, 'Asha', 90), (2, 'Ravi', 90), (3, 'Meena', 70), (4, 'John', 50);

SELECT max(salary) AS second_highest
FROM employee
WHERE salary < (SELECT max(salary) FROM employee);
-- 70
```

This returns `NULL` when everyone earns the same, because `max()` over no rows is `NULL`. That is usually what you want.

For the nth salary, or for the people who earn it, rank the rows:

```sql
SELECT name, salary
FROM (
  SELECT name, salary, dense_rank() OVER (ORDER BY salary DESC) AS place
  FROM employee
) ranked
WHERE place = 2;
-- Meena, 70
```

**Usual mistake:** `ORDER BY salary DESC LIMIT 1 OFFSET 1`. With two people on 90 it returns 90 again. You would need `SELECT DISTINCT salary`, and it returns no row at all instead of `NULL` when there is no second value.

**Worth adding:** an index on `salary` lets the first query avoid reading the whole table.

### What is the difference between ROW_NUMBER, RANK and DENSE_RANK?

All three number rows inside a window. They differ only when rows tie.

- `row_number()` gives each row its own number. Tied rows get an order you did not choose.
- `rank()` gives tied rows the same number, then skips. After two rows in place 1 comes place 3.
- `dense_rank()` gives tied rows the same number and does not skip.

```sql
CREATE TABLE score (player text, points int);
INSERT INTO score VALUES ('A', 50), ('B', 50), ('C', 40);

SELECT player, points,
       row_number() OVER (ORDER BY points DESC, player) AS row_number,
       rank()       OVER (ORDER BY points DESC)         AS rank,
       dense_rank() OVER (ORDER BY points DESC)         AS dense_rank
FROM score
ORDER BY points DESC, player;
-- A 50 1 1 1
-- B 50 2 1 1
-- C 40 3 3 2
```

How to choose:

- The latest row for each customer: `row_number()`, because you want exactly one.
- A competition table: `rank()`.
- The top three different prices: `dense_rank()`.

**Usual mistake:** `row_number()` with an order that has ties. The result can change from one run to the next. Add a unique column, as `player` does here.

You cannot use a window function in `WHERE`, because it runs later. Put it in a subquery and filter outside.

### A table has duplicate rows. Delete them and keep one of each.

Decide two things first: which columns make a row a duplicate, and which copy to keep. Here the email is the key, and the oldest row stays.

```sql
CREATE TABLE customer (id int PRIMARY KEY, email text);
INSERT INTO customer VALUES (1, 'a@x.in'), (2, 'b@x.in'), (3, 'a@x.in'), (4, 'A@x.in');

-- Look before you delete.
SELECT lower(email) AS email, count(*) FROM customer GROUP BY lower(email) HAVING count(*) > 1;
-- a@x.in 3

DELETE FROM customer
WHERE id IN (
  SELECT id
  FROM (
    SELECT id, row_number() OVER (PARTITION BY lower(email) ORDER BY id) AS copy
    FROM customer
  ) numbered
  WHERE copy > 1
);

SELECT id, email FROM customer ORDER BY id;
-- 1 a@x.in
-- 2 b@x.in
```

Then stop it happening again, or the duplicates will be back next week:

```sql
CREATE UNIQUE INDEX customer_email_once ON customer (lower(email));
```

**Worth adding:**

- Run it inside a transaction and check the count before you commit.
- Move rows in other tables that point to the copies first, or the delete fails, or worse, removes them too.
- On a very large table, delete in batches so that you do not hold locks for minutes.

**Usual mistake:** `SELECT DISTINCT` into a new table. It keeps rows that differ only in `id`, so it removes nothing here.

### What is the difference between WHERE and HAVING?

`WHERE` filters rows before they are grouped. `HAVING` filters groups afterwards. That is why `HAVING` can use `count(*)` and `WHERE` cannot.

A query runs in this order, which is not the order you write it in:

- `FROM` and joins
- `WHERE`
- `GROUP BY`
- `HAVING`
- `SELECT`, including window functions
- `ORDER BY`, then `LIMIT`

```sql
CREATE TABLE orders (id int, city text, status text, amount int);
INSERT INTO orders VALUES
  (1, 'Pune', 'paid', 100), (2, 'Pune', 'paid', 300), (3, 'Pune', 'failed', 900),
  (4, 'Delhi', 'paid', 200), (5, 'Delhi', 'failed', 500);

SELECT city, count(*) AS paid_orders, sum(amount) AS total
FROM orders
WHERE status = 'paid'   -- about a row
GROUP BY city
HAVING count(*) >= 2;   -- about a group
-- Pune 2 400
```

A condition on a plain column belongs in `WHERE`. The database then groups fewer rows, and it can use an index.

**Usual mistake:** using a name from `SELECT` inside `WHERE`. It fails because `WHERE` runs first, so the name does not exist yet. For the same reason, a window function needs a subquery before you can filter on it.

### Your LEFT JOIN is dropping customers who have no orders. Why?

There is almost certainly a condition on the right table in `WHERE`. A customer without orders gets `NULL` in every order column. `NULL = 'paid'` is not true, so `WHERE` removes the row, and the query behaves like an inner join.

Move the condition into `ON`. It then decides which orders match, not which customers stay.

```sql
CREATE TABLE client (id int, name text);
CREATE TABLE purchase (client_id int, status text);
INSERT INTO client VALUES (1, 'Asha'), (2, 'Ravi');
INSERT INTO purchase VALUES (1, 'paid'), (1, 'failed');

-- Wrong: Ravi disappears.
SELECT c.name, count(p.client_id)
FROM client c LEFT JOIN purchase p ON p.client_id = c.id
WHERE p.status = 'paid'
GROUP BY c.name;
-- Asha 1

-- Right
SELECT c.name, count(p.client_id)
FROM client c LEFT JOIN purchase p ON p.client_id = c.id AND p.status = 'paid'
GROUP BY c.name
ORDER BY c.name;
-- Asha 1
-- Ravi 0
```

Count a column from the right table, not `count(*)`. Ravi still has one row after the join, so `count(*)` would say 1.

To find customers with no paid order, `NOT EXISTS` says what you mean:

```sql
SELECT c.name FROM client c
WHERE NOT EXISTS (SELECT 1 FROM purchase p WHERE p.client_id = c.id AND p.status = 'paid');
-- Ravi
```

**Usual mistake:** `NOT IN` with a subquery that can return `NULL`. Then it returns no rows at all.

### A query is slow even though the column has an index. What could be wrong?

Start with `EXPLAIN (ANALYZE, BUFFERS)`, not with guesses. It shows whether the index was used, and how far the estimated row count was from the real one.

Common reasons an index is ignored:

- **A function on the column.** `lower(email) = '…'` cannot use an index on `email`. Index the expression instead.
- **A leading wildcard.** `LIKE '%kumar'` cannot use a normal index.
- **The wrong column order.** An index on `(city, created_at)` helps when you filter by `city`, but not much for `created_at` alone.
- **Too many matches.** If half the table qualifies, reading all of it really is cheaper.
- **Old statistics.** `ANALYZE` refreshes them.
- **Different types**, which make the database convert the column.

```sql
CREATE TABLE account (id int PRIMARY KEY, email text);
INSERT INTO account SELECT n, 'User' || n || '@x.in' FROM generate_series(1, 20000) n;
CREATE INDEX account_email ON account (email);
CREATE INDEX account_email_lower ON account (lower(email));
ANALYZE account;

-- Only the second index can answer this one.
EXPLAIN (COSTS OFF) SELECT id FROM account WHERE lower(email) = 'user500@x.in';
```

For a filter and a sort together, put the equality column first: `(status, created_at)` serves `WHERE status = 'paid' ORDER BY created_at DESC LIMIT 20` without sorting.

**Usual mistake:** adding an index for every query. Each one slows every write and takes memory. Check for an existing index you could extend first.

### Show each day's sales with a running total and a seven-day average.

Both are window functions over the same order. They differ in the frame, which is the set of rows each result looks at.

```sql
CREATE TABLE daily_sales (day date PRIMARY KEY, amount numeric);
INSERT INTO daily_sales VALUES
  ('2026-01-01', 10), ('2026-01-02', 20), ('2026-01-03', 30), ('2026-01-10', 40);

SELECT day, amount,
       sum(amount) OVER (ORDER BY day) AS running_total,
       round(avg(amount) OVER (
         ORDER BY day RANGE BETWEEN INTERVAL '6 days' PRECEDING AND CURRENT ROW
       ), 1) AS week_average
FROM daily_sales
ORDER BY day;
-- 2026-01-01 10  10 10.0
-- 2026-01-02 20  30 15.0
-- 2026-01-03 30  60 20.0
-- 2026-01-10 40 100 40.0
```

`ROWS 6 PRECEDING` would mean six rows, not six days. With a missing day it reaches too far back. `RANGE` with an interval looks at real dates, and PostgreSQL supports it. Not every database does.

**Ask first:** should a day with no sales count as zero? This query averages only the days that exist. To count empty days, make the full list of dates with `generate_series` and left join the sales to it.

**Usual mistake:** joining the table to itself with `b.day <= a.day`. It gives the right total, but the work grows with the square of the number of days.

### Two people buy the last ticket at the same moment. How do you stop the database from selling it twice?

The bug is reading the stock and then writing it as two steps. Both requests read 1, both decide it is fine, and both write 0.

The simplest fix is to make the check part of the write:

```sql
CREATE TABLE ticket (id int PRIMARY KEY, left_over int CHECK (left_over >= 0));
INSERT INTO ticket VALUES (1, 1);

UPDATE ticket SET left_over = left_over - 1 WHERE id = 1 AND left_over > 0;
-- UPDATE 1: sold
UPDATE ticket SET left_over = left_over - 1 WHERE id = 1 AND left_over > 0;
-- UPDATE 0: sold out
```

The second update waits for the first to commit, checks the condition again and changes no rows. Your code reads the row count to see who won. The `CHECK` is a second line of defence.

When there is more to do between the read and the write, lock the row:

```sql
BEGIN;
SELECT left_over FROM ticket WHERE id = 1 FOR UPDATE; -- others wait here
-- decide, write the booking, update the stock
COMMIT;
```

- Keep that transaction short, and never call a payment service inside it.
- Lock several rows in the same order everywhere, or two requests can block each other for good.
- `SERIALIZABLE` isolation also works, but your code must then retry failed transactions.

**Usual mistake:** relying on a transaction alone. The default level, `READ COMMITTED`, still lets both requests read 1.

### Where should you add an index, and why not on every column?

Add one where the database has to find a few rows among many: columns in `WHERE`, `JOIN` and `ORDER BY`. A primary key and a unique column already have one. In PostgreSQL a foreign key does not, so add it yourself.

```sql
CREATE TABLE orders (id bigint PRIMARY KEY, customer_id bigint, status text, created_at timestamptz);
CREATE INDEX orders_customer_created ON orders (customer_id, created_at DESC);

EXPLAIN SELECT * FROM orders WHERE customer_id = 42 ORDER BY created_at DESC LIMIT 10;
```

That index finds one customer's orders already sorted. It also helps a search on `customer_id` alone, but usually not one on `created_at` alone.

**If you index every column**

- Each insert and delete must change every index, and many updates must too, so writes get slower.
- The indexes take disk space and memory.
- Many are never used. A column with two or three values, such as `status`, rarely gains from a plain index.

**How to decide:** start from the slow queries, look at the plan with `EXPLAIN ANALYZE`, add one index, and measure again. PostgreSQL counts the use of each index in `pg_stat_user_indexes`, so you can find the ones nobody needs.
