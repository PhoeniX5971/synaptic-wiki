---
title: "Persistence: record and resume runs"
sidebar_label: Persistence (record runs)
keywords: [persistence, journal, store, SQLite, JSONL, database, save, resume]
---

# Persistence: record and resume runs

Use the journal when you need a complete, durable record of what your models and agents
did: for debugging, auditing, usage accounting, or resuming a session later. It records
every model call with what was sent and what came back, every tool call, error, retry,
token count and timing.

**Persistence is off unless you turn it on.** Synaptic stores nothing by default. The
built-in stores use only the Python standard library.

## Example

```python
import synaptic

journal = synaptic.persist("runs.db")     # SQLite file; "runs.jsonl" gives a line file

agent.run("Summarise the open tickets")   # run models and agents as usual

journal.entries(session_id=agent.session.id)   # everything that happened, in order
journal.usage()                                # totals: calls, tokens, time, errors, retries
journal.runs()                                 # one summary per run

synaptic.persist(None)                         # off again
```

A path ending in `.jsonl` opens a JSON-lines file. Any other path opens SQLite.

## Where to turn it on

| Scope | How |
| --- | --- |
| Whole process | `synaptic.persist(store_or_path, **options)` |
| One block of code | `with journal.scope(): ...` |
| One agent or model | `Agent(model, journal=journal)` or `Model(..., journal=journal)` |

The most specific one wins. For the last two, build a journal yourself:

```python
from synaptic import Agent, Journal
from synaptic.journal import MemoryStore, SQLiteStore

journal = Journal(SQLiteStore("support-agent.db"))
agent = Agent(model, tools=tools, journal=journal)
```

`MemoryStore` keeps entries in a list, which suits tests and notebooks.

## What to know

- **Plain model calls are recorded too**, not only agents: `invoke`, `ainvoke` and
  `astream`.
- **By default a failed write warns and the run continues**, so an entry can be
  missing. Use `strict=True` when a missing record is unacceptable: a failed write then
  raises [`JournalError`](/api/errors#journalerror) and the run fails.
- **Nothing is truncated and nothing is pruned.** Large tool results and long prompts
  are stored whole. Retention, rotation and backups of the store are yours.
- **Prompts and results are stored by default.** Pass `payloads=False` to keep only
  metadata: IDs, names, token counts, timings, outcomes.
- **Secrets**: fields whose names look like credentials (`api_key`, `authorization`,
  `password`, `token` and similar) are always redacted. Pass `secrets=[...]` to blank
  out specific strings wherever they appear, and `redact=fn` to apply your own function
  to every entry.
- **A `tool_call` entry is written before the tool runs.** After a crash, a `tool_call`
  with no result shows exactly what was in flight.
- **The journal is not the ledger.** The [ledger](replay-and-compare-runs.md) is an
  in-memory record of one agent, used for replay and compare.

## What is recorded

Every entry has `id`, `seq`, `at` (UTC), `kind`, and the IDs that tie it to the rest:
`run_id`, `session_id`, and where they apply `model_call_id` and `call_id`.

| Kind | When |
| --- | --- |
| `run_start`, `input`, `run_end` | An agent run starts, gets a prompt, ends. |
| `model_request` | Before every model call. |
| `model_response` | A model call succeeded: message, tool calls, token counts, finish reason, latency. |
| `model_error` | A model call failed: error, and any text received before a stream broke. |
| `model_chunk` | Each streamed text piece. Only with `chunks=True`. |
| `tool_call` | Before a tool runs. |
| `tool_result`, `tool_error` | After it returns, fails or is denied. |
| `approval` | A permission callback decided a call. |
| `retry` | A call is about to be repeated. |
| `steer` | Steered input was added to the conversation. |
| `compaction` | Older history was summarized or dropped. |
| `handoff`, `final`, `event` | The model was switched; the run ended by a final tool; an extension or custom event. |
| `session_snapshot` | At the end of every agent run: the whole saved session. |
| `mcp_connect`, `mcp_disconnect`, `mcp_tool`, ... | MCP hub activity. |

## Options

```python
synaptic.persist("runs.db", strict=True, chunks=True, context="full", secrets=[API_KEY])
```

| Option | Default | Meaning |
| --- | --- | --- |
| `payloads` | `True` | Keep prompts, messages, arguments and results. |
| `chunks` | `False` | Also record every streamed text piece. |
| `context` | `"summary"` | Each `model_request` records how many history entries the model saw. `"full"` records the entries themselves on every call, which grows quickly. |
| `snapshots` | `True` | Save the session at the end of each agent run. |
| `strict` | `False` | Raise `JournalError` when a write fails. |
| `prices` | none | A [`Prices`](/api/cost#prices) table. Adds `cost` to every `model_response` and to `usage()`. |
| `secrets` | `()` | Strings blanked out wherever they appear. |
| `redact` | none | Your function, applied to every entry before it is stored. |
| `buffered` | `False` | Write on a background thread. See below. |
| `on_error`, `retry_after` | none | See [When the store fails](#when-the-store-fails). |

## Read it back

```python
journal.entries(run_id=run_id, kind=["tool_call", "tool_error"])   # filter by any field
journal.runs(session_id=session_id)     # one summary per run: outcome, tokens, time, errors
journal.usage(session_id=session_id)    # totals over any filter
```

## Resume a session from the journal

```python
session = journal.session(session_id)     # the last saved state, or None
agent = Agent(model, tools=tools, session=session)
agent.run("Carry on")                     # or agent.run(None) to continue without a prompt
```

Pass the same tools and the same extension objects again. If the saved run stopped with
a tool call whose outcome is unknown, continuing raises until you settle it, as with
any restored session.

## Keep storage out of the run's way

By default each entry is written before the run continues. For a slow disk, a network
database or streamed chunks, write in the background instead.

```python
synaptic.persist("runs.db", buffered=True)

# or, with control over the queue and failures:
from synaptic.journal import Buffered, SQLiteStore

store = Buffered(SQLiteStore("runs.db"), max_pending=10_000, retry_after=5.0, on_error=report)
synaptic.persist(store)
```

- Entries are queued and written in order on a background thread. The run does not wait.
- If the store fails, the entry is kept and tried again after `retry_after` seconds.
- If more than `max_pending` entries are waiting, new ones are dropped and counted in
  `store.dropped` (`on_full="drop"`, the default), or the caller waits (`on_full="block"`).
- `journal.entries()` and `journal.close()` wait for the queue first. Queued entries are
  also written when the process exits normally.
- **A hard crash can lose entries still in the queue.** That is why `strict=True`
  cannot be combined with a buffered store; doing so raises `ValueError`.

## When the store fails

| Setting | A failed write... |
| --- | --- |
| default | warns, and the run continues |
| `on_error=fn` | calls `fn(error, entry)` instead of warning |
| `retry_after=seconds` | also skips writing for that long, counting skipped entries in `journal.dropped` |
| `buffered=True` | happens off the run's thread; entries are kept and retried |
| `strict=True` | raises `JournalError`, and the run fails |

`journal.failures` counts failed writes.

## Send runs to OpenTelemetry

Install the `otel` extra (see [Installation](../getting-started/installation.md#choose-extras)), then:

```python
import synaptic
from synaptic.journal.otel import OpenTelemetryStore

synaptic.persist(OpenTelemetryStore())
```

Each agent run becomes a span, with its model calls and tool calls as child spans. A
subagent's run nests under the tool call that started it. Model spans carry the model,
provider, token counts, cost and timings. Failures set the span's error status.

- It uses the tracer provider and exporter your application has already configured.
- Only text, number and boolean fields become span attributes: prompts and messages are
  attached, tool arguments and structured results are not. Use `payloads=False` to keep
  content out of traces entirely.
- This store only writes. `journal.entries()` returns nothing, so pair it with a real
  store if you also want to read runs back.

## Your own storage

A store is any object with three methods. Entries are plain JSON-compatible dicts.

```python
class PostgresStore:
    def append(self, entry: dict) -> None: ...          # write one entry
    def read(self, **filters) -> list[dict]: ...        # matching entries, in written order
    def close(self) -> None: ...

synaptic.persist(PostgresStore(...))
```

The methods may be `async def`. Wrap such a store in `Buffered(...)` or pass
`buffered=True`; the background thread runs them.

## Reference

- [`persist`](/api/journal#persist), [`Journal`](/api/journal#journal)
- [Stores](/api/journal#stores): `MemoryStore`, `JSONLStore`, `SQLiteStore`, `Buffered`
- [`OpenTelemetryStore`](/api/journal#opentelemetrystore)
- [`JournalError`](/api/errors#journalerror)
