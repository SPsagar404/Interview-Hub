# Java collections interview questions
topic: Java
kind: Questions
about: Lists, sets, maps and queues: which to choose and what goes wrong.
checked: The code was run on Java 21.

### What is the difference between ArrayList and LinkedList?

`ArrayList` keeps its items in an array. `LinkedList` keeps each item in a node that points to the next and the previous one.

- **Read by position:** fast in `ArrayList`, O(1). Slow in `LinkedList`, O(n).
- **Add at the end:** fast in both.
- **Add or remove at the start:** slow in `ArrayList`, fast in `LinkedList`.
- **Memory:** `LinkedList` uses much more for each item.

In practice, choose `ArrayList`. For a queue or a stack, choose `ArrayDeque`, which is usually faster than `LinkedList`.

```java
Deque<Integer> queue = new ArrayDeque<>(List.of(1, 2, 3));
queue.addLast(4);
System.out.println(queue.pollFirst()); // 1
System.out.println(queue); // [2, 3, 4]
```

**Usual mistake:** saying that `LinkedList` is faster for inserting in the middle. It has to walk there first, which is O(n).

### What is the difference between HashSet, LinkedHashSet and TreeSet?

All three keep unique items. They differ in order and speed.

- `HashSet`: no order you can rely on, O(1).
- `LinkedHashSet`: the order in which items were added, O(1).
- `TreeSet`: sorted order, O(log n).

```java
List<String> names = List.of("Ravi", "Asha", "Meena", "Asha");
System.out.println(new LinkedHashSet<>(names)); // [Ravi, Asha, Meena]
System.out.println(new TreeSet<>(names)); // [Asha, Meena, Ravi]
```

`HashSet` decides what is equal with `hashCode()` and `equals()`. `TreeSet` uses `compareTo()` or a comparator, so two items that compare as 0 count as one.

### Why do you get a ConcurrentModificationException, and how do you avoid it?

You changed a collection while looping over it. The iterator notices that the collection changed and stops. It happens with a single thread too.

```java
List<Integer> numbers = new ArrayList<>(List.of(1, 2, 3, 4));
try {
    for (Integer n : numbers) if (n == 2) numbers.remove(n);
} catch (ConcurrentModificationException e) {
    System.out.println("failed"); // failed
}

numbers.removeIf(n -> n % 2 == 0);
System.out.println(numbers); // [1, 3]
```

Use `removeIf`, or call `remove()` on the iterator itself. If several threads share the collection, use one made for it, such as `CopyOnWriteArrayList`.

### What is the difference between Comparable and Comparator?

`Comparable` is the natural order of a class. The class implements `compareTo` itself, so there is only one.

`Comparator` is a separate object that describes an order. You can have as many as you need.

```java
record Student(String name, int marks) {}
List<Student> students = new ArrayList<>(List.of(new Student("Ravi", 80), new Student("Asha", 90), new Student("Meena", 80)));

students.sort(Comparator.comparingInt(Student::marks).reversed().thenComparing(Student::name));
System.out.println(students.stream().map(Student::name).toList()); // [Asha, Meena, Ravi]
```

**Usual mistake:** writing `(a, b) -> a.marks() - b.marks()`. With very large or negative numbers the result overflows and the order is wrong. Use `Integer.compare`.

### What is the difference between List.of, Arrays.asList and Collections.unmodifiableList?

- `List.of(...)`: cannot be changed at all, and does not allow `null`.
- `Arrays.asList(...)`: fixed size. You can replace items, but not add or remove.
- `Collections.unmodifiableList(list)`: a read-only view. If the original changes, the view changes too.

```java
List<String> fixed = Arrays.asList("a", "b");
fixed.set(0, "z");
System.out.println(fixed); // [z, b]

List<String> source = new ArrayList<>(List.of("a"));
List<String> view = Collections.unmodifiableList(source);
source.add("b");
System.out.println(view); // [a, b]
```

For a normal list you can change, write `new ArrayList<>(List.of("a", "b"))`.

### How does a PriorityQueue work?

It always gives you the smallest item first. Inside is a binary heap, so adding and removing take O(log n), and looking at the first item takes O(1).

```java
PriorityQueue<Integer> smallest = new PriorityQueue<>();
Collections.addAll(smallest, 5, 1, 4);
System.out.println(smallest.poll() + " " + smallest.poll()); // 1 4

PriorityQueue<Integer> largest = new PriorityQueue<>(Comparator.reverseOrder());
Collections.addAll(largest, 5, 1, 4);
System.out.println(largest.peek()); // 5
```

**Usual mistake:** printing the queue or looping over it and expecting sorted order. Only `poll()` gives the items in order.

### Can a HashMap have null keys and values?

Yes: one `null` key and any number of `null` values. That makes `get()` unclear, because `null` can mean "not there" or "there, with no value".

```java
Map<String, Integer> marks = new HashMap<>();
marks.put("Asha", null);
System.out.println(marks.get("Asha") + " " + marks.get("Ravi")); // null null
System.out.println(marks.containsKey("Asha") + " " + marks.containsKey("Ravi")); // true false
```

- `TreeMap` with natural order: no `null` key, but `null` values are allowed.
- `Hashtable`, `ConcurrentHashMap` and `Map.of`: no `null` at all.

### How would you count how often each word appears?

`merge` puts 1 for a new word and adds 1 for a word it has seen.

```java
Map<String, Integer> counts = new TreeMap<>();
for (String word : "to be or not to be".split(" ")) counts.merge(word, 1, Integer::sum);
System.out.println(counts); // {be=2, not=1, or=1, to=2}
```

To group items instead of counting them, use `computeIfAbsent`:

```java
Map<Integer, List<String>> byLength = new TreeMap<>();
for (String word : List.of("tea", "milk", "egg")) byLength.computeIfAbsent(word.length(), k -> new ArrayList<>()).add(word);
System.out.println(byLength); // {3=[tea, egg], 4=[milk]}
```
