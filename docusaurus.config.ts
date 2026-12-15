import { themes as prismThemes } from "prism-react-renderer";
import type { Config } from "@docusaurus/types";
import type * as Preset from "@docusaurus/preset-classic";

import llms from "./src/plugins/llms";

// This runs in Node.js - Don't use client-side code here (browser APIs, JSX...)

const FRAMEWORK_REPO = "https://github.com/PhoeniX5971/synaptic";
const SITE_REPO = "https://github.com/PhoeniX5971/synaptic-wiki";

const config: Config = {
  title: "Synaptic",
  tagline:
    "A Python framework for LLM applications: one model API across providers, tools, agents, and a record of every run.",
  favicon: "img/synaptic.ico",

  future: {
    v4: true, // Improve compatibility with the upcoming Docusaurus v4
    // The v4 flag would also switch the bundler to Rspack through the separate
    // @docusaurus/faster package. This site stays on the default webpack build.
    faster: false,
  },

  url: "https://synaptic-wiki.vercel.app",
  baseUrl: "/",

  organizationName: "PhoeniX5971",
  projectName: "synaptic-wiki",

  // A broken internal link or anchor fails the build.
  onBrokenLinks: "throw",
  onBrokenAnchors: "throw",

  markdown: {
    // .md files are parsed as CommonMark, .mdx files as MDX. The reference pages
    // contain many literal braces and angle brackets that MDX would treat as code.
    format: "detect",
    hooks: {
      onBrokenMarkdownLinks: "throw",
    },
  },

  i18n: {
    defaultLocale: "en",
    locales: ["en"],
  },

  presets: [
    [
      "classic",
      {
        docs: {
          sidebarPath: "./sidebars.ts",
          editUrl: `${SITE_REPO}/edit/main/`,
        },
        blog: false,
        theme: {
          customCss: "./src/css/custom.css",
        },
      } satisfies Preset.Options,
    ],
  ],

  // Offline full-text search over the guides and the API reference. The index is
  // built with the site, so no external search service is involved.
  themes: [
    [
      "@easyops-cn/docusaurus-search-local",
      {
        hashed: true,
        indexBlog: false,
        docsDir: ["docs", "api"],
        docsRouteBasePath: ["docs", "api"],
        explicitSearchResultPath: true,
        highlightSearchTermsOnTargetPage: true,
        searchResultLimits: 10,
      },
    ],
  ],

  // Second docs instance: the API reference, served under /api.
  plugins: [
    // Plain-text copies of the documentation for AI agents; see src/plugins/llms.ts.
    llms,
    [
      "@docusaurus/plugin-content-docs",
      {
        id: "api",
        path: "api",
        routeBasePath: "api",
        sidebarPath: "./sidebarsApi.ts",
        editUrl: `${SITE_REPO}/edit/main/`,
      },
    ],
  ],

  themeConfig: {
    colorMode: {
      respectPrefersColorScheme: true,
    },
    navbar: {
      title: "Synaptic",
      logo: {
        alt: "Synaptic logo",
        src: "img/synaptic.png",
      },
      items: [
        { to: "/docs/intro", label: "Guides", position: "left", activeBaseRegex: "^/docs/(?!status)" },
        { to: "/api/intro", label: "API reference", position: "left", activeBaseRegex: "^/api/" },
        { to: "/docs/status", label: "Status", position: "left", activeBaseRegex: "^/docs/status" },
        { href: FRAMEWORK_REPO, label: "GitHub", position: "right" },
      ],
    },
    footer: {
      style: "dark",
      links: [
        {
          title: "Learn",
          items: [
            { label: "Installation", to: "/docs/getting-started/installation" },
            { label: "Quickstart", to: "/docs/getting-started/quickstart" },
            { label: "Providers", to: "/docs/models/providers" },
          ],
        },
        {
          title: "Reference",
          items: [
            { label: "API reference", to: "/api/intro" },
            { label: "Status and limitations", to: "/docs/status" },
            { label: "Changelog", href: `${FRAMEWORK_REPO}/blob/main/CHANGELOG.md` },
            { label: "For AI agents (llms.txt)", href: "pathname:///llms.txt" },
          ],
        },
        {
          title: "Source",
          items: [
            { label: "Synaptic on GitHub", href: FRAMEWORK_REPO },
            { label: "This site on GitHub", href: SITE_REPO },
          ],
        },
      ],
      copyright: "Synaptic is licensed under the GNU General Public License v3.0. Site built with Docusaurus.",
    },
    prism: {
      theme: prismThemes.github,
      darkTheme: prismThemes.vsDark,
      additionalLanguages: ["bash"],
    },
  } satisfies Preset.ThemeConfig,
};

export default config;
