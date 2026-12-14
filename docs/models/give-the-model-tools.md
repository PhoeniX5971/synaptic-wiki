---
title: Give the model tools
---

# Give the model tools

A tool is a Python function the model can ask your program to call. Use tools to let a
model look things up, compute, or act.

## Example

```python
from synaptic import Agent, Model, Provider, autotool

@autotool(
    description="Look up how many units of a product are in stock",
    param_descriptions={"sku": "Product SKU"},
)
def find_product(sku: str) -> dict:
    return {"sku": sku, "stock": 12}

model = Model(provider=Provider.OPENAI, model="gpt-4o-mini", api_key="...")
agent = Agent(model, tools=[find_product])

res = agent.run("How many of SKU A-100 do we have?")
print(res.message)
```

`autotool` reads the function's type hints and builds the JSON schema the provider
needs. Parameters without a default are required. The description is what the model
reads to decide when to call the tool, so write it for the model.

## What to know

- **Use an `Agent` when the model needs the result.** `Model(tools=[...], autorun=True)`
  runs the tools for one response and stops; the results are in `res.tool_results` but
  the model never sees them. An agent sends them back and continues.
- **Give an agent its tools directly**: `Agent(model, tools=[...])` or
  `Agent(model, tool_registry=registry)`. Tools passed only to `Model(tools=...)` are
  not the agent's; a call to one fails with `ValueError: Tool not registered`.
- **Type hints matter.** Schemas are built with Pydantic 2: `str`, `int`, `float`,
  `bool`, nested models and collections, `Optional`, unions, `Literal` and enums.
  Arguments are validated before the function runs, and the return value is validated
  against the return annotation: a tool annotated `-> str` that returns `None` fails.
  Unsupported annotations and `*args`/`**kwargs` signatures raise `TypeError` when the
  tool is defined.
- **Async tools need an async call.** An `async def` tool works with `ainvoke`,
  `astream`, `Agent.arun` and `Agent.astream`. Reaching one through synchronous
  `invoke` or `Agent.run` raises a `RuntimeError`.
- **By default a tool that raises ends the run.** To let the model see the failure and
  react, use `Agent(..., tool_errors="return")` or `@autotool(..., errors="return")` on
  one tool. The exception text is sent to the model, so keep secrets out of it.
- **Tools run one at a time** unless you opt in to parallel dispatch (below).
- **Tool effects are never replayed.** Synaptic runs each requested call at most once.

## Write the schema yourself

Use `Tool` when you need full control of the declaration.

```python
from synaptic import Tool

add = Tool(
    name="add",
    declaration={
        "name": "add",
        "description": "Add two integers",
        "parameters": {
            "type": "object",
            "properties": {"a": {"type": "integer"}, "b": {"type": "integer"}},
            "required": ["a", "b"],
        },
    },
    function=lambda a, b: a + b,
    add_to_registry=False,
)

print(add.run(a=2, b=3))   # 5
```

## Keep tools separate per user or test

A `ToolRegistry` is a named set of tools. Give each tenant, session or test its own.

```python
from synaptic import Agent, ToolRegistry

registry = ToolRegistry()

@registry.autotool(description="Get the current tenant id")
def tenant_id() -> str:
    return "tenant_a"

agent = Agent(model, tool_registry=registry)
```

Each `Model` and `Agent` has its own empty registry unless you pass one, so tools do not
leak between them.

## Send failures back to the model

```python
@autotool("Look up an order", errors="return")
def lookup(order_id: str) -> str:
    raise LookupError("not found")

agent = Agent(model, tools=[lookup])
```

The model receives the tool result `{"error": "LookupError: not found"}` and decides
what to do next. `errors="raise"` forces the opposite for one tool when the agent uses
`tool_errors="return"`. A returned failure does not mean nothing happened: the tool may
have acted before it failed.

## Run tools in parallel

Parallel dispatch needs two opt-ins: the tool is marked safe, and the agent allows more
than one at a time. It applies to `Agent.arun` and `Agent.astream`.

```python
@autotool("Fetch a URL", parallel=True)
async def fetch(url: str) -> str:
    return await download(url)

agent = Agent(model, tools=[fetch], max_parallel_tools=4)
res = await agent.arun("Compare these three pages: ...")
```

Mark a tool `parallel=True` only when concurrent calls cannot interfere with each
other. Consecutive marked calls in one model response run together. An unmarked call
runs alone, in order. Results are recorded in call order, not completion order.
Synchronous tool functions overlap only when the executor has a thread scheduler:
`Agent(model, executor=LocalExecutor(ThreadScheduler(workers=4)), ...)`.

## Report progress from a tool

```python
from synaptic import autotool, progress

@autotool("Index a folder")
def index(path: str) -> str:
    files = list_files(path)
    for done, file in enumerate(files, 1):
        add_to_index(file)
        progress(done / len(files), f"indexed {file}")
    return f"{len(files)} files"

agent.on("tool_progress", lambda call, report: print(report["fraction"], report["message"]))
```

`progress` can be called from the tool or from anything it calls. Reports go to
observers only; the model sees just the tool's result. Outside a tool call `progress`
does nothing and returns `False`.

## Non-English text

Tool arguments and results are sent to providers with non-ASCII characters kept as they
are. If an endpoint needs ASCII-only JSON, call `synaptic.set_ensure_ascii(True)` once
at startup. That setting applies to the whole process.

## Reference

- [`autotool`](/api/tools#autotool), [`Tool`](/api/tools#tool), [`ToolCall`](/api/tools#toolcall)
- [`ToolRegistry`](/api/tools#toolregistry)
- [`progress`](/api/tools#progress)
- [`LocalExecutor`](/api/tools#localexecutor), [`ThreadScheduler`](/api/tools#threadscheduler)
