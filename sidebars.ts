import type { SidebarsConfig } from "@docusaurus/plugin-content-docs";

// Sidebar for the guides (the `docs/` folder).
const sidebars: SidebarsConfig = {
  guides: [
    "intro",
    {
      type: "category",
      label: "Get started",
      collapsed: false,
      items: ["getting-started/installation", "getting-started/quickstart"],
    },
    {
      type: "category",
      label: "Models",
      collapsed: false,
      items: [
        "models/call-a-model",
        "models/stream-a-response",
        "models/give-the-model-tools",
        "models/get-structured-output",
        "models/keep-a-conversation",
        "models/track-tokens-and-cost",
        "models/providers",
      ],
    },
    {
      type: "category",
      label: "Agents",
      collapsed: false,
      items: [
        "agents/run-an-agent",
        "agents/approve-tool-calls",
        "agents/steer-a-running-agent",
        "agents/pause-and-resume",
        "agents/switch-or-fall-back",
        "agents/limit-and-retry-a-run",
        "agents/delegate-to-subagents",
        "agents/chain-agents",
        "agents/handle-long-conversations",
      ],
    },
    {
      type: "category",
      label: "Extensions",
      collapsed: false,
      items: [
        "extensions/write-an-extension",
        "extensions/plan-with-todos",
        "extensions/load-skills-on-demand",
      ],
    },
    {
      type: "category",
      label: "Tools, persistence and operations",
      collapsed: false,
      items: [
        "operations/connect-mcp-servers",
        "operations/listen-to-events",
        "operations/record-runs",
        "operations/replay-and-compare-runs",
        "operations/fixed-workflows",
      ],
    },
    "status",
  ],
};

export default sidebars;
