# Java exception handling interview questions
topic: Java
kind: Questions
about: Checked and unchecked exceptions, finally, and closing things properly.
checked: The code was run on Java 21.

### What is the difference between checked and unchecked exceptions?

- **Checked:** the compiler makes you catch it or declare it with `throws`. It stands for something outside your control, such as a missing file. Example: `IOException`.
- **Unchecked:** a subclass of `RuntimeException`. It usually means a bug in the code. Example: `NullPointerException`.

```java
int parse(String text) {
    try {
        return Integer.parseInt(text);
    } catch (NumberFormatException e) { // unchecked, so catching it is your choice
        return 0;
    }
}
System.out.println(parse("42") + " " + parse("x")); // 42 0
```

Many teams use only unchecked exceptions for their own errors, because checked ones fit badly with lambdas and spread through every method signature.

### What is the difference between Error and Exception?

Both extend `Throwable`.

- **Exception:** something the program may be able to handle.
- **Error:** something is badly wrong with the JVM or the setup, such as `OutOfMemoryError` or `StackOverflowError`. Normally you do not catch it.

```java
int depth(int n) { return depth(n + 1) + 1; }
try {
    depth(0);
} catch (StackOverflowError e) {
    Throwable problem = e;
    System.out.println(problem instanceof Exception); // false
}
```

**Usual mistake:** `catch (Throwable t)`. It also catches errors you cannot recover from.

### Does a finally block always run?

It runs after `try` and `catch`, even when they `return` or throw. It does not run if the program ends first, for example with `System.exit()` or a power cut.

What does this return?

```java
@SuppressWarnings("finally")
int value() {
    try {
        return 1;
    } finally {
        return 2;
    }
}
System.out.println(value()); // 2
```

A `return` in `finally` replaces the first one. It also throws away any exception, so never do this in real code.

### How does try with resources work?

Anything that implements `AutoCloseable` can go in the brackets. Java closes it for you when the block ends, with or without an error. Several resources are closed in reverse order.

```java
record Resource(String name) implements AutoCloseable {
    public void close() { System.out.println("close " + name); }
}
try (var a = new Resource("a"); var b = new Resource("b")) {
    System.out.println("work"); // work
}
// close b
// close a
```

If the block fails and closing fails too, you get the first error. The second is kept in `getSuppressed()`. With a hand-written `finally`, the second would hide the first.

### What is the difference between throw and throws?

- `throw` is a statement. It throws one exception now.
- `throws` is part of a method's signature. It warns callers what might come out.

```java
void withdraw(int balance, int amount) throws IOException {
    if (amount > balance) throw new IOException("Not enough money");
}
try {
    withdraw(100, 500);
} catch (IOException e) {
    System.out.println(e.getMessage()); // Not enough money
}
```

### How do you write your own exception, and when should you?

Write one when callers need to react to this problem in particular. Keep the original error as the cause, or the real reason is lost from the log.

```java
class PaymentFailedException extends RuntimeException {
    PaymentFailedException(String message, Throwable cause) { super(message, cause); }
}
try {
    try {
        Integer.parseInt("ten");
    } catch (NumberFormatException e) {
        throw new PaymentFailedException("Amount is not a number", e);
    }
} catch (PaymentFailedException e) {
    System.out.println(e.getMessage() + ": " + e.getCause().getClass().getSimpleName()); // Amount is not a number: NumberFormatException
}
```

If a built-in exception already says it, use that: `IllegalArgumentException` for bad input, `IllegalStateException` for a call at the wrong time.

### Can you catch several exceptions in one block?

Yes, with `|`. The types must not be related, because then one would already cover the other.

```java
String read(Object value) {
    try {
        return String.valueOf(Integer.parseInt((String) value));
    } catch (ClassCastException | NumberFormatException e) {
        return "not a number";
    }
}
System.out.println(read("7")); // 7
System.out.println(read(7.5)); // not a number
```

With separate blocks, put the most specific type first. If a general one comes first, the code does not compile.

### What are good habits for handling exceptions?

- Do not leave a `catch` block empty. At least log the error.
- Catch the narrowest type you can handle.
- Catch where you can do something about it. Otherwise let it pass.
- Log it or throw it again, not both. Doing both fills the log with copies.
- Do not use exceptions for normal decisions. They are slow, and hard to follow.
- Never show a stack trace to a user.
