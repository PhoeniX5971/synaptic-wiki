---
title: Errors
---

# Errors

The exceptions Synaptic defines, and where the provider SDKs' own exceptions appear.

| Exception | Base class | Import from | Raised when |
| --- | --- | --- | --- |
| [`BudgetExceeded`](#budgetexceeded) | `RuntimeError` | `synaptic` | A run used up `max_turns` or a `Budget` limit. |
| [`NotRunning`](#notrunning) | `RuntimeError` | `synaptic` | `Agent.steer` was called with no run in progress. |
| [`JournalError`](#journalerror) | `RuntimeError` | `synaptic` | A strict journal could not write an entry. |
| [`UnsupportedCapability`](#unsupportedcapability) | `NotImplementedError` | `synaptic` | An adapter does not implement what was requested. |
| [`Pause`](#pause) | `BaseException` | `synaptic` | You raise it, to stop a run and wait for a person. |
| [`MCPTimeoutError`](mcp.md#mcptimeouterror) | `TimeoutError` | `synaptic.mcp` | An MCP deadline passed. |
| [`MCPTransportError`](mcp.md#mcptransporterror) | `ConnectionError` | `synaptic.mcp` | An MCP connection failed. |
| [`MCPConnectTimeout`](mcp.md#mcpconnecttimeout) | `MCPTransportError`, `TimeoutError` | `synaptic.mcp` | An MCP server did not become ready in time. |
| [`MCPProtocolError`](mcp.md#mcpprotocolerror) | `RuntimeError` | `synaptic.mcp` | An MCP server returned a JSON-RPC error. |
| [`MCPDiscoveryError`](mcp.md#mcpdiscoveryerror) | `ValueError` | `synaptic.mcp` | A refresh of an MCP tool list was rejected. |

## BudgetExceeded

Raised by `Agent.run`, `arun` and `astream` when the run reaches `max_turns`
(`"Agent reached max_turns"`) or goes over a [`Budget`](cost.md#budget) limit
(`"Agent exceeded max_tool_calls: 2 > 1"`). The session's outcome is `exhausted`.
`agent.spent` holds what the run used.

```python
from synaptic import BudgetExceeded

try:
    agent.run("Reconcile the ledger")
except BudgetExceeded as error:
    print(error, agent.spent)
```

## NotRunning

Raised by [`Agent.steer`](agent.md#agentsteer) when the agent has no run in progress.
Pass the message to `run()` instead.

## JournalError

Raised when a journal built with `strict=True` cannot write an entry. The run fails.
Without `strict`, a failed write warns and the run continues.

## UnsupportedCapability

Raised before a request is sent when the adapter does not implement a requested
feature: for example images on an adapter without image support, or a history that
contains media the adapter cannot send. See
[`Capabilities`](model.md#capabilities).

## Pause

Not an error. Raise [`Pause`](agent.md#pause) from a tool or a permission callback to
stop a run and wait for a person. It derives from `BaseException` so that
`except Exception` handlers do not swallow it.

## Standard exceptions

Synaptic raises built-in exceptions for misuse:

| Exception | Typical cause |
| --- | --- |
| `ValueError` | Invalid arguments: JSON format without a schema, an unknown role, clashing tool names, an unresolved tool exchange when continuing a conversation, an invalid reconciliation in `complete_tool_call`. |
| `TypeError` | An `autotool` signature that cannot become a schema. |
| `RuntimeError` | Concurrent use of one `Model` or `History`, an agent attached to a model that is in use, an async tool or handler reached from a synchronous call, a `Flow` that exceeds `max_steps`. |
| `PermissionError` | A tool call on an agent built with `policy_required=True` and no permission callback. |
| `IndexError` | `ResponseMem.get_tool_call(name)` with no such call. |
| `ImportError` | A provider or feature whose extra is not installed. |

## Provider errors

Exceptions from the provider SDKs are not wrapped. They keep their own types and
context, so catch the SDK's exception classes for authentication, rate-limit and
request errors. [`transient`](run.md#transient) tells you whether one is temporary.

## Tool errors

By default an exception raised inside a tool propagates out of `Agent.run` and ends
the run, after a `tool_error` event. With `tool_errors="return"` on the agent, or
`errors="return"` on the tool, it is sent to the model as an error result instead and
no exception is raised.
