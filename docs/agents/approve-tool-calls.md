---
title: Approve tool calls
---

# Approve tool calls

Use a permission callback when some tool calls must be checked before they run:
deleting data, spending money, touching production. The callback sees the tool name
and the arguments and decides.

## Example

```python
from synaptic import Agent

def allow(tool_name: str, args: dict) -> bool:
    return tool_name != "delete_file"

agent = Agent(model, tools=tools, permission=allow)
```

When the callback returns `False`, the tool does not run. The model receives the tool
result `{"error": "Permission denied"}` and the run continues.

## Give a reason, or change the arguments

Return an `Approval` when yes or no is not enough.

```python
from synaptic import Agent, Approval

def review(tool_name, args, call_id):        # call_id is passed if you declare it
    if tool_name != "delete_file":
        return True
    if args["path"].startswith("/etc"):
        return Approval.deny("System files are off limits")      # the model reads this
    if not args["path"].startswith("/tmp/"):
        return Approval.edit({"path": "/tmp/" + args["path"]})   # run with these instead
    return True

agent = Agent(model, tools=tools, permission=review)
```

- `Approval.deny(reason)` is recorded as `"Permission denied: <reason>"`, so the model
  can adjust instead of trying the same call again.
- `Approval.edit(args)` runs the tool with your arguments. They are validated like the
  model's own; if they are invalid the tool does not run and the model is told the
  edit was rejected. The model's original call stays in history as it was made.

## What to know

- **Without a callback, every registered tool may run.** With `policy_required=True`,
  a tool call on an agent that has no permission callback raises `PermissionError`
  instead of running.
- **The callback sees the effective arguments**: after defaults are merged and the
  arguments are validated.
- **Async callbacks work with `arun` and `astream` only.**
- **A denial is not an exception.** It becomes the tool's result, and the model decides
  what to do next.
- **"Always allow" rules, scopes and remembered grants belong in your callback.**
  Synaptic does not store them.
- **To wait for a person**, raise [`Pause`](pause-and-resume.md) from the callback
  instead of blocking in it.

## Show and clear a prompt in an interface

```python
agent.on("approval_requested", lambda call: show_prompt(call.id, call.name, call.args))
agent.on("approval_resolved", lambda call, approval: clear_prompt(call.id))
```

`approval_requested` fires before the callback is asked and `approval_resolved` after
it answers.

## Reference

- [`Agent`](/api/agent#agent) (`permission`, `policy_required`)
- [`Approval`](/api/agent#approval)
- [`Pause`](/api/agent#pause)
