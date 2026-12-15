---
title: Chain agents into a pipeline
sidebar_label: Chain agents (pipelines and flows)
keywords: [pipeline, flow, context, shared state, workflow, graph, stages, nodes, routing, multi-agent, chain]
---

# Chain agents into a pipeline

Use this when several agents each do one part of a job: research then write, draft then
review, classify then handle. You decide which stages exist. Each stage is an agent that
runs its own tool loop, and the model can choose which stage comes next.

- `Pipeline`: stages that always run in the same order.
- `Flow`: named stages where each one leads to the next, with branches and loops.

| You want | Use | Section |
| --- | --- | --- |
| Stages in a fixed order | `Pipeline` | [Step by step](#step-by-step) |
| State every stage can read and change | `context=` | [Share state between stages](#share-state-between-stages) |
| Branches and loops decided in code | `Flow` with `next="name"` | [Fixed routes](#fixed-routes) |
| The model picks the route | `Flow` with a typed verdict | [The model picks the route](#the-model-picks-the-route) |
| Some routes fixed, some chosen by the model | both in one `Flow` | [Mix code and model decisions](#mix-code-and-model-decisions) |
| Live output in a frontend | `astream` and stage events | [Stream to a frontend](#stream-to-a-frontend) |

For steps that are plain functions with no agent, see [Fixed workflows](../operations/fixed-workflows.md).

## Step by step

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

## Share state between stages

The output handed to the next stage is not the only way to move data. Every run also has
one shared context that any stage can read and change, so a later stage can use
something from three stages back without each stage passing it along.

```python
from synaptic.run import Pipeline, Stage

def count_words(text, context):                # a second parameter receives the context
    context["words"] = len(text.split())
    return text

pipeline = Pipeline([
    ("research", Stage(researcher, save="notes")),            # output goes to context["notes"]
    ("write", Stage(writer, prompt=lambda state, context:
        f"{context['question']}\n\nNotes:\n{context['notes']}")),
    ("count", count_words),
])

context = {"question": "What changed in solid-state batteries?"}
article = await pipeline.arun(context["question"], context=context)
print(context["notes"], context["words"])
```

- **Pass it in.** `context=` is your own dict or object. Without one, each run gets an
  empty dict. Read it back after the run.
- **Functions** that declare a second parameter get the context. One-parameter
  functions work as before.
- **Agents** use `save=` to store their output under a key, and `prompt=` to build what
  they are asked from the state and the context. In a `Flow`, pass both to `add`:
  `flow.add("research", researcher, save="notes", next="write")`.
- **Routes** can read it: `next=lambda output, context: ...`.
- A paused run keeps its context until you resume it. After a restart, pass `context=`
  to `resume` yourself.
- With the journal on, each `stage_end` entry records the context when it is
  JSON-serialisable.
- An agent's tools do not see the context. Only stages, `prompt` and `next` do.

## Fixed routes

In a `Flow`, each stage names the one that follows. Use it when the order is not a
straight line but your code still decides it.

```python
from synaptic.run import Flow

flow = Flow()
flow.add("classify", classifier, next=lambda label: "refund" if "refund" in label else "answer")
flow.add("refund", refund_agent, next="answer")
flow.add("answer", answer_agent)
flow.entry("classify")

result = await flow.arun("I was charged twice for my order")
```

- `next` is a stage name, or a function of the stage's output that returns one.
- A stage with no `next` ends the flow, and so does a `next` function that returns `None`.
- A route can lead back to an earlier stage. A flow stops with `RuntimeError` after
  `max_steps` stage runs (50 by default), which catches a loop that never ends.

## The model picks the route

Let the deciding agent return its choice as a typed field, and route on that field:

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
- An agent that is visited again continues its own conversation: the drafter above sees
  its first draft, then the verdict as its next message.
- Set `Flow(max_steps=...)` when a revise loop needs more than 50 stage runs.

To let a model call other agents freely, with no fixed map, use
[subagents](delegate-to-subagents.md) instead.

## Mix code and model decisions

Fixed routes, model-chosen routes and plain functions go in the same flow. Code keeps
the last word, because `next` is your function.

```python
def after_review(verdict, context):
    context["rounds"] = context.get("rounds", 0) + 1
    return "publish" if context["rounds"] >= 3 else verdict.next    # overrule the model after 3 rounds

flow = Flow()
flow.add("draft", drafter, next="check")                       # fixed
flow.add("check", lambda text: text.strip(), next="review")    # a plain function
flow.add("review", reviewer, next=after_review)                # the model chooses, within limits
flow.add("publish", publisher)
flow.entry("draft")
```

The round count lives in the run's [shared context](#share-state-between-stages), so
each run counts its own rounds.

## Stream to a frontend

`astream` works the same on a `Flow` and a `Pipeline`. Send each chunk with its stage,
and use the stage events to show where the run is.

```python
flow.on("stage_start", lambda name, value: send({"type": "stage", "name": name}))
flow.on("stage_end", lambda name, value: send({"type": "stage_done", "name": name}))

async for chunk in flow.astream("Announce the new release"):
    if chunk.text and not chunk.is_final:
        send({"type": "text", "stage": chunk.extensions["stage"], "text": chunk.text})

send({"type": "result", "value": flow.result})
```

- Function stages produce no chunks; the stage events are how a frontend sees them.
- A turn in which the agent only calls tools yields a chunk with empty text, which the
  `chunk.text` check above skips.
- Each agent's own events (`tool_start`, `tool_progress`, ...) still fire on that agent,
  for finer progress; see [Listen to events](../operations/listen-to-events.md).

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

- [`Pipeline`](/api/run#pipeline), [`Flow`](/api/run#flow), [`NodeResult`](/api/run#noderesult), [`Stage`](/api/run#stage)
- [`FinalAnswer`](/api/extensions)
