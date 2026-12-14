---
title: MCP
---

# MCP

`MCPHub`, `StdioMCPServer` and `HttpMCPServer` are importable from `synaptic`. The
errors and result helpers are in `synaptic.mcp`. The `mcp` extra must be installed.

## MCPHub

```python
MCPHub(
    servers: Iterable[StdioMCPServer | HttpMCPServer],
    registry: ToolRegistry | None = None,
    *,
    concurrency=4,
    max_connections=16,
    max_servers=128,
    timeout=30.0,
    idle_timeout=300.0,
    reconnect_backoff=1.0,
    request_timeout=None,
    connect_timeout=None,
)
```

Connects Model Context Protocol servers and publishes their tools into a
[`ToolRegistry`](tools.md#toolregistry).

| Parameter | Meaning |
| --- | --- |
| `servers` | The servers to configure. Names must be unique. |
| `registry` | The registry to publish tools into. A new one by default; read it from `hub.registry`. |
| `concurrency` | How many operations run at once. Shared by all servers and by loading. |
| `max_connections` | Open connections kept at once. Under pressure, the least recently used idle one is closed. |
| `max_servers` | Maximum configured servers. |
| `timeout` | Seconds allowed for a whole hub operation. |
| `idle_timeout` | Seconds after which an idle connection is closed, at the next operation. |
| `reconnect_backoff` | Seconds to wait before reconnecting a server that failed. |
| `request_timeout` | Seconds allowed for one request. `None` uses 30. |
| `connect_timeout` | Seconds allowed for one server start. `None` uses 10. |

**Raises** `ValueError` when `max_servers` is not a positive integer.

**Attributes:** `registry` (the tool registry), `loaded` (server name to published tool
names).

```python
from synaptic import Agent, MCPHub, StdioMCPServer

hub = MCPHub([StdioMCPServer("files", "python", ["files_server.py"])])
await hub.load_all()
agent = Agent(model, tool_registry=hub.registry)
...
await hub.close()
```

### Loading tools

| Method | Meaning |
| --- | --- |
| `async load_server(name, refresh=False) -> list[str]` | Connect, read the server's tool list, and publish each tool as `<server>__<tool>`. Returns the published names. A failed load keeps the previous tool list. |
| `async load_all() -> dict[str, list[str] \| Exception]` | Load every configured server. Returns each server's names, or the exception for a server that failed. It does not raise for one failed server. |
| `unload_server(name)` | Hide the server's tools. The connection stays open. |
| `unload_all()` | Hide every server's tools. |
| `enable_routing() -> list[Tool]` | Add `mcp_list_servers`, `mcp_load_server` and `mcp_unload_server` to the registry so an agent can load servers on demand. Returns those tools. |
| `resolve_alias(alias)` | The server and tool a published name refers to. |

Tool names that are not simple are published under a bounded hashed alias instead of
`<server>__<tool>`; `resolve_alias` maps any published name back.

### Changing servers

| Method | Meaning |
| --- | --- |
| `add_server(server)` | Register a server on a hub that is in use. Call `load_server` to connect and offer its tools. Subject to `max_servers` and unique names. |
| `async disconnect_server(name)` | Finish active calls and close the connection. The tool list stays, and a later call reconnects. |
| `async remove_server(name)` | Disconnect, and remove the server's configuration and tools. A removed name may be reused. |
| `async close()` | Stop new work, remove the hub's tools from the registry, and close every connection. |

### Resources and prompts

| Method | Returns |
| --- | --- |
| `async list_resources(server) -> list` | Dicts with `uri`, `name` and optional description and MIME type. |
| `async read_resource(server, uri) -> dict` | `{"contents": [{"uri", "mimeType", "text" or "blob"}]}` |
| `async list_prompts(server) -> list` | Dicts with `name`, `description` and `arguments`. |
| `async get_prompt(server, name, arguments=None) -> dict` | `{"description", "messages": [{"role", "content"}]}` |
| `resource_tools() -> list[Tool]` | Tools that let an agent browse them itself: `mcp_list_resources`, `mcp_read_resource`, `mcp_list_prompts`, `mcp_get_prompt`. |

### Tool results

A tool called through the hub returns a normalized result dict:

| Key | Meaning |
| --- | --- |
| `version` | `1` |
| `content` | The content blocks, for example `[{"type": "text", "text": "3"}]`. |
| `structured_content`, `has_structured_content` | The structured result, when the server sent one. |
| `is_error` | Whether the tool reported a failure. |
| `metadata`, `extensions` | Protocol metadata and unknown vendor fields. |
| `provenance` | `{"server": ..., "tool": ...}` |

Progress notifications from a server are delivered as `tool_progress` events on the
agent running the call.

## StdioMCPServer

```python
StdioMCPServer(name: str, command: str, args: list[str] = [], env: dict[str, str] | None = None)
```

A dataclass describing a server started as a local process and reached over standard
input and output. `command` and `args` are the program and its arguments; `env` is
extra environment for the process.

```python
StdioMCPServer("files", "python", ["files_server.py"])
```

## HttpMCPServer

```python
HttpMCPServer(name: str, url: str, headers: dict[str, str] | None = None)
```

A dataclass describing a server reached over HTTP. `headers` are sent with each
request, for example an authorization header.

```python
HttpMCPServer("search", "https://example.test/mcp", headers={"Authorization": "Bearer ..."})
```

## Errors

All are importable from `synaptic.mcp`.

### MCPTimeoutError

```python
MCPTimeoutError(message: str, dispatched: bool)
```

Subclass of `TimeoutError`. A deadline passed. `dispatched` says whether the request
had been sent. When it is `True`, the tool may still be running or may have completed;
check before retrying anything with side effects. The connection is not treated as
failed.

### MCPTransportError

Subclass of `ConnectionError`. The connection failed. A dispatched tool may already
have had effects.

### MCPConnectTimeout

Subclass of `MCPTransportError` and `TimeoutError`. A server did not become ready
within `connect_timeout`.

### MCPProtocolError

```python
MCPProtocolError(code: int, message: str, data: Any = None)
```

Subclass of `RuntimeError`. A JSON-RPC error from the server, with `code` and `data`.
This is distinct from a tool result whose `is_error` is true.

### MCPDiscoveryError

Subclass of `ValueError`. A refresh of a server's tool list was rejected. No partial
tool list was published.

## Helpers in synaptic.mcp

| Name | Meaning |
| --- | --- |
| `normalize_result(result, *, provenance=None) -> NormalizedResult` | Convert an SDK tool result into the normalized dict above. |
| `extract_text(result: NormalizedResult) -> str` | Join the text blocks of a normalized result. Media and resource blocks are left out. |
| `legacy_result(result: NormalizedResult) -> Any` | The older, lossy convenience form: text, structured content or error. |
| `NormalizedResult` | The `TypedDict` of the normalized result. |
| `DiscoveryLimits(max_pages=100, max_tools=10000, max_bytes=8388608, timeout=30.0)` | Bounds applied while reading a server's tool list. |
| `ConnectionState` | Enum of connection states: `new`, `connecting`, `connected`, `closing`, `closed`, `failed`. |
| `MCPServer` | The type `StdioMCPServer \| HttpMCPServer`. |
