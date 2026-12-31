# Java threads and concurrency interview questions
topic: Java
kind: Questions
about: Starting threads, sharing data safely, and the problems interviewers ask you to spot.
checked: The code was run on Java 21.

### What is the difference between start() and run()?

`start()` creates a new thread, which then calls `run()`. If you call `run()` yourself, it is an ordinary method call on the current thread.

```java
Thread t = new Thread(() -> System.out.println(Thread.currentThread().getName()), "worker");
t.start(); // prints worker
t.join();
System.out.println(t.isAlive()); // false
```

You can start a thread only once. A second `start()` throws `IllegalThreadStateException`.

### What is the difference between Runnable and Callable?

`Runnable` returns nothing and cannot throw a checked exception. `Callable` returns a value and can throw one.

```java
ExecutorService pool = Executors.newFixedThreadPool(2);
Future<Integer> answer = pool.submit(() -> 6 * 7); // a Callable
System.out.println(answer.get()); // 42
pool.shutdown();
```

`get()` waits for the result. If the task failed, `get()` throws `ExecutionException` with the real error as its cause.

**Usual mistake:** never looking at the `Future`. The task can then fail without anybody noticing.

### What does volatile do, and when is it not enough?

It makes sure that when one thread writes a variable, other threads see the new value. Without it, a thread may keep using an old copy.

It does not make several steps into one. `count++` reads, adds and writes, so two threads can still lose an update. Use an atomic class for that:

```java
AtomicInteger count = new AtomicInteger();
Runnable work = () -> { for (int i = 0; i < 10_000; i++) count.incrementAndGet(); };
Thread a = new Thread(work), b = new Thread(work);
a.start(); b.start();
a.join(); b.join();
System.out.println(count.get()); // 20000
```

**Good use of volatile:** a stop flag that one thread sets and another reads.

### What is a deadlock, and how do you prevent it?

Two threads each hold a lock that the other one needs, so both wait for ever.

The simplest cure is to take locks in the same order everywhere. Here the account with the smaller id is always locked first:

```java
class Account { final int id; int balance; Account(int id, int balance) { this.id = id; this.balance = balance; } }
void transfer(Account from, Account to, int amount) {
    Account first = from.id < to.id ? from : to, second = first == from ? to : from;
    synchronized (first) {
        synchronized (second) { from.balance -= amount; to.balance += amount; }
    }
}
Account x = new Account(1, 1000), y = new Account(2, 1000);
Thread t1 = new Thread(() -> { for (int i = 0; i < 500; i++) transfer(x, y, 1); });
Thread t2 = new Thread(() -> { for (int i = 0; i < 500; i++) transfer(y, x, 1); });
t1.start(); t2.start(); t1.join(); t2.join();
System.out.println(x.balance + " " + y.balance); // 1000 1000
```

Other ways: hold fewer locks, or use `ReentrantLock.tryLock` with a time limit and give up if it fails.

**To find one:** run `jstack` with the process id. It names the threads and locks involved.

### What is the difference between synchronized and ReentrantLock?

Both let one thread in at a time. `synchronized` is simpler and always releases the lock. `ReentrantLock` can do more: give up after a time, be interrupted while waiting, or serve threads in order.

```java
ReentrantLock lock = new ReentrantLock();
int total = 0;
if (lock.tryLock(1, TimeUnit.SECONDS)) {
    try {
        total += 5;
    } finally {
        lock.unlock(); // always in finally
    }
}
System.out.println(total + " " + lock.isLocked()); // 5 false
```

Use `synchronized` until you need one of the extra features.

### Why use a thread pool instead of new threads?

Creating a thread costs time and memory. A pool keeps a few and reuses them, and it limits how many run at once.

```java
ExecutorService pool = Executors.newFixedThreadPool(3);
List<Callable<Integer>> tasks = List.of(() -> 1, () -> 2, () -> 3);
int sum = 0;
for (Future<Integer> f : pool.invokeAll(tasks)) sum += f.get();
System.out.println(sum); // 6
pool.shutdown();
```

**How many threads?** For work that keeps the CPU busy, about one for each core. For work that mostly waits, more. Measure to be sure.

**Usual mistake:** `newFixedThreadPool` has a queue without a limit. If work arrives faster than it is done, memory runs out. In production, build a `ThreadPoolExecutor` with a limited queue.

### What does CompletableFuture add to Future?

With `Future` you can only wait. `CompletableFuture` lets you say what happens next, join several results, and handle errors.

```java
CompletableFuture<Integer> price = CompletableFuture.supplyAsync(() -> 100);
CompletableFuture<Integer> tax = CompletableFuture.supplyAsync(() -> 18);
System.out.println(price.thenCombine(tax, Integer::sum).join()); // 118

CompletableFuture<Integer> broken = CompletableFuture.supplyAsync(() -> Integer.parseInt("x"));
System.out.println(broken.exceptionally(e -> -1).join()); // -1
```

- `thenApply`: change the result.
- `thenCompose`: start another async step that needs the result.
- `thenCombine`: join two independent results.

**Usual mistake:** calling `join()` after each step. The steps then run one after another.

### What are virtual threads?

They are light threads run by the JVM, final since Java 21. An ordinary thread takes one from the operating system. Thousands of virtual threads can share a few of those, because a virtual thread steps aside while it waits.

```java
int done = 0;
try (var pool = Executors.newVirtualThreadPerTaskExecutor()) {
    List<Future<Integer>> all = new ArrayList<>();
    for (int i = 0; i < 1000; i++) all.add(pool.submit(() -> { Thread.sleep(50); return 1; }));
    for (var f : all) done += f.get();
}
System.out.println(done); // 1000
```

They help when tasks mostly wait for a network or a database. They do not make calculations faster.

**Do not pool them.** Make a new one for each task.

### What are the ways to run code in another thread?

- Give a `Runnable` to a `Thread`. It returns nothing.
- Extend `Thread`. This works, but it uses up your one parent class.
- Give a `Callable` to an executor. It returns a value and may throw.
- Use `CompletableFuture` to join several steps.
- Use a virtual thread, from Java 21, for work that mostly waits.

```java
Thread t = new Thread(() -> System.out.println("runnable")); // runnable
t.start();
t.join();

try (ExecutorService pool = Executors.newFixedThreadPool(2)) {
    Future<Integer> f = pool.submit(() -> 6 * 7);
    System.out.println(f.get()); // 42
}
System.out.println(CompletableFuture.supplyAsync(() -> 20).thenApply(n -> n + 1).join()); // 21
```

**In real code:** use an executor. It reuses threads and limits how many there are. A new `Thread` for every request can use up the memory.

### How do you keep a busy application thread-safe?

The best way is to share less. Problems need two things: data that several threads use, and data that changes. Remove one and you need no lock. Try these in order:

- **Do not share.** Keep data in local variables.
- **Do not change.** Use records and `List.copyOf`.
- **Use a ready-made class:** `ConcurrentHashMap`, `LongAdder`, `BlockingQueue`.
- **Lock** only when several values must change together. Hold the lock briefly, and never during a network call.

```java
ConcurrentHashMap<String, Integer> stock = new ConcurrentHashMap<>(Map.of("tea", 100));
LongAdder sold = new LongAdder();
try (var pool = Executors.newFixedThreadPool(8)) {
    for (int i = 0; i < 250; i++) pool.submit(() -> {
        boolean[] got = { false };
        stock.computeIfPresent("tea", (k, left) -> { got[0] = left > 0; return got[0] ? left - 1 : 0; });
        if (got[0]) sold.increment();
    });
}
System.out.println(stock.get("tea") + " " + sold.sum()); // 0 100
```

250 buyers came and exactly 100 got tea. Checking and changing happen in one step.

**Usual mistake:** `if (map.get(k) > 0) map.put(k, map.get(k) - 1)`. Each call is safe, but another thread can come in between them.

**With several servers,** Java locks do not help, because each server has its own memory. Let the database do it: `UPDATE stock SET left = left - 1 WHERE sku = ? AND left > 0`.
