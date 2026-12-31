# Java comparisons side by side
topic: Java
kind: Comparisons
about: Pairs that interviewers like to ask about, each in one small table.
checked: The code was run on Java 21.

### HashMap and Hashtable

| | HashMap | Hashtable |
| Safe to share between threads | No | Yes, with one lock for everything |
| `null` | One key, any values | Not allowed |
| Speed on one thread | Faster | Slower |
| Use it today? | Yes | No. Use `ConcurrentHashMap` |

### String, StringBuilder and StringBuffer

| | String | StringBuilder | StringBuffer |
| Can change | No | Yes | Yes |
| Safe to share between threads | Yes | No | Yes |
| Use it for | Most text | Building text in a loop | Almost never |

### Array and ArrayList

| | Array | ArrayList |
| Size | Fixed | Grows |
| Holds `int` directly | Yes | No, it holds `Integer` |
| Length | `length` | `size()` |
| Type checked | When it runs | When it compiles |

### Iterator and ListIterator

| | Iterator | ListIterator |
| Works on | Any collection | Lists only |
| Direction | Forward | Both ways |
| Can do | Remove | Remove, add and replace |

```java
List<String> names = new ArrayList<>(List.of("Asha", "Ravi"));
ListIterator<String> it = names.listIterator();
while (it.hasNext()) it.set(it.next().toUpperCase());
it.add("LI");
System.out.println(names); // [ASHA, RAVI, LI]
System.out.println(it.previous() + " " + it.previous()); // LI RAVI
```

### Interface and abstract class

| | Interface | Abstract class |
| How many can a class use | Many | One |
| Fields | Constants only | Any |
| Constructor | No | Yes |
| Methods with code | `default`, `static`, `private` | Any |

### Process and thread

| | Process | Thread |
| Memory | Its own | Shared inside the process |
| Cost to start | High | Low |
| If it crashes | Others carry on | An uncaught exception ends only that thread, but a JVM crash ends all of them |

### submit() and execute()

| | submit() | execute() |
| Returns | A `Future` | Nothing |
| Takes | `Runnable` or `Callable` | `Runnable` |
| If the task fails | The error waits in the `Future` | The thread's error handler gets it |

### Fail-fast and weakly consistent iterators

| | Fail-fast | Weakly consistent |
| Example | `ArrayList`, `HashMap` | `ConcurrentHashMap` |
| If the collection changes | Throws an exception, in most cases | Carries on |
| Shows new items | No | Perhaps |
