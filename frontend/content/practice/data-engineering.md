# Data engineering interview questions
topic: Data engineering
kind: Questions
about: Spark partitions, skewed joins, reading less data, and pipelines that are safe to run twice.
checked: The Python and Spark code was run on Python 3.12 and Spark 4. The BigQuery SQL was not run.

### What are partition pruning and predicate pushdown?

Both read less data. They work at different levels:

- **Partition pruning** skips whole folders. If data is stored by day and you ask for one day, the other folders are never opened.
- **Predicate pushdown** gives the filter to the file reader. A Parquet file stores the lowest and highest value of each block, so the reader skips blocks that cannot match.

```python
folders = {
    "day=2026-12-01": [{"min": 1, "max": 90, "amounts": [1, 50, 90]}],
    "day=2026-12-02": [{"min": 5, "max": 40, "amounts": [5, 40]}, {"min": 60, "max": 99, "amounts": [60, 99]}],
}
opened = []

def read(day, more_than):
    for i, block in enumerate(folders[f"day={day}"]):  # pruning: only this folder
        if block["max"] <= more_than:                  # pushdown: skip this block
            continue
        opened.append(i)
        yield from (a for a in block["amounts"] if a > more_than)

print(list(read("2026-12-02", 50)))  # [60, 99]
print(opened)  # [1]
```

**What stops them**

- A function around the column, such as `WHERE year(day) = 2026` on a table stored by `day`. Compare the column itself.
- A Python UDF in the filter. Spark cannot look inside it.
- Data in random order. Then each block covers almost every value. Sort by the column you filter on most.

**To check in Spark,** run `df.explain()` and look for `PartitionFilters` and `PushedFilters`.

**Do not divide too finely.** A folder for each customer makes millions of small files, which is slower than reading everything.

### Explain Spark partitioning and how you make a job faster

A partition is a piece of the data that one task handles. More partitions mean more work at the same time, until they are so small that starting tasks takes longer than the work. Around 128 MB each is a good start.

**The expensive step is the shuffle.** `groupBy`, `join` and `distinct` move rows between machines so that equal keys meet.

```python
from pyspark.sql import SparkSession, functions as F

spark = SparkSession.builder.master("local[2]").config("spark.ui.enabled", "false").getOrCreate()
orders = spark.range(1000).select((F.col("id") % 10).alias("city_id"), F.lit(5).alias("amount"))
cities = spark.range(10).select(F.col("id").alias("city_id"), F.concat(F.lit("city-"), F.col("id")).alias("name"))

print(orders.repartition(8).rdd.getNumPartitions(), orders.repartition(8).coalesce(2).rdd.getNumPartitions())  # 8 2
joined = orders.join(F.broadcast(cities), "city_id").groupBy("name").agg(F.sum("amount").alias("total"))
print(joined.filter("name = 'city-3'").first()["total"])  # 500
```

- **`repartition`** shuffles and can give more or fewer pieces. **`coalesce`** only joins pieces, without a shuffle. Use it before writing, to avoid many small files.
- **`broadcast`** sends the small table to every machine, so the large one does not move.

**My order of work**

- Open the Spark UI and find the slowest stage. Compare its slowest task with the middle one.
- Read less: filter early, take only the columns you need, use Parquet.
- Remove shuffles, or make them smaller with a broadcast.
- Use built-in functions instead of Python UDFs.
- Leave adaptive execution on. It is the default since Spark 3.2 and joins small partitions by itself.
- Cache only what you use more than once, and release it.

### One key has most of the rows, and the join never finishes. What do you do?

This is data skew. All rows with the same key go to one task. That task runs for an hour while the others wait.

**See it first:** in the Spark UI one task is far slower than the rest, and counting rows by key shows why.

**Then try, from easy to hard**

- Is the large key real? Often it is null or a default value such as 0. Remove those rows, or join them separately.
- Broadcast the other table if it is small. Then no shuffle happens.
- Let Spark do it: adaptive execution can split a skewed partition in a join.
- **Salting:** add a random number to the key, so that one key becomes several.

```python
from pyspark.sql import SparkSession, functions as F

spark = SparkSession.builder.master("local[2]").config("spark.ui.enabled", "false").getOrCreate()
SALTS = 8
big = spark.range(10_000).select(F.when(F.col("id") < 9_000, 1).otherwise(F.col("id")).alias("shop_id"))
shops = spark.range(10_000).select(F.col("id").alias("shop_id"), F.lit("x").alias("info"))

salted_big = big.withColumn("salt", (F.rand(seed=1) * SALTS).cast("int"))
salted_shops = shops.crossJoin(spark.range(SALTS).select(F.col("id").cast("int").alias("salt")))

largest = lambda df, *keys: df.groupBy(*keys).count().agg(F.max("count")).first()[0]
print(largest(big, "shop_id"))  # 9000
print(largest(salted_big, "shop_id", "salt") < 1500)  # True
print(big.join(shops, "shop_id").count() == salted_big.join(salted_shops, ["shop_id", "salt"]).count())  # True
```

The largest group fell from 9,000 rows to about 1,100, and the result is the same.

**The cost:** the other table is now eight times larger. Salt only the few large keys if you can.

### How do you build a pipeline that is safe to run twice?

Runs fail halfway and start again. An idempotent pipeline gives the same result however often it runs.

- **Work on a fixed slice,** such as one day, given from outside. Never use "today" inside the code, or a repeat next week does something else.
- **Replace, do not add.** Delete that day and write it again in one transaction, or update by key.
- **Remember the key of each record,** so a repeated one is not counted twice.

```python
import sqlite3

db = sqlite3.connect(":memory:")
db.execute("CREATE TABLE sales (order_id TEXT PRIMARY KEY, day TEXT, amount INT, updated INT)")

def load(rows):
    with db:  # all or nothing
        db.executemany("""
            INSERT INTO sales VALUES (?, ?, ?, ?)
            ON CONFLICT (order_id) DO UPDATE SET amount = excluded.amount, updated = excluded.updated
            WHERE excluded.updated > sales.updated""", rows)

load([("o1", "2026-12-01", 100, 1), ("o2", "2026-12-01", 50, 1)])
load([("o1", "2026-12-01", 100, 1), ("o2", "2026-12-01", 70, 2)])
load([("o2", "2026-12-01", 50, 1)])
print(db.execute("SELECT count(*), sum(amount) FROM sales").fetchone())  # (2, 170)
```

Three runs gave two rows. The old version of `o2`, which came late, did not replace the new one.

- **Files:** write to a temporary place and move them at the end, so nobody reads half a result. Table formats such as Delta and Iceberg do this for you.
- **Other systems:** an email cannot be undone. Save that it was sent, and check before sending.

**A simple test:** run the job twice and compare the results.

### How do you remove duplicate rows in BigQuery?

Number the rows with the same key, newest first, and keep number one. `QUALIFY` filters on a window function without a subquery:

```sql
CREATE OR REPLACE TABLE shop.orders
PARTITION BY DATE(created_at) AS
SELECT *
FROM shop.orders
QUALIFY ROW_NUMBER() OVER (PARTITION BY order_id ORDER BY updated_at DESC) = 1;
```

**Repeat the table's own settings.** `CREATE OR REPLACE` makes a new table, so leaving out `PARTITION BY DATE(...)` loses the partitions, and later queries read and cost more.

- For rows that are the same in every column, `SELECT DISTINCT *` is enough. It does not work with some types, such as `JSON`.
- If somebody must keep the old rows, make a view with the same `SELECT`.
- BigQuery bills for the data it reads. For a large table, clean one day at a time.

**Then stop new duplicates.** Load into a separate table and use `MERGE` on the key. BigQuery lets you declare a primary key, but it does not enforce it.

**Before running it,** count the rows that would go, and look at some of them. Two rows with one order id may both be right.
