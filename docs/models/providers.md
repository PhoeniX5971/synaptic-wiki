---
title: Providers
---

# Providers

Synaptic has eight provider adapters behind the same `Model` API. Pick one with the
`Provider` enum. Everything else in these guides (`invoke`, `astream`, tools, agents)
is the same for all of them.

| Provider | `Provider` value | Extra to install | SDK used |
| --- | --- | --- | --- |
| [OpenAI](#openai) | `Provider.OPENAI` | `openai` | `openai` |
| [Claude](#claude) | `Provider.CLAUDE` | `claude` | `anthropic` |
| [Gemini](#gemini) | `Provider.GEMINI` | `gemini` | `google-genai` |
| [Vertex AI](#vertex-ai) | `Provider.VERTEX` | `vertex` | `google-cloud-aiplatform` |
| [DeepSeek](#deepseek) | `Provider.DEEPSEEK` | `deepseek` | `openai` |
| [xAI](#xai) | `Provider.XAI` | `xai` | `xai-sdk` |
| [Together](#together) | `Provider.TOGETHER` | `together` | `together` |
| [Any OpenAI-compatible endpoint](#openai-compatible-endpoints) | `Provider.UNIVERSAL_OPENAI` | `openai` | `openai` |

Each extra is named in the table above. The install command is in
[Installation](../getting-started/installation.md).

Pass `api_key` explicitly. Synaptic does not load `.env` files.

## OpenAI

```python
from synaptic import Model, Provider

model = Model(
    provider=Provider.OPENAI,
    model="gpt-4o-mini",
    api_key="...",
)
```

- Structured output sends a `json_schema` response format, so output is constrained to
  your schema. Pass `enforce_schema=False` to request a plain JSON object instead.
- `prompt_cache="some-key"` is sent as `prompt_cache_key`. Caching itself is automatic.
- `base_url` is accepted if you need a different endpoint.

## Claude

```python
model = Model(
    provider=Provider.CLAUDE,
    model="claude-sonnet-5-5",
    api_key="...",
    max_tokens=4096,
)
```

Current model IDs: `claude-opus-5-5`, `claude-sonnet-5-5`, `claude-haiku-5-5`.

- **Prompt caching is off unless you pass `prompt_cache=True`.**
- With Anthropic SDK 2, `temperature` is not sent: the SDK no longer accepts it.
- Reasoning: pass Anthropic's `thinking` option per call, for example
  `model.invoke("...", thinking={"type": "enabled", "budget_tokens": 2000})`. Signed
  thinking blocks are returned to the provider with the tool-call turn they came from.
- Structured output uses a forced tool call.
- Images are supported. Audio is not.

## Gemini

```python
model = Model(
    provider=Provider.GEMINI,
    model="gemini-2.5-flash",
    api_key="...",
)
```

- Images and audio are supported. Local files are sent inline; URLs are downloaded and
  sent inline.
- Structured output uses a response schema, and tool declarations are not sent for
  that request.
- Thought signatures are kept and returned with the tool-call turn they came from.

## Vertex AI

```python
model = Model(
    provider=Provider.VERTEX,
    model="gemini-2.5-flash",
    project="my-gcp-project",
    location="us-central1",
)
```

- Vertex takes `project` and `location` instead of `api_key`. Authentication is the
  Google Cloud SDK's own credential setup.
- Audio is supported. Images are not.
- The Vertex SDK exposes no tool-call ID. Synaptic generates stable local IDs and
  matches tool results by function name.

## DeepSeek

```python
model = Model(
    provider=Provider.DEEPSEEK,
    model="deepseek-chat",
    api_key="...",
)
```

- Uses the OpenAI SDK against `https://api.deepseek.com`. Override with `base_url`.
- Structured output requests a JSON object by default. Pass `enforce_schema=True` to
  send your schema as `json_schema`.
- Images and audio are not supported.

## xAI

```python
model = Model(
    provider=Provider.XAI,
    model="grok-4-1-fast-reasoning-latest",
    api_key="...",
)
```

- Streams over the xAI SDK's native gRPC client.
- `prompt_cache="some-id"` is sent as the conversation ID. Caching is automatic.
- Images are supported. Audio is not.
- Create the model before any `asyncio.run(...)` call, or inside a running event loop.
  With xai-sdk 1.21 on CPython 3.13, constructing an xAI model in synchronous code
  after an earlier `asyncio.run()` has returned raises
  `RuntimeError: There is no current event loop`.

## Together

```python
model = Model(
    provider=Provider.TOGETHER,
    model="...",          # a Together model ID
    api_key="...",
)
```

- Streams through the SDK's `AsyncTogether` client; `invoke` uses the synchronous client.
- Structured output requests a JSON object.
- Whether images and audio work depends on the model you choose.

## OpenAI-compatible endpoints

Use `Provider.UNIVERSAL_OPENAI` for a local or hosted server that speaks the OpenAI
Chat Completions API, such as Ollama or vLLM.

```python
model = Model(
    provider=Provider.UNIVERSAL_OPENAI,
    model="llama",
    base_url="http://localhost:11434/v1",
    api_key="none",
)
```

- `base_url` is required in practice: it is the server's address.
- Structured output requests a JSON object by default, because many compatible servers
  reject `json_schema`. If yours supports it (vLLM with guided decoding, for example),
  pass `enforce_schema=True`. Whether the server honours the schema is up to the server.
- Tools, images and audio depend on the server and model.

## What each adapter supports

All eight adapters implement synchronous `invoke`, async `ainvoke`, streaming, tools
and structured JSON. This table describes the adapter. A particular model on an
endpoint may accept less.

| Adapter | Images | Audio | Tool-call IDs | Structured output |
| --- | --- | --- | --- | --- |
| OpenAI | yes | yes | native | JSON schema |
| Claude | yes | no | native | forced tool call |
| Gemini | yes | yes | native when supplied, generated otherwise | response schema |
| Vertex AI | no | yes | generated locally | response schema |
| DeepSeek | no | no | native | JSON object |
| xAI | yes | no | native | JSON schema |
| Together | depends on the model | depends on the model | native | JSON object |
| Universal OpenAI | depends on the server | depends on the server | native | JSON object |

You can read the same information in code:

```python
print(model.llm.capabilities)
```

## What is the same everywhere

- `invoke` and `ainvoke` return a `ResponseMem`; `astream` yields `ResponseChunk`.
- Tool calls have an ID, and each tool result is sent back in the provider's own form:
  `tool_call_id` for OpenAI-compatible providers and xAI, `tool_use_id` for Claude, the
  function-response ID for Gemini.
- Token counts mean the same thing for every provider. See
  [Track tokens and cost](track-tokens-and-cost.md).
- Finish reasons are normalized to `stop`, `length`, `tool_calls`, `content_filter` or
  `unknown`.

## Measured SDK versions

Each extra allows two major versions of its SDK. These are the versions the test gate
has been run against; versions in between are not measured.

| SDK | Locked and release-checked | Previous major, quality gate only | Allowed range |
| --- | --- | --- | --- |
| `openai` (also DeepSeek, Universal OpenAI) | 3.68 | 2.54 | `>=2.16,<4` |
| `anthropic` | 2.20 | 1.17 and 0.125 | `>=0.84,<3` |
| `google-genai` | 2.34 | 1.75 | `>=1.61,<3` |
| `google-cloud-aiplatform` | 2.12 | 1.165 | `>=1.71,<3` |
| `together` | 3.7 | 2.42 | `>=2.2,<4` |
| `xai-sdk` | 1.21 | none | `>=1.8,<2` |

The adapters are checked against these SDKs with recorded and fixture responses. No
live provider service has been measured. See [Status and limitations](../status.md).

## Reference

- [`Model`](/api/model#model), [`Provider`](/api/model#provider)
- [`Capabilities`](/api/model#capabilities)
