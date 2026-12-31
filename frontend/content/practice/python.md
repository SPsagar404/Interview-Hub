# Python interview questions
topic: Python
kind: Questions
about: Default arguments, the GIL, generators, decorators, copies and collections.
checked: The code was run on Python 3.12.

### What goes wrong when a function has a list as its default argument?

Default values are created once, when Python runs the `def` line, not on each call. So every call that uses the default shares the same list, and changes stay from one call to the next.

```python
def add_bad(item, items=[]):
    items.append(item)
    return items

print(add_bad("a"))  # ['a']
print(add_bad("b"))  # ['a', 'b'], not ['b']


def add_good(item, items=None):
    if items is None:
        items = []
    items.append(item)
    return items

print(add_good("a"))  # ['a']
print(add_good("b"))  # ['b']
```

The same happens with dictionaries, sets and calls such as `datetime.now()`, which would be fixed at the time the module was loaded.

**Usual mistake:** writing `items = items or []`. It looks the same, but it also replaces an empty list that the caller passed on purpose, so the caller never sees the change. Compare with `None`.

### What is the GIL, and how does it affect threads, processes and asyncio?

The global interpreter lock lets only one thread run Python code at a time in standard CPython. Threads still take turns, and a thread releases the lock while it waits for the network, a disk or a timer.

So choose by what your program waits for:

- **Waiting for input or output:** threads or `asyncio`. The lock is free during the wait.
- **Working the CPU in Python code:** processes. Each one has its own interpreter and its own lock.
- **NumPy and similar:** many operations release the lock inside C code, so threads can help.

```python
import time
from concurrent.futures import ThreadPoolExecutor


def wait(n):
    time.sleep(0.2)  # stands in for a network call
    return n


start = time.perf_counter()
with ThreadPoolExecutor(max_workers=5) as pool:
    results = list(pool.map(wait, range(5)))
elapsed = time.perf_counter() - start

print(results)        # [0, 1, 2, 3, 4]
print(elapsed < 0.6)  # True: about 0.2 seconds, not 1 second
```

**Usual mistake:** believing the GIL makes your code thread-safe. `count += 1` is several steps, and another thread can run between them. Shared data still needs a lock.

**Worth adding:** Python 3.13 added a separate build that can run without the GIL. It is not the default.

### How would you process a log file that is larger than memory?

Read it one line at a time. A file object is already an iterator, so a `for` loop holds one line in memory. Put each step in a generator, and the steps form a pipeline that still handles one line at a time.

```python
import io
from collections import Counter


def parse(lines):
    for line in lines:
        parts = line.split()
        if len(parts) == 2:  # skip damaged lines
            yield parts[0], int(parts[1])


def errors(rows):
    return (path for path, status in rows if status >= 500)


# io.StringIO stands in for: open("access.log", encoding="utf-8")
log = io.StringIO("/pay 200\n/pay 500\nbroken\n/home 503\n/pay 502\n")
counts = Counter(errors(parse(log)))
print(counts.most_common(1))  # [('/pay', 2)]
```

Nothing runs until `Counter` asks for the first item. Memory use depends on the number of different paths, not on the size of the file.

- `yield` pauses the function and keeps its variables until the next item is wanted.
- A generator can be used only once. Loop over it again and you get nothing.

**Usual mistake:** calling `readlines()` or wrapping a step in `list()`, which loads everything and removes the benefit.

### Write a decorator that retries a function when it fails.

A decorator takes a function and returns a new one. This one also takes settings, so it needs three layers: settings, function, then call.

```python
import functools
import time


def retry(times=3, delay=0.01, on=(ConnectionError,)):
    def decorate(func):
        @functools.wraps(func)  # keeps the name and docstring
        def wrapper(*args, **kwargs):
            for attempt in range(1, times + 1):
                try:
                    return func(*args, **kwargs)
                except on:
                    if attempt == times:
                        raise  # out of attempts: let the caller see it
                    time.sleep(delay * 2 ** (attempt - 1))
        return wrapper
    return decorate


calls = 0


@retry(times=3)
def fetch():
    global calls
    calls += 1
    if calls < 3:
        raise ConnectionError("not yet")
    return "ok"


print(fetch(), calls, fetch.__name__)  # ok 3 fetch
```

Points that interviewers check:

- It catches named errors only. Retrying a `TypeError` just hides a bug.
- The last failure is raised, not swallowed.
- The wait doubles each time, so a struggling service gets room to recover. In production, add some randomness so that clients do not all retry together.

**Worth asking:** is the call safe to repeat? Retrying a payment can charge someone twice unless the request carries an idempotency key.

### What is the difference between ==, is, a shallow copy and a deep copy?

`==` asks whether two values are equal. `is` asks whether they are the same object. Use `is` for `None`, and `==` for almost everything else.

Copies differ in how far down they go:

- `b = a` copies nothing. Both names point to one object.
- A shallow copy (`a.copy()`, `a[:]`, `list(a)`) makes a new outer list that holds the same inner objects.
- A deep copy makes new objects all the way down.

```python
import copy

a = [[1, 2], [3]]
shallow = a.copy()
deep = copy.deepcopy(a)

print(a == shallow, a is shallow)  # True False

a[0].append(99)
print(shallow[0])  # [1, 2, 99]: the inner list is shared
print(deep[0])     # [1, 2]: the inner list is separate

a.append([4])
print(len(shallow))  # 2: the outer list is separate
```

**Usual mistake:** `grid = [[0] * 3] * 3`. It makes three references to one row, so changing one cell changes three. Write `[[0] * 3 for _ in range(3)]`.

**Worth adding:** `is` sometimes appears to work for small numbers and short strings, because Python reuses those objects. Never depend on it.

### Group a list of words so that anagrams are together.

Two words are anagrams when they contain the same letters the same number of times. So give each word a key that ignores order, and collect words by that key. Sorted letters are the simplest key.

```python
from collections import defaultdict


def group_anagrams(words):
    groups = defaultdict(list)
    for word in words:
        groups["".join(sorted(word))].append(word)
    return list(groups.values())


print(group_anagrams(["eat", "tea", "tan", "ate", "nat", "bat"]))
# [['eat', 'tea', 'ate'], ['tan', 'nat'], ['bat']]
```

For n words of length k, this takes O(n · k log k) time and O(n · k) memory.

If the words are long and use only a to z, count letters instead. The key is then built in O(k):

```python
def key(word):
    counts = [0] * 26
    for letter in word:
        counts[ord(letter) - ord("a")] += 1
    return tuple(counts)  # a list cannot be a dictionary key

print(key("tea") == key("eat"))  # True
```

**Ask first:** do capitals and spaces matter? May the output be in any order? For real text you would also normalise Unicode before comparing.

### What does a with statement do, and how would you write your own context manager?

`with` runs setup code, then your block, then cleanup code. The cleanup runs even when the block raises an error or returns early. It replaces a `try` and `finally` that people forget to write.

An object works with `with` if it has `__enter__` and `__exit__`. The short way is a generator with `contextmanager`:

```python
from contextlib import contextmanager


@contextmanager
def transaction(log):
    log.append("begin")
    try:
        yield log
    except Exception:
        log.append("rollback")
        raise  # do not hide the error
    else:
        log.append("commit")


log = []
with transaction(log):
    log.append("work")

try:
    with transaction(log):
        raise ValueError("bad amount")
except ValueError:
    pass

print(log)  # ['begin', 'work', 'commit', 'begin', 'rollback']
```

Everything before `yield` is setup. The value you yield becomes the name after `as`.

**Usual mistake:** leaving out `try` around the `yield`. If the block raises an error, it appears at that line, so any cleanup below it is skipped.

**Worth adding:** in a class, returning `True` from `__exit__` silences the error. Do that only on purpose.

### When would you choose a list, a tuple, a set or a dictionary?

Choose by what you do most often with the data.

- **List:** an ordered collection that changes. Reading by position is O(1). Checking whether it contains something is O(n).
- **Tuple:** a fixed record, such as a coordinate. It cannot change, so it can be a dictionary key if its items can.
- **Set:** unique items and quick checks. `x in s` is O(1) on average.
- **Dictionary:** looking a value up by its key, O(1) on average. It keeps the order in which keys were added.

The most common speed-up in Python code is changing a list to a set before checking it many times:

```python
orders = [5, 3, 9, 3, 7]
paid = [3, 7]

paid_ids = set(paid)  # build it once
unpaid = [o for o in orders if o not in paid_ids]
print(unpaid)  # [5, 9]

print(list(dict.fromkeys(orders)))  # [5, 3, 9, 7]: unique, order kept
print({(12.9, 77.6): "Bengaluru"}[(12.9, 77.6)])  # Bengaluru
```

With n orders and m payments, the list version does O(n · m) work, and the set version does O(n + m).

**Usual mistake:** calling `pop(0)` on a list to make a queue. It moves every other item each time. Use `collections.deque`, where `popleft()` is O(1).

### A Python service works in development but sometimes fails under load. Where do you look?

"Only with many users" points to something shared. In development one request runs at a time, so sharing does no harm.

**Look here first**

- **Global variables.** One request changes what another is using.
- **The connection pool.** With 5 connections and 50 requests, most wait and some time out.
- **Blocking calls in async code.** `requests` or `time.sleep` inside `async def` stops every request on that worker.
- **Different settings.** Production runs several processes, so data kept in memory differs between them.

The first one, made visible. Both threads save a user and then read it back:

```python
import threading
from contextvars import ContextVar

shared = {"user": None}
own = ContextVar("user")
seen_shared, seen_own = [], []
both_ready = threading.Barrier(2)

def handle(name):
    shared["user"] = name
    own.set(name)
    both_ready.wait()  # both requests are now in the middle of their work
    seen_shared.append(shared["user"])
    seen_own.append(own.get())

threads = [threading.Thread(target=handle, args=(n,)) for n in ("asha", "ravi")]
for t in threads: t.start()
for t in threads: t.join()
print(len(set(seen_shared)))  # 1
print(sorted(seen_own))  # ['asha', 'ravi']
```

With the shared variable, one person sees the other's data. A `ContextVar` keeps one value for each thread or async task. Passing the value as an argument is even simpler.

**How I would investigate**

- Read the errors together with their times. Do they come when traffic is high?
- Add a request id to every log line.
- Repeat it with a load test in a test environment.
- Look at the pool, the number of threads and the memory while it runs.

**Usual mistake:** hiding it with more retries. They add load at the worst moment.
