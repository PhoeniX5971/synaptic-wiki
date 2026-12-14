---
title: Installation
---

# Installation

Synaptic is installed from its Git repository. There is no package index release.

```bash
pip install "synaptic[openai] @ git+https://github.com/PhoeniX5971/synaptic.git"
```

Python 3.11 or newer is required.

## Install from a clone

To read or change the source, clone the repository and install it in editable mode:

```bash
git clone https://github.com/PhoeniX5971/synaptic.git
cd synaptic
pip install -e ".[openai]"
```

## Choose extras

The core install (no extras) contains no provider SDK. It depends only on
`pydantic` and `jsonschema`. Each provider and optional feature is an extra, so you
install only the SDKs you use.

| Extra | Installs | Needed for |
| --- | --- | --- |
| `openai` | `openai` | `Provider.OPENAI`, `Provider.UNIVERSAL_OPENAI` |
| `deepseek` | `openai` | `Provider.DEEPSEEK` |
| `claude` | `anthropic` | `Provider.CLAUDE` |
| `gemini` | `google-genai` | `Provider.GEMINI` |
| `vertex` | `google-cloud-aiplatform` | `Provider.VERTEX` |
| `together` | `together` | `Provider.TOGETHER` |
| `xai` | `xai-sdk` | `Provider.XAI` |
| `mcp` | `mcp` | [`MCPHub`](../operations/connect-mcp-servers.md) |
| `otel` | `opentelemetry-api` | [OpenTelemetry export](../operations/record-runs.md#send-runs-to-opentelemetry) |
| `all` | everything above | |

Combine extras with commas:

```bash
pip install "synaptic[claude,mcp] @ git+https://github.com/PhoeniX5971/synaptic.git"
```

From a clone, the same extras are written `pip install -e ".[claude,mcp]"`.

## Credentials

Pass the key to the model yourself. Synaptic does not load `.env` files.

```python
import os
from synaptic import Model, Provider

model = Model(
    provider=Provider.OPENAI,
    model="gpt-4o-mini",
    api_key=os.environ["OPENAI_API_KEY"],
)
```

The examples in these guides write `api_key="..."` as a placeholder. Each provider's
arguments are listed in [Providers](../models/providers.md).

## Check the install

This runs without a key or a network connection. It builds a tool, runs it, and prints
the result.

```python
from synaptic import autotool

@autotool("Add two integers")
def add(a: int, b: int) -> int:
    return a + b

print(add.run(a=2, b=3))   # 5
```

## Next

Continue with the [Quickstart](quickstart.md).
