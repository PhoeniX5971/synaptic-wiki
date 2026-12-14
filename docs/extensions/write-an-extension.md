---
title: Write an extension
---

# Extensions

An extension adds behaviour to an `Agent` through one interface: it can offer tools,
add to the instructions, adjust what a request sees, act between turns, and refuse to
let a run finish. Synaptic ships four, and you can write your own the same way.

| Extension | What it adds | Guide |
| --- | --- | --- |
| `FinalAnswer` | A tool that ends the run with a validated, typed result | [Get structured output](../models/get-structured-output.md#from-an-agent) |
| `Todos` | A todo list with required items that gate finishing | [Plan with todos](plan-with-todos.md) |
| `Skills` | Instructions and tools loaded only when needed | [Load skills on demand](load-skills-on-demand.md) |
| `Compaction` | Summaries of older history to stay inside the context window | [Handle long conversations](../agents/handle-long-conversations.md) |

```python
agent = Agent(model, extensions=[Todos(), Skills([review]), FinalAnswer(Report)])
```

An agent without extensions is unaffected.

## Write your own

Subclass `Extension` and override only what you need.

```python
from synaptic import Agent, Extension, autotool

class Notes(Extension):
    name = "notes"                 # key of this extension's saved state

    def tools(self):
        @autotool("Save a note for later", autobind=False)
        def note(text: str) -> str:
            self.state.setdefault("notes", []).append(text)
            return "saved"
        return [note]

    def instructions(self):
        saved = self.state.get("notes", [])
        return "Notes so far: " + "; ".join(saved) if saved else ""

    def before_finish(self, final=False):
        if not self.state.get("notes"):
            return "Save at least one note before finishing."

agent = Agent(model, extensions=[Notes()])
agent.run("Read the report and note what matters")
print(agent.session.extensions["notes"])    # {"notes": [...]}
```

## The hooks

| Hook | When it runs | What it does |
| --- | --- | --- |
| `tools()` | every turn | Returns the tools to offer the model. |
| `instructions()` | every turn | Returns text appended to the agent's instructions. |
| `context(entries)` | every request | Returns the entries this request sees. Not stored in history. |
| `before_turn()` | at each turn boundary, before the model call | May change history. Override `abefore_turn()` to await. |
| `before_finish(final=False)` | when the model tries to end the run | Return a message to refuse; the run continues with that message shown to the model. `final` is `True` for a final-tool call. |

Inside an extension, `self.agent` is the agent and `self.state` is a JSON-compatible
dict saved with the session.

## What to know

- **`self.state` is the only state that survives a save.** Keep it JSON-compatible.
  It lives in `session.extensions[name]`.
- **Tool names must be unique** across the agent's own tools and every extension. A
  clash raises `ValueError` when the agent is built.
- **One extension instance belongs to one agent.**
- **A refusal from `before_finish` costs a turn.** The run continues within the normal
  `max_turns` limit.
- **Extensions need native tool calling.** Building an agent with extensions and a text
  signal mode raises `ValueError`.
- **Hooks run often.** `tools()` and `instructions()` are read again every turn, so keep
  them cheap, and keep instruction text stable if you rely on prompt caching.

## Events from inside a tool

`agent.events` is the agent's [`EventBus`](/api/events#eventbus). An async tool can emit
directly; a synchronous tool queues the event with `agent.notify`.

```python
async def show_result(html: str) -> str:
    await agent.events.aemit("show_result", html)   # delivered immediately
    return "shown"

def show_result_sync(html: str) -> str:
    agent.notify("show_result", html)               # delivered after this tool batch
    return "shown"

agent.on("show_result", render)
```

## End a run from a tool

Any tool can end the run with a result by calling `agent.finish(output)`. The run ends
after the current batch of tool calls, with `output` on the final response.

## Reference

- [`Extension`](/api/extensions#extension)
- [`Agent.finish`](/api/agent#agentfinish), [`Agent.notify`](/api/agent#agentnotify)
- [`Session`](/api/memory#session) (`extensions`)
