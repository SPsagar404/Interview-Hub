# Java

### DOMAIN | backend-engineer, software-engineer | How does a HashMap store its entries, and what happens when two keys land in the same bucket?

A `HashMap` keeps an array of buckets. To store a key it takes `hashCode()`, mixes the high bits into the low bits, and uses the result to pick an index in that array.

When two keys pick the same bucket, both are kept there. Java walks the bucket and compares each key with `equals()`. A match replaces the value. No match adds a new entry.

- A bucket starts as a linked list, so a lookup in it is O(n).
- Since Java 8, a bucket with more than 8 entries becomes a balanced tree once the table has at least 64 buckets. The worst case is then O(log n).
- When the map is more than 75% full, the array doubles and entries are spread out again.

```java
import java.util.HashMap;
import java.util.Map;

public class Main {
    // Every key has the same hash, so all of them share one bucket.
    record BadKey(String name) {
        @Override public int hashCode() { return 1; }
    }

    public static void main(String[] args) {
        Map<BadKey, Integer> map = new HashMap<>();
        map.put(new BadKey("a"), 1);
        map.put(new BadKey("b"), 2);
        map.put(new BadKey("a"), 3); // equal to the first key, so it replaces the value
        System.out.println(map.size() + " " + map.get(new BadKey("a"))); // 2 3
    }
}
```

**Usual mistake:** saying that a collision overwrites the old value. Only an equal key does that.

### DOMAIN | backend-engineer, software-engineer | Why must equals() and hashCode() be overridden together?

Hash collections look for the bucket first and the key second. `hashCode()` finds the bucket, then `equals()` finds the key inside it. So the contract is: equal objects must have equal hash codes.

If you override only `equals()`, two equal objects usually have different hash codes. They go to different buckets, and the lookup fails even though the objects are equal.

```java
import java.util.HashSet;
import java.util.Objects;
import java.util.Set;

public class Main {
    static class Broken {
        final int id;
        Broken(int id) { this.id = id; }
        @Override public boolean equals(Object o) { return o instanceof Broken b && b.id == id; }
    }

    static class Fixed {
        final int id;
        Fixed(int id) { this.id = id; }
        @Override public boolean equals(Object o) { return o instanceof Fixed f && f.id == id; }
        @Override public int hashCode() { return Objects.hash(id); }
    }

    public static void main(String[] args) {
        Set<Object> set = new HashSet<>();
        set.add(new Broken(7));
        set.add(new Fixed(7));
        System.out.println(set.contains(new Broken(7))); // almost always false
        System.out.println(set.contains(new Fixed(7)));  // true
    }
}
```

The reverse is allowed: two different objects may share a hash code.

**Worth adding:** use only fields that do not change. If a key changes after it is stored, its hash changes and the map can no longer find it. A `record` writes both methods for you.

### DOMAIN | backend-engineer, software-engineer | What is the difference between wait() and sleep()?

The main difference is the lock. `wait()` releases it, and `sleep()` does not.

- `sleep()` is a static method of `Thread`. It pauses the current thread for a time and keeps every lock it holds.
- `wait()` is a method of `Object`. You must hold that object's lock to call it. It gives the lock up, and the thread stays parked until another thread calls `notify()` or `notifyAll()`, or a timeout passes.

Use `sleep()` to wait for time. Use `wait()` to wait for a condition.

```java
public class Main {
    static final Object lock = new Object();
    static boolean ready = false;

    public static void main(String[] args) throws InterruptedException {
        Thread waiter = new Thread(() -> {
            synchronized (lock) {
                while (!ready) { // a loop, not an if
                    try {
                        lock.wait();
                    } catch (InterruptedException e) {
                        Thread.currentThread().interrupt();
                        return;
                    }
                }
                System.out.println("condition met");
            }
        });
        waiter.start();
        Thread.sleep(100);
        synchronized (lock) { // possible only because wait() released the lock
            ready = true;
            lock.notifyAll();
        }
        waiter.join();
    }
}
```

**Usual mistake:** checking the condition with `if`. A thread can wake without being notified, so the check must be a loop.

### PAIR_PROGRAMMING | backend-engineer, software-engineer | Write a producer and a consumer that share a buffer of limited size.

In real code, use `BlockingQueue`. `put()` waits while the buffer is full, and `take()` waits while it is empty, so you write no locking yourself.

The part interviewers look for is how the consumer stops. One simple way is a special last item, often called a poison pill.

```java
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.BlockingQueue;

public class Main {
    static final int STOP = -1;

    public static void main(String[] args) throws InterruptedException {
        BlockingQueue<Integer> queue = new ArrayBlockingQueue<>(2);

        Thread producer = new Thread(() -> {
            try {
                for (int i = 1; i <= 5; i++) queue.put(i); // waits when full
                queue.put(STOP);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        });

        Thread consumer = new Thread(() -> {
            try {
                int sum = 0;
                for (int item = queue.take(); item != STOP; item = queue.take()) sum += item;
                System.out.println("sum " + sum); // sum 15
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        });

        producer.start();
        consumer.start();
        producer.join();
        consumer.join();
    }
}
```

If you are asked to build it without `BlockingQueue`, use one lock, `wait()` in a loop on both sides, and `notifyAll()` after each change.

**Worth adding:** the size limit is useful in itself. It slows the producer down when the consumer cannot keep up. With an unlimited queue, the program runs out of memory instead. With several consumers, send one stop item for each.

### ALGORITHM_SCREEN | backend-engineer, software-engineer | Given a list of employees, use streams to find the highest paid person in each department.

Group by department, then reduce each group to its maximum. `Collectors.toMap` with a merge function does both in one pass, and it avoids the `Optional` that `groupingBy` with `maxBy` would give you.

```java
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.function.BinaryOperator;
import java.util.function.Function;
import java.util.stream.Collectors;

public class Main {
    record Employee(String name, String department, int salary) {}

    static Map<String, Employee> highestPaid(List<Employee> employees) {
        return employees.stream().collect(Collectors.toMap(
            Employee::department,
            Function.identity(),
            BinaryOperator.maxBy(Comparator.comparingInt(Employee::salary)),
            TreeMap::new)); // sorted by department, so the output is predictable
    }

    public static void main(String[] args) {
        var result = highestPaid(List.of(
            new Employee("Asha", "Payments", 30),
            new Employee("Ravi", "Payments", 45),
            new Employee("Meena", "Search", 40)));
        result.forEach((d, e) -> System.out.println(d + " " + e.name())); // Payments Ravi, Search Meena
    }
}
```

This takes O(n) time, and memory for one entry per department.

**Ask first:** what should happen when two people share the top salary? This version keeps the first one. To keep both, group into lists and filter each list by its maximum.

### DOMAIN | backend-engineer, software-engineer | Why are strings immutable in Java, and when would you use StringBuilder?

Once created, a `String` never changes. Methods such as `toUpperCase()` return a new one. This gives you:

- **Safe sharing.** Equal literals can be one object in the string pool, because nobody can change it.
- **Security.** A file path or a class name cannot change after it was checked.
- **Thread safety**, with no locking.
- **A cached hash code**, which makes strings quick keys in a `HashMap`.

The cost shows when you build text in a loop. Each `+=` copies everything so far, so n steps take O(n²) time. `StringBuilder` changes one buffer in place, which makes it O(n).

```java
public class Main {
    public static void main(String[] args) {
        String a = "hi";
        String b = "hi";
        String c = new String("hi");
        System.out.println(a == b);      // true: the same pooled object
        System.out.println(a == c);      // false: new always makes another object
        System.out.println(a.equals(c)); // true: the same text

        StringBuilder out = new StringBuilder();
        for (int i = 0; i < 5; i++) out.append(i).append(',');
        out.setLength(out.length() - 1); // drop the last comma
        System.out.println(out); // 0,1,2,3,4
    }
}
```

**Usual mistake:** replacing every `+` with `StringBuilder`. A single line such as `"Hi " + name` is already compiled into efficient code. Only loops need it.

### DOMAIN | backend-engineer, software-engineer | How is ConcurrentHashMap different from Hashtable and Collections.synchronizedMap()?

All three are safe to share between threads. They differ in how much they lock.

- `Hashtable` and `synchronizedMap()` use one lock for the whole map. Only one thread can use it at a time, even to read.
- `ConcurrentHashMap` locks only the bucket that is being changed, and reads normally take no lock.

Its iterators are also different. They never throw `ConcurrentModificationException`, and they may or may not show changes made during the loop. It does not allow null keys or values, because a null from `get()` could mean two things.

A safe map does not make a sequence of calls safe. Checking and then writing is two steps, and another thread can get in between. Use the atomic methods instead.

```java
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Executors;

public class Main {
    public static void main(String[] args) {
        var counts = new ConcurrentHashMap<String, Integer>();
        try (var pool = Executors.newFixedThreadPool(4)) {
            for (int i = 0; i < 1000; i++) {
                // Wrong: counts.put("a", counts.getOrDefault("a", 0) + 1) loses updates.
                pool.submit(() -> counts.merge("a", 1, Integer::sum));
            }
        } // close() waits for the tasks (Java 19 and later)
        System.out.println(counts.get("a")); // 1000
    }
}
```

**Usual mistake:** using `size()` to make a decision while other threads are writing. It is only an estimate at that point.

### DOMAIN | backend-engineer, software-engineer | Java has a garbage collector, so how can a Java program still leak memory?

The collector frees only objects that nothing can reach. A leak in Java is an object you no longer need that something still points to.

Common causes:

- A static map used as a cache, with no size limit.
- Listeners or callbacks that are added and never removed.
- `ThreadLocal` values left behind in a thread pool, where threads live as long as the program.
- Connections and streams that are never closed.

A cache needs a limit. `LinkedHashMap` can drop its oldest entry for you:

```java
import java.util.LinkedHashMap;
import java.util.Map;

public class Main {
    static class LruCache<K, V> extends LinkedHashMap<K, V> {
        private final int limit;
        LruCache(int limit) {
            super(16, 0.75f, true); // true: order by last use
            this.limit = limit;
        }
        @Override protected boolean removeEldestEntry(Map.Entry<K, V> eldest) { return size() > limit; }
    }

    public static void main(String[] args) {
        var cache = new LruCache<String, Integer>(2);
        cache.put("a", 1);
        cache.put("b", 2);
        cache.get("a");    // "b" is now the least recently used
        cache.put("c", 3); // so "b" is dropped
        System.out.println(cache.keySet()); // [a, c]
    }
}
```

**How to find one:** watch the heap after each full collection. If that floor keeps rising, take two heap dumps some time apart, compare which class grew, and follow the path from those objects back to whatever holds them.

**Usual mistake:** raising the heap size. That only delays the crash.
