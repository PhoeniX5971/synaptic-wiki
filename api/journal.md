---
title: Persistence (journal and stores)
keywords: [persistence, journal, store, SQLiteStore, JSONLStore, MemoryStore, Buffered]
---

# Persistence: journal and stores

The journal is opt-in persistence: a record of every model call, tool call, error,
retry and token count. Nothing is stored unless you turn it on. `persist`, `Journal`
and `JournalError` are importable from `synaptic`; the stores are in
`synaptic.journal`.

## persist

```python
persist(store=None, **options) -> Journal | None
```

Records everything in this process to `store`. `persist(None)` turns recording off.

- `store`: a path, a store object, or a `Journal`. A path ending in `.jsonl` opens a
  [`JSONLStore`](#jsonlstore); any other path opens a [`SQLiteStore`](#sqlitestore).
- `options`: the keyword arguments of [`Journal`](#journal). Ignored when `store` is
  already a `Journal`.

**Returns** the active `Journal`, or `None` after `persist(None)`.

```python
import synaptic

journal = synaptic.persist("runs.db", prices=prices)
agent.run("Summarise the open tickets")
print(journal.usage())
synaptic.persist(None)
```

## Journal

```python
Journal(
    store,
    *,
    payloads: bool = True,
    chunks: bool = False,
    context: str = "summary",
    snapshots: bool = True,
    strict: bool = False,
    secrets=(),
    redact: Callable[[dict], dict] | None = None,
    on_error: Callable[[BaseException, dict], Any] | None = None,
    retry_after: float | None = None,
    buffered: bool = False,
    prices: Any = None,
)
```

Records entries to a store.

| Parameter | Meaning |
| --- | --- |
| `store` | A path or a store object. See [Stores](#stores). |
| `payloads` | Keep prompts, messages, arguments and results. `False` keeps only metadata. |
| `chunks` | Also record every streamed text piece as a `model_chunk` entry. |
| `context` | `"summary"`: each `model_request` records how many history entries the model saw. `"full"`: it records the entries themselves. |
| `snapshots` | Save the whole session at the end of each agent run. |
| `strict` | A failed write raises [`JournalError`](errors.md#journalerror) and the run fails. |
| `secrets` | Strings blanked out wherever they appear. Fields whose names look like credentials are always redacted. |
| `redact` | A function applied to every entry before it is stored. |
| `on_error` | Called as `on_error(error, entry)` when a write fails, in place of the warning. |
| `retry_after` | After a failed write, skip writing for this many seconds. Skipped entries are counted in `dropped`. |
| `buffered` | Wrap the store in [`Buffered`](#buffered): write on a background thread. |
| `prices` | A [`Prices`](cost.md#prices) table. Adds `cost` to every `model_response` and to `usage()`. |

**Raises** `ValueError` when `strict=True` is combined with a buffered store.

| Member | Meaning |
| --- | --- |
| `entries(**filters) -> list[dict]` | Entries in written order, filtered by any field: `run_id`, `session_id`, `kind`, and so on. A filter value may be a list. |
| `usage(**filters) -> dict` | Totals over the matching entries: `runs`, `model_calls`, `model_errors`, `retries`, `input_tokens`, `output_tokens`, `reasoning_tokens`, `cached_tokens`, `cache_write_tokens`, `cost`, `model_ms`, `tool_calls`, `tool_errors`, `tool_ms`. |
| `runs(**filters) -> list[dict]` | One summary per run: `run_id`, `sessions`, `started`, `ended`, `outcome`, and the same totals. |
| `session(session_id)` | The most recently saved [`Session`](memory.md#session) with this ID, ready to resume, or `None`. |
| `scope()` | A context manager: use this journal for everything run inside the block. |
| `record(kind, /, **data)` | Write one entry of your own, stamped with time, order and the IDs of the run in progress. |
| `close()` | Close the store. The journal is also a context manager. |
| `store` | The store in use. |
| `failures`, `dropped` | Counts of failed writes and of entries skipped during a `retry_after` pause. |

Every entry has `id`, `seq`, `at` (UTC), `kind`, `run_id`, `session_id`, and where they
apply `model_call_id` and `call_id`. The kinds are listed in the
[Record runs guide](/docs/operations/record-runs#what-is-recorded).

```python
from synaptic import Agent, Journal
from synaptic.journal import MemoryStore

journal = Journal(MemoryStore())
agent = Agent(model, tools=tools, journal=journal)
agent.run("Add 2 and 3")

for entry in journal.entries(kind=["tool_call", "tool_result"]):
    print(entry["kind"], entry["name"])

with journal.scope():
    model.invoke("This plain call is recorded too")
```

## Stores

All are importable from `synaptic.journal`.

### Store

```python
class Store(Protocol):
    def append(self, entry: dict) -> None: ...
    def read(self, **filters) -> list[dict]: ...
    def close(self) -> None: ...
```

The protocol for append-only storage. `read` returns matching entries in the order
they were written. The methods may be `async def` when the store is wrapped in
`Buffered`.

### MemoryStore

```python
MemoryStore(entries: Iterable[dict] | None = None)
```

Entries in a list. For tests, notebooks and short-lived processes.

### JSONLStore

```python
JSONLStore(path)
```

One JSON object per line, appended and flushed on every entry.

### SQLiteStore

```python
SQLiteStore(path)
```

A single SQLite file, indexed by kind and by run, session and call IDs.

### Buffered

```python
Buffered(
    store,
    *,
    max_pending: int = 10000,
    on_full: str = "drop",
    retry_after: float = 5.0,
    on_error: Callable[[BaseException, dict], Any] | None = None,
)
```

Wraps any store, including one with `async def` methods, behind a queue written by a
background thread.

| Parameter | Meaning |
| --- | --- |
| `max_pending` | Maximum queued entries. |
| `on_full` | When the queue is full: `"drop"` discards new entries and counts them in `dropped`; `"block"` makes the caller wait. |
| `retry_after` | Seconds to wait before retrying after the store fails. The entry is kept. |
| `on_error` | Called as `on_error(error, entry)` when the store fails. Without it, one warning per outage. |

| Member | Meaning |
| --- | --- |
| `pending` | Entries waiting to be written. |
| `dropped`, `failures` | Counts of dropped entries and failed writes. |
| `flush(timeout=None) -> bool` | Wait until the queue is written. `False` if it was not empty within `timeout`. |
| `read(**filters)` | Waits for queued entries, then reads from the store. |
| `close(timeout=10.0)` | Flush and close. |

A hard crash can lose entries still in the queue.

### OpenTelemetryStore

```python
from synaptic.journal.otel import OpenTelemetryStore

OpenTelemetryStore(tracer: Any = None)
```

Exports entries as OpenTelemetry spans: `agent.run` with `model.call` and `tool.call`
children. A subagent's run nests under the tool call that started it. Other entries
become events on the run's span. `tracer` defaults to
`opentelemetry.trace.get_tracer("synaptic")`.

This store only writes: `read` returns nothing. **Raises** `ImportError` when the
`otel` extra is not installed.

## Functions in synaptic.journal

| Name | Meaning |
| --- | --- |
| `current(source=None) -> Journal \| None` | The journal that applies to `source`: its own, else the scoped one, else the process default. |
| `record(kind, owner=None, /, **data) -> None` | Write an entry to the journal that applies to `owner`, if any is on. |
| `usage(entries) -> dict` | Totals over any list of entries. |
| `runs(entries) -> list[dict]` | One summary per `run_id`. |
| `latest_session(entries)` | The `Session` saved by the last snapshot among `entries`, or `None`. |
