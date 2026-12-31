# RAG and LLM interview questions
topic: AI engineering
kind: Questions
about: Finding the right text, measuring it, and failing safely, with small Python examples that need no library.
checked: The code was run on Python 3.12.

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
