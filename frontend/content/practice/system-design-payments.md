# System design: payments, wallets and money
topic: System design
kind: Questions
about: Designs where a mistake costs money. Each answer has the parts, the hard case, and code for the piece that matters most.
checked: The code was run on Java 21.

### How would you design a payment gateway?

**The parts**

- An API that shops call to create a payment.
- A vault that keeps card numbers and gives back a token, so no other service sees them.
- A router that picks a bank or card network.
- A ledger that records every movement of money.
- Webhooks that tell the shop what happened, sent again until the shop confirms.

**The flow:** the shop creates a payment with its own key. We save it as `CREATED`, ask the bank, save the answer, then tell the shop.

The centre of the design is a state machine. A late or repeated message must never move a payment backwards:

```java
enum State { CREATED, AUTHORISED, CAPTURED, REFUNDED, FAILED }
Map<State, Set<State>> allowed = Map.of(
    State.CREATED, Set.of(State.AUTHORISED, State.FAILED),
    State.AUTHORISED, Set.of(State.CAPTURED, State.FAILED),
    State.CAPTURED, Set.of(State.REFUNDED),
    State.REFUNDED, Set.of(),
    State.FAILED, Set.of());

State move(State from, State to) { return allowed.get(from).contains(to) ? to : from; }
System.out.println(move(State.CREATED, State.AUTHORISED)); // AUTHORISED
System.out.println(move(State.CAPTURED, State.FAILED)); // CAPTURED
```

In the database, do the same in one statement: `UPDATE payment SET state = 'CAPTURED' WHERE id = ? AND state = 'AUTHORISED'`. If no row changed, somebody was faster.

**Say these aloud**

- Never hold a database transaction open while you wait for the bank.
- Save the payment before you call the bank. If you crash, you still know that you asked.
- Card data brings PCI DSS rules. Keeping it in one small vault keeps the audit small.

### A payment is stuck in Pending, or the customer paid but sees Failed. What do you do?

Both have one cause: the bank did not answer in time. A timeout does not mean failure. It means **we do not know**.

- Show "We are checking your payment", never "Failed", until the bank says so.
- Ask the bank for the status with the same reference. Wait longer between tries.
- Accept the bank's webhook as well. Whichever comes first wins.
- After a set time, send it to a person or to the daily comparison with the bank.

```java
enum Bank { SUCCESS, FAILED, UNKNOWN }
String resolve(Iterator<Bank> answers, int maxTries) {
    for (int i = 0; i < maxTries && answers.hasNext(); i++) {
        Bank b = answers.next(); // in real life: wait 5 s, 30 s, 2 min, 10 min
        if (b == Bank.SUCCESS) return "PAID";
        if (b == Bank.FAILED) return "FAILED";
    }
    return "NEEDS_REVIEW";
}
System.out.println(resolve(List.of(Bank.UNKNOWN, Bank.UNKNOWN, Bank.SUCCESS).iterator(), 5)); // PAID
System.out.println(resolve(List.of(Bank.UNKNOWN, Bank.UNKNOWN).iterator(), 5)); // NEEDS_REVIEW
```

**If the order was already cancelled** when the success arrives, refund the money automatically and tell the customer.

**Usual mistake:** letting the customer pay again with a new key while the first payment is still unknown. That is how people get charged twice.

### How do you design reconciliation so that no money is lost?

Reconciliation compares your records with the bank's file, line by line, usually every day. It finds what your live system missed.

There are only a few kinds of difference:

| Found | Meaning | Action |
| Only at the bank | We missed a success | Mark it paid or refund it |
| Only in ours | The bank never took it, or settles tomorrow | Wait one day, then investigate |
| Different amounts | A fee, a part refund or a bug | A person checks it |

```java
Map<String, String> compare(Map<String, Integer> ours, Map<String, Integer> bank) {
    Map<String, String> found = new TreeMap<>();
    for (String id : ours.keySet()) {
        if (!bank.containsKey(id)) found.put(id, "missing at bank");
        else if (!ours.get(id).equals(bank.get(id))) found.put(id, "amount differs");
    }
    for (String id : bank.keySet()) if (!ours.containsKey(id)) found.put(id, "missing in ours");
    return found;
}
System.out.println(compare(Map.of("p1", 500, "p2", 300, "p3", 90), Map.of("p1", 500, "p2", 250, "p4", 70))); // {p2=amount differs, p3=missing at bank, p4=missing in ours}
```

- Keep amounts in paise as whole numbers. `double` cannot hold 0.1 exactly.
- Never edit an old entry to fix a difference. Add a correcting entry, so the history stays true.
- Make the job safe to run twice on the same file.
- Watch the total that is unexplained, and raise an alarm when it grows.

### How would you design a wallet with holds and refunds?

Do not store only a balance. Use **double entry**: every movement is written twice, out of one account and into another, so all entries always add up to zero. If they do not, you have a bug and you know it at once.

A hold moves money to a separate "held" account. Paying takes it from there, and cancelling puts it back.

```java
class Ledger {
    final List<Map.Entry<String, Long>> entries = new ArrayList<>();
    long balance(String account) { return entries.stream().filter(e -> e.getKey().equals(account)).mapToLong(Map.Entry::getValue).sum(); }
    synchronized boolean move(String from, String to, long paise) {
        if (paise <= 0) throw new IllegalArgumentException("amount must be positive");
        if (!from.equals("bank") && balance(from) < paise) return false;
        entries.add(Map.entry(from, -paise));
        entries.add(Map.entry(to, paise));
        return true;
    }
}
Ledger l = new Ledger();
l.move("bank", "asha", 10_000);
l.move("asha", "asha:held", 4_000);
System.out.println(l.move("asha", "shop", 7_000)); // false
l.move("asha:held", "shop", 4_000);
l.move("shop", "asha", 1_000);
System.out.println(l.balance("asha") + " " + l.balance("shop")); // 7000 3000
System.out.println(l.entries.stream().mapToLong(Map.Entry::getValue).sum()); // 0
```

The first payment is refused because 4,000 of the 10,000 is on hold.

**In a real database**

- Write both entries in one transaction.
- Keep a balance row for speed, and lock it with `SELECT ... FOR UPDATE`. The entries remain the truth.
- Lock two accounts always in the same order, or two transfers can deadlock.
- A hold needs an end date, and a job that releases old ones.

### How do you stop one coupon code from being used twice?

Checking first and saving afterwards is not safe. Two requests can both check before either saves. Checking and saving must be one step.

For a code that works once, let the database decide:

```sql
UPDATE coupon SET used_by = 42, used_at = now()
WHERE code = 'SAVE50' AND used_by IS NULL AND expires_at > now();
```

One row changed means you have it. No rows means somebody else does. For "once for each customer", put a unique constraint on `(coupon_id, customer_id)`.

The same idea in Java, with 100 people and one code:

```java
ConcurrentHashMap<String, Integer> usedBy = new ConcurrentHashMap<>();
AtomicInteger winners = new AtomicInteger();
try (var pool = Executors.newFixedThreadPool(16)) {
    for (int i = 0; i < 100; i++) {
        int user = i;
        pool.submit(() -> { if (usedBy.putIfAbsent("SAVE50", user) == null) winners.incrementAndGet(); });
    }
}
System.out.println(winners.get()); // 1
```

- **Unpaid orders:** reserve the code for ten minutes and release it if nobody pays.
- **A limit such as "first 10,000":** decrease a counter in the same statement, `WHERE remaining > 0`. For a very busy sale, use a counter in Redis first and save the result afterwards.
- **Guessing:** make codes long and random, and limit how often one person may try.

### How would you design a UPI payments platform for festival traffic?

**Start with numbers.** For example, 100 million payments a day is about 1,200 a second on average. A festival evening may be ten times that, so design for 12,000 a second and test at more.

**The flow:** the app calls our API, we check and save the payment, then send it to the UPI network, which asks the payer's bank and the receiver's bank. The answer comes back later, so the design has to be asynchronous.

- Split the data by customer, so that one database does not take all writes.
- Separate paying from everything else. History, offers and messages read from copies and may be slow. Paying may not.
- Limit traffic at the door. A quick "please try again" is better than everything timing out.
- Banks are the weak part. When one bank fails, stop sending to it for a while, so that it does not block the others.

That last point is a circuit breaker, one for each bank:

```java
class Breaker {
    final int limit; final long pauseMs;
    int failures = 0; long openUntil = 0;
    Breaker(int limit, long pauseMs) { this.limit = limit; this.pauseMs = pauseMs; }
    boolean allow(long now) { return now >= openUntil; }
    void result(boolean ok, long now) {
        failures = ok ? 0 : failures + 1;
        if (failures >= limit) openUntil = now + pauseMs;
    }
}
Breaker bankA = new Breaker(3, 1000);
for (int i = 0; i < 3; i++) bankA.result(false, 0);
System.out.println(bankA.allow(10) + " " + bankA.allow(1000)); // false true
```

**Before the festival:** add servers in advance, because automatic scaling reacts too late for a sudden peak. Freeze releases. Practise turning off features you can live without.

### The database fails over in the middle of a transaction. How do you know that nothing was lost or doubled?

If the connection breaks before `COMMIT`, the database undoes the transaction. The hard case is a break **during** `COMMIT`: it may or may not have been saved.

So do not guess. Give each operation its own id, save that id in the same transaction, and after a failure look for it.

```java
class Db {
    final Map<String, Integer> applied = new HashMap<>();
    int balance = 100;
    void add(String opId, int amount, boolean loseAnswer) {
        if (applied.putIfAbsent(opId, amount) == null) balance += amount; // both in one transaction
        if (loseAnswer) throw new IllegalStateException("connection lost");
    }
}
Db db = new Db();
try { db.add("op-1", 50, true); } catch (IllegalStateException e) { db.add("op-1", 50, false); }
System.out.println(db.balance); // 150
```

The first try was saved, but the answer was lost. The second try changed nothing, so the balance is right.

- **Lost data** comes from asynchronous copies: the old main server confirmed a write that never reached the new one. For money, use synchronous replication, so that a commit waits for a second server.
- **The old server must not come back as main.** Two main servers accept different writes. Block the old one first, which is called fencing.
- **To prove it,** run the failure on purpose under load. Then compare the operations that clients saw as successful with the rows in the database, and check that the ledger still adds up to zero.

### How would you run in several regions at once when transactions must be exact?

First name the trade. If two regions must agree on every write, each write waits for a message between them. That can be tens to hundreds of milliseconds. If they do not wait, they can disagree. When the link breaks, you choose: refuse some writes, or accept a conflict. For money, refuse.

**Three designs**

| Design | Writes | Good for |
| Each customer has a home region | Fast at home | Most payment systems |
| One database that agrees across regions, such as Spanner or CockroachDB | Slower, exact | Data shared by everyone |
| Every region writes, merge later | Fast, may conflict | Likes, carts, never balances |

I would start with home regions. All regions are busy, but each account is written in only one:

```java
Map<String, String> home = new HashMap<>(Map.of("asha", "mumbai", "ravi", "hyderabad"));
String handle(String region, String user) {
    String h = home.get(user);
    return h.equals(region) ? "write here" : "forward to " + h;
}
System.out.println(handle("mumbai", "asha")); // write here
System.out.println(handle("mumbai", "ravi")); // forward to hyderabad
```

- **Payment between two homes:** take the money in one region, send a message, add it in the other. If the second step fails for good, give the money back. This is a saga.
- **When a region is lost:** move its customers to another one, but only after the old region can no longer write. Use a version number for each home, and reject writes with an old number.
- **Two regions cannot vote.** You need a third place, even a small one, to decide who is alive.
