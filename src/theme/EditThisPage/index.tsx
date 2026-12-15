import type { ReactNode } from "react";
import { useLocation } from "@docusaurus/router";
import EditThisPage from "@theme-original/EditThisPage";
import type { Props } from "@theme/EditThisPage";

import styles from "./styles.module.css";

// The stock "Edit this page" link, followed by a link to the page's Markdown copy
// (written at build time by src/plugins/llms.ts).
export default function EditThisPageWrapper(props: Props): ReactNode {
  const { pathname } = useLocation();
  return (
    <span className={styles.row}>
      <EditThisPage {...props} />
      <a className={styles.markdown} href={`${pathname.replace(/\/$/, "")}.md`} target="_blank" rel="noopener">
        View as Markdown
      </a>
    </span>
  );
}
