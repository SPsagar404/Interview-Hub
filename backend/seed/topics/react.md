# React

### DOMAIN | frontend-engineer, full-stack-engineer, software-engineer | What makes a React component render again, and how do you stop renders you do not need?

A component renders again when its own state changes, when its parent renders, or when a context it reads changes. A parent rendering is enough. The props do not have to change.

A render only calls your function and compares the result. The page changes only where the result is different. So most extra renders cost nothing you would notice.

When a render really is slow, try these in order:

- **Move state down**, into the smallest component that uses it.
- **Pass slow parts as `children`.** They were created by the parent, so they do not render again.
- **Use `memo`**, which skips the render when the props are the same.

```tsx
import { memo, useState, type ReactNode } from 'react';

const Row = memo(function Row({ name }: { name: string }) {
  return <li>{name}</li>;
});

// Typing here renders Search, but not what is passed as children.
export function Search({ children }: { children: ReactNode }) {
  const [text, setText] = useState('');
  return (
    <section>
      <input aria-label="Search" value={text} onChange={(e) => setText(e.target.value)} />
      {children}
    </section>
  );
}

export function Page({ names }: { names: string[] }) {
  return <Search><ul>{names.map((n) => <Row key={n} name={n} />)}</ul></Search>;
}
```

**Usual mistake:** wrapping everything in `memo` and then passing `style={{ margin: 0 }}` or a new function. Those are new objects on every render, so `memo` never skips.

Measure with the React profiler before and after. The React Compiler can also add this for you.

### PAIR_PROGRAMMING | frontend-engineer, full-stack-engineer, software-engineer | This search box sometimes shows results for an older search. Find the bug and fix it.

Two requests are in flight, and the older one finishes last. Its answer overwrites the newer one.

The fix is the cleanup function of `useEffect`. React calls it before the effect runs again, and when the component goes away. Cancel the old request there.

```tsx
import { useEffect, useState } from 'react';

export function Results({ query }: { query: string }) {
  const [items, setItems] = useState<string[]>([]);
  const [error, setError] = useState(false);

  useEffect(() => {
    const abort = new AbortController();
    fetch(`/api/search?q=${encodeURIComponent(query)}`, { signal: abort.signal })
      .then((res) => {
        if (!res.ok) throw new Error(String(res.status));
        return res.json() as Promise<string[]>;
      })
      .then((found) => {
        if (abort.signal.aborted) return;
        setItems(found);
        setError(false);
      })
      .catch(() => {
        if (!abort.signal.aborted) setError(true); // cancelling is not a failure
      });
    return () => abort.abort();
  }, [query]);

  if (error) return <p role="alert">Search is not working. Try again.</p>;
  return <ul>{items.map((i) => <li key={i}>{i}</li>)}</ul>;
}
```

**Usual mistakes:**

- Only adding a debounce. It makes the bug rarer, but a slow answer can still arrive late.
- Forgetting that `fetch` does not fail on a 500. You have to check `res.ok`.
- Leaving `query` out of the dependency list, so the effect never runs again.

In a real app, a data library such as TanStack Query handles this, along with caching and retries.

### DOMAIN | frontend-engineer, full-stack-engineer, software-engineer | Why should you not use the array index as a key?

A key tells React which item is which between renders. State belongs to the key. If the key is the index and you remove the first item, the second item becomes number 0 and takes over the first item's state.

You see it as text in the wrong input, the wrong row open, or an animation on the wrong item.

```tsx
import { useState } from 'react';

type Task = { id: string; title: string };

export function Tasks({ initial }: { initial: Task[] }) {
  const [tasks, setTasks] = useState(initial);
  return (
    <ul>
      {tasks.map((t) => (
        // With key={index}, removing the first task leaves its note beside the second one.
        <li key={t.id}>
          {t.title} <input aria-label={`Note for ${t.title}`} />
          <button onClick={() => setTasks((old) => old.filter((o) => o.id !== t.id))}>Remove {t.title}</button>
        </li>
      ))}
    </ul>
  );
}
```

Use an id from your data. If there is none, create one when you create the item, not while rendering.

An index is fine when the list never changes order, nothing is added or removed in the middle, and the items hold no state.

**Usual mistake:** `key={Math.random()}`. Every render then makes a new component, so inputs lose their text and focus.

**Useful trick:** a key also resets a component on purpose. `<Profile key={userId} />` starts fresh for each user.

### DOMAIN | frontend-engineer, full-stack-engineer | What is the difference between a controlled and an uncontrolled input?

The difference is who holds the value.

- **Controlled:** React state holds it. You pass `value` and `onChange`, and the input shows whatever the state says.
- **Uncontrolled:** the browser holds it. You pass `defaultValue` and read the value when you need it.

```tsx
import { useState, type FormEvent } from 'react';

// Controlled: the page reacts to every key.
export function Pin() {
  const [pin, setPin] = useState('');
  return (
    <label>
      PIN
      <input inputMode="numeric" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))} />
      <span>{pin.length} of 4</span>
    </label>
  );
}

// Uncontrolled: read once, on submit.
export function Signup({ onSend }: { onSend: (email: string) => void }) {
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    onSend(String(new FormData(e.currentTarget).get('email')));
  };
  return (
    <form onSubmit={submit}>
      <label>Email <input name="email" type="email" required /></label>
      <button>Send</button>
    </form>
  );
}
```

Choose controlled when the page must react while someone types: formatting, a live count, or enabling a button. Choose uncontrolled for simple forms. It is less code and renders less. A file input is always uncontrolled.

**Usual mistake:** starting with `useState()` and no value. The input begins uncontrolled, then becomes controlled, and React warns you. Start with an empty string.

### PAIR_PROGRAMMING | frontend-engineer, full-stack-engineer, software-engineer | Write a useDebounce hook and use it in a search box.

A debounce waits until changes stop. In a hook, start a timer on each change and clear it in the cleanup, so only the last timer finishes.

```tsx
import { useEffect, useState } from 'react';

export function useDebounce<T>(value: T, ms = 300): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return settled;
}

export function SearchBox({ onSearch }: { onSearch: (text: string) => void }) {
  const [text, setText] = useState('');
  const query = useDebounce(text.trim());
  useEffect(() => {
    if (query) onSearch(query);
  }, [query, onSearch]);
  return <input type="search" aria-label="Search" value={text} onChange={(e) => setText(e.target.value)} />;
}
```

The input uses `text`, so typing never feels slow. Only the search uses the delayed value.

**Points to raise:**

- It lowers the number of requests, but it does not put answers in order. You still need to cancel old requests.
- `onSearch` is a dependency, so the parent should keep it stable with `useCallback`. Otherwise each parent render searches again.
- Throttling is different: it runs at a steady rate while changes continue. Use it for scrolling and resizing.

**Usual mistake:** calling `debounce(fn)` inside the component body. Every render makes a new timer, so nothing is debounced.

### DOMAIN | frontend-engineer, full-stack-engineer | When do useMemo and useCallback help, and when are they a waste?

Both remember something between renders until a dependency changes. `useMemo` remembers a result. `useCallback` remembers a function.

They help in three cases:

- The calculation is slow, and you have measured it.
- The value goes to a component wrapped in `memo`, which compares props.
- The value is a dependency of an effect.

```tsx
import { memo, useCallback, useMemo, useState } from 'react';

type Item = { id: string; price: number };

const List = memo(function List({ items, onPick }: { items: Item[]; onPick: (id: string) => void }) {
  return <ul>{items.map((i) => <li key={i.id}><button onClick={() => onPick(i.id)}>{i.price}</button></li>)}</ul>;
});

export function Shop({ items }: { items: Item[] }) {
  const [picked, setPicked] = useState<string | null>(null);
  // toSorted copies. sort() would change the parent's array.
  const sorted = useMemo(() => items.toSorted((a, b) => a.price - b.price), [items]);
  const pick = useCallback((id: string) => setPicked(id), []);
  return (
    <>
      <p>Picked: {picked ?? 'nothing'}</p>
      <List items={sorted} onPick={pick} />
    </>
  );
}
```

Here, picking an item renders `Shop` but not `List`. Remove either hook and `List` renders every time.

They are a waste for cheap work, or when the child is not wrapped in `memo`. You pay for the comparison and gain nothing.

**Usual mistake:** using `useMemo` to make code correct. React may throw a remembered value away, so the code must still work without it.

### DOMAIN | frontend-engineer, full-stack-engineer, software-engineer | You call setCount(count + 1) three times in one click, and the count goes up by one. Why?

`count` is a constant for that render. If it is 0, all three lines say "set it to 1". React also waits until the handler ends before it renders, so nothing changes in between.

When the next value depends on the last one, pass a function. React runs them in order, and each gets the latest value.

```tsx
import { useState } from 'react';

export function Counter() {
  const [count, setCount] = useState(0);
  const wrong = () => {
    setCount(count + 1);
    setCount(count + 1);
    setCount(count + 1); // 1
  };
  const right = () => {
    setCount((c) => c + 1);
    setCount((c) => c + 1);
    setCount((c) => c + 1); // 3
  };
  return (
    <>
      <output>{count}</output>
      <button onClick={wrong}>Wrong</button>
      <button onClick={right}>Right</button>
    </>
  );
}
```

The same idea explains the stale closure bug. A timer started in an effect with `[]` keeps the `count` from the first render for ever. `setCount((c) => c + 1)` fixes that as well, because it never reads the old variable.

**Usual mistake:** reading `count` straight after `setCount` and expecting the new value. Work it out in a variable first, then use that variable in both places.

**Worth adding:** since React 18, updates are also grouped inside promises and timers, not only in event handlers.

### DOMAIN | frontend-engineer, full-stack-engineer | When would you use context, and what can go wrong with it?

Context passes a value to a deep component without handing it through every level. It suits values that many parts read and that change rarely: theme, language, the signed-in user.

The problem is that every component that reads a context renders again when its value changes, even if it uses only part of it. A new object on each render counts as a change.

```tsx
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

type Auth = { user: string | null; signIn: (name: string) => void };
const AuthContext = createContext<Auth | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<string | null>(null);
  const value = useMemo(() => ({ user, signIn: setUser }), [user]); // the same object until user changes
  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth(): Auth {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('useAuth needs AuthProvider'); // fail early, with a clear message
  return auth;
}
```

`<AuthContext value={…}>` needs React 19. Earlier versions use `<AuthContext.Provider value={…}>`.

If a value changes often:

- Split it into separate contexts, so readers get only what they need.
- Or use a store such as Zustand or Redux, where a component picks the part it reads.

**Before using it,** try passing the finished component as `children`. That often removes the need to pass props down at all.

**Usual mistake:** putting server data in context. You then have to handle loading, errors and old data yourself, which a data library already does.
