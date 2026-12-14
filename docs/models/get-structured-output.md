---
title: Get structured output
---

# Get structured output

Use structured output when your code needs fields, not prose: extraction,
classification, or a result another function will consume. There are two ways. A
`Model` can be told to answer in JSON that follows a schema. An `Agent` can end its run
with a validated object through `FinalAnswer`.

## From a model

```python
from pydantic import BaseModel
from synaptic import Model, Provider, ResponseFormat

class City(BaseModel):
    name: str
    country: str

model = Model(
    provider=Provider.OPENAI,
    model="gpt-4o-mini",
    api_key="...",
    response_format=ResponseFormat.JSON,
    response_schema=City,
)

res = model.invoke("What is the capital of France?")
city = City.model_validate_json(res.message)
print(city.name, city.country)
```

`res.message` is JSON text. Synaptic does not parse it for you; validate it with your
schema as shown.

## From an agent

`FinalAnswer(schema)` adds a tool whose arguments are your schema. When the model calls
it with valid arguments the run ends at once, and the validated object is on the result.

```python
from pydantic import BaseModel
from synaptic import Agent, FinalAnswer, Model, Provider

class Report(BaseModel):
    title: str
    score: int

model = Model(provider=Provider.OPENAI, model="gpt-4o-mini", api_key="...")
agent = Agent(model, tools=[read_document], extensions=[FinalAnswer(Report, required=True)])

result = agent.run("Review the document")
print(result.output)        # Report(title=..., score=...)
print(result.output_name)   # "final_answer"
```

## What to know

- **`response_schema` is required** with `ResponseFormat.JSON`. Leaving it out raises
  `ValueError`. It can be a Pydantic class (anything with `model_json_schema`) or a
  JSON-schema dict.
- **How strictly the schema is enforced depends on the provider.**

  | Provider | What is sent |
  | --- | --- |
  | OpenAI, xAI | The JSON schema. Output is constrained to it. |
  | Gemini, Vertex | A response schema. |
  | Claude | A forced tool call whose arguments are the schema. |
  | DeepSeek, Universal OpenAI | A plain JSON-object request by default. Pass `enforce_schema=True` to send the schema if your server supports `json_schema`. |
  | Together | A plain JSON-object request. |

  Where only a JSON object is requested, the provider does not check your schema.
  Validate the result either way.
- **A JSON model does not use tools.** Tools passed to a `Model` that has a
  `response_format` are not sent. When a run needs both tools and a typed result, use
  an agent with `FinalAnswer`.
- **`FinalAnswer` is optional for the model unless you say otherwise.** By default the
  model may still end with plain text, and `result.output` is then `None`.
  `required=True` refuses a plain-text ending and asks for the tool.
- **Invalid arguments go back to the model** as a tool error, so it can correct them
  within the normal `max_turns` budget.
- **The final tool must be called alone.** If the model calls it together with other
  tools, it is refused, so the model cannot finish before seeing their results.
- **With a JSON-schema dict** instead of a class, `result.output` is a dict.
- **Extensions need native tool calling.** They are not supported in text signal mode.

## Reference

- [`Model`](/api/model#model), [`ResponseFormat`](/api/model#responseformat)
- [`FinalAnswer`](/api/extensions#finalanswer)
- [`Agent.finish`](/api/agent#agentfinish) ends a run from inside any tool
