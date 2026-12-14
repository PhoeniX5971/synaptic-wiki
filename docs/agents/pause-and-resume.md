---
title: Pause and resume
---

# Pause for a person and resume later

Use `Pause` when a run has to stop and wait for someone: an approval, a missing detail,
a choice. The run ends cleanly, and you continue it when the answer arrives. That can
be seconds or days later, in the same process or another one.

## Wait for approval

Raise `Pause` from the permission callback.

```python
from synaptic import Agent, Pause

def permission(name, args):
    if name == "send_payment":
        raise Pause("Approve this payment?", amount=args["amount"])
    return True

agent = Agent(model, tools=tools, permission=permission)

res = agent.run("Pay the invoice")
if res.paused:
    print(res.paused)
    # {"call_id": "...", "name": "send_payment",
    #  "prompt": "Approve this payment?", "data": {"amount": 120}}

    res = agent.resume(approve=True)                      # run the tool now
    # or: agent.resume("over the limit", approve=False)   # refuse; the model is told why
```

## Ask the user a question

A tool can pause itself. The answer you give to `resume` becomes that tool's result.

```python
from synaptic import Pause, autotool

@autotool("Ask the user a question")
def ask_user(question: str) -> str:
    raise Pause(question)

res = agent.run("Book the trip")
if res.paused:
    res = agent.resume("Window seat, please")   # returned to the model as ask_user's result
```

## What to know

- **A paused run is not an error.** `run` returns normally, `res.paused` holds the
  waiting call, and `agent.session.outcome` is `"paused"`.
- **Work already done is kept.** Tool calls that finished keep their results. Calls in
  the same response that had not started run when you resume.
- **Nothing else can run on a paused session** until it is resumed.
- **Match the method to how you run**: `resume` for `run`, `await aresume(...)` for
  `arun`, and `astream_resume(...)` to stream the continuation.
- **With `astream`**, a pause arrives as a final chunk whose `extensions["paused"]`
  holds the details. A `paused` event fires as well.
- **`approve=True` on a pause raised by a tool runs that tool again.** Answer a tool's
  own pause with a value instead.
- **`Pause` is a `BaseException`**, so a broad `except Exception` inside your tool will
  not swallow it.
- **Pausing is exact with sequential tools.** In a parallel batch the sibling calls
  finish first.
- If a subagent pauses, its lead pauses, and the answer goes to the lead.

## Resume in another process

Save the session, restore it, build the agent with the same tools, and call `resume`.

```python
import json
from synaptic import Agent, Session

# Process A: the run paused.
saved = json.dumps(agent.session.to_dict())

# Process B: the answer arrived.
session = Session.from_dict(json.loads(saved))
agent = Agent(model, tools=tools, permission=permission, session=session)
res = agent.resume(approve=True)
```

With the [journal](../operations/record-runs.md) turned on, sessions are saved for you:
`session = journal.session(session_id)`.

## Reference

- [`Pause`](/api/agent#pause)
- [`Agent.resume`](/api/agent#agentresume), [`Agent.aresume`](/api/agent#agentaresume), [`Agent.astream_resume`](/api/agent#agentastream_resume)
- [`ResponseMem.paused`](/api/memory#responsemem)
