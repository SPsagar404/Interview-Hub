# Java quiz: what does it print?
topic: Java
kind: Quizzes
about: Ten short questions on the traps people fall into. Nothing is scored or saved.
checked: The code was run on Java 21.

### What does this print?

```java
System.out.println(1 + 2 + "3" + 4 + 5);
```

( ) 12345
(x) 3345
( ) 339

Java works from left to right. `1 + 2` is 3. After the text `"3"`, everything else is joined as text.

### What does this print?

```java
Integer a = 1000, b = 1000;
System.out.println(a == b);
```

( ) true
(x) false
( ) It does not compile

`==` compares the two objects, not the numbers. Java reuses `Integer` objects only from -128 to 127 by default. Use `equals`.

### What does this print?

```java
String s = "java";
s.toUpperCase();
System.out.println(s);
```

(x) java
( ) JAVA
( ) Java

A string never changes. `toUpperCase()` returns a new one, and this code throws it away.

### What does this print?

```java
List<Integer> list = new ArrayList<>(List.of(10, 20, 30));
list.remove(1);
System.out.println(list);
```

( ) [20, 30]
( ) [10, 20, 30]
(x) [10, 30]

There are two `remove` methods. With an `int`, it removes by position. To remove by value, write `list.remove(Integer.valueOf(10))`.

### What does this print?

```java
System.out.println(0.1 + 0.2 == 0.3);
```

( ) true
(x) false

A `double` cannot hold 0.1 exactly. For money, use `BigDecimal` or whole paise.

### What does this print?

```java
int x = 5;
x = x++ + ++x;
System.out.println(x);
```

( ) 10
( ) 11
(x) 12

`x++` gives 5 and makes x 6. `++x` makes it 7 and gives 7. The sum is 12. Never write code like this.

### What does this print?

```java
char c = 'a';
c += 1;
System.out.println(c);
```

(x) b
( ) 98
( ) It does not compile

`c += 1` turns the result back into a `char`. Writing `c = c + 1` would not compile, because `c + 1` is an `int`.

### What does this print?

```java
System.out.println(Math.min(Double.MIN_VALUE, 0.0));
```

( ) A very large negative number
(x) 0.0
( ) 4.9E-324

`Double.MIN_VALUE` is the smallest number above zero, not the most negative one. For that, use `-Double.MAX_VALUE`.

### What does this print?

```java
System.out.println(Integer.MAX_VALUE + 1 < 0);
```

(x) true
( ) false
( ) It throws an exception

An `int` that grows too large wraps around to the most negative number, without any warning. `Math.addExact` throws an exception instead.

### What does this print?

```java
Set<StringBuilder> set = new HashSet<>();
set.add(new StringBuilder("a"));
set.add(new StringBuilder("a"));
System.out.println(set.size());
```

( ) 1
(x) 2

`StringBuilder` does not define `equals`, so two of them are equal only if they are the same object.
