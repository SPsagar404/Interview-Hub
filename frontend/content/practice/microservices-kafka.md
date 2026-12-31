# Microservices, Kafka and caching interview questions
topic: Spring Boot
kind: Questions
about: Splitting a system into services, sending events between them, and keeping caches correct.
checked: The plain Java was run on Java 21, and the Spring code was compiled against Spring Boot 3.5. The Kafka code was not run against a real Kafka.

### How do you design microservices with Spring Boot and Spring Cloud?

**Start with the split, not the tools.** One service for each part of the business, such as orders, payments and stock. Each owns its data, and no other service reads its tables. If two services always change together, they should be one.

**Then add what a network needs**

| Need | Usual choice |
| One entrance | Spring Cloud Gateway |
| Finding a service | Kubernetes service names, or Eureka |
| Settings | Config Server, or Kubernetes config |
| A slow neighbour | Resilience4j: time limit, retry, circuit breaker |
| Following one request | Micrometer Tracing with OpenTelemetry |

Every call to another service needs a time limit and an answer for when it fails:

```java
@Service
class StockClient {
    private final RestClient http;

    StockClient(RestClient.Builder builder) {
        var timeouts = new SimpleClientHttpRequestFactory();
        timeouts.setConnectTimeout(Duration.ofMillis(500));
        timeouts.setReadTimeout(Duration.ofSeconds(1));
        this.http = builder.baseUrl("http://stock").requestFactory(timeouts).build();
    }

    @CircuitBreaker(name = "stock", fallbackMethod = "unknown")
    public Stock find(String sku) {
        return http.get().uri("/stock/{sku}", sku).retrieve().body(Stock.class);
    }

    Stock unknown(String sku, Exception e) { return new Stock(sku, null); } // null: we do not know
}

record Stock(String sku, Integer left) {}
```

**To scale,** keep services free of state, so you can add copies. The database is usually the real limit.

**A strong ending:** for a small team, one well-divided application is often better. Microservices solve problems of large teams, and they add network failures to every feature.

### How do you design an event-driven system with Kafka?

A service writes down what happened, such as `OrderPlaced`. Others react in their own time. The sender does not know them and does not wait.

**Decide these things**

- **The key.** Kafka keeps order only inside one partition, and messages with the same key go to the same partition. Use the order id, so events of one order stay in order.
- **Partitions.** In one consumer group, each partition has one reader. Twelve partitions means at most twelve busy consumers.
- **Repeats.** Plan for each message to arrive more than once. The consumer must remember which ones it did.
- **Failures.** Retry a few times, then move the message to a dead letter topic, so it does not block those behind it.

```java
@Component
class OrderEvents {
    record OrderPlaced(String eventId, String orderId, int amount) {}
    private final JdbcTemplate db;
    OrderEvents(JdbcTemplate db) { this.db = db; }

    @RetryableTopic(attempts = "4", backoff = @Backoff(delay = 1000, multiplier = 3))
    @KafkaListener(topics = "orders", groupId = "invoices")
    @Transactional
    public void on(OrderPlaced e) {
        int isNew = db.update("INSERT INTO seen_event (id) VALUES (?) ON CONFLICT DO NOTHING", e.eventId());
        if (isNew == 0) return;
        db.update("INSERT INTO invoice (order_id, amount) VALUES (?, ?)", e.orderId(), e.amount());
    }

    @DltHandler
    public void failed(OrderPlaced e) { LoggerFactory.getLogger(getClass()).error("gave up on event {}", e.eventId()); }
}
```

The event id and the invoice are saved in one transaction, so a repeated message does nothing.

**Two things to know**

- Retry topics let later messages pass the failed one. If strict order matters, retry in place instead.
- Saving to the database and then sending to Kafka can fail between the two. Save the event in an "outbox" table in the same transaction, and let another process send it.

### How long should events stay in a dead letter queue?

Long enough for people to notice, fix the cause and send them again. **Fourteen days** is a common start: it covers a weekend, a holiday and a release. It should also be longer than the main queue keeps its messages.

Look at three things:

- **Rules.** Personal data may have to be deleted earlier. Payment records may have to be kept longer, but then in a database, not in a queue.
- **Usefulness.** An old "send the one-time code" event is worthless. An old "money received" event is not.
- **The product.** Amazon SQS allows 14 days at most. There, an event on a standard queue keeps its first date when it moves, so give the dead letter queue a longer time than the main one.

The number matters less than somebody looking. Raise an alarm by age:

```java
record Dead(String id, Instant failedAt) {}
String alarm(List<Dead> queue, Instant now) {
    long hours = queue.stream().mapToLong(d -> Duration.between(d.failedAt(), now).toHours()).max().orElse(0);
    return queue.isEmpty() ? "ok" : hours >= 24 ? "call somebody" : "look today";
}
Instant now = Instant.parse("2026-12-10T12:00:00Z");
System.out.println(alarm(List.of(), now)); // ok
System.out.println(alarm(List.of(new Dead("e1", now.minusSeconds(3600))), now)); // look today
System.out.println(alarm(List.of(new Dead("e1", now.minusSeconds(100_000))), now)); // call somebody
```

- Keep the error text and the original topic with each event.
- Before sending events again, fix the cause and check that the consumer accepts repeats.
- Send them back slowly, not all at once.

### How do you keep a cache correct when data changes?

The common pattern is cache-aside. Read from the cache. If it is missing, read the database and save a copy with an end time. When data changes, **update the database first, then delete the copy**.

```java
class Products {
    final Map<Integer, String> db = new HashMap<>(Map.of(1, "Tea")), cache = new HashMap<>();
    int dbReads = 0;
    String get(int id) { return cache.computeIfAbsent(id, k -> { dbReads++; return db.get(k); }); }
    void rename(int id, String name) { db.put(id, name); cache.remove(id); }
}
Products p = new Products();
p.get(1); p.get(1);
System.out.println(p.dbReads); // 1
p.rename(1, "Green tea");
System.out.println(p.get(1)); // Green tea
```

**Why delete and not update the copy?** Two changes at the same moment can write to the cache in the wrong order, and the old value stays.

**Why always an end time?** Deleting can fail, and a slow reader can put an old value back just after you deleted it. The end time limits how long a mistake lives.

- **In Spring,** `@Cacheable` and `@CacheEvict` do this. The delete should happen after the commit, or another request may cache the old value again.
- **Copies in the memory of each server** need a message to all servers, for example with Redis publish and subscribe.
- **Many copies ending together** send everyone to the database at once. Add a random amount to each end time.
- **Do not cache** what must be exact at that moment, such as the balance used to approve a payment.

### How do you save to the database and send an event without losing either?

If you save and then send, a crash in between loses the event. If you send first, the event may describe something that was never saved. One transaction cannot cover both the database and Kafka.

The **outbox pattern** solves it. Save the data and the event in the same database transaction. Another process reads the events and sends them.

```java
class Shop {
    record Event(int id, String text) {}
    final List<String> orders = new ArrayList<>();
    final Deque<Event> outbox = new ArrayDeque<>();
    void place(String order) { // both lines are one database transaction
        orders.add(order);
        outbox.add(new Event(orders.size(), "placed " + order));
    }
    void relay(Consumer<Event> kafka) {
        while (!outbox.isEmpty()) {
            kafka.accept(outbox.peek());
            outbox.remove(); // only after sending worked
        }
    }
}
Shop shop = new Shop();
shop.place("tea");
try { shop.relay(e -> { throw new IllegalStateException("Kafka is down"); }); } catch (IllegalStateException e) { }
System.out.println(shop.outbox.size()); // 1
List<String> sent = new ArrayList<>();
shop.relay(e -> sent.add(e.text()));
System.out.println(sent + " " + shop.outbox.size()); // [placed tea] 0
```

Kafka was down, and the event waited.

- If the process stops after sending and before removing, the event is sent again. So consumers must accept repeats.
- Reading the table every second is a simple start. Debezium reads the database log instead, which is faster and puts less load on the tables.
- Delete sent events after a few days, or the table grows for ever.
