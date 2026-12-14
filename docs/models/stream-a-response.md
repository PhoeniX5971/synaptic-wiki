---
title: Stream a response
---

# Stream a response

Use `astream` when you want to show text while the model is still writing it.

## Example

```python
import asyncio
from synaptic import Model, Provider

model = Model(provider=Provider.OPENAI, model="gpt-4o-mini", api_key="...")

async def main():
    async for chunk in model.astream("Write a status update"):
        if not chunk.is_final:
            print(chunk.text, end="", flush=True)
        else:
            print()
            print(chunk.input_tokens, chunk.output_tokens)

asyncio.run(main())
```

## What to know

- **Skip the final chunk when printing pieces.** Chunks with `is_final=False` carry a
  piece of text. The last chunk has `is_final=True` and carries the whole text again,
  plus the finish reason and token counts. Printing every chunk's `text` prints the
  answer twice.
- **Streaming is async only.** There is no synchronous stream. Every adapter streams
  through its SDK's own async client.
- **Reasoning arrives separately.** When a provider returns reasoning (thinking) text,
  it is in `chunk.reasoning`, not in `chunk.text`.
- **Tool calls arrive as chunks too.** A completed call is in `chunk.function_call`.
- **Close a stream you abandon.** If you stop reading before the end, call
  `await stream.aclose()` or wrap the stream in `contextlib.aclosing`. Closing the
  stream also closes the provider connection.

## Stop a stream

Pass an `asyncio.Event` as `abort`. Set it to stop.

```python
import asyncio

abort = asyncio.Event()

async for chunk in model.astream("Long task", abort=abort):
    if should_stop():
        abort.set()
```

The stream stops cooperatively and raises `asyncio.CancelledError` in the consumer.
With `automem=True`, the text received so far is kept in history and marked incomplete.

## Stream an agent

`Agent.astream` runs the whole agent loop and yields chunks across every model turn and
tool call. See [Run an agent](../agents/run-an-agent.md#stream-the-run).

## Reference

- [`Model.astream`](/api/model#modelastream)
- [`ResponseChunk`](/api/memory#responsechunk)
