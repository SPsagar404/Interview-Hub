# Java OOP interview questions
topic: Java
kind: Questions
about: Classes, inheritance, interfaces and the keywords interviewers ask about first.
checked: The code was run on Java 21.

### What are the four main ideas of object-oriented programming?

- **Encapsulation:** keep data private and let methods control how it changes.
- **Abstraction:** show what an object does and hide how it does it.
- **Inheritance:** a class takes over the fields and methods of another class.
- **Polymorphism:** the same call does different things for different objects.

```java
interface Shape { double area(); }
record Square(double side) implements Shape { public double area() { return side * side; } }
record Rectangle(double w, double h) implements Shape { public double area() { return w * h; } }

double total = 0;
for (Shape s : List.of(new Square(2), new Rectangle(2, 3))) total += s.area();
System.out.println(total); // 10.0
```

The loop does not know which shape it has. That is abstraction and polymorphism working together.

### What is the difference between overloading and overriding?

**Overloading** is several methods with the same name and different parameters. The compiler picks one, using the declared types of the arguments.

**Overriding** is a subclass replacing a method it inherited, with the same parameters. Java picks one while the program runs, using the real object.

```java
class Animal { String sound() { return "..."; } }
class Dog extends Animal { @Override String sound() { return "Woof"; } }
String describe(Animal a) { return "animal"; }
String describe(Dog d) { return "dog"; }

Animal pet = new Dog();
System.out.println(pet.sound()); // Woof
System.out.println(describe(pet)); // animal
```

The second line surprises people. The variable is declared as `Animal`, so the compiler chose that overload.

**Tip:** always write `@Override`. If you misspell the name, the compiler tells you.

### When would you use an abstract class, and when an interface?

Use an **interface** to say what a class can do. A class can implement many of them.

Use an **abstract class** when related classes share fields or a common constructor. A class can extend only one.

```java
interface Payable { int amount(); default String label() { return "Rs " + amount(); } }
abstract class Employee implements Payable {
    protected final int base;
    Employee(int base) { this.base = base; }
}
class Manager extends Employee {
    Manager(int base) { super(base); }
    public int amount() { return base + 500; }
}

System.out.println(new Manager(1000).label()); // Rs 1500
```

Since Java 8, interfaces can have `default` and `static` methods with code. They still cannot hold fields that change.

**Rule of thumb:** start with an interface. Move to an abstract class when you find yourself repeating the same fields.

### Is Java pass by value or pass by reference?

Always pass by value. For an object, the value that is copied is the reference. So a method can change the object, but it cannot make your variable point to a different one.

```java
void change(StringBuilder text) {
    text.append(" world");           // changes the shared object
    text = new StringBuilder("new"); // changes only the local copy
}

StringBuilder s = new StringBuilder("hello");
change(s);
System.out.println(s); // hello world
```

### What do final, finally and finalize mean?

They only sound alike.

- **final:** a variable that is set once, a method that cannot be overridden, or a class that cannot be extended.
- **finally:** a block that runs after `try`, whether or not there was an error.
- **finalize():** an old method that the garbage collector might call. It is deprecated, because nobody can say when it runs. Use `try` with resources instead.

A `final` variable can still point to an object that changes:

```java
final List<String> names = new ArrayList<>();
names.add("Asha"); // allowed: the list changes, the variable does not
System.out.println(names); // [Asha]
```

### What does the static keyword do?

A `static` member belongs to the class, not to an object. There is one copy, shared by all objects.

```java
class Ticket {
    static int sold = 0;
    final int number;
    Ticket() { number = ++sold; }
}

new Ticket();
Ticket second = new Ticket();
System.out.println(second.number + " of " + Ticket.sold); // 2 of 2
```

A static method has no `this`, so it cannot use the fields of an object directly.

**Can you override a static method?** No. A subclass can declare one with the same name, but that only hides the first. The declared type decides which one is called.

### How do you make a class immutable?

- Make the class `final`, so that a subclass cannot change its behaviour.
- Make every field `private final`.
- Do not write setters.
- Copy lists and other changeable objects on the way in and on the way out.

```java
final class Order {
    private final List<String> items;
    Order(List<String> items) { this.items = List.copyOf(items); }
    List<String> items() { return items; }
}

List<String> cart = new ArrayList<>(List.of("pen"));
Order order = new Order(cart);
cart.add("book");
System.out.println(order.items()); // [pen]
```

`List.copyOf` makes a copy that cannot be changed, so it is safe to return.

A `record` does most of this for you, but it does not copy lists. You still do that in its constructor.

### Why is composition often better than inheritance?

Inheritance ties a class to the inner workings of its parent. When the parent changes, the child can break.

This well-known example counts twice, because `HashSet.addAll` calls `add` for each item:

```java
class CountingSet extends HashSet<String> {
    int added = 0;
    @Override public boolean add(String s) { added++; return super.add(s); }
    @Override public boolean addAll(Collection<? extends String> c) { added += c.size(); return super.addAll(c); }
}

CountingSet set = new CountingSet();
set.addAll(List.of("a", "b"));
System.out.println(set.added); // 4
```

With composition, the class holds a set in a private field and passes calls on to it. It then depends only on what the set promises to do.

**Test to use:** inherit only when "is a" is really true. A car has an engine. It is not an engine.
