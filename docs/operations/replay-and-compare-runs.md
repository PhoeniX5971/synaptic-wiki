---
title: Replay and compare runs
---

# Replay and compare runs

A `Ledger` is an append-only, ordered record of what one agent's runs did. Use it to
inspect a run, branch it, or send the same inputs to another model and compare the
results. It lives in memory; you decide whether and where to store it.

## Example

```python
from synaptic import Agent, Ledger

ledger = Ledger()
agent = Agent(model, tools=tools, ledger=ledger)
agent.run("Summarise the open tickets")

for entry in ledger.entries:
    print(entry["seq"], entry["kind"])

print(ledger.summary())
```

`summary()` returns totals: runs, outcomes, model calls, the sequence of tool names,
tool errors, token counts and time spent.

## Replay against another model

```python
from synaptic.run import compare, replay

other_agent = Agent(other_model, tools=tools)

fresh = replay(ledger, other_agent)    # same inputs, different agent or model
report = compare(ledger, fresh)

print(report["same_tool_sequence"])
print(report["delta"])                 # after minus before: tokens, calls, time
```

Use `await areplay(ledger, other_agent)` for an agent with async tools.

## What to know

- **Replay really runs tools.** It re-sends the recorded inputs to the other agent,
  which executes its tools for real. Point it at tools that are safe to run again.
- **Replay re-sends text inputs**, plus images and audio that were given as paths or
  URLs. In-memory media is not re-sent. Input added with `agent.steer` is not replayed.
- **The ledger is a record, not the state.** To resume a conversation, restore the
  [`Session`](../models/keep-a-conversation.md#save-and-restore). The ledger does not
  do that.
- **Entries are copies.** Editing what `ledger.entries` returns does not change the
  record.
- **One ledger per agent at a time.**
- For a durable record of everything, including plain model calls, use the
  [journal](record-runs.md) instead.

## Entries

Every entry has `seq`, `at` (UTC ISO time), `kind` and `session_id`.

| Kind | Extra fields |
| --- | --- |
| `run_start` | |
| `input` | `prompt`, `role` |
| `model` | `provider`, `model`, `message`, `tool_calls`, token counts, `finish_reason`, `latency_ms` |
| `tool_start` | `call_id`, `name`, `args` |
| `tool_end` | `call_id`, `name`, `result` or `error`, `latency_ms` |
| `tool_error` | `call_id`, `name`, `error`, `latency_ms` (the tool raised and the run ended) |
| `steer` | `prompt`, `role` |
| `retry` | `attempt`, `error`, `pause` |
| `paused`, `resumed` | the waiting call; the answer being applied |
| `fallback`, `handoff` | `source`, `target` |
| `final` | `name`, `output` |
| `run_end` | `outcome`, `spent`, plus `error` and `detail` when the run did not complete |

Filter by kind with `ledger.of("model", "tool_end")`.

## Store it

```python
import json

with open("run.jsonl", "a") as out:
    ledger = Ledger(sink=lambda entry: out.write(json.dumps(entry) + "\n"))
    agent = Agent(model, tools=tools, ledger=ledger)
    agent.run("Summarise the open tickets")
```

`sink` receives each entry as it is appended. A failing sink raises a warning and never
interrupts the run. `ledger.to_list()` and `Ledger.from_list(...)` round-trip the whole
record; tool results must be JSON-compatible if you serialize it.

## Branch a record

```python
branch = ledger.fork(seq=4)     # an independent copy up to and including entry 4
```

## Price a recorded run

```python
from synaptic import Price, Prices

prices = Prices({"gpt-4o-mini": Price(input=0.15, output=0.60)})
print(prices.total(ledger.of("model")))
```

## Reference

- [`Ledger`](/api/run#ledger)
- [`replay`](/api/run#replay), [`areplay`](/api/run#areplay), [`compare`](/api/run#compare)
