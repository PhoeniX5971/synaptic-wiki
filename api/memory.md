---
title: Memory, history and session
---

# Memory, history and session

## Memory

```python
Memory(message: str, created, role: str, content=None)
```

The base class for one conversation entry.

| Field | Meaning |
| --- | --- |
| `message` | The text. |
| `created` | A timestamp (`datetime`), or `None`. |
| `role` | `"user"`, `"assistant"` or `"system"`. |
| `content` | Optional [`ContentBlock`](model.md#contentblock) items: image, audio and resource references. |

## UserMem

```python
UserMem(message: str, created, role: str = "user", content=None)
```

A user or system entry. `role` defaults to `"user"`.

```python
from synaptic import UserMem

entry = UserMem("Summarise the report", None)
```

## ResponseMem

```python
ResponseMem(
    message: str,
    created,
    tool_calls: list[ToolCall] | None = None,
    tool_results: list | None = None,
    role: str = "assistant",
    input_tokens: int | None = None,
    output_tokens: int | None = None,
    finish_reason: str | None = None,
    extensions: dict | None = None,
    content=None,
    reasoning_tokens: int | None = None,
    cached_tokens: int | None = None,
    cache_write_tokens: int | None = None,
    reasoning: str = "",
)
```

An assistant entry. This is what `Model.invoke`, `Model.ainvoke`, `Agent.run` and
`Agent.arun` return. A response holds its tool calls and their results together.

| Field | Meaning |
| --- | --- |
| `message` | The answer text. |
| `reasoning` | Reasoning (thinking) text the provider returned. Never sent back as context. |
| `tool_calls` | The [`ToolCall`](tools.md#toolcall) objects the model asked for. |
| `tool_results` | One record per executed call: `{"name", "call_id", "result"}` or `{"name", "call_id", "error"}`. |
| `input_tokens` | Every token sent, cached or not. |
| `output_tokens` | Every token generated, reasoning included. |
| `reasoning_tokens` | The part of `output_tokens` spent reasoning, or `None` when not reported separately. |
| `cached_tokens` | The part of `input_tokens` read from the prompt cache, or `None`. |
| `cache_write_tokens` | The part of `input_tokens` written to the cache (Anthropic only). |
| `finish_reason` | Normalized to `stop`, `length`, `tool_calls`, `content_filter` or `unknown`. A differing native reason is in `extensions["native_finish_reason"]`. |
| `latency_ms` | Duration of the model call. Not serialized; `None` on restored responses. |
| `output`, `output_name` | The result and name of the tool that ended an agent run, if one did. Otherwise `None`. |
| `extensions` | A JSON-compatible dict of extra data: execution state, provider metadata. |

| Member | Meaning |
| --- | --- |
| `paused` | Property. The tool call this response is waiting on a person for, as `{"call_id", "name", "prompt", "data"}`, or `None`. |
| `tool_outcomes` | Property. A copy of the per-call execution state, keyed by call ID. Each has `name` and `status`, and `latency_ms` when the executor ran. |
| `list_tool_calls()` | The names of the requested tools. |
| `get_tool_call(name)` | The first call with that name. Raises `IndexError` when there is none. |

Tool outcome statuses:

| Status | Meaning |
| --- | --- |
| `not_started` | The call's effect has not been started. |
| `started` | Execution was started; completion is not yet known. |
| `succeeded` | A validated result was received and saved. |
| `denied` | A refusal was recorded without running the tool. |
| `uncertain` | Execution had started when control was lost. Effects may have happened. |
| `reconciled` | You supplied an authoritative result. |

## ResponseChunk

```python
ResponseChunk(
    text: str,
    is_final: bool = False,
    function_call: Any | None = None,
    tool_call_delta: ToolCallArgsDelta | None = None,
    finish_reason: str | None = None,
    input_tokens: int | None = None,
    output_tokens: int | None = None,
    final: bool = False,
    extensions: dict[str, Any] = {},
    reasoning_tokens: int | None = None,
    cached_tokens: int | None = None,
    cache_write_tokens: int | None = None,
    reasoning: str = "",
)
```

A dataclass: one item yielded by `Model.astream` and `Agent.astream`.

| Field | Meaning |
| --- | --- |
| `text` | A piece of text. On the final chunk, the whole accumulated text. |
| `is_final` | `True` on the last chunk of a model turn. |
| `function_call` | A completed [`ToolCall`](tools.md#toolcall), when this chunk carries one. |
| `tool_call_delta` | A partial tool-call argument fragment, where the provider streams them. |
| `reasoning` | A piece of reasoning text. On the final chunk, all of it. |
| `finish_reason`, token counts | Set on the final chunk when available. |
| `extensions` | Extra data. On an agent stream: `output` and `output_name` on the chunk that reports a final answer; `paused` on the chunk that reports a pause. |
| `final` | Used by the text signal protocol. |

## ToolCallArgsDelta

```python
ToolCallArgsDelta(name: str, delta: str, snapshot: str)
```

A dataclass: a fragment of a tool call's arguments streamed before the call is
complete. `delta` is this fragment and `snapshot` is everything accumulated so far. A
partial fragment is never executable.

## History

```python
History(
    memory_list: list[Memory] | None = None,
    size: int = 10,
    on_truncate: Callable[[list[Memory]], None] | None = None,
    dedup_tools: bool = False,
    token_budget: int | None = None,
    token_counter=None,
    archive_limit: int | None = None,
)
```

A sliding window of conversation entries. It is the context a model sees.

| Parameter | Meaning |
| --- | --- |
| `memory_list` | Initial entries. |
| `size` | How many of the newest entries are kept. **The default is 10.** Older entries are dropped. |
| `on_truncate` | Called with the entries that were dropped. Without it, dropping emits a warning. |
| `dedup_tools` | Remove older tool results that match newer ones. Lossy; off by default. |
| `token_budget`, `token_counter` | An additional token limit on the window, using your counter. Both are needed together. |
| `archive_limit` | Upper bound on kept evidence (`recovery` and `failed_attempts`). Unbounded by default. Unresolved exchanges are never dropped. |

**Raises** `ValueError` when `size < 1`, when `token_budget` is given without
`token_counter`, or when `archive_limit` is negative.

| Member | Meaning |
| --- | --- |
| `entries` | The entries currently in the window. |
| `recovery` | Tool exchanges kept as evidence, including ones that left the window. |
| `failed_attempts` | Failed generation attempts recorded by `Retry`. Never sent to a provider. |
| `compiler` | Optional function `compiler(entries) -> entries` that projects the context per request. Assignable. |
| `add(memory)` | Append an entry and trim to `size`. |
| `window(size)` | Change `size` and trim. Raises `ValueError` when `size < 1`. |
| `effective_mems()` | What a provider would receive: budgeted, deduplicated, then compiled. |
| `enforce_budget()` | Trim to the size and token budget now. |
| `to_dict()` / `History.from_dict(value)` | Serialize and restore. Results and extensions must be JSON-compatible to encode as JSON. Counters, callbacks and compilers are not serialized. |
| `History.from_exchanges(exchanges, size=None, room=0, **options)` | Build a history from `(question, answer)` pairs. Without `size`, the window holds every entry plus `room` more. |

Truncation removes whole entries, so a tool call and its results are never separated.
A history is bound to the model or agent that uses it: build one per model or agent.

```python
from synaptic import History, UserMem

history = History(size=50, on_truncate=lambda dropped: archive.extend(dropped))
history.add(UserMem("hello", None))
```

## Session

```python
Session(
    id: str = <new uuid hex>,
    history: History = <new History>,
    metadata: dict[str, Any] = {},
    state: str = "idle",
    outcome: str | None = None,
    task: dict[str, Any] = {},
    extensions: dict[str, Any] = {},
    pending: list[UserMem] = [],
)
```

A dataclass: the state of one conversation or agent run.

| Field | Meaning |
| --- | --- |
| `id` | A unique ID. Generated when not given. |
| `history` | The conversation. |
| `metadata` | Your own data about the session, such as a user ID. |
| `state` | The run lifecycle: `idle`, `running`, `done`, `failed`, `cancelled`, `exhausted` or `paused`. |
| `outcome` | How the last run ended: `completed`, `failed`, `cancelled`, `exhausted` or `paused`. `None` before the first run. |
| `task` | Facts about the work, kept apart from the conversation. Yours to read and write; exposed as `agent.task`. |
| `extensions` | Per-extension saved state, keyed by extension name. |
| `pending` | Input given with `Agent.steer` that the run has not reached yet. |

| Method | Meaning |
| --- | --- |
| `to_dict()` | A JSON-compatible dict (version 1): ID, history, metadata, task, outcome, and extension state and pending input when present. |
| `Session.from_dict(value)` | Restore a session. It is always `idle`. Raises `ValueError` for an unsupported version. |
| `reset()` | Mark a finished session idle. History is kept. Raises `RuntimeError` when the session is running. |

A finished session accepts a new run directly; `reset()` is not required.

```python
import json
from synaptic import Session

saved = json.dumps(agent.session.to_dict())
session = Session.from_dict(json.loads(saved))
```

## complete_tool_call

```python
complete_tool_call(
    mem: ResponseMem,
    results: list | dict,
    history: History | None = None,
) -> None
```

Supplies the results of a response's tool calls yourself. Use it to settle an exchange
whose outcome Synaptic does not know, for example after a crash in the middle of a
tool, before the conversation continues.

- `results`: a mapping keyed by call ID, or a list. A list of records that each carry
  `call_id` may be in any order; a list without IDs must be complete and in call order.
- `history`: when given and the response is not already in it, the response is added.

Every call of the response must end up with exactly one result. Include results that
are already recorded unchanged.

**Raises** `ValueError` when a result would replace a different recorded one, when IDs
are missing, unexpected or contradictory, or when tagged and untagged records are
mixed. Nothing is changed when it raises.

```python
from synaptic import History, ResponseMem, ToolCall, complete_tool_call

call = ToolCall("add", {"a": 2, "b": 3}, id="call-1")
response = ResponseMem("", None, tool_calls=[call])
history = History([response])

complete_tool_call(response, {call.id: {"call_id": call.id, "result": 5}}, history)
```
