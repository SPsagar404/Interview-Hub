# System design: chat, feeds, video and other large apps
topic: System design
kind: Questions
about: Ten well-known designs. Each has the main parts, the hard question, and code for the central idea.
checked: The code was run on Java 21.

### Design WhatsApp with delivery receipts and offline messages

**The parts**

- Phones keep one open WebSocket to a chat server.
- A small, fast store knows which server each phone is connected to.
- A queue for each phone holds messages it has not received.
- A push service wakes phones that are not connected.

**Sending:** save the message, then answer "sent" with one tick. If the phone is connected, pass it on. If not, keep it and send a push. The phone confirms with "delivered", then "read".

```java
class Inbox {
    long next = 1;
    final TreeMap<Long, String> waiting = new TreeMap<>();
    long add(String text) { waiting.put(next, text); return next++; }
    Collection<String> sync(long lastSeen) { return waiting.tailMap(lastSeen, false).values(); }
    void delivered(long upTo) { waiting.headMap(upTo, true).clear(); }
}
Inbox ravi = new Inbox();
ravi.add("Hi"); ravi.add("Are you there?"); ravi.add("Call me");
System.out.println(ravi.sync(1)); // [Are you there?, Call me]
ravi.delivered(3);
System.out.println(ravi.sync(0)); // []
```

The number does three jobs. It gives the order, it lets a phone say "everything after 1", and it lets the phone drop a message it already has.

- **A message sent twice:** the phone makes an id for each message, and the server ignores an id it knows.
- **Groups:** store the message once and put a pointer in each member's inbox.
- **End-to-end encryption:** the server passes on text it cannot read, so search has to happen on the phone.

### Design a news feed with ranking and celebrities

There are two ways to build a feed:

- **On write:** when somebody posts, put it in every follower's feed. Reading is fast. A person with 50 million followers causes 50 million writes.
- **On read:** collect the posts when the feed opens. Writing is cheap. Reading is slow for a person who follows 2,000 others.

Use both. Ordinary people write to feeds. Celebrities are added when somebody reads.

```java
record Post(String by, int time, int likes) {}
double score(Post p, int now) { return (1 + Math.log10(1 + p.likes())) / Math.pow(now - p.time() + 2, 1.5); }

List<String> feed(List<Post> stored, List<Post> celebrities, int now, int size) {
    List<Post> all = new ArrayList<>(stored);
    all.addAll(celebrities);
    all.sort(Comparator.comparingDouble((Post p) -> -score(p, now)));
    return all.stream().limit(size).map(Post::by).toList();
}
var stored = List.of(new Post("friend", 99, 3), new Post("cousin", 50, 40));
var famous = List.of(new Post("star", 98, 900_000));
System.out.println(feed(stored, famous, 100, 2)); // [star, friend]
```

The score mixes how new a post is with how much people like it. A real system first picks about 500 posts with a cheap rule, then a model orders them.

- Keep only post ids in the feed, about 500 for each person, and load the posts from a cache.
- Do not build feeds for people who have not opened the app for weeks.
- Next page: use "after this post", not a page number. New posts would move everything and repeat items.

### Design a chat application like ChatGPT

**The parts:** a web server, a store for conversations, a queue in front of the model servers with GPUs, and a connection that sends the answer word by word.

- **Streaming:** use server-sent events. The answer goes one way, so WebSocket is not needed. People see the first word quickly, although the whole answer takes long.
- **History:** the model remembers nothing. Each request sends the conversation again.
- **Limits:** count tokens for each person, not requests, because one long request can cost more than a hundred short ones.

The conversation must fit in the model's limit. Keep the instructions and the newest messages:

```java
record Msg(String role, String text, int tokens) {}
List<Msg> fit(List<Msg> all, int limit) {
    LinkedList<Msg> kept = new LinkedList<>();
    int used = all.get(0).tokens();
    for (int i = all.size() - 1; i > 0 && used + all.get(i).tokens() <= limit; i--) {
        used += all.get(i).tokens();
        kept.addFirst(all.get(i));
    }
    kept.addFirst(all.get(0));
    return kept;
}
var chat = List.of(new Msg("system", "Be brief", 10), new Msg("user", "old", 50), new Msg("assistant", "old answer", 60), new Msg("user", "new", 20));
System.out.println(fit(chat, 100).stream().map(Msg::text).toList()); // [Be brief, old answer, new]
```

The oldest message was left out. A better version replaces old messages with a short summary.

- **Stop button:** when the person leaves, cancel the work on the GPU. It is the most expensive part.
- **Save the answer as it is made,** so a broken connection can continue.
- **Busy times:** put requests in a queue, show the wait, and offer a smaller model.
- **Safety:** check both the question and the answer.

### Design video streaming that adapts to the connection

**Before anyone watches:** cut the film into pieces of a few seconds, and encode each piece in several qualities. Write a list of all pieces, called a manifest. Copy the pieces to servers near the viewers.

**While watching:** the player, not the server, chooses the quality of the next piece. It looks at the measured speed and at how many seconds are already loaded.

```java
int[] qualities = { 400, 1200, 3000, 6000 }; // kilobits per second
int choose(double measuredKbps, double bufferSeconds) {
    if (bufferSeconds < 5) return qualities[0];
    int best = qualities[0];
    for (int q : qualities) if (q <= measuredKbps * 0.8) best = q;
    return best;
}
System.out.println(choose(5000, 20)); // 3000
System.out.println(choose(5000, 2)); // 400
```

- The 0.8 leaves some room, because speed changes.
- With little loaded, take the lowest quality. A stop is worse than a blurred picture.
- All qualities must be cut at the same moments, or the player cannot switch.
- HLS and DASH are the two common formats. Both use plain HTTP, so an ordinary CDN can store the pieces.

**The large cost is delivery.** A few titles make up most of the viewing, so copy those to local servers at night, before people ask.

### Design a web crawler that skips duplicates and respects robots.txt

**The loop:** take an address, check the rules, fetch it, store the page, find its links, add the new ones.

- **The same address:** make addresses equal before comparing. Lower case for the host, no `#part`, no tracking parameters.
- **The same page at two addresses:** compare a hash of the text. For nearly equal pages, use SimHash.
- **Politeness:** read `robots.txt` for each site, keep it for a day, and wait between requests to one site.

```java
String clean(String url) {
    var u = java.net.URI.create(url);
    String path = u.getPath().isEmpty() ? "/" : u.getPath();
    String query = u.getQuery() == null ? "" : Arrays.stream(u.getQuery().split("&")).filter(p -> !p.startsWith("utm_")).sorted().collect(Collectors.joining("&"));
    return u.getScheme() + "://" + u.getHost().toLowerCase() + path + (query.isEmpty() ? "" : "?" + query);
}
boolean allowed(List<String> disallow, String path) { return disallow.stream().noneMatch(path::startsWith); }

System.out.println(clean("https://Example.com?utm_source=x#top")); // https://example.com/
System.out.println(clean("https://example.com/a?b=2&a=1").equals(clean("https://example.com/a?a=1&b=2"))); // true
System.out.println(allowed(List.of("/admin"), "/admin/users")); // false
```

Real `robots.txt` rules also have `Allow`, wildcards and rules for each crawler, so use a library.

**At a large scale**

- Give each site to one worker. Then the wait between requests is easy to keep.
- A Bloom filter remembers billions of addresses in little memory. It may skip a few new pages by mistake.
- Traps exist, such as a calendar with endless months. Limit depth and pages for each site.

### Design a live stock price ticker for 10 million people

Prices change many times a second, but a person cannot read that fast. So **send only the newest price, a few times a second**, and drop those in between.

**The path:** exchange, then one reader for each group of stocks, then a stream such as Kafka, then many servers that hold the open connections. With 50,000 connections each, 10 million people need about 200 of them.

```java
class Latest {
    final Map<String, Integer> prices = new LinkedHashMap<>();
    void tick(String stock, int paise) { prices.put(stock, paise); }
    Map<String, Integer> flush() { var out = new LinkedHashMap<>(prices); prices.clear(); return out; }
}
Latest l = new Latest();
l.tick("INFY", 150_010); l.tick("TCS", 390_000); l.tick("INFY", 150_045);
System.out.println(l.flush()); // {INFY=150045, TCS=390000}
System.out.println(l.flush()); // {}
```

Three changes came in, and two went out.

- A server receives each stock once and copies it to everyone connected who watches it.
- On connect, send the current price first, then the changes.
- Give each message a number, so the app can drop an older price that arrives late.
- When a server stops, its 50,000 people all connect again at once. Let each app wait a random time.
- **Orders are different.** Dropping a price is fine. Dropping an order never is, so orders use another system.

### Design a job scheduler that runs each job exactly once

Be honest first: across machines, running **exactly once** cannot be promised. A worker may finish the work and crash before it says so. What you can build is "at least once", plus jobs that do no harm when repeated. The result looks like once.

**The parts:** a table of jobs with the next time to run, many workers that claim due jobs, and a lease that ends if a worker dies.

```java
class Job {
    long lockedUntil = 0; int version = 0; boolean done = false;
    synchronized int claim(long now, long leaseMs) {
        if (done || now < lockedUntil) return -1;
        lockedUntil = now + leaseMs;
        return ++version;
    }
    synchronized boolean finish(int claimed) {
        if (claimed != version) return false;
        return done = true;
    }
}
Job j = new Job();
int a = j.claim(0, 1000);
System.out.println(j.claim(500, 1000)); // -1
int b = j.claim(2000, 1000);
System.out.println(j.finish(a) + " " + j.finish(b)); // false true
```

Worker A was too slow, so B took the job. A's late answer is refused, because its version is old. That number is called a fencing token.

In PostgreSQL, workers claim jobs without waiting for each other:

```sql
SELECT id FROM job
WHERE next_run <= now() AND locked_until < now()
ORDER BY next_run
LIMIT 10
FOR UPDATE SKIP LOCKED;
```

- A long job must extend its lease while it works.
- Many jobs are set for midnight. Spread them over a few minutes.
- Decide what to do with runs missed during an outage: run once, run all, or skip.

### Design a search index that shows new items within seconds

**The path:** the database changes, a change stream (CDC) sends it to a queue, workers prepare the text, and the search engine stores it.

A search engine uses an **inverted index**: for each word, the list of documents that have it.

```java
class Index {
    final Map<String, Set<Integer>> words = new HashMap<>();
    final Map<Integer, Integer> versions = new HashMap<>();
    final Map<Integer, String> docs = new HashMap<>();
    void put(int id, int version, String text) {
        if (versions.getOrDefault(id, 0) >= version) return;
        for (String w : docs.getOrDefault(id, "").split(" ")) words.getOrDefault(w, new HashSet<>()).remove(id);
        versions.put(id, version);
        docs.put(id, text);
        for (String w : text.split(" ")) words.computeIfAbsent(w, k -> new TreeSet<>()).add(id);
    }
    Set<Integer> find(String... q) {
        Set<Integer> r = new TreeSet<>(words.getOrDefault(q[0], Set.of()));
        for (String w : q) r.retainAll(words.getOrDefault(w, Set.of()));
        return r;
    }
}
Index ix = new Index();
ix.put(1, 2, "red cotton shirt"); ix.put(2, 1, "red shoes"); ix.put(1, 1, "blue shirt");
System.out.println(ix.find("red") + " " + ix.find("red", "shirt") + " " + ix.find("blue")); // [1, 2] [1] []
```

The late, older version of document 1 was ignored. Without version numbers, old text would replace new text.

- **Why not at once?** New documents go into small files that become visible at each refresh. In Elasticsearch the default is one second. A longer wait makes indexing faster.
- **Do not write to the database and the search engine from the application.** One can fail, and they stay different for ever.
- **To change the structure,** build a second index, fill it, then point the alias at it.

### Design a CDN that can remove content everywhere in seconds

A CDN keeps copies on servers near the visitors. DNS or anycast routing sends each visitor to a close one. If it has no copy, it asks a middle layer, and only that layer asks your server. This protects you when a copy expires.

**Two ways to change content**

- **A new name for each version,** such as `app.3f9a.js`. Nothing has to be removed. Use this whenever you can.
- **A purge,** for addresses that cannot change, such as a news page.

Deleting files on thousands of servers is slow. Instead, send each server one small message: "for this tag, only copies newer than now are good". Old copies are refused when somebody asks for them.

```java
record Copy(String body, String tag, long savedAt) {}
class Edge {
    final Map<String, Copy> cache = new HashMap<>();
    final Map<String, Long> purgedAt = new HashMap<>();
    String get(String url, String tag, long now, Supplier<String> origin) {
        Copy c = cache.get(url);
        if (c == null || c.savedAt() <= purgedAt.getOrDefault(c.tag(), -1L)) cache.put(url, c = new Copy(origin.get(), tag, now));
        return c.body();
    }
}
Edge mumbai = new Edge();
mumbai.get("/news/7", "news", 1, () -> "old");
System.out.println(mumbai.get("/news/7", "news", 2, () -> "new")); // old
mumbai.purgedAt.put("news", 3L);
System.out.println(mumbai.get("/news/7", "news", 4, () -> "new")); // new
```

- A server that was offline must fetch the purges it missed before it answers again.
- When a popular copy goes, thousands ask at once. Send one request to the origin and let the others wait, or show the old copy meanwhile.
- **Never store private pages.** A page for one person needs `Cache-Control: private` or `no-store`.

### Design pizza ordering with bases, sizes, toppings and discounts

This one is about objects, not servers. Keep three things apart: what was chosen, what it costs, and what is taken off.

```java
enum Size { SMALL(1.0), MEDIUM(1.5), LARGE(2.0); final double factor; Size(double f) { factor = f; } }
record Topping(String name, int price) {}
record Pizza(String base, int basePrice, Size size, List<Topping> toppings) {
    public Pizza { if (toppings.size() > 5) throw new IllegalArgumentException("at most 5 toppings"); toppings = List.copyOf(toppings); }
    int price() { return (int) Math.round((basePrice + toppings.stream().mapToInt(Topping::price).sum()) * size.factor); }
}
interface Discount { int off(List<Pizza> order); }
Discount percent(int p) { return o -> o.stream().mapToInt(Pizza::price).sum() * p / 100; }
Discount cheapestFree(int from) { return o -> o.size() < from ? 0 : o.stream().mapToInt(Pizza::price).min().orElse(0); }

int total(List<Pizza> order, List<Discount> offers) {
    int sum = order.stream().mapToInt(Pizza::price).sum();
    return sum - offers.stream().mapToInt(d -> d.off(order)).max().orElse(0);
}
var olives = new Topping("olives", 40);
var a = new Pizza("thin", 200, Size.MEDIUM, List.of(olives));
var b = new Pizza("thick", 220, Size.SMALL, List.of());
System.out.println(a.price() + " " + b.price()); // 360 220
System.out.println(total(List.of(a, b), List.of(percent(10), cheapestFree(2)))); // 360
```

Only the best offer is used here: 220 off, not 58. Ask the interviewer whether offers may be combined.

- **A new offer** is a new `Discount`. No existing class changes. This is the strategy pattern.
- **Why no `CheesePizza` class?** Every mix of toppings would need its own class.
- **Prices change.** Copy the price into the order when it is placed, so old bills stay right.
- **Never trust a price from the app.** Work it out again on the server.
