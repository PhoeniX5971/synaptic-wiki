---
title: Overview
slug: /intro
---

# Synaptic

Synaptic is a small Python framework for building applications on large language models
(LLMs). It gives you one `Model` class that works the same way across eight providers,
tools the model can call, an `Agent` that keeps calling the model until the work is
done, and records of what happened.

```python
from synaptic import Agent, Model, Provider, autotool

@autotool("Add two integers")
def add(a: int, b: int) -> int:
    return a + b

model = Model(provider=Provider.OPENAI, model="gpt-4o-mini", api_key="...")
agent = Agent(model, tools=[add], max_turns=5)

res = agent.run("Add 7 and 8, then explain the answer")
print(res.message)
```

## The pieces

| Piece | What it is |
| --- | --- |
| [`Model`](/api/model#model) | One provider and model configuration. Calls, streams, binds tools, writes memory. |
| [`Tool` / `autotool`](/api/tools#autotool) | A Python function the model may call. |
| [`Agent`](/api/agent#agent) | A loop around a model: model call, tool calls, tool results, next model call, final answer. |
| [`History`](/api/memory#history) | The conversation a model sees, as a sliding window of entries. |
| [`Session`](/api/memory#session) | One conversation's history and state. It can be saved and restored. |
| [Extensions](extensions/write-an-extension.md) | Opt-in agent behaviour: `FinalAnswer`, `Todos`, `Skills`, `Compaction`, or your own. |
| [`MCPHub`](/api/mcp#mcphub) | Connects Model Context Protocol (MCP) servers and offers their tools. |
| [Persistence (the journal)](operations/record-runs.md) | Opt-in storage: a record of every model call, tool call, error and token count. |
| [`Ledger`](/api/run#ledger) | An in-memory record of one agent's runs, for inspection, fork, replay and compare. |

## Which call to use

- One request: [`Model.invoke`](models/call-a-model.md).
- Text as it is generated: [`Model.astream`](models/stream-a-response.md).
- Tools that feed back into the model until it finishes: [`Agent.run`, `arun`, `astream`](agents/run-an-agent.md).
- A validated, typed result: [structured output](models/get-structured-output.md).
- Several agents in fixed or model-chosen order: [Chain agents into a pipeline](agents/chain-agents.md).
- Fixed steps with no model deciding the order: [`Flow` and `Pipeline`](operations/fixed-workflows.md).

## Status

Synaptic is version 0.1.0 and is installed from its Git repository; there is no package index
release. What has been measured:

- The lint, typing and test gate passes offline on CPython 3.11, 3.12, 3.13 and 3.14 on
  Linux x86_64. Continuous integration also passes on macOS and Windows (CPython 3.13).
- Provider adapters are verified against the real provider SDKs with recorded and
  fixture responses. **Live provider services are unmeasured.**
- `Model`, tools, history, events and the provider adapters are the established core.
  Agent control features, extensions, the ledger and the journal are tested, but their
  interfaces may still change.

Read [Status and limitations](status.md) before you depend on it.

## Where to start

1. [Install Synaptic](getting-started/installation.md) with the extra for your provider.
2. Follow the [Quickstart](getting-started/quickstart.md).
3. Look up exact signatures in the [API reference](/api/intro).

## For AI agents

The documentation is also published as plain text, generated from the same pages:

- [`/llms.txt`](pathname:///llms.txt): an index of every page with a one-line summary.
- [`/llms-full.txt`](pathname:///llms-full.txt): every page in one file.
- Any page as Markdown: add `.md` to its address, for example
  `/docs/agents/run-an-agent.md`.
