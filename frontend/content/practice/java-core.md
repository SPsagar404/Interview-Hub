# Core Java questions that trip people up
topic: Java
kind: Questions
about: The string pool, iterators, class loading, memory and Java 17, each with code you can run.
checked: The code was run on Java 21.

### What is the string pool, and what does intern() do?

Java keeps one copy of each string literal in a shared area called the string pool. Two equal literals are the same object. `new String(...)` always makes another one, outside the pool.

`intern()` gives you the pooled copy.

```java
String a = "java", b = "java", c = new String("java");
System.out.println(a == b); // true
System.out.println(a == c); // false
System.out.println(a == c.intern()); // true
System.out.println(a.equals(c)); // true
```

Sharing is safe only because strings cannot change.

**In real code:** compare strings with `equals()`. `==` works by luck, and only for pooled strings.

### What is the difference between Iterable and Iterator?

- `Iterable` is something you can loop over. It has one job: to give you an iterator.
- `Iterator` does one walk through the items, with `hasNext()` and `next()`.

Any class that implements `Iterable` works in a for-each loop.

```java
record Range(int from, int to) implements Iterable<Integer> {
    public Iterator<Integer> iterator() {
        return new Iterator<>() {
            int next = from;
            public boolean hasNext() { return next <= to; }
            public Integer next() {
                if (!hasNext()) throw new NoSuchElementException();
                return next++;
            }
        };
    }
}
int sum = 0;
for (int n : new Range(1, 4)) sum += n;
System.out.println(sum); // 10
```

Every `Collection` is `Iterable`. A `Map` is not, so you loop over its `entrySet()`.

### What is a marker interface?

An interface with no methods. It only puts a label on a class. `Serializable` and `Cloneable` are the usual examples: other code checks for the label before it does something.

```java
interface Exportable {}
record Invoice(int id) implements Exportable {}
record Password(String text) {}

String export(Object o) { return o instanceof Exportable ? "exported" : "refused"; }
System.out.println(export(new Invoice(1))); // exported
System.out.println(export(new Password("x"))); // refused
```

Today people often use an annotation instead. A marker interface still has one advantage: it is a type, so the compiler can check a parameter for you.

### Which exceptions may an overriding method throw?

It may throw fewer or narrower checked exceptions than the parent method, never new or broader ones. Unchecked exceptions have no such limit.

The reason: callers only know the parent's promise. A new checked exception would surprise them.

```java
class Source { String read() throws IOException { return "file"; } }
class Memory extends Source { @Override String read() { return "memory"; } }

Memory m = new Memory();
System.out.println(m.read()); // memory
```

No `try` is needed, because `Memory` promises not to throw. If `Memory.read()` declared `throws Exception`, it would not compile.

### Can you overload a method by changing only the return type?

No. A call such as `size();` does not say which result you want, so the compiler could not choose. The parameters must differ.

```java
int size(String s) { return s.length(); }
int size(List<?> l) { return l.size(); }
System.out.println(size("four") + " " + size(List.of(1, 2))); // 4 2
```

**Overriding is different.** There, the return type may become narrower. A method that returned `Object` can return `String` in the subclass.

### Why can an abstract class have a constructor if you cannot create one?

A subclass object contains the parent's fields, and somebody has to set them. The parent's constructor does that. It runs first, through `super(...)`.

```java
abstract class Account {
    final String id;
    Account(String id) {
        if (id.isBlank()) throw new IllegalArgumentException("id is empty");
        this.id = id;
    }
}
class Savings extends Account { Savings(String id) { super(id); } }

System.out.println(new Savings("A-1").id); // A-1
try { new Savings(" "); } catch (IllegalArgumentException e) { System.out.println(e.getMessage()); } // id is empty
```

**Usual mistake:** calling a method from the constructor that a subclass overrides. It runs before the subclass has set its own fields.

### What do records, sealed classes and pattern matching give you?

- A **record** is a class for data. You get the constructor, accessors, `equals`, `hashCode` and `toString`.
- A **sealed** type lists every class that may implement it.
- **Pattern matching** tests the type and gives you a variable in one step.

Together, the compiler can check that you handled every case:

```java
sealed interface Payment permits Upi, Card {}
record Upi(String id) implements Payment {}
record Card(String last4) implements Payment {}

String show(Payment p) {
    return switch (p) {
        case Upi u -> "UPI " + u.id();
        case Card c -> "Card ending " + c.last4();
    };
}
System.out.println(show(new Upi("asha@bank"))); // UPI asha@bank
System.out.println(show(new Card("4242"))); // Card ending 4242
```

Records became final in Java 16 and sealed classes in Java 17. The `switch` over types needs Java 21. On 17, use `if (p instanceof Upi u)`.

### How does Java load a class, and what is parent delegation?

A class is loaded the first time it is needed. Three loaders form a chain: bootstrap for the core classes, platform, and application for your code.

Each loader asks its parent first, and loads the class itself only if the parent cannot. So nobody can replace `java.lang.String` with their own version.

```java
System.out.println(String.class.getClassLoader()); // null
System.out.println(ClassLoader.getSystemClassLoader().getParent() == ClassLoader.getPlatformClassLoader()); // true
```

`null` stands for the bootstrap loader, which is not written in Java.

After loading come linking, which checks the bytecode, and initialisation, which runs the `static` blocks.

**Worth knowing:** `ClassNotFoundException` comes from asking for a class by name. `NoClassDefFoundError` means it was there when you compiled and is missing now.

### What are the main memory areas of the JVM?

- **Heap:** all objects, shared by every thread. The garbage collector works here.
- **Stack:** one for each thread. It holds method calls and local variables.
- **Metaspace:** information about loaded classes.

An error tells you which one ran out: `OutOfMemoryError: Java heap space`, `StackOverflowError`, or `OutOfMemoryError: Metaspace`.

New objects start in the young part of the heap, where most die quickly and cleaning is cheap. The ones that survive move to the old part.

```bash
java -Xms1g -Xmx1g -XX:+HeapDumpOnOutOfMemoryError -Xlog:gc -jar app.jar
```

This fixes the heap at 1 GB, saves a heap dump when memory runs out, and logs each collection.

**Tuning order:** measure first, fix the code that creates too much, then change flags.

### What happens to null values in a stream?

A stream can carry `null`, and `map` may return it. The trouble starts when a later step uses it.

```java
List<String> names = Arrays.asList("Asha", null, "Ravi");
System.out.println(names.stream().filter(Objects::nonNull).map(String::length).toList()); // [4, 4]

try {
    names.stream().map(String::length).toList();
} catch (NullPointerException e) {
    System.out.println("NullPointerException"); // NullPointerException
}
```

- `findFirst()` throws if the item it finds is `null`.
- `Collectors.toMap` throws if a value is `null`.
- `Stream.ofNullable(x)` gives an empty stream for `null`.

Remove nulls at the start, in one place.
