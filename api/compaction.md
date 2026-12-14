---
title: Compaction
---

# History compaction

Compaction replaces the older part of a history with one summary and keeps the newest
part word for word. It is opt-in. All names are importable from `synaptic`;
`PROMPT` and `Summarizer` are in `synaptic.compaction`.

## Compaction

```python
Compaction(
    summarizer: Any,
    policy: CompactionPolicy | None = None,
    *,
    format: SummaryFormat | None = None,
    prompt: str | None = None,
    on_record: Callable[[CompactionRecord], None] | None = None,
)
```

An agent [extension](extensions.md) that keeps the agent's history within its model's
context window. It checks at every turn boundary, before the model call.

| Parameter | Meaning |
| --- | --- |
| `summarizer` | A [`Model`](model.md#model) of its own, an object with a `summarize` method, or a function with the [`Summarizer`](#summarizer) signature. |
| `policy` | A [`CompactionPolicy`](#compactionpolicy). Defaults to `CompactionPolicy()`. |
| `format` | A [`SummaryFormat`](#summaryformat): how the summary is stored in history. |
| `prompt` | Replaces the built-in summarizing instructions (`synaptic.compaction.PROMPT`) when the summarizer is a `Model`. |
| `on_record` | Called with each [`CompactionRecord`](#compactionrecord), including the original entries. |

**Raises** `ValueError` when the summarizer is the agent's own `Model` object.

| Method | Meaning |
| --- | --- |
| `request(focus=None)` | Compact at the next turn boundary whatever the size. Safe to call from another task. |
| `compact(focus=None)` | Compact now, between runs. |
| `async acompact(focus=None)` | The async form. |

Compaction never fails a run. If the summarizer raises or returns nothing, the older
part is dropped instead and the record's `kind` is `"truncated"`.

Events: `compaction_start(info)`, `compaction_end(record)`, `compaction_failed(record)`.

```python
from synaptic import Agent, Compaction, CompactionPolicy, History, Model, Provider, Session

summarizer = Model(provider=Provider.CLAUDE, model="claude-haiku-5-5", api_key="...")

agent = Agent(
    model,
    session=Session(history=History(size=100_000)),
    extensions=[Compaction(summarizer, CompactionPolicy(context_window=200_000))],
)
```

`History` keeps only its newest `size` entries (10 by default). Give it a large `size`
when you use compaction.

## CompactionPolicy

```python
CompactionPolicy(
    context_window: int = 128000,
    trigger_fraction: float = 0.75,
    reply_reserve: int = 8000,
    trigger_tokens: int | None = None,
    keep_tokens: int = 20000,
    summary_max_tokens: int = 12000,
    result_clip_tokens: int = 4000,
    chunk_tokens: int | None = None,
    min_gain_tokens: int | None = None,
    count_tokens: Callable[[Memory], int] | None = None,
)
```

A dataclass. All sizes are in tokens.

| Field | Meaning |
| --- | --- |
| `context_window` | The model's context window. |
| `trigger_fraction`, `reply_reserve` | Compaction is due at `(context_window - reply_reserve) * trigger_fraction`. |
| `trigger_tokens` | An explicit trigger, replacing the two above. |
| `keep_tokens` | How much of the newest history is kept word for word. The newest entry is always kept. |
| `summary_max_tokens` | Upper bound on the summary. |
| `result_clip_tokens` | Each tool result is clipped to this in the summarizer's transcript. |
| `chunk_tokens` | Summarizer input per call. Defaults to half the window. |
| `min_gain_tokens` | Growth required before compacting again. Defaults to a tenth of the trigger. |
| `count_tokens` | Your own counter for one memory. Defaults to about four characters per token. |

| Member | Meaning |
| --- | --- |
| `trigger` | Property. The effective trigger in tokens. |
| `chunk`, `min_gain` | Properties. The effective chunk size and minimum gain. |
| `count(memory) -> int` | Tokens one memory occupies. |
| `total(entries) -> int` | Context size: the provider's own count at the latest usable response, plus an estimate for what was added since. |

```python
from synaptic import CompactionPolicy

policy = CompactionPolicy(context_window=200_000)
print(policy.trigger)   # 144000
```

## Compactor

```python
Compactor(
    summarizer: Any,
    policy: CompactionPolicy | None = None,
    *,
    format: SummaryFormat | None = None,
    prompt: str | None = None,
)
```

Summarizing compaction for any [`History`](memory.md#history), with or without an agent.

| Method | Meaning |
| --- | --- |
| `tokens(history) -> int` | The current context size as the policy counts it. |
| `pending(history) -> int` | How many entries a compaction would cover now. `0` means there is nothing to do. |
| `compact(history, *, focus=None, force=False) -> CompactionRecord \| None` | Compact if due, or regardless of size with `force=True`. Returns the record, or `None` when nothing was done. |
| `async acompact(history, *, focus=None, force=False)` | The async form. |

```python
from synaptic import Compactor

compactor = Compactor(summarizer, policy)
record = compactor.compact(model.history)
if record:
    print(record.kind, record.covered, record.tokens_before, record.tokens_after)
```

## CompactionRecord

```python
CompactionRecord(
    id: str,
    kind: str,
    summary: str | None,
    covered: int,
    tokens_before: int,
    tokens_after: int,
    model: str | None = None,
    error: str | None = None,
    focus: str | None = None,
    removed: tuple[Memory, ...] = (),
)
```

A dataclass describing one compaction.

| Field | Meaning |
| --- | --- |
| `id` | A unique ID. |
| `kind` | `"summary"`, or `"truncated"` when summarizing failed and the older part was dropped. |
| `summary` | The summary text, or `None`. |
| `covered` | How many entries were replaced. |
| `tokens_before`, `tokens_after` | Context size before and after. |
| `model` | The summarizer model's name, when the summarizer is a `Model`. |
| `error` | The failure, when `kind` is `"truncated"`. |
| `focus` | The focus that was requested. |
| `removed` | The original entries. Synaptic does not keep them elsewhere. |

`to_dict(removed=False)` returns a JSON-compatible dict, without the originals unless
`removed=True`.

## SummaryFormat

```python
SummaryFormat(
    role: str = "user",
    prefix: str = "The earlier part of this conversation was compacted to save space. "
                  "Summary of everything before this point:",
    open: str = "<summary>",
    close: str = "</summary>",
)
```

A dataclass: how the summary is stored in history. The prefix is also how an existing
summary is recognised later, so keep it distinctive and do not change it for a history
that already has a summary.

| Method | Meaning |
| --- | --- |
| `wrap(summary) -> str` | The stored message text for a summary. |
| `is_summary(memory) -> bool` | Whether a memory is a stored summary. |
| `unwrap(memory) -> str` | The summary text of a stored summary. |

## Summarizer

```python
class Summarizer(Protocol):
    def summarize(self, transcript: str, previous: str | None, *,
                  max_tokens: int, focus: str | None = None) -> Any: ...
```

The protocol for a custom summarizer, in `synaptic.compaction`. A plain function with
the same parameters works too, sync or async. `previous` is the earlier summary to
fold in. Return the summary text.

```python
def summarize(transcript, previous, *, max_tokens, focus):
    return my_summary_service(transcript, previous, limit=max_tokens)

compaction = Compaction(summarize, policy)
```
