---
title: Quickstart
---

# Quickstart

This page builds a small application in five steps: a model, a tool, an agent, a
stream, and a conversation. It assumes you installed Synaptic with the `openai` extra, as described
in [Installation](installation.md). Any other provider works the same way; only the
`Model(...)` line changes.

## 1. Call a model

```python
from synaptic import Model, Provider

model = Model(
    provider=Provider.OPENAI,
    model="gpt-4o-mini",
    api_key="...",
    instructions="Be direct and useful.",
)

res = model.invoke("Say hello in one sentence")
print(res.message)
```

`Provider` selects the adapter. `model` is the provider's own model ID. `instructions`
is the system prompt. `invoke` returns a [`ResponseMem`](/api/memory#responsemem); the
text is in `res.message`.

## 2. Add a tool

A tool is a Python function the model may ask to call. `autotool` builds the parameter
schema from the type hints.

```python
from synaptic import autotool

@autotool("Add two integers")
def add(a: int, b: int) -> int:
    return a + b

model = Model(
    provider=Provider.OPENAI,
    model="gpt-4o-mini",
    api_key="...",
    tools=[add],
    autorun=True,
)

res = model.invoke("Use a tool to add 7 and 8")
print(res.tool_calls)     # what the model asked for
print(res.tool_results)   # [{"name": "add", "call_id": "...", "result": 15}]
```

`autorun=True` runs the requested tools for that one response. The model does not see
the results unless you call it again. An agent does that for you.

## 3. Run an agent

```python
from synaptic import Agent

model = Model(provider=Provider.OPENAI, model="gpt-4o-mini", api_key="...")
agent = Agent(model, tools=[add], max_turns=5)

res = agent.run("Add 7 and 8, then explain the answer")
print(res.message)
```

The agent calls the model, runs the tools it asks for, sends the results back, and
repeats until the model answers without asking for a tool. Give the tools to the
`Agent`; the agent binds them to the model.

## 4. Stream text

```python
import asyncio

async def main():
    async for chunk in model.astream("Write a short poem"):
        if not chunk.is_final:
            print(chunk.text, end="")

asyncio.run(main())
```

Each chunk is a [`ResponseChunk`](/api/memory#responsechunk). The last chunk has
`is_final=True` and carries the whole text again together with the token counts, so
skip it when you print pieces as they arrive.

## 5. Keep a conversation

An agent keeps its conversation in a `Session`. Run the same agent again and the model
sees the earlier turns.

```python
from synaptic import History, Session

session = Session(history=History(size=50))
agent = Agent(model, tools=[add], session=session)

agent.run("My name is Sam.")
res = agent.run("What is my name?")
print(res.message)
```

`History` keeps only its newest `size` entries, and the default is 10. Set `size` to
what your conversation needs.

## Where next

- [Call a model](../models/call-a-model.md) and [Providers](../models/providers.md)
- [Give the model tools](../models/give-the-model-tools.md)
- [Run an agent](../agents/run-an-agent.md)
- [Keep a conversation](../models/keep-a-conversation.md)
- [Persistence: record and resume runs](../operations/record-runs.md)
- [Status and limitations](../status.md)
