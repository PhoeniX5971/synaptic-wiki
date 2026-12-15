---
title: Ledger, retry and workflows
---

# Ledger, retry and workflows

`Ledger` and `ThreadScheduler` are importable from `synaptic`. Everything on this page
is importable from `synaptic.run`.

## Ledger

```python
Ledger(entries: Iterable[dict] | None = None, sink: Callable[[dict], Any] | None = None)
```

An append-only, ordered record of what an agent's runs did. Entries are never edited
or removed. Attach it with `Agent(model, ledger=ledger)`.

- `entries`: existing entries to start from.
- `sink`: called with each entry as it is appended. A failing sink raises a
  `RuntimeWarning` and does not interrupt the run.

| Member | Meaning |
| --- | --- |
| `entries` | Property. A copy of all entries, in order. |
| `of(*kinds) -> list[dict]` | The entries of the given kinds. |
| `summary() -> dict` | Totals: `runs`, `outcomes`, `model_calls`, `tool_calls` (the names, in order), `tool_errors`, `input_tokens`, `output_tokens`, `reasoning_tokens`, `cached_tokens`, `model_ms`, `tool_ms`. |
| `fork(seq=None) -> Ledger` | An independent copy up to and including entry `seq`. All entries when `None`. |
| `to_list() -> list[dict]` | The entries as plain dicts. |
| `Ledger.from_list(entries, sink=None) -> Ledger` | Rebuild a ledger. |
| `append(kind, **data) -> dict` | Add an entry of your own. |
| `attach(agent)` | Record an agent's runs. Returns a subscription; close it to stop. One ledger per agent at a time. |

Every entry has `seq`, `at` (UTC ISO time), `kind` and `session_id`. The kinds are
listed in the [Replay and compare runs guide](/docs/operations/replay-and-compare-runs#entries).

```python
from synaptic import Agent, Ledger

ledger = Ledger()
agent = Agent(model, tools=tools, ledger=ledger)
agent.run("Add 2 and 3")
print([entry["kind"] for entry in ledger.entries])
# ['run_start', 'input', 'model', 'tool_start', 'tool_end', 'model', 'run_end']
```

## replay

```python
replay(ledger: Ledger, agent) -> Ledger
```

Sends the recorded inputs of each run in `ledger` to `agent`, synchronously, and
returns a new ledger of what happened. The agent's tools are really executed. Text
inputs are re-sent, with images and audio that were recorded as paths or URLs.

## areplay

```python
async areplay(ledger: Ledger, agent) -> Ledger
```

The async form of `replay`.

## compare

```python
compare(before: Ledger, after: Ledger) -> dict
```

Returns `{"before": summary, "after": summary, "same_tool_sequence": bool, "delta": {...}}`.
`delta` holds the numeric differences, after minus before.

```python
from synaptic.run import compare, replay

fresh = replay(ledger, other_agent)
print(compare(ledger, fresh)["delta"])
```

## RetryPolicy

```python
RetryPolicy(
    retries: int = 3,
    delay: float = 0.5,
    *,
    multiplier: float = 2.0,
    max_delay: float = 30.0,
    jitter: float = 0.2,
    deadline: float = 60.0,
    exceptions: Any = None,
    predicate: Callable[[BaseException], bool] | None = None,
)
```

When and how often to repeat a failed model call. Pass it as `Agent(retry=...)`.

| Parameter | Meaning |
| --- | --- |
| `retries` | Maximum repeats after the first attempt. |
| `delay` | Seconds before the first repeat. |
| `multiplier`, `max_delay` | Each further delay is multiplied by `multiplier`, up to `max_delay` seconds. |
| `jitter` | Random variation applied to each delay. |
| `deadline` | Total seconds allowed for the call including repeats. |
| `exceptions` | Exception types that may be retried. |
| `predicate` | Your own test of whether an error is temporary. Defaults to [`transient`](#transient). |

A server-supplied retry-after is treated as a minimum: if it exceeds `max_delay` or the
remaining deadline, the call is not retried early. Invalid values (negative counts or
delays, non-finite timing) raise `ValueError`.

Inside an agent, a call is repeated only if it failed before producing any output.
Tool effects are never repeated.

```python
from synaptic import Agent
from synaptic.run import RetryPolicy

agent = Agent(model, retry=RetryPolicy(retries=3, delay=0.5))
```

## transient

```python
transient(error: BaseException) -> bool
```

Whether an error is a temporary connection, timeout, rate-limit or server failure:
connection and timeout errors, HTTP 408, 429 and 5xx, the SDKs' connection, timeout and
rate-limit errors, and HTTP transport errors. Authentication, validation and
programming errors are not. A status-less SDK `APIError` is not treated as temporary.

## Retry

```python
Retry(model, max_retries=3, delay=0.5, exceptions=None, retry_safe=False, **options)
```

Wraps a `Model` so that `invoke`, `ainvoke` and `astream` repeat a generation that
failed before any output. `options` are the keyword arguments of `RetryPolicy`.

- A call with `autorun` on is not repeated, because tool effects could be repeated.
- Failed attempts are kept in `history.failed_attempts`, not in the conversation.
- For an agent, use `Agent(retry=RetryPolicy(...))` with the plain model instead. A
  `Retry` wrapper only takes effect for synchronous `Agent.run`.

```python
from synaptic.run import Retry

safe = Retry(model, max_retries=3, delay=0.5)
res = safe.invoke("Hello")
```

## retry

```python
retry(max_retries=3, delay=0.5, exceptions=(Exception,), **options)
```

A general-purpose decorator that repeats a sync or async function. By default it
retries on any `Exception`, so you are responsible for the function being safe to
repeat.

## Flow

```python
Flow(max_steps: int = 50, scheduler=None)
```

A directed graph of named nodes. A node is a callable `node(state)` or an
[`Agent`](agent.md). If a callable returns a [`NodeResult`](#noderesult), the flow
continues at `NodeResult.next` with `NodeResult.output` as the new state. Otherwise the
flow continues at the node's `next`, if it was registered with one, and ends if not.

| Method | Meaning |
| --- | --- |
| `node(name)` | Decorator that registers a function as a node. |
| `add(name, fn, next=None, *, prompt=None, save=None)` | Register a callable or an agent. `next` is the node that follows: a name, or a function of the node's output (and, as a second parameter, the run's context) that returns a name or `None`. `prompt` and `save` are those of [`Stage`](#stage). |
| `entry(name)` | Set the node where the flow starts. Required. |

Running, events, pausing and the attributes `result` and `paused` are the same as for
`Pipeline`; see [Running stages](#running-stages).

**Raises**

- `ValueError` when no entry node is set, or a node name is not registered.
- `RuntimeError` when `run` meets an async node, or the flow exceeds `max_steps`.

```python
from synaptic.run import Flow, NodeResult

flow = Flow()

@flow.node("draft")
def draft(topic):
    return NodeResult(output=f"Draft about {topic}", next="review")

@flow.node("review")
def review(text):
    return text.upper()

flow.entry("draft")
print(flow.run("Synaptic"))   # DRAFT ABOUT SYNAPTIC
```

## NodeResult

```python
NodeResult(output: Any, next: str | None = None)
```

A dataclass: the return value of a `Flow` node. `output` is passed as state to the next
node; `next` names it. `next=None` stops the flow with `output` as the result.

## Pipeline

```python
Pipeline(steps: list, scheduler=None)
```

A linear sequence of stages. Each stage receives the previous stage's output. A stage is
a callable, an [`Agent`](agent.md), or a `(name, stage)` pair. Unnamed stages are
`step_1`, `step_2`, ... Duplicate names raise `ValueError`.

```python
from synaptic.run import Pipeline

pipeline = Pipeline([lambda x: x.strip(), lambda x: x.upper()])
print(pipeline.run(" hello "))   # HELLO
```

## Running stages

`Flow` and `Pipeline` share these.

| Method | Meaning |
| --- | --- |
| `run(state=None, *, context=None, start=None, abort=None)` | Run in the calling thread. Returns the last output, or `None` while paused. Raises `RuntimeError` when a callable stage is async. |
| `async arun(state=None, *, context=None, start=None, abort=None)` | The same with sync or async stages. |
| `astream(state=None, *, context=None, start=None, abort=None)` | Async iterator of [`ResponseChunk`](memory.md). Yields every agent stage's chunks with `extensions["stage"]` set; `is_final` marks the end of one stage. The last output is in `result` afterwards. |
| `resume(value=None, *, approve=None, stage=None, context=None, abort=None)` | Continue from the paused stage, then run the rest. `value` and `approve` go to that stage's agent. Pass `stage`, and `context` if you use one, when the object was rebuilt after a restart. |
| `async aresume(...)`, `astream_resume(...)` | The awaited and streamed forms of `resume`. |
| `on(event, fn)` | Observe `stage_start(name, input)`, `stage_end(name, output)` and `paused(info)`. Returns a subscription. |

- `context`: a dict or object shared by every stage of this run; an empty dict when
  omitted. A callable stage or `next` function whose second positional parameter has no
  default receives it. A paused run keeps it for `resume`.
- `start`: the name of the stage to begin at; it receives `state`.
- `abort`: an event; when set, the running agent stops, no further stage starts and the
  run raises `asyncio.CancelledError`.
- `result`: the last output of the most recent `astream` or `arun`.
- `paused`: `None`, or `{"stage", "call_id", "name", "prompt", "data"}` while a stage's
  agent is waiting for a person.

**An agent stage** is asked the incoming state: text as it is, a Pydantic object or any
other value as JSON. It passes on its final-answer object when it ended through
[`FinalAnswer`](extensions.md#finalanswer), otherwise its message.

**With the journal on**, all stages share one `run_id`, every entry carries `stage`, and
`stage_start` (`input`) and `stage_end` (`output`, and `context` when it is not empty and
JSON can hold it) entries are written.

### Stage

`Stage(step, prompt=None, save=None)`, from `synaptic.run`. Wraps a pipeline step or
flow node to connect it to the run's context.

| Field | Meaning |
| --- | --- |
| `step` | The callable or agent. |
| `prompt` | `prompt(state, context)` returns the stage's input, replacing the previous output. |
| `save` | The context key that receives the stage's output: an item for a dict, an attribute for an object. |

```python
Pipeline([("research", Stage(researcher, save="notes")), ("write", writer)])
```

See [Chain agents into a pipeline](/docs/agents/chain-agents).

## ThreadScheduler

See [`ThreadScheduler`](tools.md#threadscheduler). `Flow` and `Pipeline` accept one as
`scheduler` to run synchronous steps on worker threads during `arun`.
