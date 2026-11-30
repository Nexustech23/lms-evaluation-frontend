"use client";

// The home of the "Outcome Attainment by View" suite: one card for each of the six views, and a link to the settings.

import { useContext } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { AuthContext } from "@/app/AuthContext";
import { COLLEGE, instituteTypeOf } from "@/institute/instituteKind";
import Navbar from "@/components/ui/Navbar";
import { CatalogueCard } from "../reportsUi";

// [view, whether the report names students]
const VIEWS = [["student", true], ["section", false], ["course", false], ["program", true], ["batch", false], ["average", false]];

export default function ByViewHome() {
  const t = useTranslations("byView");
  const { user } = useContext(AuthContext);
  const isCollege = instituteTypeOf(user) === COLLEGE;

  return (
    <div className="min-h-screen" style={{ backgroundColor: user?.color || "#ff7f10" }}>
      <Navbar title={t("title")} />
      <div className="mx-auto max-w-7xl space-y-5 p-4 sm:p-6">
        <div className="text-white">
          <nav aria-label="breadcrumb" className="text-sm">
            <Link href="/admin/reports" className="underline-offset-2 hover:underline">{t("title")}</Link>
          </nav>
          <h1 className="mt-1 text-2xl font-bold">{t("title")}</h1>
          <p className="text-sm text-white/90">{t("intro")}</p>
        </div>
        {!isCollege ? (
          <p role="status" className="rounded-2xl bg-white p-8 text-center font-semibold text-gray-900 shadow-lg">{t("state.collegeOnly")}</p>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {VIEWS.map(([view, names], i) => (
                <CatalogueCard key={view} step={i + 1} href={`/admin/reports/by-view/${view}`} name={t(`views.${view}.name`)}
                  question={t(`views.${view}.question`)} status={{ tone: "info", text: names ? t("names") : t("aggregates") }} meta={[]} />
              ))}
            </div>
            <Link href="/admin/reports/by-view/settings"
              className="inline-block rounded-lg bg-white px-4 py-2 text-sm font-semibold text-gray-900 shadow hover:bg-gray-100">
              {t("settingsLink")}
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
