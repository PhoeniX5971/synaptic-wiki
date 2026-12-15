---
title: Chain agents into a pipeline
sidebar_label: Chain agents (pipelines and flows)
keywords: [pipeline, flow, workflow, graph, stages, nodes, routing, multi-agent, chain]
---

# Chain agents into a pipeline

Use this when several agents each do one part of a job: research then write, draft then
review, classify then handle. You decide which stages exist. Each stage is an agent that
runs its own tool loop, and the model can choose which stage comes next.

- `Pipeline`: stages that always run in the same order.
- `Flow`: named stages where each one leads to the next, with branches and loops.

For steps that are plain functions with no agent, see [Fixed workflows](../operations/fixed-workflows.md).

## A pipeline of agents

Put the agents in a list. Each one is asked the previous stage's output.

```python
from synaptic import Agent
from synaptic.run import Pipeline

researcher = Agent(research_model, tools=[search])
writer = Agent(writer_model)

pipeline = Pipeline([
    ("research", researcher),
    ("write", writer),
])

async for chunk in pipeline.astream("Solid-state batteries"):
    if not chunk.is_final:                     # is_final marks the end of one stage
        show(chunk.extensions["stage"], chunk.text)

print(pipeline.result)                         # the last stage's output
```

- `astream` yields the live chunks of every agent stage, each tagged with
  `chunk.extensions["stage"]`, so one loop drives the whole display.
- `await pipeline.arun(...)` is the same run without the chunks and returns the last
  output. `pipeline.run(...)` runs it in the calling thread.
- A stage is named by a `(name, step)` pair. Without one it is `step_1`, `step_2`, ...
- Plain functions can sit between agents, for checks and reshaping.

## Pass data, not prose

When a stage ends with a [final answer](../models/get-structured-output.md), the next
stage gets the validated object: a plain function receives the object itself, an agent
receives it as JSON.

```python
from pydantic import BaseModel
from synaptic import FinalAnswer

class Notes(BaseModel):
    points: list[str]
    sources: list[str]

researcher = Agent(research_model, tools=[search],
                   extensions=[FinalAnswer(Notes, required=True)])

pipeline = Pipeline([
    ("research", researcher),
    ("check", lambda notes: notes if notes.sources else stop("no sources")),
    ("write", writer),
])
```

Without a final answer, a stage passes on its message text.

## Let the model choose the next stage

In a `Flow`, each stage names the one that follows. `next` can be a function of the
stage's output, so the deciding agent returns its choice as a typed field:

```python
from typing import Literal
from synaptic.run import Flow

class Verdict(BaseModel):
    next: Literal["draft", "publish"]      # the only destinations the model may pick
    feedback: str

reviewer = Agent(review_model, tool_errors="return",
                 extensions=[FinalAnswer(Verdict, required=True)])

flow = Flow()
flow.add("draft", drafter, next="review")
flow.add("review", reviewer, next=lambda verdict: verdict.next)
flow.add("publish", publisher)
flow.entry("draft")

result = await flow.arun("Announce the new release")
```

The reviewer sends the flow back to `draft` with its feedback, or on to `publish`.

- The choice is a tool call (`final_answer`), not text you parse. A value outside the
  `Literal` is rejected and returned to the model, which answers again; the flow never
  sees it.
- Your `next` function is ordinary code, so you can overrule the model, for example to
  publish after three rounds.
- A stage with no `next` ends the flow.
- An agent that is visited again continues its own conversation: the drafter above sees
  its first draft, then the verdict as its next message.
- A flow stops with `RuntimeError` after `max_steps` stage runs (50 by default), which
  catches a loop that never ends. Set `Flow(max_steps=...)` for longer loops.

To let a model call other agents freely, with no fixed map, use
[subagents](delegate-to-subagents.md) instead.

## Follow progress

```python
pipeline.on("stage_start", lambda name, value: print("start", name))
pipeline.on("stage_end", lambda name, value: print("done ", name))
```

Each agent's own events (`tool_start`, `tool_progress`, `text_delta`, ...) still fire on
that agent; see [Listen to events](../operations/listen-to-events.md).

With [persistence](../operations/record-runs.md) on, every stage shares one `run_id`,
every entry carries `stage`, and `stage_start` / `stage_end` entries record what went in
and out. `journal.usage()` for that run is the cost of the whole pipeline.

## Wait for a person

When a stage's agent [pauses](pause-and-resume.md), the pipeline stops at that stage.

```python
result = await pipeline.arun("Draft the announcement")
if pipeline.paused:                 # {"stage", "call_id", "name", "prompt", "data"}
    answer = await ask_person(pipeline.paused)
    result = await pipeline.aresume(answer)       # or approve=True / approve=False
```

`resume`, `aresume` and `astream_resume` continue that agent, then run the remaining
stages. After a restart, restore the agent's session, build the pipeline again and name
the stage: `pipeline.resume(answer, stage="review")`.

## Stop a run

```python
import asyncio

abort = asyncio.Event()
task = asyncio.create_task(pipeline.arun("Solid-state batteries", abort=abort))
...
abort.set()        # the running stage stops; later stages do not start
```

The run raises `asyncio.CancelledError`.

## What to know

- **Give each agent its own `Model`.** A `Model` serves one run at a time.
- **Run one pipeline object at a time.** `result` and `paused` belong to the latest run.
- **Start in the middle** with `start="write"`: that stage receives the value you pass.
- **Stages run one after another.** For work in parallel, run agents side by side with
  `asyncio.gather` inside a function stage.
- **Do not start the next agent from an event handler.** Handlers run inside the first
  agent's loop, so it would wait for the whole next stage.

## Reference

- [`Pipeline`](/api/run#pipeline), [`Flow`](/api/run#flow), [`NodeResult`](/api/run#noderesult)
- [`FinalAnswer`](/api/extensions)
