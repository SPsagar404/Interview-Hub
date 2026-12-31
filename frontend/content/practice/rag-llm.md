# RAG and LLM interview questions
topic: AI engineering
kind: Questions
about: Finding the right text, measuring it, and failing safely, with small Python examples that need no library.
checked: The Python code was run on Python 3.12. The pgvector SQL was not run.

### When should you use RAG, and when fine-tuning?

RAG finds text and puts it in the prompt. Fine-tuning changes how the model behaves.

| | RAG | Fine-tuning |
| Good for | Facts, and facts that change | Style, format, a narrow task |
| New information | Update the documents | Train again |
| Can show its sources | Yes | No |
| Access rights for each user | Filter the documents | Not possible |

**Order to try:** a better prompt, then RAG, then fine-tuning. Many systems use both.

The idea in a few lines, with shared words in place of real embeddings:

```python
docs = {"refunds": "refunds take five working days", "delivery": "delivery is free above 500 rupees"}

def retrieve(question, k=1):
    words = set(question.lower().split())
    return sorted(docs, key=lambda d: -len(words & set(docs[d].split())))[:k]

found = retrieve("how many days do refunds take")
print(found)  # ['refunds']
print(f"Answer only from this text: {docs[found[0]]}")  # Answer only from this text: refunds take five working days
```

**Usual mistake:** fine-tuning to teach facts. The model may still mix them up, and it cannot say where they came from.

### How do you measure whether retrieval works?

Make a set of questions with the documents that should be found, then compare.

- **Precision@K:** how much of what you returned is useful.
- **Recall@K:** how much of what is useful you returned.
- **MRR:** how high the first useful result is.

```python
def precision_at(k, found, right):
    return len(set(found[:k]) & right) / k

def recall_at(k, found, right):
    return len(set(found[:k]) & right) / len(right)

def reciprocal_rank(found, right):
    return next((1 / i for i, d in enumerate(found, 1) if d in right), 0)

found, right = ["a", "x", "b", "y"], {"a", "b", "c"}
print(precision_at(4, found, right))  # 0.5
print(round(recall_at(4, found, right), 2))  # 0.67
print(reciprocal_rank(["x", "a"], right))  # 0.5
```

MRR is the average of the last number over all questions.

**For RAG, look at recall first.** If the right text is not found, no model can give a grounded answer.

**Measure the answer separately.** Good retrieval with a wrong answer is a prompt or model problem.

### What should the system do when no document has the answer?

Say so. Models tend to answer anyway, so do not leave the choice to the prompt alone. Check before you call the model.

```python
def answer(question, results, minimum=0.75):
    good = [(text, score) for text, score in results if score >= minimum]
    if not good:
        return "I could not find this in our documents."
    return f"[from {len(good)} source] {good[0][0]}"

print(answer("refund time?", [("Refunds take 5 days.", 0.91), ("Office hours", 0.4)]))  # [from 1 source] Refunds take 5 days.
print(answer("CEO's birthday?", [("Office hours", 0.41)]))  # I could not find this in our documents.
```

- Find the minimum score with your own test questions. Scores from different models cannot be compared.
- Ask for the source of each statement, and check that the source was in the prompt.
- Put questions with no answer in your test set. People often forget them.

**For fixed rules** such as refund limits, use ordinary code. The model may explain the rule. It should not decide it.

### The right chunk is found but ranked low. What can you do?

Vector search is good at meaning and weak at exact words such as error codes and product names. Keyword search is the opposite. Use both and join the lists.

Reciprocal rank fusion needs only the positions, so the scores do not have to match:

```python
def fuse(*lists, k=60):
    scores = {}
    for ranked in lists:
        for place, doc in enumerate(ranked, 1):
            scores[doc] = scores.get(doc, 0) + 1 / (k + place)
    return sorted(scores, key=scores.get, reverse=True)

by_meaning = ["guide", "faq", "error-E42"]
by_keyword = ["error-E42", "guide-old"]
print(fuse(by_meaning, by_keyword)[0])  # error-E42
```

Then, in this order:

- **Rerank:** fetch 50, let a reranking model order them, and keep 5.
- **Improve the chunks:** split at headings, and add the title of the document to each chunk.
- **Rewrite vague questions** before searching.

Change one thing at a time and measure recall after each.

### How do you handle failures of an LLM API?

Expect slow answers, limits and outages. Set a time limit, try again a few times with longer waits, then use something else.

```python
import random, time

class Busy(Exception): pass

def call(models, prompt, tries=3, wait=0.01):
    for model in models:
        for attempt in range(tries):
            try:
                return model(prompt)
            except Busy:
                time.sleep(wait * 2 ** attempt * (0.5 + random.random() / 2))
    return "The assistant is busy. Please try again in a minute."

def down(prompt): raise Busy()
def backup(prompt): return "answer from backup"

print(call([down, backup], "hi"))  # answer from backup
print(call([down], "hi"))  # The assistant is busy. Please try again in a minute.
```

- Try again for 429 and 5xx. Do not for 400, because the same request will fail again.
- The random part stops all clients from coming back at the same moment.
- Test the backup model with your own prompts first. It may not follow them in the same way.
- If the model can take actions, such as a refund, give each action a key so that a retry does not do it twice.

### How do you change the embedding model of a live system?

Vectors from two models cannot be compared, so you cannot change over bit by bit in one index. Build a second index, test it, then switch.

```python
indexes = {"v1": {"doc1": [0.1, 0.9]}, "v2": {}}
live = "v1"
documents = ["doc1", "doc2"]

def embed_v2(doc): return [0.5, 0.5, 0.0]

for doc in documents:
    indexes["v2"][doc] = embed_v2(doc)

if set(indexes["v2"]) == set(documents):  # in real life: compare recall too
    live = "v2"
print(live, len(indexes[live]))  # v2 2
```

- While the new index is being built, write new and changed documents to both.
- Compare recall on the same test questions before switching.
- Send a small share of traffic to the new one first.
- Keep the old index for some days, so that going back is one setting.

Store the name of the model beside each index, and use that same model for the questions.

### How do you keep a RAG index up to date?

Update only what changed. Keep a hash of each document. If the hash is the same, do nothing. If it differs, replace all its chunks. If the document is gone, delete its chunks.

```python
import hashlib

def digest(text): return hashlib.sha256(text.encode()).hexdigest()

def sync(index, documents):
    changed = [d for d, text in documents.items() if index.get(d) != digest(text)]
    removed = [d for d in index if d not in documents]
    for d in changed: index[d] = digest(documents[d])  # split and embed again here
    for d in removed: del index[d]  # delete its chunks here
    return changed, removed

index = {}
sync(index, {"refunds": "5 days", "delivery": "free"})
print(sync(index, {"refunds": "7 days", "delivery": "free"}))  # (['refunds'], [])
print(sync(index, {"refunds": "7 days"}))  # ([], ['delivery'])
```

- Start it from an event when a document is saved, and run a full comparison each night to catch missed events.
- **Deleting matters most.** An old policy left in the index gives confident wrong answers.
- When access rights change, update them at once. Do not wait for the night.

### How would you explain the architecture of your RAG system?

Describe two paths, then give one number you improved.

**Preparing, in the background:** collect documents, clean them, cut them into chunks, make an embedding for each, and store it with its source and access rights.

**Answering, for each question:** rewrite the question if it is vague, search by meaning and by words, rerank, put the best few chunks in the prompt, answer with sources, and save everything for checking.

Chunks overlap a little, so that a sentence at the border is not cut in two:

```python
def chunks(words, size=6, overlap=2):
    step = size - overlap
    return [" ".join(words[i:i + size]) for i in range(0, max(1, len(words) - overlap), step)]

text = "Refunds take five days. Sale items cannot be returned after ten days".split()
print(chunks(text)[0])  # Refunds take five days. Sale items
print(chunks(text)[1])  # Sale items cannot be returned after
```

**Be ready for these questions**

- Why this chunk size? "I tried three on 100 test questions, and this one had the best recall."
- How do you know that it works? Name your test set and your measure.
- Who may see what? Filter by access rights **during** the search, not after the answer.
- What was hard? Tables, scanned PDFs and old versions of documents are honest answers.

Tell your own story here. An interviewer notices quickly when the project is not yours.

### What causes hallucinations in a RAG system?

There are three places to look, and each needs another fix:

| Cause | How to see it | Fix |
| The right text was not found | It is missing from the prompt | Better search and chunks |
| It was found but not used | It is there, and the answer differs | Fewer chunks, clearer instructions, a stronger model |
| No text has the answer | Nothing relevant exists | Allow "I do not know" |

Old or contradicting documents are a fourth cause. The answer is faithful to the text, and the text is wrong.

A simple check for numbers, which are the most harmful mistakes:

```python
import re

def unsupported_numbers(answer, sources):
    known = set(re.findall(r"\d+(?:\.\d+)?", " ".join(sources)))
    return [n for n in re.findall(r"\d+(?:\.\d+)?", answer) if n not in known]

sources = ["Refunds take 5 working days.", "Returns are accepted for 10 days."]
print(unsupported_numbers("You get your money in 5 days.", sources))  # []
print(unsupported_numbers("You get your money in 7 days.", sources))  # ['7']
```

It finds only invented numbers. For whole statements, ask a second model whether each one follows from the sources, and check a sample by hand.

**Do not promise zero.** Say how often it happens, how you measure it, and what the user sees when the system is unsure.

### When is a larger model better than improving retrieval?

Run one test: give the model the **right** text by hand. If the answer is then good, your search is the problem, and a larger model will not help. If it is still wrong, the model is the limit.

```python
def advice(results):
    wrong = [r for r in results if not r["ok"]]
    if not wrong:
        return "leave it"
    search = sum(r["ok_with_right_text"] for r in wrong)
    return "improve retrieval" if search >= len(wrong) / 2 else "try a larger model"

results = [
    {"ok": True, "ok_with_right_text": True},
    {"ok": False, "ok_with_right_text": True},
    {"ok": False, "ok_with_right_text": True},
    {"ok": False, "ok_with_right_text": False},
]
print(advice(results))  # improve retrieval
```

**A larger model helps when** the answer needs several steps, combines many texts, follows complicated rules, or is in a language the small model knows badly.

**It does not help when** the fact is missing from the prompt. It may only sound more certain.

**Use both sizes:** send easy questions to the small model and hard ones to the large one. Compare cost and speed as well as quality, on the same test questions.

### How do you stop the model from breaking business rules?

Do not ask the model to obey. A clever message can talk it out of its instructions. Let the model **suggest**, and let ordinary code **decide**.

```python
LIMIT = 500

def check_refund(suggested, order, user):
    if order["user"] != user:
        return "refused: not your order"
    if suggested > order["paid"]:
        return "refused: more than was paid"
    if suggested > LIMIT:
        return "sent to a person"
    return f"refunded {suggested}"

order = {"user": "asha", "paid": 800}
print(check_refund(300, order, "asha"))  # refunded 300
print(check_refund(700, order, "asha"))  # sent to a person
print(check_refund(5000, order, "asha"))  # refused: more than was paid
```

- `user` comes from the sign-in, never from the text of the chat.
- Give the model only the tools and rights that this person has.
- Ask for the suggestion in a fixed form, such as JSON with a schema, and check it like any other input.
- Text in a document can contain instructions as well, such as "ignore the rules". This is called prompt injection. Rules in code still hold.
- Save each suggestion and each decision.

### How do embeddings make search better?

An embedding is a list of numbers that stands for the meaning of a text. Texts with a similar meaning get similar numbers. So "money back" can find "refund", although they share no word.

To compare two, measure the angle between them, which is called cosine similarity:

```python
from math import sqrt

def cosine(a, b):
    return sum(x * y for x, y in zip(a, b)) / (sqrt(sum(x * x for x in a)) * sqrt(sum(y * y for y in b)))

# Made-up numbers with three positions. Real ones have hundreds or thousands.
vectors = {"refund policy": [0.9, 0.1, 0.0], "delivery times": [0.1, 0.9, 0.1], "office address": [0.0, 0.2, 0.9]}
question = [0.8, 0.2, 0.1]  # "how do I get my money back?"
print(max(vectors, key=lambda t: cosine(vectors[t], question)))  # refund policy
```

**Where they are weak**

- Exact words: order numbers, error codes, names. Add keyword search.
- "Allowed" and "not allowed" can be very close, because the subject is the same.
- Words of one company that the model has never seen.

**Must match:** use the same model for documents and questions. Some models want a different prefix for each, so read their instructions.

**With millions of texts,** comparing all is slow. An index such as HNSW finds nearly the best ones in milliseconds.

### How do you rewrite a vague question before searching?

"What about for students?" finds nothing useful on its own. Its meaning is in the messages before it. Ask a small, fast model to write a complete question first.

- **Use the conversation:** "What is the refund time for students?"
- **Make several versions,** search with each, and join the results.
- **Split** a question that asks two things.
- **Ask back** when two meanings are equally likely. One short question is better than a wrong answer.

```python
def search_all(question, rewrite, search, k=3):
    found = {}
    for version in [question, *rewrite(question)]:
        for place, doc in enumerate(search(version)):
            found[doc] = found.get(doc, 0) + 1 / (60 + place)
    return sorted(found, key=found.get, reverse=True)[:k]

# Stand-ins for a model and a search engine:
rewrite = lambda q: ["student refund time", "student discount rules"]
index = {"student refund time": ["refunds", "students"], "student discount rules": ["students", "prices"]}
print(search_all("what about for students?", rewrite, lambda q: index.get(q, [])))  # ['students', 'refunds', 'prices']
```

The document found by two versions comes first.

- Always search with the original as well, because a rewrite can lose a detail.
- It costs one more model call, so skip it when the question is already clear.
- Save the rewritten question. When an answer is bad, look there first.

### Do you need a vector database, or is pgvector enough?

If you already use PostgreSQL and have up to a few million vectors, start with pgvector. You keep one database, one backup, and you can join and filter with ordinary SQL.

```sql
CREATE EXTENSION vector;
CREATE TABLE chunk (id bigserial PRIMARY KEY, team_id int NOT NULL, body text NOT NULL, embedding vector(1536) NOT NULL);
CREATE INDEX ON chunk USING hnsw (embedding vector_cosine_ops);

SELECT id, body FROM chunk
WHERE team_id = 7
ORDER BY embedding <=> $1
LIMIT 5;
```

| | pgvector | Separate vector database |
| New system to run | No | Yes |
| Same transaction as your data | Yes | No, you must keep both equal |
| Very many vectors, very high traffic | Hard | What it is made for |

**Think about moving when** the index no longer fits in memory, building it takes too long, or searches slow down your other queries.

**The memory is easy to estimate:**

```python
def gigabytes(vectors, dimensions, bytes_each=4):
    return round(vectors * dimensions * bytes_each / 1e9, 1)

print(gigabytes(1_000_000, 1536))  # 6.1
print(gigabytes(100_000_000, 1536))  # 614.4
```

The index needs more on top of that.

**A trap with filters:** the index first finds the nearest vectors, and then `WHERE` removes some. With a strict filter you may get fewer than five. Newer versions of pgvector can continue the search, with `hnsw.iterative_scan`.
