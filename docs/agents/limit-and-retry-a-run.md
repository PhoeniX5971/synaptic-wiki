---
title: Limit and retry a run
---

# Limit and retry a run

Use a `Budget` to cap what one run may use, and a `RetryPolicy` to repeat model calls
that fail for temporary reasons.

## Budgets

`max_turns` limits how many times the model is called. A `Budget` limits what the run
actually uses.

```python
from synaptic import Agent, Budget, BudgetExceeded, Price, Prices

prices = Prices({"gpt-4o-mini": Price(input=0.15, output=0.60)})

agent = Agent(
    model,
    tools=tools,
    budget=Budget(
        max_tokens=200_000,
        max_cost=0.50,
        max_seconds=120,
        max_tool_calls=40,
        prices=prices,
    ),
)

try:
    agent.run("Reconcile the ledger")
except BudgetExceeded as error:
    print(error, agent.spent)
```

- **Limits are checked before each model call and after each batch of tool calls.** The
  step in progress always finishes, so a run can go over by one step. It is never cut
  off in the middle of a call.
- **`max_cost` needs prices.** Pass a `Prices` table to the budget (or to the journal).
- **`agent.spent` is always available**, with or without a budget: model and tool
  calls, input, output and cached tokens, seconds, and cost when prices are known.
- **Running out of `max_turns` raises the same exception**, `BudgetExceeded`.
- Set any subset of the four limits. Unset limits are not checked.

## Retry temporary failures

```python
from synaptic import Agent
from synaptic.run import RetryPolicy

agent = Agent(model, tools=tools, retry=RetryPolicy(retries=3, delay=0.5))
```

The policy applies to each model call of the run, in `run`, `arun` and `astream`.

- **A call is repeated only if it failed before producing any output.** Once a chunk
  has arrived the failure is raised and the partial response is kept in history.
- **Tool effects are never repeated** by a retry.
- **What counts as temporary**: connection and timeout errors, HTTP 408, 429 and 5xx,
  the SDKs' own connection, timeout and rate-limit errors, and a connection or stream
  that breaks while being read. Authentication and validation errors are not retried.
- **Backoff**: the delay doubles each attempt (`multiplier=2.0`) up to `max_delay=30`
  seconds, with jitter, and the whole call has a `deadline` of 60 seconds. A
  server-supplied retry-after is treated as a minimum.
- **Pass the plain `Model` to the agent.** Do not wrap it in `Retry(model)`; that
  wrapper only takes effect for synchronous `Agent.run`.
- Each repeat is recorded as a `retry` entry in the ledger and the journal.

To change what is retried, supply your own test:

```python
from synaptic.run import RetryPolicy, transient

policy = RetryPolicy(
    retries=2,
    predicate=lambda error: transient(error) or type(error).__name__ == "APIError",
)
```

A status-less SDK `APIError` (an error event sent inside a stream) is not treated as
temporary by default, because it can also report a permanent failure.

## Retry a bare model

Outside an agent, wrap the model:

```python
from synaptic.run import Retry

safe = Retry(model, max_retries=3, delay=0.5)
res = safe.invoke("Hello")
```

`Retry` does not repeat a call made with `autorun=True`: a retry could repeat tool
effects, so such a call is made once.

## Reference

- [`Budget`](/api/cost#budget), [`BudgetExceeded`](/api/errors#budgetexceeded)
- [`RetryPolicy`](/api/run#retrypolicy), [`transient`](/api/run#transient), [`Retry`](/api/run#retry)
- [`Agent.spent`](/api/agent#agent)
