import { themes as prismThemes } from "prism-react-renderer";
import type { Config } from "@docusaurus/types";
import type * as Preset from "@docusaurus/preset-classic";

// This runs in Node.js - Don't use client-side code here (browser APIs, JSX...)

const config: Config = {
  title: "Synaptic",
  tagline: "A framework for LLM orchestration",
  favicon: "img/synaptic.ico",

  // Future flags, see https://docusaurus.io/docs/api/docusaurus-config#future
  future: {
    v4: true, // Improve compatibility with the upcoming Docusaurus v4
    // The v4 flag would also switch the bundler to Rspack through the separate
    // @docusaurus/faster package. This site stays on the default webpack build.
    faster: false,
  },

  // Set the production url of your site here
  url: "https://github.com/",
  // Set the /<baseUrl>/ pathname under which your site is served
  // For GitHub pages deployment, it is often '/<projectName>/'
  baseUrl: "/",

  // GitHub pages deployment config.
  // If you aren't using GitHub pages, you don't need these.
  organizationName: "phoenix5971", // Usually your GitHub org/user name.
  projectName: "synaptic", // Usually your repo name.

  onBrokenLinks: "warn",
  onBrokenMarkdownLinks: "warn",

  // Even if you don't use internationalization, you can use this field to set
  // useful metadata like html lang. For example, if your site is Chinese, you
  // may want to replace "en" with "zh-Hans".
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
          // Please change this to your repo.
          // Remove this to remove the "edit this page" links.
          editUrl: "https://github.com/phoienix5971/synaptic/",
        },
        theme: {
          customCss: "./src/css/custom.css",
        },
      } satisfies Preset.Options,
    ],
  ],

  // Add plugin instance just for API
  plugins: [
    [
      "@docusaurus/plugin-content-docs",
      {
        id: "api",
        path: "api", // create a folder called /api at repo root
        routeBasePath: "api",
        sidebarPath: "./sidebars.ts", // optional
      },
    ],
  ],

  themeConfig: {
    // Replace with your project's social card
    image: "img/docusaurus-social-card.jpg",
    navbar: {
      title: "Synaptic",
      logo: {
        alt: "Synaptic Logo",
        src: "img/logo.svg",
      },
      items: [
        { to: "/docs/intro", label: "Documentation", position: "left" },
        { to: "/api/intro", label: "API", position: "left" },
        {
          href: "https://github.com/phoenix5971/synaptic",
          label: "GitHub",
          position: "right",
        },
      ],
    },
    footer: {
      style: "dark",
      links: [
        {
          title: "Docs",
          items: [
            {
              label: "Documentation",
              to: "/docs/intro",
            },
          ],
        },
        {
          title: "Community",
          items: [
            {
              label: "Discord",
              href: "https://discordapp.com/invite/docusaurus",
            },
          ],
        },
        {
          title: "More",
          items: [
            {
              label: "GitHub",
              href: "https://github.com/phoenix5971/synaptic",
            },
          ],
        },
      ],
      copyright: `Copyright © ${new Date().getFullYear()} Synaptic, Built with Docusaurus.`,
    },
    prism: {
      theme: prismThemes.vsLight,
      darkTheme: prismThemes.vsDark,
    },
  } satisfies Preset.ThemeConfig,
};

export default config;
