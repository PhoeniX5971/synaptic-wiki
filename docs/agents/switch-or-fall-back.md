---
title: Switch or fall back between models
---

# Switch or fall back between models

Use this when one model is not enough for a run: you want a backup if a provider is
down, or you want to move to a stronger model partway through.

## Fall back automatically

```python
from synaptic import Agent, Model, Provider
from synaptic.run import RetryPolicy

primary = Model(provider=Provider.OPENAI, model="gpt-4o-mini", api_key="...")
backup = Model(provider=Provider.CLAUDE, model="claude-sonnet-5-5", api_key="...")

agent = Agent(
    primary,
    tools=tools,
    fallbacks=[backup],
    retry=RetryPolicy(retries=2),
)
res = agent.run("Summarise the open tickets")
```

If a model call fails before producing any output, and the retries (if you configured
any) are used up, the run moves to the next fallback model and repeats that call. The
session, history, tools and task carry over.

## Switch on purpose

`agent.handoff(model)` moves the run to another model at the next turn boundary.

```python
stronger = Model(provider=Provider.CLAUDE, model="claude-opus-5-5", api_key="...")

# For example: after the first tool result, continue on the stronger model.
agent.on("tool_end", lambda call, result: agent.handoff(stronger))
```

The session, history, tools and task stay the same, there is no new user prompt, and a
stream being consumed simply continues.

## What to know

- **Output is never replayed.** A failure after the model has started producing output
  is not retried and does not trigger a fallback. The partial response is kept in
  history and the error is raised.
- **`ValueError` and `TypeError` do not trigger a fallback.** They mean the request
  itself is wrong, and another model would fail the same way.
- **Every run starts on the primary model again.** During a long outage, that costs one
  failed call per run. Use `handoff` to move for good.
- **Each model must be its own `Model` instance** and must not be in use elsewhere.
- **The response in progress finishes on the current model.** A handoff takes effect at
  the next turn.
- **Instructions**: the target keeps its own instructions, or inherits the agent's if
  it has none.
- **History is shared across providers.** Tool calls made by one provider are sent to
  the next in its own format. For a tool call made by another provider, Gemini has no
  thought signature; Synaptic sends Google's documented placeholder, which Google notes
  can lower answer quality for that turn.
- **All models in one agent must use the same signal mode.**
- A `fallback` event (`source, target`) fires on fallback. The
  [ledger](../operations/replay-and-compare-runs.md) and the
  [journal](../operations/record-runs.md) record both fallbacks and handoffs.

## Reference

- [`Agent`](/api/agent#agent) (`fallbacks`, `retry`)
- [`Agent.handoff`](/api/agent#agenthandoff)
- [`RetryPolicy`](/api/run#retrypolicy)
