---
title: Keep a conversation
---

# Keep a conversation

A model call is stateless unless you give it memory. Use a `History` to let later
turns see earlier ones, and a `Session` to keep one conversation's state together so it
can be saved and restored.

## With an agent

An agent always has a `Session`. Run it again and the conversation continues.

```python
from synaptic import Agent, History, Model, Provider, Session

model = Model(provider=Provider.OPENAI, model="gpt-4o-mini", api_key="...")
session = Session(history=History(size=50), metadata={"user_id": "u_123"})
agent = Agent(model, session=session)

agent.run("My name is Sam.")
res = agent.run("What is my name?")
print(res.message)
```

## With a bare model

Give the model a `History` and turn on `automem`, which writes each prompt and answer
to it.

```python
from synaptic import History, Model, Provider

history = History(size=20)
model = Model(
    provider=Provider.OPENAI,
    model="gpt-4o-mini",
    api_key="...",
    history=history,
    automem=True,
)

model.invoke("My favourite colour is blue.")
res = model.invoke("What is my favourite colour?")
```

## What to know

- **`History` keeps only its newest `size` entries, and the default is 10.** Older
  entries are dropped from what the model sees. One entry is one user message or one
  assistant response (a response holds its tool calls and their results together), so
  ten entries is a short conversation. Set `size` deliberately.
- **Dropping is not silent.** Without an `on_truncate` callback, Synaptic emits a
  warning each time entries are dropped. Pass `on_truncate=fn` to receive them instead.
- **`automem` is off by default** on a bare `Model`. Without it nothing is written, even
  if you pass a `history`. An agent writes to its session's history regardless.
- **One `Session` per conversation.** A finished session accepts a follow-up run
  directly. Only a session that is currently running refuses a new run.
- **One `History` per model or agent.** A history is bound to the model or agent that
  uses it. Do not share one instance between two.
- **For conversations longer than the window**, raise `size` and add
  [compaction](../agents/handle-long-conversations.md) instead of letting old turns fall off.

## Save and restore

A session serializes to a plain dict. Where you store it is up to you.

```python
import json
from synaptic import Agent, Session

saved = json.dumps(agent.session.to_dict())

# Later, possibly in another process:
session = Session.from_dict(json.loads(saved))
agent = Agent(model, tools=tools, session=session)
res = agent.run("Carry on from where we stopped.")
```

- The saved form holds the ID, history, metadata, task state, extension state and
  outcome. A restored session is always `idle`.
- Pass the same tools (and the same extension objects) again when you rebuild the agent.
- `agent.run(None)` continues from the stored history without a new prompt.
- Tool results must be JSON-compatible for the session to be saved as JSON.
- If the saved run stopped with a tool call whose outcome is unknown, continuing raises
  until you settle it with [`complete_tool_call`](/api/memory#complete_tool_call).
  Synaptic never re-runs a tool on its own.
- The [journal](../operations/record-runs.md) can save sessions for you and return
  them with `journal.session(session_id)`.

## Rebuild from stored question and answer pairs

```python
from synaptic import History

history = History.from_exchanges(
    [("What is X?", "X is ..."), ("And Y?", "Y is ...")],
    room=20,
)
```

Each pair becomes a user entry and an assistant entry. Without `size`, the window holds
every entry plus `room` more before it starts dropping.

## Facts that should not depend on the conversation

`agent.task` (the same dict as `session.task`) is for facts about the work: goals,
finished steps, IDs. It is saved with the session and is never trimmed with the
history. Keep its values JSON-compatible.

```python
agent.task["goal"] = "Migrate the billing tables"

@autotool("Mark a step complete")
def complete(step: str) -> str:
    agent.task.setdefault("done", []).append(step)
    return "recorded"
```

Do not confuse it with `session.state`, which is the run's lifecycle (`idle`,
`running`, `done`, `failed`, `cancelled`, `exhausted`, `paused`).

## Choose what the model sees

By default each model call sees the history window. Pass `context` to an agent to
decide per request. The stored history is not changed.

```python
from synaptic import UserMem

def compile_context(entries, task):
    brief = UserMem(f"Goal: {task['goal']}. Done: {task.get('done', [])}", None)
    return [brief, *entries[-6:]]

agent = Agent(model, context=compile_context)
```

The function runs for every provider request, so keep it fast and free of side effects.
Ordering, and a first message your provider accepts, are your responsibility.

## Reference

- [`History`](/api/memory#history), [`Session`](/api/memory#session)
- [`UserMem`](/api/memory#usermem), [`ResponseMem`](/api/memory#responsemem)
- [`complete_tool_call`](/api/memory#complete_tool_call)
