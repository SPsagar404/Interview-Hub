# Java 8 interview questions: lambdas and streams
topic: Java
kind: Questions
about: Lambdas, streams, Optional and dates, with the traps that come up in interviews.
checked: The code was run on Java 21.

### What is a functional interface?

An interface with exactly one abstract method. A lambda can stand in for it. `@FunctionalInterface` is optional and makes the compiler check.

```java
@FunctionalInterface interface Discount { int apply(int price); }

Discount half = price -> price / 2;
System.out.println(half.apply(500)); // 250
```

The common ones are in `java.util.function`:

- `Predicate<T>`: takes a value, returns true or false.
- `Function<T, R>`: takes one value, returns another.
- `Consumer<T>`: takes a value, returns nothing.
- `Supplier<T>`: takes nothing, returns a value.

### What is the difference between map and flatMap?

`map` turns each item into one item. `flatMap` turns each item into a stream and joins those streams into one.

```java
List<List<Integer>> orders = List.of(List.of(1, 2), List.of(3));
System.out.println(orders.stream().map(List::size).toList()); // [2, 1]
System.out.println(orders.stream().flatMap(List::stream).toList()); // [1, 2, 3]
```

Use `flatMap` when you would otherwise get a list of lists.

### What does it mean that streams are lazy?

Steps such as `filter` and `map` do nothing until a final step, such as `toList` or `findFirst`, asks for a result. Then each item goes through all the steps, one item at a time.

```java
List<Integer> seen = new ArrayList<>();
Optional<Integer> first = Stream.of(1, 2, 3, 4).peek(seen::add).filter(n -> n > 1).findFirst();
System.out.println(first.get() + " " + seen); // 2 [1, 2]
```

It stopped at 2 and never looked at 3 or 4.

A stream can be used only once. Using it again throws `IllegalStateException`.

### How do you group and count with streams?

`groupingBy` makes a map. Its second argument says what to do with each group.

```java
record Sale(String city, int amount) {}
List<Sale> sales = List.of(new Sale("Pune", 10), new Sale("Delhi", 5), new Sale("Pune", 20));

Map<String, Long> count = sales.stream().collect(Collectors.groupingBy(Sale::city, TreeMap::new, Collectors.counting()));
System.out.println(count); // {Delhi=1, Pune=2}

Map<String, Integer> total = sales.stream().collect(Collectors.groupingBy(Sale::city, TreeMap::new, Collectors.summingInt(Sale::amount)));
System.out.println(total); // {Delhi=5, Pune=30}
```

`TreeMap::new` keeps the keys sorted. To split into just two groups, use `partitioningBy`.

### How should you use Optional?

As the return type of a method that may find nothing. It reminds the caller to handle that case.

```java
Optional<String> find(int id) { return id == 1 ? Optional.of("Asha") : Optional.empty(); }

System.out.println(find(1).map(String::toUpperCase).orElse("nobody")); // ASHA
System.out.println(find(2).map(String::toUpperCase).orElse("nobody")); // nobody
```

- Do not call `get()` without checking. It is no better than `null`.
- `orElse(x)` always works out `x`. If that is slow, use `orElseGet(() -> x)`.
- Do not use it for fields or parameters.

### Why must variables used in a lambda be effectively final?

A lambda takes a copy of the variable. If the variable could change later, the two would disagree, so Java does not allow it. "Effectively final" means that you never change it after setting it.

```java
int rate = 10;
IntUnaryOperator addTax = price -> price + price * rate / 100;
System.out.println(addTax.applyAsInt(200)); // 220
```

If you add `rate = 12;` below, the lambda no longer compiles.

People get around this with an array of one item. That works on one thread and breaks when the stream runs in parallel. Use `reduce` or a collector instead.

### When should you use a parallel stream?

Rarely. It helps when there is a lot of data, each item takes real CPU work, and the items do not depend on each other.

```java
System.out.println(IntStream.rangeClosed(1, 1000).parallel().sum()); // 500500
```

- For small lists, splitting the work costs more than it saves.
- All parallel streams share one pool. A slow network call in one holds up the others.
- Changing a shared list from `forEach` loses items. Collect the result instead.

Measure before and after.

### What was wrong with Date, and what replaced it?

`java.util.Date` can be changed after it is made, counts months from 0, and mixes up dates with moments in time. `java.time` fixes all of that. Its objects never change.

```java
LocalDate joined = LocalDate.of(2024, 1, 31);
System.out.println(joined.plusMonths(1)); // 2024-02-29
System.out.println(joined); // 2024-01-31
System.out.println(ChronoUnit.DAYS.between(joined, LocalDate.of(2024, 3, 1))); // 30
```

- `LocalDate`: a date, such as a birthday.
- `Instant`: a moment in time. Use it to record when something happened.
- `ZonedDateTime`: a date and time in a place, such as a meeting in Kolkata.

### What do filter() and map() do?

`filter` decides which items stay. `map` changes each item into something else. After `filter` there may be fewer items, all unchanged. After `map` there are just as many, often of another type.

```java
List<String> names = List.of("Asha", "Li", "Ravi");
System.out.println(names.stream().filter(n -> n.length() > 2).toList()); // [Asha, Ravi]
System.out.println(names.stream().map(String::length).toList()); // [4, 2, 4]
System.out.println(names.stream().filter(n -> n.length() > 2).map(String::toUpperCase).toList()); // [ASHA, RAVI]
```

**Order matters.** Filter first when you can, so that `map` has less to do.

Neither changes the original list, and neither runs until a final step such as `toList()`.

### Can a stream use a method that throws a checked exception?

Not directly. `map` takes a `Function`, and its method declares no checked exception, so the compiler refuses the lambda. Unchecked exceptions pass through and stop the stream.

The usual answer is a small wrapper:

```java
interface Risky<T, R> { R apply(T t) throws Exception; }
<T, R> Function<T, R> unchecked(Risky<T, R> f) {
    return t -> {
        try { return f.apply(t); }
        catch (RuntimeException e) { throw e; }
        catch (Exception e) { throw new IllegalStateException("failed for " + t, e); }
    };
}
String load(String name) throws IOException {
    if (name.isEmpty()) throw new IOException("no name");
    return name + ".txt";
}
System.out.println(Stream.of("a", "b").map(unchecked(n -> load(n))).toList()); // [a.txt, b.txt]
try { Stream.of("").map(unchecked(n -> load(n))).toList(); }
catch (IllegalStateException e) { System.out.println(e.getCause().getMessage()); } // no name
```

Keep the original exception as the cause, or you lose the reason.

**If one bad item should not stop the rest,** return a result object that holds either the value or the error, and separate them at the end.

**Often a plain loop is clearer.** When failure is a normal part of the work, `for` with `try` is easier to read.
