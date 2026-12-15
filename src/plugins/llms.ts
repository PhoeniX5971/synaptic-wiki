// Plain-text documentation for AI agents, generated when the site is built.
//
//   /llms.txt        an index: one line per page, with a link to its Markdown copy
//   /llms-full.txt   every page in one file
//   /<page>.md       the Markdown source of each page, next to its HTML
//
// It uses only Node's standard library and reads only the Markdown files in this
// repository. Because an agent may act on what it reads here, the build fails if a
// page contains text a reviewer cannot see, or links anywhere outside ALLOWED_HOSTS.

import fs from "node:fs";
import path from "node:path";
import type { LoadContext, Plugin } from "@docusaurus/types";

import guides from "../../sidebars";
import reference from "../../sidebarsApi";

// The only places a documentation link may point to, besides this site.
const ALLOWED_HOSTS = ["github.com"];

// Zero-width, bidirectional-override, soft-hyphen and Unicode tag characters.
const INVISIBLE = /[­​-‏‪-‮⁠-⁤⁦-⁩﻿]|\uDB40[\uDC00-\uDC7F]/u;

type Section = { title: string; dir: string; route: string; ids: string[] };
type Page = { title: string; summary: string; url: string; file: string; body: string };

function ids(items: unknown[]): string[] {
  return items.flatMap((item) =>
    typeof item === "string" ? [item] : ids((item as { items?: unknown[] }).items ?? []),
  );
}

const SECTIONS: Section[] = [
  { title: "Guides", dir: "docs", route: "docs", ids: ids(Object.values(guides).flat()) },
  { title: "API reference", dir: "api", route: "api", ids: ids(Object.values(reference).flat()) },
];

function fail(file: string, problem: string): never {
  throw new Error(`llms: ${file}: ${problem}`);
}

function check(file: string, text: string, site: string): void {
  if (INVISIBLE.test(text)) fail(file, "contains invisible or direction-changing characters");
  if (text.includes("<!--")) fail(file, "contains an HTML comment, which readers do not see");
  // Addresses inside code samples are API endpoints to configure, not links to follow.
  const prose = text.replace(/```[\s\S]*?```/g, "").replace(/`[^`\n]*`/g, "");
  for (const match of prose.matchAll(/https?:\/\/[^\s)>"'\]]+/g)) {
    const host = new URL(match[0]).hostname;
    if (!match[0].startsWith(site) && !ALLOWED_HOSTS.includes(host)) {
      fail(file, `links to ${host}, which is not in ALLOWED_HOSTS`);
    }
  }
}

function read(siteDir: string, site: string, section: Section, id: string): Page {
  const file = path.join(section.dir, `${id}.md`);
  const raw = fs.readFileSync(path.join(siteDir, file), "utf8");
  check(file, raw, site);
  const matter = /^---\n([\s\S]*?)\n---\n/.exec(raw);
  const field = (name: string) =>
    new RegExp(`^${name}:\\s*"?(.*?)"?\\s*$`, "m").exec(matter?.[1] ?? "")?.[1];
  const body = raw.slice(matter?.[0].length ?? 0).trim();
  const route = `/${section.route}${field("slug") ?? `/${id}`}`;
  const summary = body
    .split(/\n\s*\n/)
    .map((block) => block.replace(/\s+/g, " ").trim())
    .find((block) => block && !/^[#|`:<-]/.test(block));
  return {
    title: field("title") ?? id,
    summary: (summary ?? "")
      .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
      .replace(/[*`]/g, "")
      .replace(/^(.*?[.!?])\s.*$/, "$1"), // the first sentence
    url: `${site}${route}.md`,
    file: `${route.slice(1)}.md`,
    body: absolute(body, `${site}${route}`),
  };
}

// Relative and site-rooted links become full addresses of the Markdown copies, so they
// work wherever the text ends up.
function absolute(body: string, pageUrl: string): string {
  return body.replace(/\]\(([^)\s]+)\)/g, (whole, target: string) => {
    if (/^(https?:|mailto:|#)/.test(target)) return whole;
    // "pathname://" is how a page links to a file that is not a page, such as /llms.txt.
    const url = new URL(target.replace(/^pathname:\/\//, ""), pageUrl);
    if (!/\.[a-z]+$/.test(url.pathname)) url.pathname += ".md";
    return `](${url.href})`;
  });
}

export default function llms(context: LoadContext): Plugin {
  const site = context.siteConfig.url.replace(/\/$/, "");
  return {
    name: "synaptic-llms",
    async postBuild({ outDir }) {
      const index = [
        `# ${context.siteConfig.title}`,
        "",
        `> ${context.siteConfig.tagline}`,
        "",
        `Every page is also available as Markdown: add \`.md\` to its address.`,
        `All pages in one file: ${site}/llms-full.txt`,
      ];
      const full = [`# ${context.siteConfig.title} documentation`, ""];
      for (const section of SECTIONS) {
        index.push("", `## ${section.title}`, "");
        for (const id of section.ids) {
          const page = read(context.siteDir, site, section, id);
          index.push(`- [${page.title}](${page.url}): ${page.summary}`);
          full.push(`<page url="${page.url}">`, "", page.body, "", "</page>", "");
          const target = path.join(outDir, page.file);
          fs.mkdirSync(path.dirname(target), { recursive: true });
          fs.writeFileSync(target, `${page.body}\n`);
        }
      }
      fs.writeFileSync(path.join(outDir, "llms.txt"), `${index.join("\n")}\n`);
      fs.writeFileSync(path.join(outDir, "llms-full.txt"), full.join("\n"));
    },
  };
}
