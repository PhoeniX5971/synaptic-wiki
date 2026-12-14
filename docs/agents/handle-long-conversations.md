---
title: Handle long conversations
---

# Handle long conversations

A long conversation eventually outgrows the model's context window, the maximum amount
of text a model can read in one request. Compaction replaces the older part of the
history with one structured summary and keeps the newest part word for word, so the
work continues with what matters still in view.

Compaction is opt-in. Nothing is summarized unless you add it.

## Example

```python
from synaptic import Agent, Compaction, CompactionPolicy, History, Model, Provider, Session

model = Model(provider=Provider.CLAUDE, model="claude-sonnet-5-5", api_key="...")
summarizer = Model(provider=Provider.CLAUDE, model="claude-haiku-5-5", api_key="...")

agent = Agent(
    model,
    session=Session(history=History(size=100_000)),
    extensions=[Compaction(summarizer, CompactionPolicy(context_window=200_000))],
)
```

## What to know

- **The summarizer needs its own `Model`.** It must not be the agent's own `Model`
  object, which is busy with the run; passing it raises `ValueError`. A second `Model`
  for the same provider and model name is fine. A cheaper model is usually enough.
- **Give `History` a large `size`.** `History` keeps only its newest `size` entries (10
  by default) and drops the rest before compaction ever sees them.
- **Set `context_window` to your model's window.** The default is 128,000 tokens.
- **Compaction runs between turns.** The check happens at every turn boundary, before
  the model call. A model response or tool batch in progress is never interrupted.
- **Compaction never fails a run.** If the summarizer raises or returns nothing, the
  older part is dropped instead, an earlier summary is kept as it was, and the run
  goes on. A `compaction_failed` event tells you.
- **The originals are not kept.** Once entries leave the history, Synaptic does not
  store them. Use `on_record` (below) if you want the full transcript.
- **Instructions are never summarized.** The system prompt is not part of the history.

## What happens

1. **Trigger.** Compaction is due at 75% of `context_window` after an 8,000-token reply
   reserve. With a 200,000-token window that is 144,000 tokens. Set `trigger_tokens`
   for an explicit number instead.
2. **Cut.** The newest `keep_tokens` (20,000) stay untouched, and always the newest
   entry. The cut prefers to start the kept part at a user turn. A tool call is never
   separated from its result, and a response still waiting for a result or a person is
   never summarized.
3. **Summary.** The older part is rendered as a transcript and summarized under fixed
   headings: goals, decisions, facts, preferences, work done, tool results, open tasks,
   current state. A span too large for one call is summarized in chunks.
4. **Placement.** The summary becomes the first entry of the history, followed by the
   kept part. It stays byte for byte the same until the next compaction, so a
   provider's prompt cache keeps hitting. The next compaction folds it into a new
   single summary.

Sizes are counted in tokens: the provider's own count from the most recent response,
plus an estimate of about four characters per token for what was added since. Pass
`count_tokens=` to the policy to use your own counter for the estimate.

## Policy options

| Option | Default | Meaning |
| --- | --- | --- |
| `context_window` | 128,000 | The model's window. |
| `trigger_fraction`, `reply_reserve` | 0.75, 8,000 | When compaction is due. |
| `trigger_tokens` | none | An explicit trigger, replacing the two above. |
| `keep_tokens` | 20,000 | Newest history kept word for word. |
| `summary_max_tokens` | 12,000 | Upper bound on the summary. |
| `result_clip_tokens` | 4,000 | Per tool result, in the summarizer's transcript. |
| `chunk_tokens` | half the window | Summarizer input per call. |
| `min_gain_tokens` | a tenth of the trigger | Growth required before compacting again. |

## Keep the originals, and watch it happen

```python
def save(record):
    archive.write(record.id, [memory.message for memory in record.removed])

compaction = Compaction(summarizer, policy, on_record=save)

agent.on("compaction_start", lambda info: print("compacting", info["history_tokens"]))
agent.on("compaction_end", lambda record: print(record.tokens_before, "->", record.tokens_after))
agent.on("compaction_failed", lambda record: print("fell back to truncation:", record.error))
```

A [`CompactionRecord`](/api/compaction#compactionrecord) has `id`, `kind` (`"summary"`
or `"truncated"`), `summary`, `covered`, `tokens_before`, `tokens_after`, `model`,
`error`, `focus` and `removed`, the original entries.

## Compact on request

```python
compaction.request(focus="the database migration")   # during a run: at the next boundary
await compaction.acompact(focus="open questions")    # between runs
```

`focus` tells the summarizer what to pay particular attention to.

## Without an agent

```python
from synaptic import Compactor

compactor = Compactor(summarizer, policy)
record = compactor.compact(model.history)      # or: await compactor.acompact(model.history)
```

`compact` returns `None` when the history is under the trigger or there is nothing old
enough to summarize. Pass `force=True` to compact regardless of size.

## Your own summarizer

The summarizer can be any function with this signature, sync or async, or an object
with a `summarize` method of the same shape. `previous` is the earlier summary to fold
in, or `None`.

```python
def summarize(transcript, previous, *, max_tokens, focus):
    return my_summary_service(transcript, previous, limit=max_tokens)

agent = Agent(model, extensions=[Compaction(summarize, policy)])
```

## Reference

- [`Compaction`](/api/compaction#compaction), [`CompactionPolicy`](/api/compaction#compactionpolicy)
- [`Compactor`](/api/compaction#compactor), [`CompactionRecord`](/api/compaction#compactionrecord)
- [`SummaryFormat`](/api/compaction#summaryformat)
- [`History`](/api/memory#history)
