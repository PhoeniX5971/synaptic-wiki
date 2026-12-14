---
title: Events
---

# Events

## EventBus

```python
EventBus(*, errors="warn", on_error=None, scheduler=None)
```

A publish and subscribe bus. Every agent has one as `agent.events`.

| Parameter | Meaning |
| --- | --- |
| `errors` | `"warn"`: a failing handler produces a `RuntimeWarning` and the run continues. `"raise"`: the handler's exception propagates. |
| `on_error` | With `errors="warn"`, called with the exception in place of the warning. Must be synchronous. |
| `scheduler` | A [`ThreadScheduler`](tools.md#threadscheduler) on which synchronous handlers run during `aemit`. |

| Method | Meaning |
| --- | --- |
| `on(event, fn)` | Subscribe. Returns a subscription with `.close()`. |
| `emit(event, *args)` | Call the handlers synchronously. An async handler raises `RuntimeError`. |
| `async aemit(event, *args)` | Call the handlers, awaiting async ones, one at a time in order. |
| `close()` | Release the bus. |

Handlers receive deep copies of the arguments.

**Raises** `ValueError` when `errors` is not `"warn"` or `"raise"`.

```python
from synaptic import Agent, EventBus

events = EventBus()
subscription = events.on("tool_start", lambda call: print(call.name))
agent = Agent(model, tools=tools, events=events)
```

## Agent events

Subscribe with `agent.on(name, handler)`.

| Event | Handler arguments | When |
| --- | --- | --- |
| `text_delta` | `text` | Streamed text. `astream` and `arun` only. |
| `reasoning_delta` | `text` | Streamed reasoning text, when the provider returns it. `astream` and `arun` only. |
| `tool_start` | `call` | Before a tool runs. |
| `approval_requested` | `call` | A permission callback is about to be asked about a call. |
| `approval_resolved` | `call, approval` | It answered. `approval` is an [`Approval`](agent.md#approval). |
| `tool_progress` | `call, report` | A running tool reported progress. `report` has `call_id`, `name`, `fraction`, `message`, `partial`. |
| `tool_end` | `call, result` | After a tool result, a denial or a returned error. `result` is a copy of the record plus `latency_ms`: executor time only, 0 when denied. |
| `tool_error` | `call, result` | A tool raised and the run is ending. `result` has `error` and `latency_ms`. Not fired when the failure is returned to the model. |
| `step_end` | `response` | After each model response. `response.latency_ms` is the model-call duration. |
| `steer_applied` | `count` | Steered input was added to the conversation. |
| `paused` | `details` | The run stopped to wait for a person. `details` is `{"call_id", "name", "prompt", "data"}`. |
| `fallback` | `source, target` | The run moved to a fallback model. Both are model names. |
| `final` | `name, output` | The run ended through a final tool. |
| `todo_added`, `todo_updated` | `item` | From [`Todos`](extensions.md#todos). `item` is a dict. |
| `skill_loaded`, `skill_unloaded` | `name` | From [`Skills`](extensions.md#skills). |
| `compaction_start` | `info` | From [`Compaction`](compaction.md#compaction). `info` has `history_tokens`, `trigger_tokens`, `manual`. |
| `compaction_end`, `compaction_failed` | `record` | A [`CompactionRecord`](compaction.md#compactionrecord). |

Tools can add their own events with `agent.events.aemit(...)` or
[`agent.notify(...)`](agent.md#agentnotify).

## Signals

Signals are a second, typed event stream for interfaces that render a run as it
happens. Pass a separate `EventBus` as `Agent(signals=...)` and subscribe by the names
on `Event`. Each handler receives one dataclass instance.

```python
from synaptic import Agent, Event, EventBus

signals = EventBus()
signals.on(Event.TextDelta, lambda e: print(e.text, end=""))
signals.on(Event.ToolCallDone, lambda e: print("call:", e.call.name))
signals.on(Event.ToolCallResult, lambda e: print("result:", e.result))

agent = Agent(model, tools=tools, signals=signals)
await agent.arun("Add 7 and 8")
```

### Event

A class of string constants naming the signals: `Event.TextDelta`,
`Event.ToolCallStarted`, `Event.ToolCallArgsDelta`, `Event.ToolCallDone`,
`Event.ToolCallResult`, `Event.TurnComplete`, `Event.BlockStarted`, `Event.BlockDelta`,
`Event.BlockDone`.

### Signal dataclasses

| Class | Fields |
| --- | --- |
| `TextDelta` | `text: str` |
| `ToolCallStarted` | `name: str` |
| [`ToolCallArgsDelta`](memory.md#toolcallargsdelta) | `name: str`, `delta: str`, `snapshot: str` |
| `ToolCallDone` | `call: ToolCall` |
| `ToolCallResult` | `call: ToolCall`, `result: Any`, `error: str \| None = None`, `latency_ms: int \| None = None` |
| `TurnComplete` | `message: str`, `tool_calls: list[ToolCall]`, `input_tokens: int \| None = None`, `output_tokens: int \| None = None`, `final: bool = False`, `reasoning_tokens: int \| None = None` |
| `BlockStarted` | `type: str`, `attrs: dict[str, str]` |
| `BlockDelta` | `type: str`, `delta: str`, `snapshot: str`, `attrs: dict[str, str]` |
| `BlockDone` | `type: str`, `content: str`, `attrs: dict[str, str]` |

`SignalEvent` is the union type of these classes, for annotations.

On a synchronous `Agent.run`, signal handlers must be synchronous.

### SignalMode

```python
class SignalMode(Enum):
    NONE = "none"
    NATIVE = "native"
    TEXT = "text"
    AUTO = "auto"
```

Passed as `Agent(signal_mode=...)`. With `NONE` (the default) and `NATIVE`, the agent
uses the provider's native tool calling. With `TEXT` and `AUTO`, the agent uses a text
protocol instead: tools are described in the instructions and the model writes tool
calls as text blocks, which the agent parses. `Agent.register_block` and the `Block*`
signals belong to that protocol.

Text mode is not covered by the framework's guides, and it cannot be combined with
extensions, with a model handoff across modes, or with fallback models of a different
mode. Prefer the default unless you have a specific need for it.

## Diagnostic logging

### enable_logging

```python
enable_logging(path: str, stream_chunks: bool = False) -> None
```

Writes structured JSON-lines diagnostic events to `path`. Call it once at startup.
`stream_chunks=True` also logs every streamed text piece.

Model calls are logged as `model.invoke`, `model.ainvoke`, or `model.stream.start`,
`model.stream.chunk` and `model.stream.end`. Every event of one model call carries the
same `model_call_id`.

This log is best-effort and truncating. It is not a durable record; use the
[journal](journal.md) for that.

### disable_logging

```python
disable_logging() -> None
```

Stops logging and closes the log file.

```python
from synaptic import disable_logging, enable_logging

enable_logging("synaptic.jsonl")
model.invoke("Hello")
disable_logging()
```
