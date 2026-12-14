---
title: Delegate to subagents
---

# Delegate to subagents

Use a subagent when part of a task deserves its own loop, its own tools and its own
context: research, review, a specialised step. The lead agent calls the subagent like
any other tool and receives its final answer as the tool result.

## Example

```python
from synaptic import Agent, Model, Provider

research_model = Model(provider=Provider.OPENAI, model="gpt-4o-mini", api_key="...")
lead_model = Model(provider=Provider.CLAUDE, model="claude-sonnet-5-5", api_key="...")

researcher = Agent(research_model, tools=[search])
lead = Agent(
    lead_model,
    tools=[researcher.as_tool("research", "Research a topic in depth")],
)

res = await lead.arun("Write a briefing on battery recycling")
```

The tool takes one argument, `task`: a complete, self-contained description of what the
subagent should do.

## Fresh subagents, in parallel

Reusing one agent keeps its memory between delegations and runs them one at a time.
Pass a factory to get a fresh subagent per call. Factory subagents are marked
parallel-safe.

```python
from synaptic import Agent, subagent

research = subagent(
    "research",
    "Research a topic",
    lambda: Agent(make_model(), tools=[search]),
)

lead = Agent(lead_model, tools=[research], max_parallel_tools=3)
```

## What to know

- **Give every subagent its own `Model` instance.** A model serves one running agent at
  a time.
- **Use `sync=True` when the lead runs with `Agent.run`**:
  `researcher.as_tool("research", "...", sync=True)`.
- **The result is the subagent's final message**, or its structured result if it ended
  through a [`FinalAnswer`](../models/get-structured-output.md#from-an-agent) tool.
- **A subagent has its own session and its own `max_turns`.** If it runs out of turns,
  or fails, the lead sees an ordinary tool failure. The lead's own limits are not
  reported as exhausted.
- **A reused subagent keeps its session between delegations**, including todo items
  already marked done.
- **Cancelling the lead cancels the subagent.** The lead's `abort` event reaches
  subagents too, except through thread-scheduled synchronous tools.
- **If a subagent pauses, the lead pauses**, and the answer goes to the lead.
- In the [journal](../operations/record-runs.md), a subagent's entries share the lead's
  `run_id`, have their own `session_id`, and carry the `call_id` of the delegating call.

## Reference

- [`Agent.as_tool`](/api/agent#agentas_tool)
- [`subagent`](/api/agent#subagent)
