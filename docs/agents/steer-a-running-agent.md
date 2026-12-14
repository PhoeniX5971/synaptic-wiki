---
title: Steer a running agent
---

# Steer a running agent

Use `agent.steer` to give an agent more input while it is working, without stopping
it: a correction, an extra constraint, a new piece of information.

## Example

```python
import asyncio

async def main():
    run = asyncio.create_task(agent.arun("Draft the report"))

    await asyncio.sleep(2)                          # the agent is working
    agent.steer("Use metric units throughout")     # from another task, thread or handler

    res = await run
    print(res.message)

asyncio.run(main())
```

The message is added to the conversation at the next turn boundary, before the next
model call.

## What to know

- **Nothing in progress is interrupted.** A model response or a batch of tool calls
  always finishes first.
- **Late input is not ignored.** If the model was already giving its final answer, the
  run continues with one more turn so the model sees the message.
- **Steering needs a run in progress.** Calling `steer` on an agent that is not running
  raises [`NotRunning`](/api/errors#notrunning). Pass the message to `run()` instead.
- **Input the run never reached is kept.** If the run failed, was cancelled, ran out of
  turns or was ended by a tool, the message stays in `session.pending`, is saved with
  the session, and is added ahead of the prompt of the next run.
- **It is safe to call from another thread or an event handler.**
- A `steer_applied` event reports how many messages were added.

## Other kinds of input

`steer` accepts a string or a `UserMem`, and the keywords `role=`, `images=` and
`audio=`.

```python
agent.steer("Here is the chart you asked for", images=["./chart.png"])
```

## Reference

- [`Agent.steer`](/api/agent#agentsteer)
- [`NotRunning`](/api/errors#notrunning)
