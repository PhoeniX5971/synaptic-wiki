---
title: Cost and budgets
---

# Cost and budgets

## Price

```python
Price(
    input: float = 0.0,
    output: float = 0.0,
    cached_input: float | None = None,
    cache_write: float | None = None,
)
```

A dataclass: prices per million tokens for one model. `cached_input` and `cache_write`
default to the `input` rate.

`cost(input_tokens=0, output_tokens=0, cached_tokens=0, cache_write_tokens=0) -> float`
returns the cost of those counts. Reasoning tokens are part of `output_tokens` and are
charged at the output rate.

## Prices

```python
Prices(table: Mapping[str, Price | Mapping[str, float]], currency: str = "USD")
```

A price table keyed by model name. A model name matches the longest table key it
starts with, so dated model versions use their family's price. Synaptic does not ship
prices; you supply them.

| Method | Meaning |
| --- | --- |
| `price(model) -> Price \| None` | The price that applies to a model name. |
| `cost(model, usage) -> float \| None` | The cost of one response. `usage` is an object or dict with token counts, such as a `ResponseMem`. `None` when the model has no price. |
| `total(entries) -> float` | The summed cost of journal or ledger model entries that name their model. |

```python
from synaptic import Price, Prices

prices = Prices({
    "gpt-4o-mini": Price(input=0.15, output=0.60, cached_input=0.075),
})

res = model.invoke("Hello")
print(prices.cost("gpt-4o-mini", res))
print(prices.total(ledger.of("model")))
```

The rates in the example are illustrative. Use your provider's current prices.

## Budget

```python
Budget(
    max_tokens: int | None = None,
    max_cost: float | None = None,
    max_seconds: float | None = None,
    max_tool_calls: int | None = None,
    prices: Any = None,
)
```

A dataclass: limits on what one agent run may use. Pass it as `Agent(budget=...)`.

| Field | Meaning |
| --- | --- |
| `max_tokens` | Input plus output tokens. |
| `max_cost` | Money, in the price table's currency. Needs `prices`. |
| `max_seconds` | Wall-clock seconds. |
| `max_tool_calls` | Tool calls. |
| `prices` | A `Prices` table. |

Limits are checked before each model call and after each batch of tool calls. The step
in progress always finishes, so a run can go over by one step.

`check(spent: dict) -> None` raises [`BudgetExceeded`](errors.md#budgetexceeded) when
`spent` is over a limit.

**Raises** `ValueError` at construction when `max_cost` is set without `prices`.

```python
from synaptic import Agent, Budget, BudgetExceeded

agent = Agent(model, tools=tools, budget=Budget(max_tokens=200_000, max_tool_calls=40))

try:
    agent.run("Reconcile the ledger")
except BudgetExceeded as error:
    print(error, agent.spent)
```
