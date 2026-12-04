"use client";

// The shared frame for every Reports page below the overview: the same light page, white header strip and content width as the
// overview, so all reports look like one product. The page's own title block and cards sit inside it (see reportsFrame.module.css).

import { useContext } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { AuthContext } from "@/app/AuthContext";
import LocaleSwitcher from "@/components/LocaleSwitcher";
import { useScope } from "./scope";
import overview from "./overview.module.css";
import skin from "./reportsFrame.module.css";

export default function ReportsFrame({ title, children, compactHeader = false }) {
  const t = useTranslations("reports");
  const { user } = useContext(AuthContext);
  const { query } = useScope();
  const accent = /^#[\da-f]{6}$/i.test(user?.color || "") ? user.color : "#ed790a";
  return (
    <div className={`${overview.root} ${skin.skin}`} style={{ "--reports-accent": accent }}>
      <header className={`${overview.header} ${compactHeader ? skin.compactHeader : ""}`}>
        <nav aria-label={t("title")} className={skin.crumbs}>
          <Link href={`/admin/reports${query}`}>{t("title")}</Link>
          <span aria-hidden="true"> / </span>
          <span aria-current="page">{title}</span>
        </nav>
        <div className={`${overview.headerActions} ${compactHeader ? skin.compactActions : ""}`}>
          <LocaleSwitcher showLabel />
        </div>
      </header>
      <div className={overview.content}>{children}</div>
    </div>
  );
}
