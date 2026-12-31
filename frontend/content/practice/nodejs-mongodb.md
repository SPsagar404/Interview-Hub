# Node.js and MongoDB interview questions
topic: Node.js
kind: Questions
about: The event loop, slow APIs, roles and tokens, and making MongoDB queries fast.
checked: The JavaScript was run on Node.js 24. The MongoDB commands were not run.

### Is Node.js single-threaded?

Your JavaScript runs on one thread. Node itself uses more: the operating system waits for the network, and a pool of four threads does file work, `dns.lookup`, compression and some crypto.

So Node can wait for thousands of requests at once, but it can calculate only one thing at a time.

```js
setTimeout(() => console.log('timer')); // timer, last
Promise.resolve().then(() => console.log('promise')); // promise, third
process.nextTick(() => console.log('next tick')); // next tick, second
console.log('now'); // now, first
```

The order is now, next tick, promise, timer. The current code finishes first, then the small queues, then the event loop goes on. This is for CommonJS files. At the top of an ES module, the promise comes before the next tick.

**For heavy work,** such as resizing images, use worker threads or another service. To use all processor cores for requests, run several copies.

**Usual mistake:** thinking that `async` moves work to another thread. A long loop inside an `async` function blocks everybody.

### A Node.js API is slow at busy times. How do you investigate?

First find out which of two problems you have. If the processor is busy, something blocks the event loop. If it is quiet, the requests are waiting for something else, such as the database.

**Measure the event loop.** The delay should be a few milliseconds:

```js
const { monitorEventLoopDelay } = require('node:perf_hooks');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const delay = monitorEventLoopDelay({ resolution: 10 });
  delay.enable();
  await sleep(50);
  const end = Date.now() + 200;
  while (Date.now() < end); // blocks everyone for 200 ms
  await sleep(50);
  console.log(delay.max / 1e6 > 150); // true

  let start = Date.now();
  for (const ms of [100, 100, 100]) await sleep(ms);
  const oneByOne = Date.now() - start;
  start = Date.now();
  await Promise.all([100, 100, 100].map(sleep));
  console.log(oneByOne > (Date.now() - start) * 2); // true
}
main();
```

**If the loop is blocked,** record a profile with `node --cpu-prof` and look for the widest part. Common causes are functions ending in `Sync`, very large JSON, slow regular expressions and password hashing in JavaScript.

**If it is waiting**

- Look for `await` inside a loop, as above. Run independent calls together, but with a limit, or you overload the database.
- Look at the connection pool. If all connections are in use, requests queue, and the database itself looks healthy.
- Trace a few slow requests to see where the time goes.

Look at the slowest 1%, not the average. Then load test with one change at a time.

### How do you add JWT sign-in with roles for admins, employees and customers?

Keep two questions apart. **Who are you?** is answered by checking the token. **May you do this?** is answered on every route, on the server.

```js
const jwt = require('jsonwebtoken');
const KEY = 'read-this-from-a-secret-store-not-from-code';

const signIn = (user) => jwt.sign({ role: user.role }, KEY, { subject: user.id, expiresIn: '15m', algorithm: 'HS256' });

function allow(...roles) {
  return (req, res, next) => {
    try {
      const token = (req.headers.authorization ?? '').replace('Bearer ', '');
      req.user = jwt.verify(token, KEY, { algorithms: ['HS256'] });
    } catch {
      return res.sendStatus(401);
    }
    return roles.includes(req.user.role) ? next() : res.sendStatus(403);
  };
}
const canSeeOrder = (user, order) => user.role !== 'customer' || order.customerId === user.sub;

const call = (token) => {
  let result;
  allow('admin', 'employee')({ headers: { authorization: `Bearer ${token}` } }, { sendStatus: (s) => (result = s) }, () => (result = 'ok'));
  return result;
};
console.log(call('rubbish'), call(signIn({ id: 'c1', role: 'customer' })), call(signIn({ id: 'a1', role: 'admin' }))); // 401 403 ok
console.log(canSeeOrder({ sub: 'c1', role: 'customer' }, { customerId: 'c2' })); // false
```

The last check is the one people forget. A customer with a good token must not read another customer's order by changing the number in the address.

- **Name the algorithm** when you check a token. Never take it from the token.
- **Short tokens.** You cannot easily cancel a JWT, so let it end after about 15 minutes, and renew it with a refresh token that you can cancel.
- **In a browser,** keep it in a cookie with `HttpOnly`, `Secure` and `SameSite`. Scripts on the page can read `localStorage`.
- **React** may hide the admin button, but that is only for looks. The server decides.
- Hash passwords with argon2 or bcrypt, and limit sign-in attempts.

### Is MongoDB a JSON database?

Almost. It is a **document database**. Documents look like JSON, but they are stored as **BSON**, a binary form with more types: dates, 64-bit integers, exact decimals, binary data and `ObjectId`.

The difference matters, because plain JSON loses types:

```js
const order = { at: new Date(0), total: 9007199254740993n };
console.log(typeof JSON.parse(JSON.stringify({ at: order.at })).at); // string
console.log(Number(order.total)); // 9007199254740992
```

The date became text, and the large number lost its last digit. BSON keeps both. For money, use `Decimal128` or whole paise.

**Other facts to have ready**

- One document can be 16 MB at most.
- A change to one document is atomic. Changes to several documents need a transaction.
- "No schema" means that the database does not force one by default. You can add rules with `$jsonSchema`.

**Why not "object database"?** That name belongs to systems that store the objects of a programming language, with their classes. MongoDB stores data only.

### MongoDB queries take seconds on millions of documents. How do you speed them up?

Start with what the query really does:

```js
db.orders.find({ customerId: 42, status: "paid" }).sort({ createdAt: -1 }).limit(20).explain("executionStats");
// COLLSCAN: it read every document. Compare totalDocsExamined with nReturned.

db.orders.createIndex({ customerId: 1, status: 1, createdAt: -1 });
```

If it examined a million documents to return 20, an index is missing.

**The order of fields in an index:** first the ones you compare with **equals**, then the **sort**, then the **ranges**. With this order MongoDB finds the documents already sorted.

**Aggregation**

```js
db.orders.aggregate([
  { $match: { status: "paid", createdAt: { $gte: ISODate("2026-12-01") } } },
  { $group: { _id: "$customerId", total: { $sum: "$amount" } } },
  { $sort: { total: -1 } },
  { $limit: 10 }
]);
```

- Put `$match` first. Only at the start can it use an index.
- `$lookup` runs for each document, so filter before it and index the field it joins on.
- For a report that is opened often, save the result with `$merge` and refresh it.

**Schema**

- Keep together what you read together, such as an order and its lines.
- Do not let a list inside a document grow for ever. Put comments in their own collection.
- Copy a few fields, such as the customer's name, to avoid a join. Decide first how you will update them.

**Each index makes writes slower** and needs memory. Remove unused ones, which `$indexStats` shows you.
