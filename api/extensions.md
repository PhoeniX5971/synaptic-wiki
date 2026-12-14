---
title: Extensions
---

# Extensions

Extensions are passed to an agent with `Agent(model, extensions=[...])`. One extension
instance belongs to one agent; attaching it to a second raises `RuntimeError`.
Extensions need native tool calling and are not supported with a text signal mode.

[`Compaction`](compaction.md#compaction) is also an extension and has its own page.

## Extension

```python
class Extension:
    name: str = ""
    agent = None

    def tools(self) -> list[Tool]
    def instructions(self) -> str
    def context(self, entries: list[Memory]) -> list[Memory]
    def before_turn(self) -> None
    async def abefore_turn(self) -> None
    def before_finish(self, final: bool = False) -> str | None
    state: dict        # property
```

The base class for agent extensions. Override only what you need.

| Member | Meaning |
| --- | --- |
| `name` | The key of this extension's saved state in `session.extensions`. |
| `agent` | The agent, once attached. |
| `state` | A JSON-compatible dict saved with the session. Available once attached. |
| `tools()` | Tools offered to the model. Read again at every turn. |
| `instructions()` | Text appended to the agent's instructions. Read again at every turn. |
| `context(entries)` | The entries this request sees. The result is never stored in history. |
| `before_turn()` | Runs at every turn boundary, before the model call. May change history. |
| `abefore_turn()` | The same for `arun` and `astream`. Override to await. Defaults to calling `before_turn`. |
| `before_finish(final=False)` | Return a message to refuse finishing; the run continues with that message shown to the model. `final` is `True` when the model called a final tool. Return `None` to allow. |

```python
from synaptic import Extension

class Reminder(Extension):
    name = "reminder"

    def instructions(self):
        return "Cite a source for every claim."
```

## FinalAnswer

```python
FinalAnswer(
    schema: Any,
    name: str = "final_answer",
    description: str = "Give the final result and end the task. Call it alone.",
    required: bool = False,
    allowed: Callable[[], str | None] | None = None,
)
```

Offers a tool named `name` whose arguments follow `schema`. A valid call ends the run
immediately, with no further model call.

| Parameter | Meaning |
| --- | --- |
| `schema` | A Pydantic-style class, or a JSON-schema dict (the output is then a dict). |
| `name` | The tool's name. Use different names to offer several result types. |
| `description` | The tool description the model reads. |
| `required` | When `True`, a plain-text ending is refused and the model is asked for the tool. |
| `allowed` | A function called when the model uses the tool. Return a message to refuse the call, or `None` to allow it. |

**Result.** On the response returned by `run` or `arun`: `output` is the validated
object and `output_name` the tool's name. The JSON form is saved as
`session.extensions["final"]` and cleared when the next run on that session starts.
With `astream` the result arrives as one extra last chunk whose `extensions` hold
`output` and `output_name`.

**Behaviour**

- Invalid arguments go back to the model as a tool error.
- The tool must be the only call in its response. Alongside other calls it is refused.
- A run ends with exactly one result: the first valid final call.

Event: `final(name, output)`.

```python
from pydantic import BaseModel
from synaptic import Agent, FinalAnswer

class Report(BaseModel):
    title: str
    score: int

agent = Agent(model, extensions=[FinalAnswer(Report, required=True)])
result = agent.run("Review the document")
print(result.output, result.output_name)
```

## Todo

```python
Todo(
    text: str,
    required: bool = False,
    status: str = "open",
    note: str = "",
    skippable: bool = False,
    id: str = "",
)
```

A dataclass: one item on a todo list.

| Field | Meaning |
| --- | --- |
| `text` | What has to be done. |
| `required` | The run cannot finish while this item is open. |
| `status` | `"open"`, `"in_progress"`, `"done"` or `"skipped"`. |
| `note` | A short note, set through `todo_update`. |
| `skippable` | Whether a required item may be marked `skipped`. |
| `id` | Assigned when the item is added to a list, if empty. |

## Todos

```python
Todos(items: Iterable[Todo] = (), placement: str = "message", model_items: str = "optional")
```

A todo list the agent maintains with three tools:

| Tool | Arguments | Purpose |
| --- | --- | --- |
| `todo_add` | `text` | Add an item. |
| `todo_update` | `id`, `status`, optional `note` | Change an item's status. |
| `todo_list` | none | Show the list. |

| Parameter | Meaning |
| --- | --- |
| `items` | The initial items. |
| `placement` | `"message"`: the list is added as the last message of every request and is not stored in history. `"instructions"`: it is appended to the system prompt. |
| `model_items` | How binding the model's own items are. `"optional"`: not required. `"skippable"`: each must be done or skipped. `"required"`: each must be done. |

| Member | Meaning |
| --- | --- |
| `items` | The current list of `Todo` objects. |
| `open_required()` | Required items that are not yet done or skipped. |
| `add(todo, id=None, announce=True)` | Add an item from your own code. An ID already on the session is kept as it is. |
| `render()` | The list as the text the model sees. |

When the model tries to finish with a required item open, it is told which items are
open and the run continues. The list is saved in `session.extensions["todos"]`.

Events: `todo_added(item)`, `todo_updated(item)`, each with the item as a dict.

```python
from synaptic import Agent, Todo, Todos

todos = Todos([
    Todo("Check against the library", required=True),
    Todo("Confirm jurisdiction", required=True, skippable=True),
])
agent = Agent(model, extensions=[todos])
```

## Skill

```python
Skill(
    name: str,
    description: str,
    instructions: str = "",
    tools: Sequence[Tool] = (),
    todos: Sequence[Todo] = (),
    final: Any = None,
    final_required: bool = False,
)
```

A dataclass: a named bundle of instructions and tools that is loaded on demand.

| Field | Meaning |
| --- | --- |
| `name` | The skill's name. The model loads it by this name. |
| `description` | One line in the catalog. Always visible to the model. |
| `instructions` | Text added to the instructions once the skill is loaded. |
| `tools` | Tools available once the skill is loaded. |
| `todos` | Items added to the todo list when the skill loads. Needs `Todos()` among the extensions. |
| `final` | A result schema. Adds a `final_<name>` tool when loaded, which works like `FinalAnswer`. |
| `final_required` | Once this skill is loaded, the run cannot end in plain text. |

## Skills

```python
Skills(skills: Iterable[Skill], preload_tools: bool = False, allow_unload: bool = False)
```

Offers skills through a `load_skill` tool. Any number can be loaded in one run and
they compose.

| Parameter | Meaning |
| --- | --- |
| `skills` | The skills on offer. |
| `preload_tools` | Declare every skill's tools from the first turn, so the tool list never changes and only instructions load on demand. |
| `allow_unload` | Also offer an `unload_skill` tool. |

| Member | Meaning |
| --- | --- |
| `loaded` | The names of the loaded skills, in load order. |
| `load(name)` | Load a skill from your own code. Loading twice does nothing. |
| `unload(name)` | Unload a skill. Its instructions and tools go away from the next turn; its todo items stay. |

Loaded skills stay loaded for the life of the session, including across
`Session.to_dict()` and `from_dict()`. Only the names are saved, so pass the same
`Skill` objects again when restoring. An unknown name, or a skill whose tool names are
already in use, returns an error to the model.

Events: `skill_loaded(name)`, `skill_unloaded(name)`.

```python
from synaptic import Agent, Skill, Skills, Todos

review = Skill(
    name="contract_review",
    description="Review a contract against a checklist",
    instructions="Read every clause before judging.",
    tools=[read_clause],
)
agent = Agent(model, extensions=[Todos(), Skills([review])])
```
