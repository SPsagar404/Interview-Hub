# Java programs asked in interviews
topic: Java
kind: Programs
about: Short programs, each with a solution, its cost, and what to say about it.
checked: The code was run on Java 21.

### Reverse a string without using reverse()

Swap the ends and move towards the middle.

```java
String reverse(String s) {
    char[] c = s.toCharArray();
    for (int i = 0, j = c.length - 1; i < j; i++, j--) { char t = c[i]; c[i] = c[j]; c[j] = t; }
    return new String(c);
}
System.out.println(reverse("hello")); // olleh
```

**Cost:** O(n) time and O(n) memory, because a string cannot be changed in place.

**Say this too:** it breaks emoji, which use two `char` values. `StringBuilder.reverse()` handles those pairs.

### Check whether a string is a palindrome

Compare from both ends and skip anything that is not a letter or a digit.

```java
boolean isPalindrome(String s) {
    int i = 0, j = s.length() - 1;
    while (i < j) {
        if (!Character.isLetterOrDigit(s.charAt(i))) i++;
        else if (!Character.isLetterOrDigit(s.charAt(j))) j--;
        else if (Character.toLowerCase(s.charAt(i++)) != Character.toLowerCase(s.charAt(j--))) return false;
    }
    return true;
}
System.out.println(isPalindrome("Was it a car, or a cat I saw?")); // true
System.out.println(isPalindrome("Java")); // false
```

**Cost:** O(n) time, O(1) memory.

**Ask first:** do spaces, capitals and punctuation count?

### Find the first character that does not repeat

Count every character, then walk through the string again and take the first with a count of 1.

```java
Character firstUnique(String s) {
    Map<Character, Integer> counts = new HashMap<>();
    for (char c : s.toCharArray()) counts.merge(c, 1, Integer::sum);
    for (char c : s.toCharArray()) if (counts.get(c) == 1) return c;
    return null;
}
System.out.println(firstUnique("swiss")); // w
System.out.println(firstUnique("aabb")); // null
```

**Cost:** O(n) time. Memory depends on how many different characters there are.

### Find two numbers that add up to a target

For each number, ask whether the one it needs has already been seen.

```java
int[] twoSum(int[] numbers, int target) {
    Map<Integer, Integer> seen = new HashMap<>();
    for (int i = 0; i < numbers.length; i++) {
        Integer other = seen.get(target - numbers[i]);
        if (other != null) return new int[] { other, i };
        seen.put(numbers[i], i);
    }
    return new int[0];
}
System.out.println(Arrays.toString(twoSum(new int[] { 4, 9, 2, 7 }, 11))); // [1, 2]
```

**Cost:** O(n) time and O(n) memory. Checking every pair would take O(n²).

**Why look before you store?** So that a number is never paired with itself.

### Find the missing number from 1 to n

Work out what the sum should be and take away the real sum.

```java
int missing(int[] numbers) {
    long n = numbers.length + 1, sum = n * (n + 1) / 2;
    for (int x : numbers) sum -= x;
    return (int) sum;
}
System.out.println(missing(new int[] { 1, 2, 4, 5 })); // 3
```

**Cost:** O(n) time, O(1) memory.

**Notice** the `long`. With `int`, the sum overflows once n is about 65,000.

### Find the second largest number in an array

One pass, keeping the two largest different values.

```java
Integer secondLargest(int[] numbers) {
    Integer first = null, second = null;
    for (int n : numbers) {
        if (first == null || n > first) { second = first; first = n; }
        else if (n < first && (second == null || n > second)) second = n;
    }
    return second;
}
System.out.println(secondLargest(new int[] { 5, 9, 9, 7 })); // 7
System.out.println(secondLargest(new int[] { 3, 3 })); // null
```

**Cost:** O(n) time, O(1) memory. Sorting first would take O(n log n).

**Usual mistake:** starting both values at 0, which fails when all the numbers are negative.

### Check whether brackets are balanced

Push the closing bracket you expect. Each closing bracket must match the last one pushed.

```java
boolean balanced(String s) {
    Deque<Character> expected = new ArrayDeque<>();
    for (char c : s.toCharArray()) {
        if (c == '(') expected.push(')');
        else if (c == '[') expected.push(']');
        else if (c == '{') expected.push('}');
        else if (")]}".indexOf(c) >= 0 && (expected.isEmpty() || expected.pop() != c)) return false;
    }
    return expected.isEmpty();
}
System.out.println(balanced("{[()]}") + " " + balanced("(]") + " " + balanced("((")); // true false false
```

**Cost:** O(n) time and O(n) memory.

**Usual mistake:** forgetting the last check, so `((` passes.

### Reverse a linked list

Walk along the list and turn each arrow around. Three variables are enough.

```java
class Node { int value; Node next; Node(int value, Node next) { this.value = value; this.next = next; } }
Node reverse(Node head) {
    Node previous = null;
    while (head != null) {
        Node next = head.next;
        head.next = previous;
        previous = head;
        head = next;
    }
    return previous;
}
StringBuilder out = new StringBuilder();
for (Node n = reverse(new Node(1, new Node(2, new Node(3, null)))); n != null; n = n.next) out.append(n.value);
System.out.println(out); // 321
```

**Cost:** O(n) time, O(1) memory. The version with recursion uses O(n) memory for the call stack.

### Write a binary search

Look at the middle and drop the half that cannot hold the value. The array must be sorted.

```java
int search(int[] sorted, int target) {
    int low = 0, high = sorted.length - 1;
    while (low <= high) {
        int mid = low + (high - low) / 2;
        if (sorted[mid] == target) return mid;
        if (sorted[mid] < target) low = mid + 1; else high = mid - 1;
    }
    return -1;
}
System.out.println(search(new int[] { 1, 3, 5, 8, 13 }, 8)); // 3
System.out.println(search(new int[] { 1, 3 }, 2)); // -1
```

**Cost:** O(log n) time, O(1) memory.

**Notice** `low + (high - low) / 2`. Writing `(low + high) / 2` can overflow on a very large array.

### Write a thread-safe singleton

Let the class loader do the work. The inner class is loaded the first time it is used, and Java loads a class only once.

```java
class Settings {
    private Settings() {}
    private static class Holder { static final Settings INSTANCE = new Settings(); }
    static Settings get() { return Holder.INSTANCE; }
}
System.out.println(Settings.get() == Settings.get()); // true
```

An `enum` with one value is even shorter, and stays single when it is serialised.

**Say this too:** singletons hide what a class depends on and make tests harder. In a Spring application, let the container create one object and pass it in.

### Check whether two strings are anagrams

They are anagrams if they contain the same letters the same number of times. Count up for one and down for the other. Everything must end at zero.

```java
boolean anagrams(String a, String b) {
    if (a.length() != b.length()) return false;
    Map<Character, Integer> count = new HashMap<>();
    for (int i = 0; i < a.length(); i++) {
        count.merge(a.charAt(i), 1, Integer::sum);
        count.merge(b.charAt(i), -1, Integer::sum);
    }
    return count.values().stream().allMatch(n -> n == 0);
}
System.out.println(anagrams("listen", "silent")); // true
System.out.println(anagrams("aab", "abb")); // false
```

**Cost:** O(n) time. Sorting both strings and comparing also works, in O(n log n), and is shorter to write.

**Ask first:** do capital letters and spaces count? If not, clean both strings at the start.

**Usual mistake:** comparing sets of letters. `aab` and `abb` have the same set.
