---
title: Track tokens and cost
---

# Track tokens, reasoning, caching and cost

Use this when you need to know what a call used, show a model's reasoning, lower input
cost with prompt caching, or turn token counts into money.

## Token counts

Every response, streamed or not, carries the same counts with the same meaning for
every provider.

```python
res = model.invoke("Hello")
print(res.input_tokens, res.output_tokens, res.reasoning_tokens, res.cached_tokens)
```

| Field | Meaning |
| --- | --- |
| `input_tokens` | Every token sent, whether or not it came from the provider's cache. |
| `cached_tokens` | The part of `input_tokens` read from the provider's prompt cache, or `None` when not reported. |
| `cache_write_tokens` | The part written to the cache on this call (Anthropic only). |
| `output_tokens` | Every token generated and billed as output, reasoning included. |
| `reasoning_tokens` | The part of `output_tokens` spent reasoning, or `None` when the provider does not report it separately. |

Claude and Vertex do not report a separate reasoning count. On a stream the counts are
on the final chunk.

## Reasoning text

When a provider returns the model's reasoning (also called thinking), Synaptic keeps it
apart from the answer.

```python
res = model.invoke(
    "Which option is safer?",
    thinking={"type": "enabled", "budget_tokens": 2000},   # Claude's own option
)
print(res.reasoning)   # the reasoning text
print(res.message)     # the answer only
```

While streaming, read `chunk.reasoning`. On an agent, subscribe with
`agent.on("reasoning_delta", fn)`.

- Whether a model reasons at all, and how to turn it on, is provider-specific. Pass the
  provider's own option as a keyword argument, as above.
- The readable reasoning text is never sent back as context. What Claude and Gemini
  require back for tool use (signed thinking blocks, thought signatures) is kept with
  the reply and returned automatically.

## Prompt caching

Providers charge less for input they have seen before. Synaptic reports cache use for
every provider and asks for caching where a provider has to be asked.

```python
model = Model(Provider.CLAUDE, "claude-sonnet-5-5", api_key="...", prompt_cache=True)
model = Model(Provider.OPENAI, "gpt-4o-mini", api_key="...", prompt_cache="tenant-42")
```

| Provider | Without the option | With `prompt_cache` |
| --- | --- | --- |
| Claude | No caching | Cache points after the tools, the system prompt and the last message |
| OpenAI | Automatic | A string is sent as `prompt_cache_key` |
| xAI | Automatic | A string is sent as the conversation ID |
| DeepSeek, Universal OpenAI, Together | Automatic where the service supports it | No change |
| Gemini, Vertex | Automatic (implicit caching) | No change |

- **Claude does not cache unless you set `prompt_cache`.**
- Caches match on an identical prefix. Keep the start of the request stable: put what
  changes at the end. Synaptic sends tools in a fixed order for this reason.
- Check `res.cached_tokens` to see whether the cache was hit.

## Cost

Synaptic does not ship prices. Supply a table, in price per million tokens.

```python
from synaptic import Price, Prices

prices = Prices({
    "gpt-4o-mini": Price(input=0.15, output=0.60, cached_input=0.075),
    "claude-sonnet": Price(input=3.0, output=15.0, cached_input=0.30, cache_write=3.75),
})

res = model.invoke("Hello")
print(prices.cost("gpt-4o-mini", res))   # cost of one response, or None if unpriced
```

- A model name matches the longest table key it starts with, so dated versions such as
  `gpt-4o-mini-2024-07-18` use their family's price.
- `cached_input` and `cache_write` default to the input rate.
- Reasoning tokens are part of `output_tokens` and are charged at the output rate.
- The numbers above are examples. Use your provider's current prices.

Where a price table plugs in:

- `Budget(max_cost=..., prices=prices)` caps what an agent run may spend. See
  [Limit and retry a run](../agents/limit-and-retry-a-run.md).
- `synaptic.persist("runs.db", prices=prices)` stores `cost` on every recorded model
  response. See [Record runs](../operations/record-runs.md).
- `prices.total(ledger.of("model"))` prices a recorded run.
- `agent.spent` holds the current run's totals, including `cost` when prices are known.

## Reference

- [`ResponseMem`](/api/memory#responsemem), [`ResponseChunk`](/api/memory#responsechunk)
- [`Model`](/api/model#model) (`prompt_cache`)
- [`Price`](/api/cost#price), [`Prices`](/api/cost#prices), [`Budget`](/api/cost#budget)
