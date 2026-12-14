---
title: Agent
---

# Agent and run control

## Agent

```python
Agent(
    model: Model,
    tools: list[Tool] | None = None,
    tool_registry: ToolRegistry | None = None,
    session: Session | None = None,
    max_turns: int = 10,
    permission: Callable[..., Any] | None = None,
    events: EventBus | None = None,
    signals: EventBus | None = None,
    signal_mode: SignalMode = SignalMode.NONE,
    max_protocol_retries: int = 2,
    executor=None,
    policy_required: bool = False,
    max_parallel_tools: int = 1,
    ledger=None,
    context=None,
    tool_errors: str = "raise",
    extensions=None,
    retry=None,
    journal=None,
    budget=None,
    fallbacks=None,
)
```

A multi-turn tool loop around a [`Model`](model.md#model): model call, tool calls, tool
results, next model call, until the model answers without asking for a tool.

| Parameter | Meaning |
| --- | --- |
| `model` | The model to run on. It must not be in use by another running agent. |
| `tools` | The agent's tools. |
| `tool_registry` | A [`ToolRegistry`](tools.md#toolregistry) to take tools from. `tools` are registered into it. |
| `session` | The [`Session`](memory.md#session) to run on. A new one by default. The model's history is set to the session's. |
| `max_turns` | Maximum model calls in one run. |
| `permission` | Callback `permission(name, args)` or `permission(name, args, call_id)` deciding whether a tool may run. Returns a bool or an [`Approval`](#approval), or raises [`Pause`](#pause). May be async on async runs. |
| `events` | The [`EventBus`](events.md#eventbus) for agent events. A new one by default. |
| `signals`, `signal_mode`, `max_protocol_retries` | Streaming signal events and the text tool protocol. See [Signals](events.md#signals). |
| `executor` | An [`Executor`](tools.md#executor) that runs tool calls. `LocalExecutor()` by default. |
| `policy_required` | When `True`, a tool call on an agent with no `permission` callback raises `PermissionError`. |
| `max_parallel_tools` | How many parallel-safe tool calls may run at once. `1` means sequential. |
| `ledger` | A [`Ledger`](run.md#ledger) that records every run. |
| `context` | A function `context(entries, task) -> entries` choosing what each model call sees. |
| `tool_errors` | `"raise"`: a tool exception ends the run. `"return"`: it is sent to the model as an error result. |
| `extensions` | A list of [`Extension`](extensions.md#extension) objects. |
| `retry` | A [`RetryPolicy`](run.md#retrypolicy) for model calls that fail before any output. |
| `journal` | A [`Journal`](journal.md#journal) for this agent only. |
| `budget` | A [`Budget`](cost.md#budget) limiting each run. |
| `fallbacks` | Models to continue on if a model call fails before any output. |

**Raises**

- `RuntimeError` when `model` is in use.
- `ValueError` when `max_turns < 1`, `tool_errors` is not `"raise"` or `"return"`, tool
  names clash between the agent's tools and its extensions, extensions are combined
  with a text signal mode, or a fallback model uses a different signal mode.

**Attributes and properties**

| Name | Meaning |
| --- | --- |
| `model` | The model currently in use. |
| `session` | The agent's `Session`. |
| `events` | The agent's `EventBus`. |
| `task` | The session's task dict. The same object as `session.task`. |
| `instructions` | The agent's base instructions. Assignable. Extensions append to them every turn. |
| `spent` | The current run's totals: `model_calls`, `tool_calls`, `input_tokens`, `output_tokens`, `cached_tokens`, `cost` (or `None` without prices), `seconds`. |
| `extensions`, `fallbacks` | Tuples of what was passed in. |
| `max_turns`, `max_parallel_tools`, `tool_errors`, `budget`, `retry`, `journal`, `permission`, `context` | The constructor values. |

```python
from synaptic import Agent, Model, Provider, autotool

@autotool("Add two integers")
def add(a: int, b: int) -> int:
    return a + b

model = Model(provider=Provider.OPENAI, model="gpt-4o-mini", api_key="...")
agent = Agent(model, tools=[add], max_turns=5)
print(agent.run("Add 7 and 8").message)
```

### Agent.run

```python
run(prompt: str | None, role: str = "user", abort=None, **kwargs) -> ResponseMem
```

Runs the loop synchronously, with non-streaming model calls and tools executed inline.

- `prompt`: the user message. `None` continues from the stored history.
- `abort`: an event checked before and after each model call and between tool calls.
- Other keyword arguments, such as `images=` and `audio=`, go to the model call.

**Returns** the final [`ResponseMem`](memory.md#responsemem). If the run ended through
a final-answer tool, `output` and `output_name` are set. If the run paused, `paused`
holds the waiting call.

**Raises**

- [`BudgetExceeded`](errors.md#budgetexceeded) when `max_turns` or a `Budget` limit is
  exceeded.
- `RuntimeError` when the session is already running, or when an async tool is reached.
- The tool's exception, when a tool raises and failures are not returned to the model.
- The provider SDK's exception, when a model call fails and retries and fallbacks are
  used up.
- `ValueError` when the history holds an unresolved tool exchange. That includes a
  paused call that has not been resumed: use [`resume`](#agentresume) for it.

Events: `tool_start`, `tool_end`, `tool_error`, `step_end`, the approval events, and
the events of any extensions. `text_delta` is not fired by `run`.

### Agent.arun

```python
async arun(prompt: str | None, role: str = "user", abort=None, **kwargs) -> ResponseMem
```

The async form. It is `astream` read to the end: `text_delta` and `reasoning_delta`
handlers fire, async tools and async permission callbacks work, and parallel tool
dispatch applies. Same return value and exceptions as `run`.

### Agent.astream

```python
async astream(prompt: str | None, role: str = "user", abort=None, **kwargs)
    -> AsyncIterator[ResponseChunk]
```

Runs the loop and yields [`ResponseChunk`](memory.md#responsechunk) objects across all
model turns. Each model turn ends with a chunk that has `is_final=True`. A run that
ends through a final-answer tool yields one extra last chunk whose `extensions` hold
`output` and `output_name`. A pause arrives as a final chunk whose
`extensions["paused"]` holds the details. The final response is the last entry of
`agent.session.history.entries`.

```python
async for chunk in agent.astream("Add 7 and 8, then explain"):
    if not chunk.is_final:
        print(chunk.text, end="")
```

### Agent.on

```python
on(event: str, fn) -> Subscription
```

Subscribes `fn` to an [agent event](events.md#agent-events). The same as
`agent.events.on`. The returned subscription has `.close()`.

### Agent.steer

```python
steer(message, role: str = "user", *, images=None, audio=None) -> None
```

Gives a running agent more input. `message` is a string or a
[`UserMem`](memory.md#usermem). It is added to the conversation at the next turn
boundary, before the next model call. Safe to call from another task, thread or event
handler.

**Raises** [`NotRunning`](errors.md#notrunning) when no run is in progress.

Event: `steer_applied(count)`.

### Agent.resume

```python
resume(value: Any = None, *, approve: bool | None = None, **kwargs) -> ResponseMem
```

Continues a paused run.

- `approve=True`: run the waiting tool call now, skipping the permission check that
  paused it.
- `approve=False`: refuse it. The model receives `"Denied by reviewer"`, followed by
  `value` as the reason when given.
- Otherwise `value` becomes the waiting tool call's result.

Calls of the same response that had not started run afterwards, and the loop
continues.

**Raises** `RuntimeError` when the session has no paused tool call.

### Agent.aresume

```python
async aresume(value: Any = None, *, approve: bool | None = None, **kwargs) -> ResponseMem
```

The async form of `resume`.

### Agent.astream_resume

```python
astream_resume(value: Any = None, *, approve: bool | None = None, **kwargs)
    -> AsyncIterator[ResponseChunk]
```

Continues a paused run and streams the continuation.

### Agent.handoff

```python
handoff(model: Model) -> None
```

Moves the run to another model at the next turn boundary, with the same session,
history, tools and task. Called outside a run, it applies at the first turn of the
next run. The target keeps its own instructions, or inherits the agent's if it has
none.

**Raises** `ValueError` when the target uses a different signal mode. A target that is
in use fails the run with `RuntimeError` at the boundary where the switch happens.

### Agent.as_tool

```python
as_tool(name: str, description: str, *, sync: bool = False) -> Tool
```

Returns a tool that delegates to this agent. The tool takes one argument, `task: str`,
runs this agent's loop on it, and returns the final message, or the structured result
if the run ended through a final-answer tool. Use `sync=True` when the lead agent runs
with `Agent.run`.

### Agent.add_tools

```python
add_tools(*tools: Tool) -> None
remove_tools(*names: str) -> None
tool_names() -> set
```

Change the agent's tools between turns. Added tools are offered from the next turn.
`tool_names()` returns the names currently offered, extension tools included.

### Agent.finish

```python
finish(output: Any, name: str = "final", data: Any = None) -> None
```

Called from inside a tool: ends the run after the current batch of tool calls, with
`output` as the run's result (`response.output`) and `name` as `response.output_name`.
`data` is the JSON-compatible form kept on the session; it defaults to `output`.

### Agent.notify

```python
notify(event: str, *args) -> None
```

Queues an event from inside a synchronous tool. It is delivered on `agent.events`
right after the current batch of tool calls, even if the batch failed. Called outside a
run, it is delivered when the next run starts.

### Agent.blockers

```python
blockers(final: bool = False) -> list[str]
```

The messages from extensions that currently refuse to let the run finish. Empty when
nothing blocks.

### Agent.register_block

```python
register_block(name: str, handler=None) -> None
```

Registers a named text block for the text signal protocol. Raises `RuntimeError`
unless the agent was built with a text signal mode. See [Signals](events.md#signals).

## subagent

```python
subagent(name: str, description: str, source: Any, *, sync: bool = False) -> Tool
```

Builds a delegation tool from an `Agent` or from a zero-argument function that returns
a new `Agent`.

- With an agent, delegations reuse it: it keeps its memory and runs one at a time.
- With a factory, each call gets a fresh agent, and the tool is marked parallel-safe.

If the delegate runs out of turns or fails, the lead sees a tool failure. If the
delegate pauses, the lead pauses.

```python
from synaptic import Agent, subagent

research = subagent(
    "research",
    "Research a topic",
    lambda: Agent(make_model(), tools=[search]),
)
lead = Agent(lead_model, tools=[research], max_parallel_tools=3)
```

## Approval

```python
Approval(allow: bool = True, reason: str | None = None, args: dict | None = None)
```

A frozen dataclass: what a permission callback may return in place of a bool.

| Member | Meaning |
| --- | --- |
| `Approval.deny(reason=None)` | Deny the call. `reason` is told to the model. |
| `Approval.edit(args, reason=None)` | Allow the call, but run it with `args`. They are validated like the model's own. |
| `allow`, `reason`, `args` | The fields. |
| `denial` | The text the model receives: `"Permission denied: <reason>"`, or `"Permission denied"`. |

```python
from synaptic import Approval

def review(tool_name, args, call_id):
    if tool_name == "drop_table":
        return Approval.deny("Not on the production database")
    return True
```

## Pause

```python
Pause(prompt: str = "", **data)
```

An exception to raise from a tool or a permission callback to stop the run and wait
for a person. The run ends cleanly with `session.outcome == "paused"`, and the waiting
call is on `response.paused` as `{"call_id", "name", "prompt", "data"}`. Continue with
[`Agent.resume`](#agentresume).

`Pause` derives from `BaseException`, so `except Exception` handlers and returned
tool-error handling do not swallow it.

```python
from synaptic import Pause

def permission(name, args):
    if name == "send_payment":
        raise Pause("Approve this payment?", amount=args["amount"])
    return True
```
