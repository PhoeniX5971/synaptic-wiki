---
title: Model and providers
---

# Model and providers

## Model

```python
Model(
    provider: Provider,
    model: str,
    temperature: float = 0.8,
    api_key: str = "",
    max_tokens: int = 1024,
    tools: list[Tool] | None = None,
    history: History | None = None,
    autorun: bool = False,
    automem: bool = False,
    blacklist: list[str] | None = None,
    location: str | None = None,
    project: str | None = None,
    instructions: str = "",
    response_format: ResponseFormat = ResponseFormat.NONE,
    response_schema: Any = None,
    base_url: str | None = None,
    tool_registry: ToolRegistry | None = None,
    executor=None,
    legacy_registry: bool = False,
    enforce_schema: bool | None = None,
    journal=None,
    prompt_cache=None,
)
```

The provider-neutral interface for one LLM configuration. It owns provider selection,
calls, streaming, optional memory writes and optional one-turn tool execution. Use
[`Agent`](agent.md#agent) for a loop that continues after tools return.

| Parameter | Meaning |
| --- | --- |
| `provider` | A [`Provider`](#provider) value. Selects the adapter. |
| `model` | The provider's model ID. |
| `temperature` | Sampling temperature. Not sent to Claude with Anthropic SDK 2. |
| `api_key` | The provider key. Not used by Vertex. |
| `max_tokens` | Maximum output tokens per call. Can be overridden per call. |
| `tools` | Tools bound to this model. |
| `history` | The [`History`](memory.md#history) used as context. A new empty one by default. |
| `autorun` | Run the tools the model asks for, for that one response. |
| `automem` | Write each prompt and response to `history`. |
| `blacklist` | Tool names that must not be executed. |
| `location`, `project` | Vertex AI configuration. |
| `instructions` | The system prompt. |
| `response_format` | [`ResponseFormat.NONE`](#responseformat) or `ResponseFormat.JSON`. |
| `response_schema` | Schema for JSON output: a Pydantic-style class or a JSON-schema dict. Required with `ResponseFormat.JSON`. |
| `base_url` | Endpoint address for OpenAI, DeepSeek and Universal OpenAI. |
| `tool_registry` | A [`ToolRegistry`](tools.md#toolregistry) to read tools from. A new empty one by default. |
| `executor` | An [`Executor`](tools.md#executor) that runs tool calls. [`LocalExecutor()`](tools.md#localexecutor) by default. |
| `legacy_registry` | Use the process-global registry instead of a scoped one. For compatibility only. |
| `enforce_schema` | For OpenAI-compatible adapters: send the schema as `json_schema` (`True`) or request only a JSON object (`False`). `None` uses the adapter's default: `True` for OpenAI, `False` for DeepSeek and Universal OpenAI. |
| `journal` | A [`Journal`](journal.md#journal) for this model only. |
| `prompt_cache` | `True`, or a cache-key string. Requests prompt caching where the provider needs to be asked. |

**Raises** `ValueError` when `response_format` is not `NONE` and `response_schema` is
missing. Constructing a model imports the provider's SDK, so the matching extra must be
installed.

**Attributes and properties**

| Name | Meaning |
| --- | --- |
| `history` | The model's `History`. Assigning a new one also updates the adapter. |
| `instructions` | The system prompt. Assignable. |
| `tools` | The tools currently offered, including registry tools. Read-only. |
| `last_response` | The most recent response, including a partial one after a failure. |
| `llm` | The provider adapter. `llm.capabilities` is a [`Capabilities`](#capabilities). |
| `provider`, `model`, `temperature`, `max_tokens`, `autorun`, `automem`, `blacklist` | The constructor values. |

```python
from synaptic import Model, Provider

model = Model(provider=Provider.OPENAI, model="gpt-4o-mini", api_key="...")
print(model.invoke("Hello").message)
```

### Model.invoke

```python
invoke(
    prompt: str | None,
    role: str = "user",
    images: list[str] | None = None,
    audio: list[str] | None = None,
    autorun: bool | None = None,
    automem: bool | None = None,
    **kwargs,
) -> ResponseMem
```

Runs one synchronous, non-streaming provider call.

- `prompt`: the message. `None` continues from history without adding a message.
- `role`: `"user"`, `"assistant"` or `"system"`.
- `images`, `audio`: lists of file paths or URLs.
- `autorun`, `automem`: override the model's settings for this call.
- `abort` (keyword): an event; the call rechecks it before each tool effect.
- Other keyword arguments are added to the provider request, for example `max_tokens`.

**Returns** a [`ResponseMem`](memory.md#responsemem).

**Raises**

- `ValueError` for an unknown role, or when history holds an unresolved tool exchange.
- [`UnsupportedCapability`](errors.md#unsupportedcapability) when the adapter does not
  accept the requested media.
- `RuntimeError` when the model or its history is in use by another task or thread,
  or when an async tool is reached through this synchronous call.
- The provider SDK's own exceptions, unchanged.
- With `autorun=True`, an exception from a tool. Results of calls that already
  finished remain on `model.last_response`.

### Model.ainvoke

```python
async ainvoke(prompt, role="user", images=None, audio=None,
              autorun=None, automem=None, **kwargs) -> ResponseMem
```

The async form of `invoke`. Internally it is `astream` read to the end. Same
parameters, return value and exceptions.

### Model.astream

```python
async astream(prompt, role="user", images=None, audio=None,
              autorun=None, automem=None, abort=None, **kwargs)
    -> AsyncIterator[ResponseChunk]
```

Yields [`ResponseChunk`](memory.md#responsechunk) objects as the provider produces
them. The last chunk has `is_final=True` and carries the full text, the finish reason
and the token counts.

`abort` is an `asyncio.Event`. When it is set, the stream stops and
`asyncio.CancelledError` is raised in the consumer.

```python
async for chunk in model.astream("Write a haiku"):
    if not chunk.is_final:
        print(chunk.text, end="")
```

### Model.propose

```python
propose(prompt: str | None = None, **kwargs) -> ResponseMem
async apropose(prompt: str | None = None, **kwargs) -> ResponseMem
```

Asks the model for tool calls without executing any of them, whatever `autorun` is set
to. Use it when your own code runs the tools. Supply the results with
[`supply_results`](#modelsupply_results).

### Model.supply_results

```python
supply_results(response: ResponseMem, results: list | dict) -> None
```

Records results for the tool calls of `response`. `results` is a mapping keyed by call
ID, or a list of records each with a `call_id`. Exactly one result per call is
required. A result that is already recorded cannot be replaced with a different one;
that raises `ValueError`.

```python
response = model.propose("What is 6 times 7?")
call = response.tool_calls[0]
model.supply_results(response, {call.id: {"call_id": call.id, "result": 42}})
```

### Model.bind_tools

```python
bind_tools(tools: list[Tool], *, replace: bool = False) -> None
unbind_tools(*names: str) -> None
```

Adds or removes tools on a live model. Binding a name that is already bound to a
different tool raises `ValueError` unless `replace=True`. `unbind_tools` removes
explicit bindings only; registry tools stay.

### Model.close

```python
close() -> None
async aclose() -> None
```

`close` disposes subscriptions and the synchronous client. `aclose` also closes the
async client.

## Provider

A string enum that selects the provider adapter.

| Member | Value | Extra |
| --- | --- | --- |
| `Provider.OPENAI` | `"openai"` | `openai` |
| `Provider.CLAUDE` | `"claude"` | `claude` |
| `Provider.GEMINI` | `"gemini"` | `gemini` |
| `Provider.VERTEX` | `"vertex"` | `vertex` |
| `Provider.DEEPSEEK` | `"deepseek"` | `deepseek` |
| `Provider.XAI` | `"xai"` | `xai` |
| `Provider.TOGETHER` | `"together"` | `together` |
| `Provider.UNIVERSAL_OPENAI` | `"universal_openai"` | `openai` |

Setup for each is in the [Providers guide](/docs/models/providers).

## ResponseFormat

A string enum for the output format of a `Model`.

| Member | Value | Meaning |
| --- | --- | --- |
| `ResponseFormat.NONE` | `"none"` | Free text. The default. |
| `ResponseFormat.JSON` | `"json"` | JSON text following `response_schema`. |

## Capabilities

```python
Capabilities(
    sync: bool = True,
    async_invoke: bool = True,
    streaming: bool = True,
    tools: bool = True,
    structured: bool = True,
    images: bool = False,
    audio: bool = False,
    native_call_ids: bool = True,
    async_transport: str = "native",
)
```

A frozen dataclass describing what an adapter implements. Read it from
`model.llm.capabilities`. It describes the adapter's transport; a particular model may
accept less.

`check(mode, *, images=None, audio=None, structured=False)` raises
[`UnsupportedCapability`](errors.md#unsupportedcapability) when a requested feature is
not implemented. `mode` is `"invoke"`, `"ainvoke"` or `"astream"`. `Model` calls it
before every request.

## ContentBlock

```python
ContentBlock(
    kind: Literal["text", "image", "audio", "resource"],
    uri: str | None = None,
    text: str | None = None,
    mime_type: str | None = None,
)
```

A frozen dataclass: a typed reference to a piece of content attached to a memory. A
text block needs `text`; any other kind needs `uri`. Violations raise `ValueError`.
`to_dict()` returns a plain dict.

Image and audio references are sent to providers that support them. A `resource` block
is kept in serialized history but is rejected when a request is sent.

## BaseModel

```python
class BaseModel(ABC)
```

The abstract base for provider adapters: `invoke(prompt, **kwargs) -> ResponseMem` and
`async astream(prompt, **kwargs)`. It is exported for typing and for writing an adapter.
It is not Pydantic's `BaseModel`.

## set_ensure_ascii

```python
set_ensure_ascii(value: bool) -> None
```

Chooses whether JSON text that Synaptic builds for providers (tool arguments, tool
results, structured output) escapes non-ASCII characters. The default is `False`:
characters are kept as they are. This is one setting for the whole process, not per
model.
