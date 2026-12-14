---
title: Connect MCP servers
---

# Connect MCP servers

The Model Context Protocol (MCP) is a standard way for a program to offer tools,
resources and prompts to a model. Use `MCPHub` to connect MCP servers and give their
tools to an agent.

Install the `mcp` extra first (see [Installation](../getting-started/installation.md#choose-extras)).

## Example

```python
import asyncio
from synaptic import Agent, HttpMCPServer, MCPHub, Model, Provider, StdioMCPServer

async def main():
    hub = MCPHub([
        StdioMCPServer("files", "python", ["files_server.py"]),
        HttpMCPServer("search", "https://example.test/mcp",
                      headers={"Authorization": "Bearer ..."}),
    ])
    try:
        loaded = await hub.load_all()        # {"files": ["files__read", ...], "search": [...]}
        model = Model(provider=Provider.OPENAI, model="gpt-4o-mini", api_key="...")
        agent = Agent(model, tool_registry=hub.registry)
        res = await agent.arun("Find the notes about the launch and summarise them")
        print(res.message)
    finally:
        await hub.close()

asyncio.run(main())
```

`StdioMCPServer` starts a local program and talks to it over standard input and output.
`HttpMCPServer` connects to a server over HTTP. Each server's tools are published into
`hub.registry` under the name `<server>__<tool>`.

## What to know

- **The hub is async.** Use it with `agent.arun` or `agent.astream`.
- **`load_all` does not raise for one bad server.** It returns a dict with each server's
  tool names, or the exception for a server that failed. Check the values.
- **Always `await hub.close()`** so server processes and connections are shut down.
- **A timed-out tool call is abandoned, not undone.** The server may still finish it.
  Check [`MCPTimeoutError.dispatched`](/api/mcp#mcptimeouterror) before you retry
  anything with side effects. Synaptic never retries a failed call itself.
- **`concurrency` (default 4) is shared by all servers** and by loading. Slow tools on
  one server can make others wait for a slot.
- **Limits are not a sandbox.** Discovery and size limits are checked after reading up
  to the limit. They do not protect against a hostile server.

## Timeouts and recovery

```python
hub = MCPHub(servers, timeout=30.0, request_timeout=30.0, connect_timeout=10.0,
             reconnect_backoff=1.0, concurrency=4)
```

- `timeout` bounds a whole hub operation. `request_timeout` bounds one request (30
  seconds by default) and `connect_timeout` one server start (10 seconds by default).
- A slow request fails alone with `MCPTimeoutError`. The connection and other requests
  are unaffected.
- A server that dies is reconnected on the next use, after `reconnect_backoff`. Its
  tool list is read again afterwards, at the end of the next call.
- Connections idle for `idle_timeout` (300 seconds) are closed and reopened on demand.

## Add and remove servers while the hub is in use

```python
hub.add_server(StdioMCPServer("calendar", "calendar-mcp"))
await hub.load_server("calendar")      # connect and offer its tools
await hub.remove_server("calendar")    # disconnect and withdraw them
```

| Call | Effect |
| --- | --- |
| `unload_server(name)` | Hides the server's tools. The connection stays. |
| `disconnect_server(name)` | Finishes active calls and closes the connection. The tool list stays, and a later call reconnects. |
| `remove_server(name)` | Disconnects, removes the configuration and the tools. |

## Let the agent load servers itself

With many servers, declaring every tool up front costs input tokens.
`hub.enable_routing()` adds three tools to the registry (`mcp_list_servers`,
`mcp_load_server`, `mcp_unload_server`) so the agent loads a server only when it needs
it.

```python
hub = MCPHub(servers)
hub.enable_routing()
agent = Agent(model, tool_registry=hub.registry)
```

## Resources and prompts

```python
await hub.list_resources("files")                      # [{"uri", "name", ...}]
await hub.read_resource("files", "file:///notes.md")   # {"contents": [{"uri", "text" or "blob", ...}]}
await hub.list_prompts("files")                        # [{"name", "description", "arguments"}]
await hub.get_prompt("files", "review", {"topic": "the contract"})   # {"messages": [...]}
```

To let an agent browse them itself, add `hub.resource_tools()` to its tools. That gives
the model `mcp_list_resources`, `mcp_read_resource`, `mcp_list_prompts` and
`mcp_get_prompt`. Errors from those tools are returned to the model.

```python
agent = Agent(model, tools=hub.resource_tools(), tool_registry=hub.registry)
```

Resource subscriptions and change notifications are not handled.

## Progress

Progress notifications that an MCP server sends during a tool call are delivered as
`tool_progress` events on the agent running the call.

```python
agent.on("tool_progress", lambda call, report: print(call.name, report["fraction"], report["message"]))
```

## Reference

- [`MCPHub`](/api/mcp#mcphub)
- [`StdioMCPServer`](/api/mcp#stdiomcpserver), [`HttpMCPServer`](/api/mcp#httpmcpserver)
- [MCP errors](/api/mcp#errors)
