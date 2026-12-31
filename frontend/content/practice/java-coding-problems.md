# Java coding problems: arrays, graphs and streams of data
topic: Java
kind: Programs
about: Harder problems, each with a full solution, its cost, and the idea behind it.
checked: The code was run on Java 21.

### Find the smallest missing positive number

With n numbers, the answer is between 1 and n + 1. So put each value v at position v - 1, then look for the first position that is wrong.

```java
int firstMissing(int[] a) {
    for (int i = 0; i < a.length; i++)
        while (a[i] > 0 && a[i] <= a.length && a[a[i] - 1] != a[i]) {
            int target = a[i] - 1, t = a[target];
            a[target] = a[i];
            a[i] = t;
        }
    for (int i = 0; i < a.length; i++) if (a[i] != i + 1) return i + 1;
    return a.length + 1;
}
System.out.println(firstMissing(new int[] { 3, 4, -1, 1 })); // 2
System.out.println(firstMissing(new int[] { 1, 2, 3 })); // 4
```

**Cost:** O(n) time, O(1) memory. The `while` looks slow, but each swap puts one number in its final place, so there are at most n swaps.

**Start with** the simple answer, a `HashSet` in O(n) memory, then offer this one.

### Find the smallest part of a string that contains all letters of another

Use a window. Move the right end until everything is covered, then move the left end as far as you can.

```java
String minWindow(String s, String t) {
    int[] need = new int[128];
    for (char c : t.toCharArray()) need[c]++;
    int missing = t.length(), start = 0, best = Integer.MAX_VALUE;
    for (int left = 0, right = 0; right < s.length(); right++) {
        if (need[s.charAt(right)]-- > 0) missing--;
        while (missing == 0) {
            if (right - left + 1 < best) { best = right - left + 1; start = left; }
            if (++need[s.charAt(left++)] > 0) missing++;
        }
    }
    return best == Integer.MAX_VALUE ? "" : s.substring(start, start + best);
}
System.out.println(minWindow("ADOBECODEBANC", "ABC")); // BANC
System.out.println(minWindow("a", "aa").isEmpty()); // true
```

**Cost:** O(n) time, because each end only moves forward.

**Notice** that `need` goes below zero for letters you have too many of. That is how duplicates are handled. The array of 128 assumes ASCII text.

### Put courses in an order that respects their prerequisites

This is a topological sort. Take a course with nothing left to wait for, then free the courses that waited for it.

```java
List<Integer> order(int courses, int[][] needs) {
    List<List<Integer>> next = new ArrayList<>();
    for (int i = 0; i < courses; i++) next.add(new ArrayList<>());
    int[] waiting = new int[courses];
    for (int[] n : needs) { next.get(n[1]).add(n[0]); waiting[n[0]]++; }
    Deque<Integer> ready = new ArrayDeque<>();
    for (int i = 0; i < courses; i++) if (waiting[i] == 0) ready.add(i);
    List<Integer> done = new ArrayList<>();
    while (!ready.isEmpty()) {
        int c = ready.poll();
        done.add(c);
        for (int n : next.get(c)) if (--waiting[n] == 0) ready.add(n);
    }
    return done.size() == courses ? done : List.of();
}
System.out.println(order(4, new int[][] { { 1, 0 }, { 2, 0 }, { 3, 1 }, { 3, 2 } })); // [0, 1, 2, 3]
System.out.println(order(2, new int[][] { { 0, 1 }, { 1, 0 } })); // []
```

**Cost:** O(courses + prerequisites).

**The part to say aloud:** if some courses never become ready, there is a cycle and no answer.

### Find the k most frequent items

Count, then keep only the best k in a small heap. The weakest of them is on top, ready to be thrown out.

```java
List<String> topK(List<String> words, int k) {
    Map<String, Integer> counts = new HashMap<>();
    for (String w : words) counts.merge(w, 1, Integer::sum);
    Comparator<String> weakest = Comparator.<String>comparingInt(counts::get).thenComparing(Comparator.reverseOrder());
    PriorityQueue<String> heap = new PriorityQueue<>(weakest);
    for (String w : counts.keySet()) {
        heap.add(w);
        if (heap.size() > k) heap.poll();
    }
    List<String> result = new ArrayList<>();
    while (!heap.isEmpty()) result.add(0, heap.poll());
    return result;
}
System.out.println(topK(List.of("tea", "milk", "tea", "egg", "milk", "tea"), 2)); // [tea, milk]
```

**Cost:** O(n + m log k), where m is the number of different words. Sorting everything is O(m log m).

**Follow-up to expect:** what if the words never stop coming? Then you need counts for a time window, or an approximate method such as a count-min sketch.

### Merge two sorted lists of transactions

Compare the first item of each list and take the earlier one.

```java
record Tx(String id, int time) {}
List<Tx> merge(List<Tx> a, List<Tx> b) {
    List<Tx> out = new ArrayList<>(a.size() + b.size());
    int i = 0, j = 0;
    while (i < a.size() && j < b.size()) out.add(a.get(i).time() <= b.get(j).time() ? a.get(i++) : b.get(j++));
    out.addAll(a.subList(i, a.size()));
    out.addAll(b.subList(j, b.size()));
    return out;
}
var merged = merge(List.of(new Tx("a1", 1), new Tx("a2", 5)), List.of(new Tx("b1", 1), new Tx("b2", 3)));
System.out.println(merged.stream().map(Tx::id).toList()); // [a1, b1, b2, a2]
```

**Cost:** O(n + m).

**Equal times:** `<=` always takes from the first list, so the result is predictable. If the order must be the same everywhere, compare the id as well.

### Find all groups of three numbers that add up to zero

Sort. Fix one number, then move two pointers towards each other through the rest.

```java
List<List<Integer>> threeSum(int[] a) {
    Arrays.sort(a);
    List<List<Integer>> out = new ArrayList<>();
    for (int i = 0; i < a.length - 2 && a[i] <= 0; i++) {
        if (i > 0 && a[i] == a[i - 1]) continue;
        for (int l = i + 1, r = a.length - 1; l < r; ) {
            int sum = a[i] + a[l] + a[r];
            if (sum < 0) l++;
            else if (sum > 0) r--;
            else {
                out.add(List.of(a[i], a[l++], a[r--]));
                while (l < r && a[l] == a[l - 1]) l++;
            }
        }
    }
    return out;
}
System.out.println(threeSum(new int[] { -1, 0, 1, 2, -1, -4 })); // [[-1, -1, 2], [-1, 0, 1]]
```

**Cost:** O(n²) time.

**Where people slip:** duplicates. Skip equal values in both places, as above, or collect the groups in a set.

### Remove even numbers from a list safely

Removing by index in a forward loop skips an item, because everything after it moves one place left.

```java
List<Integer> wrong = new ArrayList<>(List.of(2, 2, 3));
for (int i = 0; i < wrong.size(); i++) if (wrong.get(i) % 2 == 0) wrong.remove(i);
System.out.println(wrong); // [2, 3]

List<Integer> right = new ArrayList<>(List.of(2, 2, 3));
right.removeIf(n -> n % 2 == 0);
System.out.println(right); // [3]
```

**Cost:** `removeIf` is O(n). Removing one at a time from an `ArrayList` is O(n²).

If you cannot use `removeIf`, use the iterator's own `remove()`, or loop from the end.

### Find the values that appear more than once

`add` on a set returns `false` when the value is already there.

```java
Set<Integer> duplicates(int[] a) {
    Set<Integer> seen = new HashSet<>(), twice = new TreeSet<>();
    for (int n : a) if (!seen.add(n)) twice.add(n);
    return twice;
}
System.out.println(duplicates(new int[] { 5, 3, 5, 9, 3, 5 })); // [3, 5]
```

**Cost:** about O(n) time, and O(n) memory.

**If the data does not fit in memory,** split it into files by `hash(value) % 100`. Equal values always land in the same file, so each file can be checked alone. Sorting on disk works too, because equal values end up next to each other.
