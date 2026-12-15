// Content of the landing page. Every snippet here matches a snippet in the guides.

export type Strength = {
  title: string;
  lead: string;
  points: string[];
  code: string;
  links: { label: string; to: string }[];
};

export const HERO_CODE = `from synaptic import Agent, Model, Provider, autotool

@autotool("Add two integers")
def add(a: int, b: int) -> int:
    return a + b

model = Model(
    provider=Provider.OPENAI,
    model="gpt-4o-mini",
    api_key="...",
)
agent = Agent(model, tools=[add], max_turns=5)

res = agent.run("Add 7 and 8, then explain the answer")
print(res.message)`;

export const PROVIDERS = [
  { name: "OpenAI", extra: "openai", anchor: "openai" },
  { name: "Claude", extra: "claude", anchor: "claude" },
  { name: "Gemini", extra: "gemini", anchor: "gemini" },
  { name: "Vertex AI", extra: "vertex", anchor: "vertex-ai" },
  { name: "DeepSeek", extra: "deepseek", anchor: "deepseek" },
  { name: "xAI", extra: "xai", anchor: "xai" },
  { name: "Together", extra: "together", anchor: "together" },
  { name: "OpenAI-compatible endpoints", extra: "openai", anchor: "openai-compatible-endpoints" },
];

export const STRENGTHS: Strength[] = [
  {
    title: "One Model API across providers",
    lead: "invoke, ainvoke and astream behave the same on every provider, and the response has the same fields.",
    points: [
      "Every adapter streams through its SDK's own async client.",
      "Tool calls have IDs, and tool results go back in each provider's own form.",
      "Token counts mean the same thing everywhere: input, output, reasoning and cached tokens.",
      "Reasoning text is kept apart from the answer.",
      "Prompt caching is requested where a provider has to be asked, and reported for all.",
      "Structured output from a Pydantic class or a JSON schema.",
    ],
    code: `model = Model(
    provider=Provider.CLAUDE,
    model="claude-sonnet-5-5",
    api_key="...",
    prompt_cache=True,
)

res = model.invoke("What is a context window?")
print(res.message)
print(res.input_tokens, res.output_tokens,
      res.reasoning_tokens, res.cached_tokens)

async for chunk in model.astream("Write a haiku"):
    if not chunk.is_final:
        print(chunk.text, end="")`,
    links: [
      { label: "Call a model", to: "/docs/models/call-a-model" },
      { label: "Providers", to: "/docs/models/providers" },
      { label: "Tokens and cost", to: "/docs/models/track-tokens-and-cost" },
    ],
  },
  {
    title: "An agent loop you control",
    lead: "run, arun and astream follow one loop, so limits, tools and events behave identically in all three.",
    points: [
      "Steer a running agent with new input, without stopping it.",
      "Approvals: allow, deny with a reason the model reads, or run the call with edited arguments.",
      "Pause for a person and resume later, in the same process or another one.",
      "Budgets for tokens, cost, time and tool calls. Retries and fallback models when a call fails.",
      "Model handoff during a run, subagents, and parallel dispatch for tools marked safe.",
      "Sessions serialize to JSON and restore.",
    ],
    code: `def permission(name, args):
    if name == "send_payment":
        raise Pause("Approve this payment?", amount=args["amount"])
    return True

agent = Agent(
    model,
    tools=tools,
    permission=permission,
    budget=Budget(max_tokens=200_000, max_tool_calls=40),
    fallbacks=[backup_model],
)

res = agent.run("Pay the invoice")
if res.paused:
    res = agent.resume(approve=True)`,
    links: [
      { label: "Run an agent", to: "/docs/agents/run-an-agent" },
      { label: "Approve tool calls", to: "/docs/agents/approve-tool-calls" },
      { label: "Pause and resume", to: "/docs/agents/pause-and-resume" },
      { label: "Steer", to: "/docs/agents/steer-a-running-agent" },
    ],
  },
  {
    title: "Extensions for results, plans and skills",
    lead: "Opt-in behaviour is added through one extension interface. Three extensions ship, and you can write your own the same way.",
    points: [
      "FinalAnswer ends a run with a validated, typed result.",
      "Todos keeps a plan whose required items must be done before the run can finish.",
      "Skills loads instructions and tools only when a task needs them.",
      "Your own extension can add tools and instructions, act between turns, and refuse to finish.",
    ],
    code: `class Report(BaseModel):
    title: str
    score: int

todos = Todos([Todo("Check the clause library", required=True)])

agent = Agent(
    model,
    tools=tools,
    extensions=[todos, FinalAnswer(Report, required=True)],
)

result = agent.run("Review the document")
print(result.output)   # Report(title=..., score=...)`,
    links: [
      { label: "Structured output", to: "/docs/models/get-structured-output" },
      { label: "Todos", to: "/docs/extensions/plan-with-todos" },
      { label: "Skills", to: "/docs/extensions/load-skills-on-demand" },
      { label: "Write an extension", to: "/docs/extensions/write-an-extension" },
    ],
  },
  {
    title: "Long conversations stay inside the window",
    lead: "Compaction replaces older history with one structured summary and keeps the newest part word for word.",
    points: [
      "A tool call is never separated from its result.",
      "The summary stays byte for byte the same until the next compaction, so prompt caches keep hitting.",
      "If summarizing fails, the run continues and you are told.",
      "It is opt-in, and the summarizer is a Model of its own.",
    ],
    code: `summarizer = Model(
    provider=Provider.CLAUDE,
    model="claude-haiku-5-5",
    api_key="...",
)

agent = Agent(
    model,
    session=Session(history=History(size=100_000)),
    extensions=[
        Compaction(summarizer, CompactionPolicy(context_window=200_000)),
    ],
)`,
    links: [{ label: "Handle long conversations", to: "/docs/agents/handle-long-conversations" }],
  },
  {
    title: "MCP servers through one hub",
    lead: "MCPHub connects Model Context Protocol servers and offers their tools, resources and prompts to an agent.",
    points: [
      "Local servers over standard input and output, remote servers over HTTP.",
      "A server that dies is reconnected on the next use.",
      "Add and remove servers while agents are using the hub.",
      "Server progress notifications arrive as tool_progress events.",
    ],
    code: `hub = MCPHub([
    StdioMCPServer("files", "python", ["files_server.py"]),
    HttpMCPServer("search", "https://example.test/mcp"),
])
await hub.load_all()

agent = Agent(model, tool_registry=hub.registry)
res = await agent.arun("Find the launch notes")

await hub.close()`,
    links: [{ label: "Connect MCP servers", to: "/docs/operations/connect-mcp-servers" }],
  },
  {
    title: "See and record what happened",
    lead: "Events while a run is in progress, and an opt-in journal afterwards. Nothing is stored unless you turn it on.",
    points: [
      "Events for text, reasoning, tool start, progress and end, with timings.",
      "The journal records every model request, response, error, retry, tool call and token count.",
      "Stores for memory, JSON lines and SQLite, with optional background writing, or your own store.",
      "Export the same data as OpenTelemetry spans.",
      "The ledger can fork a run, replay it against another model, and compare the two.",
    ],
    code: `import synaptic

journal = synaptic.persist("runs.db")   # off until this line

agent.on("tool_end", lambda call, result:
         print(call.name, result["latency_ms"], "ms"))
agent.run("Summarise the open tickets")

print(journal.usage())
print(journal.entries(session_id=agent.session.id))`,
    links: [
      { label: "Listen to events", to: "/docs/operations/listen-to-events" },
      { label: "Persistence: record runs", to: "/docs/operations/record-runs" },
      { label: "Replay and compare", to: "/docs/operations/replay-and-compare-runs" },
    ],
  },
];

// Headline numbers. Each one is a fact about the package or its test suite.
export const STATS = [
  { value: "8", label: "providers behind one API" },
  { value: "2", label: "dependencies in the core install" },
  { value: "1 line", label: "to record every model and tool call" },
  { value: "660+", label: "tests on Linux, macOS and Windows" },
];

export type OneLiner = { title: string; code: string; saves: string; to: string };

// One line of Synaptic next to the work it replaces.
export const ONE_LINERS: OneLiner[] = [
  {
    title: "Redirect an agent mid-run",
    code: `agent.steer("Use metric units throughout")`,
    saves: "No cancelling, no restarting, no lost work. The agent reads it at its next turn.",
    to: "/docs/agents/steer-a-running-agent",
  },
  {
    title: "Stop and wait for a person",
    code: `raise Pause("Approve this payment?")`,
    saves: "The run freezes exactly there and resumes days later, even in another process.",
    to: "/docs/agents/pause-and-resume",
  },
  {
    title: "Say no, and say why",
    code: `return Approval.deny("Not on production")`,
    saves: "The model reads the reason and adjusts instead of retrying blindly.",
    to: "/docs/agents/approve-tool-calls",
  },
  {
    title: "Record everything",
    code: `synaptic.persist("runs.db")`,
    saves: "Every request, response, retry, tool call, token and millisecond, for any provider.",
    to: "/docs/operations/record-runs",
  },
  {
    title: "Cap what a run can spend",
    code: `Budget(max_tokens=200_000, max_seconds=120)`,
    saves: "Tokens, cost, time and tool calls are checked for you between steps.",
    to: "/docs/agents/limit-and-retry-a-run",
  },
  {
    title: "Survive a provider outage",
    code: `Agent(model, fallbacks=[backup])`,
    saves: "A failed call moves to the next model with the whole conversation intact.",
    to: "/docs/agents/switch-or-fall-back",
  },
  {
    title: "Get an object, not a paragraph",
    code: `FinalAnswer(Report, required=True)`,
    saves: "The run ends with a validated Pydantic object. Invalid attempts go back to the model.",
    to: "/docs/models/get-structured-output",
  },
  {
    title: "Never hit the context limit",
    code: `Compaction(summarizer, policy)`,
    saves: "Older history becomes one summary. Tool calls stay with their results.",
    to: "/docs/agents/handle-long-conversations",
  },
  {
    title: "Turn an agent into a tool",
    code: `researcher.as_tool("research", "Research a topic")`,
    saves: "Delegation with its own session and limits, cancelled when the lead is.",
    to: "/docs/agents/delegate-to-subagents",
  },
  {
    title: "Chain agents into one stream",
    code: `Pipeline([("research", researcher), ("write", writer)])`,
    saves: "Each stage streams, hands its result to the next, and can pause the whole chain.",
    to: "/docs/agents/chain-agents",
  },
  {
    title: "Run safe tools side by side",
    code: `@autotool("Fetch a URL", parallel=True)`,
    saves: "Marked calls in one response run together. Everything else keeps its order.",
    to: "/docs/models/give-the-model-tools",
  },
  {
    title: "Show progress from inside a tool",
    code: `progress(done / total, f"indexed {file}")`,
    saves: "A live event on the agent, from any tool, with no plumbing of your own.",
    to: "/docs/models/give-the-model-tools",
  },
  {
    title: "Plug in an MCP server while running",
    code: `hub.add_server(StdioMCPServer("files", "files-mcp"))`,
    saves: "Agents already using the hub get its tools. Dead servers reconnect by themselves.",
    to: "/docs/operations/connect-mcp-servers",
  },
];

// What ships in the box, as a scannable row under the hero.
export const BUILT_IN = [
  { label: "Persistence", to: "/docs/operations/record-runs" },
  { label: "Memory", to: "/docs/models/keep-a-conversation" },
  { label: "Skills", to: "/docs/extensions/load-skills-on-demand" },
  { label: "Todos", to: "/docs/extensions/plan-with-todos" },
  { label: "Compaction", to: "/docs/agents/handle-long-conversations" },
  { label: "MCP", to: "/docs/operations/connect-mcp-servers" },
  { label: "Subagents", to: "/docs/agents/delegate-to-subagents" },
  { label: "Pipelines and flows", to: "/docs/agents/chain-agents" },
  { label: "Approvals", to: "/docs/agents/approve-tool-calls" },
  { label: "Human in the loop", to: "/docs/agents/pause-and-resume" },
  { label: "Steering", to: "/docs/agents/steer-a-running-agent" },
  { label: "Streaming", to: "/docs/models/stream-a-response" },
  { label: "Structured output", to: "/docs/models/get-structured-output" },
  { label: "Budgets", to: "/docs/agents/limit-and-retry-a-run" },
  { label: "Fallback models", to: "/docs/agents/switch-or-fall-back" },
  { label: "Cost tracking", to: "/docs/models/track-tokens-and-cost" },
  { label: "Replay", to: "/docs/operations/replay-and-compare-runs" },
  { label: "OpenTelemetry", to: "/docs/operations/record-runs#send-runs-to-opentelemetry" },
];
