---
title: Fixed workflows
---

# Fixed workflows

Use `Flow` and `Pipeline` when your application decides the steps, not the model. They
are small helpers for deterministic logic around model calls.

- `Pipeline`: steps that always run in the same order.
- `Flow`: named steps where each step chooses the next one.
- [`Agent`](../agents/run-an-agent.md): the model decides which tools to call and when
  to stop.

A step can also be an agent, with streaming across stages, model-chosen routing and
pausing: see [Chain agents into a pipeline](../agents/chain-agents.md).

## Pipeline

Each step receives the previous step's output.

```python
from synaptic.run import Pipeline

pipeline = Pipeline([
    lambda topic: writer.invoke(f"Draft a paragraph about {topic}").message,
    lambda draft: reviewer.invoke(f"Tighten this text:\n{draft}").message,
    lambda text: text.strip(),
])

print(pipeline.run("context windows"))
```

## Flow

A node returns a `NodeResult` to pass a value to a named next node, or any other value
to stop.

```python
from synaptic.run import Flow, NodeResult

flow = Flow()

@flow.node("draft")
def draft(topic):
    res = writer.invoke(f"Draft a paragraph about {topic}")
    return NodeResult(output=res.message, next="review")

@flow.node("review")
def review(text):
    res = reviewer.invoke(f"Tighten this text:\n{text}")
    return res.message

flow.entry("draft")
final = flow.run("context windows")
```

## What to know

- **`Pipeline` takes its steps as a list** in the constructor.
- **A `Flow` needs an entry node.** Call `flow.entry(name)` before running; otherwise
  `run` raises `ValueError`.
- **Use `arun` when any step is async**: `await pipeline.arun(...)`,
  `await flow.arun(...)`. Calling `run` with an async step raises `RuntimeError`.
- **A `Flow` stops after `max_steps` (default 50)** node visits and raises
  `RuntimeError`, which catches routing cycles.
- **Give each model its own job.** A `Model` serves one caller at a time, so use
  separate `Model` instances for steps that could overlap.

## Reference

- [`Flow`](/api/run#flow), [`NodeResult`](/api/run#noderesult)
- [`Pipeline`](/api/run#pipeline)
