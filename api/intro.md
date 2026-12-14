---
title: API reference
slug: /intro
---

# API reference

This reference covers the public names exported by `synaptic` (its `__all__`) and the
documented submodules `synaptic.mcp`, `synaptic.journal`, `synaptic.compaction` and
`synaptic.run`. Signatures are taken from the source at Synaptic 0.1.0.

For task-oriented explanations, start with the [guides](/docs/intro).

## Find a name

| Area | Names | Page |
| --- | --- | --- |
| Model and providers | `Model`, `Provider`, `ResponseFormat`, `Capabilities`, `ContentBlock`, `BaseModel`, `set_ensure_ascii` | [Model and providers](model.md) |
| Tools | `autotool`, `Tool`, `ToolCall`, `ToolRegistry`, `progress`, `ProgressSink`, `Executor`, `Invocation`, `LocalExecutor`, `ThreadScheduler` | [Tools](tools.md) |
| Agent | `Agent`, `subagent`, `Approval`, `Pause` | [Agent](agent.md) |
| Extensions | `Extension`, `FinalAnswer`, `Todo`, `Todos`, `Skill`, `Skills` | [Extensions](extensions.md) |
| Memory | `Memory`, `UserMem`, `ResponseMem`, `ResponseChunk`, `ToolCallArgsDelta`, `History`, `Session`, `complete_tool_call` | [Memory, history and session](memory.md) |
| Events | `EventBus`, agent events, `SignalMode`, `Event`, `SignalEvent`, `TextDelta`, `ToolCallStarted`, `ToolCallDone`, `ToolCallResult`, `TurnComplete`, `BlockStarted`, `BlockDelta`, `BlockDone`, `enable_logging`, `disable_logging` | [Events](events.md) |
| MCP | `MCPHub`, `StdioMCPServer`, `HttpMCPServer`, `synaptic.mcp` errors and helpers | [MCP](mcp.md) |
| Persistence | `persist`, `Journal`, `synaptic.journal` stores, `OpenTelemetryStore` | [Persistence (journal and stores)](journal.md) |
| Compaction | `Compaction`, `CompactionPolicy`, `CompactionRecord`, `Compactor`, `SummaryFormat` | [Compaction](compaction.md) |
| Ledger, retry and workflows | `Ledger`, `replay`, `areplay`, `compare`, `RetryPolicy`, `Retry`, `retry`, `transient`, `Flow`, `Pipeline`, `NodeResult` | [Ledger, retry and workflows](run.md) |
| Cost and budgets | `Price`, `Prices`, `Budget` | [Cost and budgets](cost.md) |
| Errors | `BudgetExceeded`, `NotRunning`, `JournalError`, `UnsupportedCapability`, `Pause`, MCP errors | [Errors](errors.md) |

## Importing

Everything in the first column of each row above is importable from the top-level
package unless a submodule is named:

```python
from synaptic import Agent, History, Model, Provider, Session, autotool
from synaptic.run import Flow, Pipeline, RetryPolicy
from synaptic.journal import Buffered, SQLiteStore
from synaptic.mcp import MCPTimeoutError
```

## Conventions

- **Sync and async.** A method documented as `async` must be awaited. `Model.invoke`
  and `Agent.run` are synchronous; `ainvoke`, `astream`, `arun` and the MCP hub are async.
- **Defaults** are shown in each signature.
- **Stability.** `Model`, tools, history, events and the provider adapters are the
  established core. Other interfaces are tested but may change. See
  [Status and limitations](/docs/status).
