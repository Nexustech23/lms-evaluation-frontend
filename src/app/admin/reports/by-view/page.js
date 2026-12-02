"use client";

// The home of the "Outcome Attainment by View" suite: one card for each of the six views, and a link to the settings.

import { useContext } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowUpRight, Settings2 } from "lucide-react";

import { AuthContext } from "@/app/AuthContext";
import { COLLEGE, instituteTypeOf } from "@/institute/instituteKind";
import ReportsFrame from "../reportsFrame";

// [view, whether the report names students]
const VIEWS = [["student", true], ["section", false], ["course", false], ["program", true], ["batch", false], ["average", false]];

export default function ByViewHome() {
  const t = useTranslations("byView");
  const { user } = useContext(AuthContext);
  const isCollege = instituteTypeOf(user) === COLLEGE;

  return (
    <ReportsFrame title={t("title")}>
      <div className="pt-6 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#e3cbb4] pb-4">
          <div>
            <h1 className="!text-[1.875rem] font-semibold tracking-[-0.8px] text-[#20364a] leading-tight">
              {t("title")}
            </h1>
            <p className="mt-1.5 text-sm text-[#627184] max-w-3xl">{t("intro")}</p>
          </div>
          {isCollege && (
            <Link
              href="/admin/reports/by-view/settings"
              className="inline-flex items-center gap-2 rounded-lg border border-[#e6cdb6] bg-[#fffaf4] px-4 py-2 text-sm font-semibold text-[#20364a] transition-colors hover:border-[#cba37c] hover:bg-white"
            >
              <Settings2 size={15} aria-hidden="true" />
              {t("settingsLink")}
            </Link>
          )}
        </div>

        {!isCollege ? (
          <p role="status" className="rounded-xl border border-[#e8d8c8] bg-white p-8 text-center font-semibold text-[#20364a]">
            {t("state.collegeOnly")}
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {VIEWS.map(([view, names], i) => (
              <Link
                key={view}
                href={`/admin/reports/by-view/${view}`}
                className="group flex flex-col justify-between gap-3 rounded-xl border border-[#e8d8c8] border-t-2 border-t-[#d6dce1] first:border-t-[var(--reports-accent)] bg-white p-5 transition-all hover:border-[#cba37c] hover:shadow-[0_4px_14px_rgba(125,74,29,0.06)]"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#fff0df] text-xs font-semibold text-[#8b521b] tabular-nums">
                        {i + 1}
                      </span>
                      <h2 className="text-base font-semibold text-[#20364a] group-hover:text-[#0d2538]">
                        {t(`views.${view}.name`)}
                      </h2>
                    </div>
                    <ArrowUpRight
                      size={16}
                      aria-hidden="true"
                      className="mt-0.5 shrink-0 text-[#627184] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#20364a]"
                    />
                  </div>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#627184]">
                    {t(`views.${view}.question`)}
                  </p>
                </div>
                <div className="pt-1">
                  <span className="inline-block rounded-md border border-[#e8d8c8] bg-[#fffaf4] px-2.5 py-0.5 text-xs font-medium text-[#596b7b]">
                    {names ? t("names") : t("aggregates")}
                  </span>
                </div>
              </Link>
            ))}

            <article
              aria-label={t("views.faculty.name")}
              className="flex flex-col justify-between gap-3 rounded-xl border border-[#e8d8c8] border-t-2 border-t-[#d6dce1] bg-white p-5 transition-all hover:border-[#cba37c] hover:shadow-[0_4px_14px_rgba(125,74,29,0.06)]"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#fff0df] text-xs font-semibold text-[#8b521b] tabular-nums">
                      7
                    </span>
                    <h2 className="text-base font-semibold text-[#20364a]">
                      {t("views.faculty.name")}
                    </h2>
                  </div>
                  <ArrowUpRight
                    size={16}
                    aria-hidden="true"
                    className="mt-0.5 shrink-0 text-[#627184]"
                  />
                </div>
                <p className="mt-2.5 text-sm leading-relaxed text-[#627184]">
                  {t("views.faculty.question")}
                </p>
              </div>
              <div className="pt-1">
                <span className="inline-block rounded-md border border-[#e8d8c8] bg-[#fffaf4] px-2.5 py-0.5 text-xs font-medium text-[#596b7b]">
                  {t("aggregates")}
                </span>
              </div>
            </article>
          </div>
        )}
      </div>
    </ReportsFrame>
  );
}
