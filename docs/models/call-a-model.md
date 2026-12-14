---
title: Call a model
---

# Call a model

Use `Model` when you want one request and one response: a question, a classification, a
rewrite. A `Model` holds one provider and model configuration.

## Example

```python
from synaptic import Model, Provider

model = Model(
    provider=Provider.OPENAI,
    model="gpt-4o-mini",
    api_key="...",
    instructions="Answer briefly.",
    max_tokens=2000,
)

res = model.invoke("What is a context window?")
print(res.message)
print(res.input_tokens, res.output_tokens, res.latency_ms)
```

From async code, use `ainvoke`. It returns the same kind of response.

```python
res = await model.ainvoke("What is a context window?")
```

## What to know

- **`invoke` is synchronous. `ainvoke` and `astream` are async.** `ainvoke` is `astream`
  read to the end for you.
- **`max_tokens` defaults to 1024.** Longer answers are cut off at that length unless
  you raise it, in the constructor or per call: `model.invoke("...", max_tokens=4000)`.
- **`temperature` defaults to 0.8.** With Anthropic SDK 2 it is not sent to Claude,
  because that SDK no longer accepts it.
- **Nothing is remembered by default.** Each `invoke` is independent. To keep a
  conversation, see [Keep a conversation](keep-a-conversation.md).
- **Provider options pass through.** Extra keyword arguments to `invoke`, `ainvoke` and
  `astream` are added to the provider request, for example
  `model.invoke("...", thinking={"type": "enabled", "budget_tokens": 2000})` for Claude.
- **A model serves one caller at a time.** `Model` and its `History` refuse concurrent
  calls from different tasks or threads. Create one `Model` per concurrent conversation.
- **Close it when you are done** in a long-lived process: `model.close()`, or
  `await model.aclose()` to close the async client as well.

## Images and audio

`invoke`, `ainvoke` and `astream` accept `images=` and `audio=` as lists of file paths
or URLs.

```python
res = model.invoke("Describe this image", images=["./diagram.png"])
```

Whether an adapter accepts images or audio is listed in the
[provider table](providers.md#what-each-adapter-supports). Media an adapter does not
support is refused before any request is sent, with
[`UnsupportedCapability`](/api/errors#unsupportedcapability).

## The response

`invoke` and `ainvoke` return a [`ResponseMem`](/api/memory#responsemem).

| Field | Meaning |
| --- | --- |
| `message` | The answer text. |
| `reasoning` | The model's reasoning text, when the provider returns it. Empty otherwise. |
| `tool_calls`, `tool_results` | Tools the model asked for, and their results if they ran. |
| `input_tokens`, `output_tokens` | Token counts. See [Track tokens and cost](track-tokens-and-cost.md). |
| `finish_reason` | `stop`, `length`, `tool_calls`, `content_filter` or `unknown`. |
| `latency_ms` | Duration of the model call. |

## Reference

- [`Model`](/api/model#model), [`Model.invoke`](/api/model#modelinvoke), [`Model.ainvoke`](/api/model#modelainvoke)
- [`Provider`](/api/model#provider)
- [`ResponseMem`](/api/memory#responsemem)
