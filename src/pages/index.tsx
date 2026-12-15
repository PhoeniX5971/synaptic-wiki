import type { ReactNode } from "react";
import Link from "@docusaurus/Link";
import Layout from "@theme/Layout";
import Heading from "@theme/Heading";
import CodeBlock from "@theme/CodeBlock";

import styles from "./index.module.css";
import {
  BUILT_IN,
  HERO_CODE,
  ONE_LINERS,
  PROVIDERS,
  STATS,
  STRENGTHS,
  type Strength,
} from "../data/landing";

function Hero(): ReactNode {
  return (
    <header className={styles.hero}>
      <div className={`container ${styles.heroGrid}`}>
        <div>
          <p className={styles.eyebrow}>Synaptic · Python agent framework</p>
          <Heading as="h1" className={styles.heroTitle}>
            Agents you can <span className={styles.accent}>steer</span>,{" "}
            <span className={styles.accent}>pause</span> and{" "}
            <span className={styles.accent}>audit</span>.
          </Heading>
          <p className={styles.heroLead}>
            One <code>Model</code> API across eight providers. Tools from plain functions. A
            loop you can redirect while it runs, stop for a person, cap by cost, and replay
            afterwards. The hard parts of running agents in production are one line each.
          </p>
          <div className={styles.buttons}>
            <Link className="button button--primary button--lg" to="/docs/getting-started/installation">
              Get started
            </Link>
            <Link className="button button--secondary button--lg" to="/api/intro">
              API reference
            </Link>
          </div>
          <CodeBlock language="bash">
            {'pip install "synaptic[openai] @ git+https://github.com/PhoeniX5971/synaptic.git"'}
          </CodeBlock>
          <p className={styles.small}>
            Python 3.11 or newer. The core install has no provider SDKs; you add the extras you
            use. Licensed under the GNU GPL v3.0.
          </p>
          <p className={styles.small}>
            Using an AI assistant? Give it{" "}
            <a href="/llms.txt" target="_blank" rel="noopener">
              <code>/llms.txt</code>
            </a>
            .
          </p>
        </div>
        <div>
          <CodeBlock language="python" title="A tool, a model and an agent">
            {HERO_CODE}
          </CodeBlock>
          <p className={styles.small}>
            Change <code>Provider.OPENAI</code> and the model ID to use another provider. The
            rest of the code stays the same.
          </p>
        </div>
      </div>
    </header>
  );
}

function BuiltIn(): ReactNode {
  return (
    <section className={styles.builtIn}>
      <div className="container">
        <p className={styles.builtInTitle}>Built in and ready to use</p>
        <ul className={styles.chips}>
          {BUILT_IN.map((item) => (
            <li key={item.label}>
              <Link to={item.to}>
                <span aria-hidden="true">✓</span> {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Stats(): ReactNode {
  return (
    <section className={styles.stats}>
      <div className={`container ${styles.statsGrid}`}>
        {STATS.map((stat) => (
          <div key={stat.label} className={styles.stat}>
            <strong>{stat.value}</strong>
            <span>{stat.label}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function OneLiners(): ReactNode {
  return (
    <section className={styles.oneLiners}>
      <div className="container">
        <Heading as="h2">The hard parts, one line each</Heading>
        <p className={styles.sectionLead}>
          Each of these is something teams usually build, debug and maintain themselves. In
          Synaptic it is already there, covered by the test suite, and written once for every
          provider.
        </p>
        <div className={styles.oneLinerGrid}>
          {ONE_LINERS.map((item) => (
            <Link key={item.title} className={styles.oneLiner} to={item.to}>
              <strong>{item.title}</strong>
              <code>{item.code}</code>
              <span>{item.saves}</span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

function Status(): ReactNode {
  return (
    <section className={styles.status}>
      <div className="container">
        <Heading as="h2">Status</Heading>
        <p>
          Synaptic is version 0.1.0. The test and typing gate passes offline on CPython 3.11 to
          3.14 on Linux, and continuous integration passes on macOS and Windows. Provider
          adapters are verified against the real provider SDKs with recorded and fixture
          responses. <strong>Live provider services are unmeasured.</strong> The model, tool,
          history and event APIs are the established core; agent control features, extensions,
          the ledger and the journal are tested but their interfaces may still change.
        </p>
        <Link to="/docs/status">Read the full status and limitations</Link>
      </div>
    </section>
  );
}

function StrengthSection({ item, flip }: { item: Strength; flip: boolean }): ReactNode {
  return (
    <section className={styles.strength}>
      <div className={`container ${styles.strengthGrid} ${flip ? styles.flip : ""}`}>
        <div className={styles.strengthText}>
          <Heading as="h2">{item.title}</Heading>
          <p>{item.lead}</p>
          <ul>
            {item.points.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
          <p className={styles.links}>
            {item.links.map((link) => (
              <Link key={link.to} to={link.to}>
                {link.label}
              </Link>
            ))}
          </p>
        </div>
        <div className={styles.strengthCode}>
          <CodeBlock language="python">{item.code}</CodeBlock>
        </div>
      </div>
    </section>
  );
}

function Providers(): ReactNode {
  return (
    <section className={styles.providers}>
      <div className="container">
        <Heading as="h2">Eight providers, one API</Heading>
        <ul className={styles.providerList}>
          {PROVIDERS.map((provider) => (
            <li key={provider.name}>
              <Link to={`/docs/models/providers#${provider.anchor}`}>{provider.name}</Link>
              <code>{provider.extra}</code>
            </li>
          ))}
        </ul>
        <p className={styles.small}>
          The label under each name is the extra to install, as in{" "}
          <code>synaptic[claude]</code>.
        </p>
      </div>
    </section>
  );
}

function Next(): ReactNode {
  return (
    <section className={styles.next}>
      <div className="container">
        <Heading as="h2">Start here</Heading>
        <div className={styles.nextGrid}>
          <Link className={styles.nextCard} to="/docs/getting-started/installation">
            <strong>Installation</strong>
            <span>Clone, choose extras, check the install.</span>
          </Link>
          <Link className={styles.nextCard} to="/docs/getting-started/quickstart">
            <strong>Quickstart</strong>
            <span>A model, a tool, an agent, a stream and a conversation.</span>
          </Link>
          <Link className={styles.nextCard} to="/docs/intro">
            <strong>Guides</strong>
            <span>One task per page, with the recommended way to handle it.</span>
          </Link>
          <Link className={styles.nextCard} to="/api/intro">
            <strong>API reference</strong>
            <span>Signatures, defaults, return values and exceptions.</span>
          </Link>
        </div>
      </div>
    </section>
  );
}

export default function Home(): ReactNode {
  return (
    <Layout
      title="Synaptic: agents you can steer, pause and audit"
      description="Synaptic is a Python framework for LLM applications: one Model API across eight providers, tools, agents, compaction, MCP and an opt-in record of every run."
    >
      <Hero />
      <main>
        <BuiltIn />
        <Stats />
        <OneLiners />
        {STRENGTHS.map((item, index) => (
          <StrengthSection key={item.title} item={item} flip={index % 2 === 1} />
        ))}
        <Providers />
        <Status />
        <Next />
      </main>
    </Layout>
  );
}
