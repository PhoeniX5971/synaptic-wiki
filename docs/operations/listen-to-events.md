---
title: Listen to events
---

# Listen to events

Use events to show progress in an interface, log what an agent does, or measure how
long tools and model calls take. An agent emits a named event at each step, and you
subscribe with `agent.on`.

## Example

```python
agent.on("text_delta", lambda text: print(text, end="", flush=True))
agent.on("tool_start", lambda call: print(f"\n[{call.name} {call.args}]"))
agent.on("tool_end", lambda call, result: print(f"[{call.name} took {result['latency_ms']} ms]"))
agent.on("step_end", lambda response: print(f"\n[{response.output_tokens} output tokens]"))

res = await agent.arun("Compare the two reports")
```

## Events an agent emits

| Event | Handler receives | When |
| --- | --- | --- |
| `text_delta` | `text` | A piece of streamed text. Fired by `astream` and `arun`, not by `run`. |
| `reasoning_delta` | `text` | A piece of streamed reasoning, when the provider returns it. |
| `tool_start` | `call` | Before a tool runs. |
| `tool_progress` | `call, report` | A running tool reported progress. `report` has `call_id`, `name`, `fraction`, `message`, `partial`. |
| `tool_end` | `call, result` | After a tool result or a returned error. `result["latency_ms"]` is the executor time. |
| `tool_error` | `call, result` | A tool raised and the run is ending. Not fired when the failure is returned to the model. |
| `approval_requested` | `call` | A permission callback is about to be asked. |
| `approval_resolved` | `call, approval` | It answered. |
| `step_end` | `response` | After each model response. `response.latency_ms` is the model-call duration. |
| `steer_applied` | `count` | Input given with `agent.steer` was added to the conversation. |
| `paused` | details dict | The run stopped to wait for a person. |
| `fallback` | `source, target` | The run moved to a fallback model. |
| `final` | `name, output` | The run ended through a final-answer tool. |
| `todo_added`, `todo_updated` | item dict | The todo list changed. |
| `skill_loaded`, `skill_unloaded` | skill name | A skill was loaded or unloaded. |
| `compaction_start`, `compaction_end`, `compaction_failed` | info dict or record | History was compacted. |

## What to know

- **Handlers receive copies.** Changing a `call` or `result` in a handler does not
  change the run.
- **A failing handler does not break the run.** By default it produces a
  `RuntimeWarning`. Build the bus with `EventBus(errors="raise")` to make handler
  errors raise instead; a strict error can interrupt a run after a tool has acted, and
  does not roll it back.
- **Async handlers work on the async paths** (`arun`, `astream`). On `run`, handlers
  must be synchronous.
- **Handlers are called in order and awaited one at a time**, so a slow handler slows
  the run. Hand heavy work to a queue.
- **`latency_ms` on `tool_end` is the tool's own run time.** It excludes the permission
  callback and observers. A denied call reports 0.
- **`text_delta` does not fire on `agent.run`**, because `run` makes non-streaming
  model calls.

## Share one bus, or stop listening

```python
from synaptic import Agent, EventBus

events = EventBus()
subscription = events.on("tool_start", lambda call: print(call.name))

agent = Agent(model, tools=tools, events=events)
...
subscription.close()    # stop receiving
```

## Your own events

A tool can emit its own events on the agent's bus. See
[Events from inside a tool](../extensions/write-an-extension.md#events-from-inside-a-tool).

## Diagnostic log file

For a quick trace of model calls, write structured JSON lines to a file.

```python
from synaptic import disable_logging, enable_logging

enable_logging("synaptic.jsonl")
model.invoke("Hello")
disable_logging()
```

Model calls are logged as `model.invoke`, `model.ainvoke`, or `model.stream.start` and
`model.stream.end`. This log is best-effort and truncates. When the record must be
complete and kept, use the [journal](record-runs.md).

## Reference

- [`EventBus`](/api/events#eventbus)
- [Agent events](/api/events#agent-events)
- [`enable_logging`](/api/events#enable_logging)
