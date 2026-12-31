# Java collections cheat sheet
topic: Java
kind: Cheat sheets
about: Which collection to choose, what it costs, and the calls you will type most.
checked: The code was run on Java 21.

### Which one should I choose?

| You need | Choose |
| A list | `ArrayList` |
| A queue or a stack | `ArrayDeque` |
| Unique items | `HashSet` |
| Unique items in the order added | `LinkedHashSet` |
| Unique items, sorted | `TreeSet` |
| Look up by key | `HashMap` |
| Look up by key, sorted | `TreeMap` |
| The smallest item first | `PriorityQueue` |
| A map shared by threads | `ConcurrentHashMap` |
| A queue between threads | `ArrayBlockingQueue` |

```java
Collection<String> list = new ArrayList<>(List.of("b", "a", "b"));
System.out.println(list); // [b, a, b]
System.out.println(new LinkedHashSet<>(list)); // [b, a]
System.out.println(new TreeSet<>(list)); // [a, b]
System.out.println(new ArrayDeque<>(list).peekLast()); // b
```

### What does each call cost?

| | Add | Look up | Remove |
| `ArrayList` | O(1) at the end | O(1) by position, O(n) by value | O(n) |
| `ArrayDeque` | O(1) at both ends | O(1) at both ends | O(1) at both ends |
| `HashSet`, `HashMap` | O(1) | O(1) | O(1) |
| `TreeSet`, `TreeMap` | O(log n) | O(log n) | O(log n) |
| `PriorityQueue` | O(log n) | O(1) for the first | O(log n) for the first |

These are the usual costs. An `ArrayList` sometimes has to copy itself when it grows, and hash collections get slower when many keys collide.

### Lists

```java
List<Integer> list = new ArrayList<>(List.of(3, 1, 2));
list.sort(null);
System.out.println(list); // [1, 2, 3]
list.removeIf(n -> n == 2);
System.out.println(list + " " + list.contains(3)); // [1, 3] true
System.out.println(Collections.max(list)); // 3
```

### Maps

```java
Map<String, Integer> stock = new TreeMap<>(Map.of("pen", 2));
stock.merge("pen", 5, Integer::sum);
stock.putIfAbsent("book", 1);
System.out.println(stock); // {book=1, pen=7}
System.out.println(stock.getOrDefault("bag", 0)); // 0
for (var e : stock.entrySet()) System.out.println(e.getKey() + ":" + e.getValue());
// book:1
// pen:7
```

### Queues and stacks

```java
Deque<String> d = new ArrayDeque<>();
d.push("a");
d.push("b");
System.out.println(d.pop()); // b
d.addLast("c");
System.out.println(d.pollFirst() + d.pollFirst() + d.pollFirst()); // acnull
```

`pollFirst()` gives `null` when the queue is empty. `removeFirst()` and `pop()` throw an exception.

### Turn one into another

```java
List<Integer> numbers = List.of(2, 1, 2);
System.out.println(new TreeSet<>(numbers)); // [1, 2]
int[] array = numbers.stream().mapToInt(Integer::intValue).toArray();
System.out.println(array.length); // 3
System.out.println(Arrays.stream(array).boxed().toList()); // [2, 1, 2]
```
