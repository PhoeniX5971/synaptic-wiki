---
title: Plan with todos
---

# Plan with todos

Use `Todos` when a run has steps that must not be skipped. The agent gets a todo list
it maintains with three tools, and items you mark as required must be done before the
run may finish.

## Example

```python
from synaptic import Agent, Todo, Todos

todos = Todos([
    Todo("Check the contract against the clause library", required=True),
    Todo("Confirm the jurisdiction", required=True, skippable=True),
])
agent = Agent(model, tools=tools, extensions=[todos])

res = agent.run("Review the attached contract")
print([(item.text, item.status) for item in todos.items])
```

The model sees the list and three tools: `todo_add`, `todo_update` and `todo_list`.

## What to know

- **Required items block finishing.** If the model tries to end the run with a required
  item still open, it is told which items are open and the run continues, within the
  normal `max_turns` limit.
- **Statuses** are `open`, `in_progress`, `done` and `skipped`. A required item can be
  skipped only if it was created with `skippable=True`.
- **Items the model adds itself are optional by default.** `Todos(model_items="skippable")`
  holds the run to them until each is done or skipped, and `model_items="required"`
  until each is done, so an agent that writes its own plan must finish it.
- **If `max_turns` runs out**, `BudgetExceeded` is raised as usual and
  `todos.open_required()` shows what was left.
- **The list is saved with the session.** Pass the same `Todos([...])` again when you
  restore; items already on the session keep their status and are not duplicated.
- **Events**: `todo_added` and `todo_updated`, each with the full item as a dict.
- **One extension instance belongs to one agent.**

## Where the model sees the list

By default (`placement="message"`) the current list is added as the last message of
every request. It is not stored in history and the system prompt does not change, so a
provider's prompt cache for a large system prompt keeps working.

`Todos(items, placement="instructions")` puts the list at the end of the system prompt
instead. That changes the system prompt whenever the list changes.

## With a structured result

Combine `Todos` with [`FinalAnswer`](../models/get-structured-output.md#from-an-agent).
A final-answer call is refused while a required item is open.

```python
agent = Agent(model, tools=tools, extensions=[todos, FinalAnswer(Report)])
```

## Reference

- [`Todos`](/api/extensions#todos), [`Todo`](/api/extensions#todo)
