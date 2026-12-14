---
title: Tools
---

# Tools

## autotool

```python
autotool(
    description: str = "",
    param_descriptions: dict[str, str] | None = None,
    default_params: dict | None = None,
    autobind: bool = True,
    registry: ToolRegistry | None = None,
    parallel: bool = False,
    errors: str | None = None,
) -> Callable
```

A decorator that turns a function into a [`Tool`](#tool). The tool's name is the
function's name, and its parameter schema is inferred from the type hints with
Pydantic 2.

| Parameter | Meaning |
| --- | --- |
| `description` | What the tool does. The model reads this. |
| `param_descriptions` | A description per parameter name. |
| `default_params` | Arguments merged in before the model's arguments. The model's values win. |
| `autobind` | Register the tool in `registry`, or in the process-wide default registry when `registry` is `None`. Pass `False` to register nowhere. |
| `registry` | The registry to register in. |
| `parallel` | Mark the tool safe to run concurrently with itself and other marked tools. |
| `errors` | `"return"` sends this tool's exceptions to the model as an error result. `"raise"` ends the run. `None` uses the agent's `tool_errors` setting. |

**Returns** the `Tool`. The decorated name is the `Tool`, not the original function.

**Raises** `TypeError` at definition time for annotations Pydantic cannot turn into a
schema, and for `*args`, `**kwargs` or positional-only parameters.

```python
from synaptic import autotool

@autotool("Search an inventory", param_descriptions={"sku": "Product SKU"})
def find_product(sku: str) -> dict:
    return {"sku": sku, "stock": 12}

print(find_product.name)             # "find_product"
print(find_product.run(sku="A1"))    # {"sku": "A1", "stock": 12}
```

A model or agent does not read the process-wide default registry unless it was built
with `legacy_registry=True`, so `autobind` does not expose a tool to anything by
itself. Pass tools explicitly.

## Tool

```python
Tool(
    name: str,
    declaration: dict,
    function: Callable[..., Any] = lambda: None,
    default_params: dict | None = None,
    add_to_registry: bool = True,
    registry: ToolRegistry | None = None,
    input_model=None,
    output_adapter=None,
    metadata=None,
    identity=None,
)
```

A callable exposed to model providers through function calling. Use it directly when
you want to write the declaration yourself.

| Parameter | Meaning |
| --- | --- |
| `name` | The tool's name, as the model calls it. |
| `declaration` | A dict with `name`, `description` and `parameters` (a JSON schema object). |
| `function` | The callable. Sync or async. |
| `default_params` | Arguments merged in before call-time arguments. |
| `add_to_registry`, `registry` | As `autobind` and `registry` on `autotool`. |
| `input_model`, `output_adapter` | Pydantic validators for arguments and the return value. `autotool` sets them. |
| `metadata` | A dict. `{"parallel": True}` marks the tool parallel-safe; `{"errors": "return"}` or `"raise"` sets its failure handling. |
| `identity` | An opaque identity carried to the executor. The MCP hub uses it. |

**Raises** `ValueError` when `function` is not callable.

**Members**

| Name | Meaning |
| --- | --- |
| `name`, `function`, `is_async` | The name, the callable, and whether it is a coroutine function. |
| `declaration`, `default_params`, `metadata` | Copies of the definition. |
| `run(**kwargs)` | Runs the tool with defaults merged and arguments validated. Returns the result. For an async tool, `run` is a coroutine function: `await tool.run(...)`. |
| `prepare(call)` | Returns an [`Invocation`](#invocation) for a [`ToolCall`](#toolcall): validated arguments captured for an executor. |

Tool definitions are immutable. Assigning to an attribute raises `AttributeError`;
replace the registration to change a tool.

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

## ToolCall

```python
ToolCall(name: str, args: dict, id: str | None = None)
```

A model's request to call a named tool with JSON-like arguments. When `id` is not
given, a unique one of the form `call_<hex>` is generated. Providers' own call IDs are
kept where they exist.

| Member | Meaning |
| --- | --- |
| `name`, `args`, `id` | The tool name, the arguments, the call ID. |
| `get_arg(key)` | `args.get(key)`. |
| `list_args()` | The argument names. |

## ToolRegistry

```python
ToolRegistry(*, on_observer_error=None)
```

A scoped set of tools. Give one to a `Model` or an `Agent` with `tool_registry=` to
control exactly which tools it has.

| Method | Meaning |
| --- | --- |
| `register(tool)` | Add one tool. |
| `register_many(tools)` | Add several at once. |
| `unregister(name)` | Remove a tool by name. |
| `unregister_prefix(prefix)` | Remove every tool whose name starts with `prefix`. |
| `all()` | A read-only mapping of name to `Tool`. |
| `on_change(fn)` | Call `fn()` after each change. Returns a subscription with `.close()`. |
| `autotool(description="", param_descriptions=None, default_params=None, **kwargs)` | [`autotool`](#autotool) bound to this registry. |
| `replace_owned(owner, tools, *, publish=None)` | Replace all tools registered by one owner in one step. The MCP hub uses it. |

**Raises** `ValueError` when removing a tool that another owner (such as an MCP hub)
registered, or on a name collision between owners.

```python
from synaptic import Agent, ToolRegistry

registry = ToolRegistry()

@registry.autotool(description="Get the current tenant id")
def tenant_id() -> str:
    return "tenant_a"

agent = Agent(model, tool_registry=registry)
```

## progress

```python
progress(
    fraction: float | None = None,
    message: str | None = None,
    partial: str | None = None,
) -> bool
```

Reports progress for the tool call in progress. Call it from inside a tool, or from
anything the tool calls.

- `fraction`: the share done, clamped to 0–1.
- `message`: a status line.
- `partial`: a piece of output so far.

Each report is delivered at once as a `tool_progress` event, in order and before that
call's `tool_end`. It works in async tools, in sync tools on worker threads, and for
parallel calls.

**Returns** `True` when a report was accepted, `False` when called outside a tool call
(it then does nothing).

```python
from synaptic import autotool, progress

@autotool("Index a folder")
def index(path: str) -> str:
    files = list_files(path)
    for done, file in enumerate(files, 1):
        add_to_index(file)
        progress(done / len(files), f"indexed {file}")
    return f"{len(files)} files"
```

## ProgressSink

```python
ProgressSink(call: Any, deliver: Callable, loop=None)
```

Receives one tool call's progress reports and hands them to `deliver` in order. The
agent creates one per tool call; you need it only when writing your own executor.

- `update(fraction=None, message=None, partial=None)`: report progress.
- `async aclose()`: deliver everything reported so far.

## Executor

```python
class Executor(Protocol):
    def execute(self, invocation: Invocation) -> Any: ...
    async def aexecute(self, invocation: Invocation) -> Any: ...
```

The protocol for running tool calls. Pass an implementation to `Model(executor=...)` or
`Agent(executor=...)` to run tools somewhere else: a sandbox, a queue, another process.
An executor that replaces `LocalExecutor` owns the effects, cancellation and output
validation of the calls it runs.

## Invocation

```python
Invocation(name: str, call_id: str, arguments: Any, identity: Any = None)
```

A frozen dataclass: one validated tool call, ready to execute. Built by
[`Tool.prepare`](#tool). `arguments` is a read-only view of the effective arguments.

| Method | Meaning |
| --- | --- |
| `execute()` | Run the captured function with a private copy of the arguments. |
| `validate_output(result)` | Validate a result against the tool's return annotation. |
| `check_cancelled()` | Recheck cancellation after an executor-owned wait. |
| `begin_effect()` | Mark the moment just before an external effect starts. Do not call it together with `execute()` for the same effect. |

## LocalExecutor

```python
LocalExecutor(scheduler=None)
```

The default executor. It runs tools inline, one after another. With a
[`ThreadScheduler`](#threadscheduler), synchronous tool functions run on a bounded
thread pool during async runs, which lets parallel-safe synchronous tools overlap.

```python
from synaptic import Agent, LocalExecutor, ThreadScheduler

scheduler = ThreadScheduler(workers=4)
agent = Agent(model, tools=tools, max_parallel_tools=4,
              executor=LocalExecutor(scheduler))
...
scheduler.close()
```

## ThreadScheduler

```python
ThreadScheduler(workers=4)
```

A bounded thread pool for blocking work.

- `async run(function, *args)`: run `function` on a worker thread and await its result.
- `close()`: shut the pool down. A thread that is already running cannot be stopped.

**Raises** `ValueError` when `workers` is not a positive integer, and `RuntimeError`
from `run` after `close`.

Also importable from `synaptic.run`.
