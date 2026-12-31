# System design building blocks with code
topic: System design
kind: Questions
about: Small pieces that large designs are made of. Knowing the code makes the diagram easier to defend.
checked: The code was run on Java 21.

### How does a rate limiter work?

A token bucket is the usual choice. The bucket fills at a steady rate, and each request takes one token. An empty bucket means "too many requests". It allows a short burst and still limits the average.

```java
class TokenBucket {
    final double perSecond, size;
    double tokens;
    long last = 0;
    TokenBucket(double perSecond, double size) { this.perSecond = perSecond; this.size = size; tokens = size; }

    synchronized boolean allow(long nowMs) {
        tokens = Math.min(size, tokens + (nowMs - last) / 1000.0 * perSecond);
        last = nowMs;
        if (tokens < 1) return false;
        tokens--;
        return true;
    }
}
TokenBucket bucket = new TokenBucket(1, 2);
System.out.println(bucket.allow(0) + " " + bucket.allow(0) + " " + bucket.allow(0)); // true true false
System.out.println(bucket.allow(1000)); // true
```

**With many servers,** keep the bucket in Redis and update it in one Lua script, so that two servers cannot take the same token.

**Across regions,** a shared counter makes every request slow. Give each region its own share of the limit and accept a small error.

**Say what happens when Redis is down.** Letting requests through is usual for an API. Refusing them is safer for sign-in attempts.

### What is consistent hashing, and what problem does it solve?

With `hash(key) % servers`, adding one server changes the home of almost every key, so the whole cache is lost at once.

Consistent hashing puts servers and keys on a ring. A key belongs to the next server round the ring. A new server takes over only the keys just before it.

```java
class Ring {
    final TreeMap<Long, String> points = new TreeMap<>();
    long hash(String s) {
        var crc = new java.util.zip.CRC32();
        crc.update(s.getBytes());
        return crc.getValue();
    }
    void add(String server) { for (int i = 0; i < 200; i++) points.put(hash(server + "#" + i), server); }
    String find(String key) {
        var e = points.ceilingEntry(hash(key));
        return (e != null ? e : points.firstEntry()).getValue();
    }
}
Ring ring = new Ring();
for (String s : List.of("A", "B", "C")) ring.add(s);
Map<String, String> before = new HashMap<>();
for (int i = 0; i < 10_000; i++) before.put("user" + i, ring.find("user" + i));
ring.add("D");
List<String> moved = before.keySet().stream().filter(k -> !ring.find(k).equals(before.get(k))).toList();
System.out.println(moved.stream().allMatch(k -> ring.find(k).equals("D"))); // true
System.out.println(moved.size() < 5000); // true
```

Every key that moved went to the new server. With `%`, about three quarters would move.

Each server gets 200 points, called virtual nodes. With only one each, some servers would hold far more than others.

### How do you make sure a payment is not taken twice?

The client creates a key for each payment and sends the same key when it tries again. The server does the work once for each key and returns the stored result after that.

```java
class Payments {
    final Map<String, String> results = new ConcurrentHashMap<>();
    final AtomicInteger charged = new AtomicInteger();
    String pay(String key, int amount) {
        return results.computeIfAbsent(key, k -> "receipt-" + charged.incrementAndGet());
    }
}
Payments p = new Payments();
System.out.println(p.pay("order-7", 500) + " " + p.pay("order-7", 500)); // receipt-1 receipt-1
System.out.println(p.charged.get()); // 1
```

In production the key goes in a table with a unique constraint, saved in the same transaction as the payment. Memory is lost on a restart.

**What people forget**

- Store the amount too. The same key with another amount is an error.
- If the bank does not answer, the payment is not failed. It is unknown. Ask the bank again with the same key, and compare your records with theirs every day.

### How do you design a URL shortener?

Give each address a number and write that number in base 62, using digits and letters. Seven characters are enough for 3.5 trillion addresses.

```java
String ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
String encode(long n) {
    StringBuilder s = new StringBuilder();
    do { s.append(ALPHABET.charAt((int) (n % 62))); n /= 62; } while (n > 0);
    return s.reverse().toString();
}
long decode(String s) {
    long n = 0;
    for (char c : s.toCharArray()) n = n * 62 + ALPHABET.indexOf(c);
    return n;
}
System.out.println(encode(125) + " " + decode(encode(987654321L))); // 21 987654321
```

- **Reads are far more common than writes,** so put a cache in front of the database.
- **Numbers:** give each server a block of 10,000, so that they do not ask for one each time.
- **301 or 302?** Browsers remember a 301, which saves traffic. Use 302 if you want to count each click.
- Numbers in order can be guessed. If links are private, use random codes.

### How would you count hits in the last five minutes?

Keep one counter for each second and reuse them in a circle. Memory stays the same however many hits there are.

```java
class HitCounter {
    final int[] hits = new int[300];
    final long[] second = new long[300];
    void hit(long now) {
        int i = (int) (now % 300);
        if (second[i] != now) { second[i] = now; hits[i] = 0; }
        hits[i]++;
    }
    int count(long now) {
        int sum = 0;
        for (int i = 0; i < 300; i++) if (now - second[i] < 300) sum += hits[i];
        return sum;
    }
}
HitCounter c = new HitCounter();
c.hit(1); c.hit(1); c.hit(300);
System.out.println(c.count(300) + " " + c.count(301)); // 3 1
```

**Cost:** O(1) for a hit, O(300) for a count.

This version is for one thread. For many, use a `LongAdder` in each slot, or count on each server and add the results together every second.
