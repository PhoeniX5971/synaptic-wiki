---
title: Status and limitations
---

# Status and limitations

This page says what Synaptic has been measured on, which parts are settled, and the
limits to plan around. Read it before you rely on Synaptic.

## What has been measured

| Check | Environment | Result |
| --- | --- | --- |
| Lint, full-package typing, test suite | CPython 3.11, 3.12, 3.13 and 3.14 on Linux x86_64 | passing |
| Lint, full-package typing, test suite | CPython 3.13 on macOS 15 (arm64) and Windows Server 2025, in CI | passing |
| Wheel and sdist build, isolated installs for core and every extra, typing as an installed package | CPython 3.13 on Linux x86_64 | passing |

The tests run offline, without credentials or network access.

**Not measured:** live provider services, other interpreters, installs and packaging on
macOS and Windows, and SDK versions other than the ones listed under
[measured SDK versions](models/providers.md#measured-sdk-versions).

Provider adapters are verified against the real SDKs' types and recorded HTTP fixtures.
That checks that Synaptic builds the requests and reads the responses each SDK defines.
It does not check a live service, and a provider or model may support less than its
adapter.

## What is settled and what may change

- **Established core:** `Model`, tools, history, events and the provider adapters.
- **Tested, but not yet exercised by production consumers or live providers:** the run
  ledger and replay, model handoff, subagents, context compilers, task state, parallel
  tool dispatch, returned tool errors, pause and resume, budgets and fallback, the
  extension interface with final answers, todos and skills, and the journal. Treat
  their interfaces as subject to change.

Synaptic is version 0.1.0. It is installed from its Git repository; there is no package index
release.

## Limitations

### Execution

- Tool effects are at-most-once. Synaptic never replays a tool. An interrupted call is
  recorded as uncertain and must be settled before the conversation continues.
  Exactly-once behaviour depends on your tools being idempotent.
- By default a tool that raises ends the run. Opt in with `tool_errors="return"` to send
  the error to the model instead. A returned failure may still have had partial effects.
- A cancelled thread-scheduled tool may keep running after cancellation is reported.
- Parallel tool dispatch applies to `Agent.arun` and `astream` only. Synchronous tool
  functions overlap only when the executor has a thread scheduler.

### State and storage

- Synaptic stores nothing unless you turn on the journal. Journal entries are unbounded
  in size; retention, rotation and backups are yours.
- A lenient journal (the default) can miss an entry if a write fails, and a buffered
  one can lose queued entries in a hard crash. Use `strict=True` with an unbuffered
  store when neither is acceptable.
- `History(archive_limit=...)` bounds resolved evidence; unresolved exchanges are always
  kept.
- Context budgets bound the history window, not total request tokens.
- `ResponseMem.latency_ms` and history compilers are not serialized.

### Agent control

- Pausing is exact with sequential dispatch. In a parallel batch the sibling calls
  finish first. A paused subagent's own session stays paused; only its lead is resumed.
- A context compiler's output is checked only for shape. It can still produce an
  ordering a provider rejects.
- Model handoff applies at turn boundaries and cannot cross signal modes.
- Each running agent needs its own `Model` instance.
- Ledger replay really executes tools.
- A parent's `abort` event reaches subagents, except through thread-scheduled sync
  tools.

### MCP

- A tool call that exceeds `request_timeout` is abandoned, not undone. Check
  `MCPTimeoutError.dispatched` before retrying anything with side effects.
- The hub's `concurrency` (default 4) is shared by all servers and by loading.
- The tool list is refreshed after a reconnect or a server's change notice at the end
  of the next call, not instantly.
- Resources and prompts can be listed and read. Resource subscriptions and change
  notifications are not handled.
- MCP SDK 1.30 and 2.3 are both supported. With SDK 2, unknown vendor fields on a tool
  result are dropped by the SDK before Synaptic sees them.
- Discovery and media size limits are checked after reading up to the limit. They are
  not a sandbox against a hostile server.

### Providers

- Claude thinking blocks and Gemini thought signatures are returned to the provider
  with the tool-call turn they came from. This is checked against the SDKs' wire format
  with fixture responses, not against the live services.
- A tool call made by another provider (for example before a handoff or fallback) has no
  Gemini signature. Synaptic sends Google's documented placeholder for it; Google notes
  this can lower answer quality for that turn.
- With Anthropic SDK 2, `temperature` is not sent to Claude.
- Prompt caching is requested explicitly only for Claude. Elsewhere it depends on the
  provider's automatic caching, which Synaptic reports but does not control.
- Vertex matches tool results by function name; its SDK exposes no call ID.
- `set_ensure_ascii` is process-wide, not per model.

## License

GNU General Public License v3.0.

## Where the full record lives

The framework repository holds the complete documents this page summarizes:
[support and limitations](https://github.com/PhoeniX5971/synaptic/blob/main/docs/support.md),
[runtime contracts](https://github.com/PhoeniX5971/synaptic/blob/main/docs/contracts.md),
[migration notes](https://github.com/PhoeniX5971/synaptic/blob/main/docs/migration.md) and the
[changelog](https://github.com/PhoeniX5971/synaptic/blob/main/CHANGELOG.md).
