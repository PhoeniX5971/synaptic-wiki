---
title: Run an agent
---

# Run an agent

Use an `Agent` when the model should use tools and keep going until the task is done.
The agent calls the model, runs the tools it asks for, puts the results in the
conversation, and calls the model again. It stops when the model answers without
asking for a tool.

## Example

```python
from synaptic import Agent, Model, Provider, autotool

@autotool("Add two integers")
def add(a: int, b: int) -> int:
    return a + b

model = Model(
    provider=Provider.OPENAI,
    model="gpt-4o-mini",
    api_key="...",
    instructions="Use the tools for arithmetic.",
)
agent = Agent(model, tools=[add], max_turns=5)

res = agent.run("Add 7 and 8, then explain the answer")
print(res.message)
print(agent.spent)
```

## Three ways to run, one loop

| Method | Kind | Returns |
| --- | --- | --- |
| `agent.run(prompt)` | synchronous | the final `ResponseMem` |
| `await agent.arun(prompt)` | async | the final `ResponseMem` |
| `agent.astream(prompt)` | async iterator | `ResponseChunk` objects as they arrive |

All three follow the same loop, so turn limits, tools, handoff and context behave
identically. `run` makes ordinary non-streaming model calls. `astream` streams. `arun`
is `astream` read to the end for you, so `text_delta` handlers fire during `arun` too.

## What to know

- **Give the tools to the agent**, not only to the model: `Agent(model, tools=[...])`.
- **`max_turns` defaults to 10.** It limits how many times the model is called in one
  run. When it runs out, the run raises
  [`BudgetExceeded`](/api/errors#budgetexceeded) and the session's outcome is
  `exhausted`. For limits on tokens, cost or time, see
  [Limit and retry a run](limit-and-retry-a-run.md).
- **Use `arun` or `astream` for async tools and parallel tools.** `run` is fully
  synchronous and cannot await.
- **One running agent per `Model`.** Each running agent needs its own `Model` instance.
  A second run on a model that is in use is refused.
- **A tool that raises ends the run by default.** See
  [Send failures back to the model](../models/give-the-model-tools.md#send-failures-back-to-the-model).
- **The session records how the run ended.** `agent.session.state` is `done`,
  `failed`, `cancelled`, `exhausted` or `paused` afterwards, and `agent.session.outcome`
  is `completed`, `failed`, `cancelled`, `exhausted` or `paused`.
- **The agent leaves the model as it found it.** After each run the model has its own
  instructions back and none of the agent's extension tools, so you can keep one
  long-lived `Model` and build a new `Agent` per request, one request at a time.

## Stream the run

```python
import asyncio

async def main():
    async for chunk in agent.astream("Add 7 and 8, then explain the answer"):
        if chunk.function_call:
            print(f"\n[calling {chunk.function_call.name}]")
        elif not chunk.is_final:
            print(chunk.text, end="", flush=True)

asyncio.run(main())
```

Each model turn ends with a chunk that has `is_final=True` and repeats that turn's full
text, so skip those when printing pieces. If you only want the text, subscribe to the
`text_delta` event and call `arun`:

```python
agent.on("text_delta", lambda text: print(text, end="", flush=True))
res = await agent.arun("Add 7 and 8, then explain the answer")
```

## Watch what the agent does

```python
agent.on("tool_start", lambda call: print("tool:", call.name, call.args))
agent.on("tool_end", lambda call, result: print(result.get("result"), result["latency_ms"], "ms"))
agent.on("step_end", lambda response: print("model answered:", response.message))
```

The full list of events is in [Listen to events](../operations/listen-to-events.md).

## Change tools and instructions while it lives

```python
agent.add_tools(search, fetch)      # offered from the next turn
agent.remove_tools("fetch")
agent.instructions = "Answer in French."
```

## Stop a run

Pass an `asyncio.Event` as `abort` to `run`, `arun` or `astream` and set it to stop. It is checked before and after each model call and between tool calls. A
blocking tool function that is already running is not interrupted.

## Reference

- [`Agent`](/api/agent#agent), [`Agent.run`](/api/agent#agentrun), [`Agent.arun`](/api/agent#agentarun), [`Agent.astream`](/api/agent#agentastream)
- [`Session`](/api/memory#session)
- [Agent events](/api/events#agent-events)
