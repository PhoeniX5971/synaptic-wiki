---
title: Load skills on demand
---

# Load skills on demand

A skill is a named bundle of instructions and tools that the agent loads only when a
task needs it. Use skills when an agent can do many kinds of work and you do not want
every instruction and every tool in every request.

The model always sees a short catalog (each skill's name and description) and a
`load_skill` tool. A skill's instructions and tools appear from the turn after it loads.

## Example

```python
from pydantic import BaseModel
from synaptic import Agent, Skill, Skills, Todo, Todos

class ReviewResult(BaseModel):
    approved: bool
    issues: list[str]

review = Skill(
    name="contract_review",
    description="Review a contract against a checklist",   # always visible
    instructions="Read every clause before judging. ...",  # visible once loaded
    tools=[read_clause, check_rule],
    todos=[Todo("Check against the clause library", required=True)],
    final=ReviewResult,            # adds a final_contract_review tool when loaded
    final_required=True,
)

agent = Agent(model, extensions=[Todos(), Skills([review, translation, billing])])
res = agent.run("Review the attached contract")
print(res.output)   # ReviewResult(...) when the run ended through the skill's final tool
```

## What to know

- **Skills compose.** Any number can be loaded in the same run. Their instructions are
  joined in load order and all their tools are available together. There is no single
  "active" skill.
- **Loaded skills stay loaded for the life of the session**, including across
  `Session.to_dict()` and `from_dict()`. Only the names are saved, so pass the same
  `Skill` objects again when you restore.
- **A skill's `todos` need `Todos()` in the extensions.** They are added to the todo
  list when the skill loads.
- **A skill can carry its own result schema.** Its `final_<name>` tool works like
  `FinalAnswer`. With `final_required=True` the run cannot end in plain text once that
  skill is loaded. A run still ends with exactly one result: with several loaded
  skills, the first valid final call wins.
- **Loading twice does nothing.** An unknown name, or a skill whose tool names are
  already in use, returns an error to the model.
- **Tool names must be unique** across the agent's own tools and all extensions.
- **Event**: `skill_loaded` with the skill's name.

## Unloading

Unloading is off by default. `Skills(skills, allow_unload=True)` adds an `unload_skill`
tool (and `skills.unload(name)` for your own code). The skill's instructions and tools
go away from the next turn, a `skill_unloaded` event fires, and its todo items stay.

History still contains the earlier calls to the unloaded skill's tools. Whether every
provider accepts that has not been checked against live services, which is why
unloading is opt-in.

## Prompt caching

Loading a skill never rewrites existing instruction text. The order is your base
instructions, the fixed catalog, then each loaded skill appended at the end. Put
`Skills` last among extensions that add instructions to keep it that way.

Loading does add the skill's tools, and most providers treat the tool list as part of
the cached prefix, so expect one cache miss per load. `Skills(skills,
preload_tools=True)` declares every skill's tools from the first turn instead: the tool
list never changes and only instructions load on demand, at the cost of more input
tokens up front.

## Reference

- [`Skill`](/api/extensions#skill), [`Skills`](/api/extensions#skills)
- [`Todos`](/api/extensions#todos), [`FinalAnswer`](/api/extensions#finalanswer)
