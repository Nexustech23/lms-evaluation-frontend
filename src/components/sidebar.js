"use client";

import React, { useState, useEffect, useContext } from "react";
import { Sidebar, SidebarBody } from "../components/ui/sidebar";
import { usePathname, useRouter } from "next/navigation";
import Spinner from "@/components/ui/Spinner";
import { getSidebarLinks, ROLES } from "./constants/SidebarLinks";
import { IconUserCircle, IconChevronDown } from "@tabler/icons-react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { AuthContext } from "@/app/AuthContext";
import { useTranslations } from "next-intl";

/** Convert hex + 0–1 alpha → rgba(...) */
function withAlpha(hex = "#ff7f10", alpha = 1) {
  const h = hex.replace("#", "");
  const r = parseInt(h.substring(0, 2), 16);
  const g = parseInt(h.substring(2, 4), 16);
  const b = parseInt(h.substring(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** Darken a hex color by mixing it toward black (amount 0–1) */
function darkenColor(hex = "#ff7f10", amount = 0.35) {
  const h = hex.replace("#", "");
  const r = Math.max(
    0,
    Math.floor(parseInt(h.substring(0, 2), 16) * (1 - amount)),
  );
  const g = Math.max(
    0,
    Math.floor(parseInt(h.substring(2, 4), 16) * (1 - amount)),
  );
  const b = Math.max(
    0,
    Math.floor(parseInt(h.substring(4, 6), 16) * (1 - amount)),
  );
  return `rgb(${r}, ${g}, ${b})`;
}

export function SidebarDemo({ children }) {
  const { user, loading } = useContext(AuthContext);
  const pathname = usePathname();
  const semesterReport = pathname === '/admin/reports/result-analysis';
  const outcomeHeatmap = ['/admin/reports/outcome-attainment-heatmap','/admin/reports/outcome-performance-trend','/admin/reports/question-paper-quality','/admin/reports/academic-performance-index'].includes(pathname);
  const compactReportNav = ["/admin/reports", "/admin/reports/outcome-attainment-heatmap", "/admin/reports/result-analysis", "/admin/reports/course-po-matrix", "/admin/reports/course-outcome-register", "/admin/reports/curriculum-structure", "/admin/reports/consolidated-co", "/admin/reports/graduation-success", "/admin/reports/student-projects", "/faculty/projects", "/admin/reports/assessment-methodology", "/admin/reports/continuous-assessment", "/admin/reports/direct-po", "/admin/reports/pso-attainment", "/admin/reports/indirect-po", "/admin/reports/final-po", "/admin/reports/faculty-performance"].includes(pathname);
  const isExamPage =
    pathname.includes("/mocktest/test-yourself/");
  const router = useRouter();
  const t = useTranslations("sidebar");
  const [open, setOpen] = useState(true);
  const [openDropdown, setOpenDropdown] = useState(null);



  const color = user?.color || "#ff7f10";
  // MyCareerGuru (self-learner) uses a fixed blue active state + clean pill geometry
  const isSL = pathname?.startsWith("/self-learner");
  const activeBg = isSL ? "#1D4ED8" : color;
  const pillStyle = isSL ? { borderRadius: 10, padding: "10px 14px", marginBottom: 4, outline: "none", border: "none", boxShadow: "none" } : {};
  const role = user?.role;
  const PROFILE_ROUTES = {
    [ROLES.SUPER_ADMIN]: "/super-admin/profile",
    [ROLES.INSTITUTE_ADMIN]: "/admin/profile",
    [ROLES.FACULTY]: "/faculty/profile",
    [ROLES.INSTITUTE_STUDENT]: "/institute-student/profile",
    [ROLES.TUTOR]: "/tutor/profile",
    [ROLES.TUTOR_STUDENT]: "/student/profile",
    [ROLES.SELF_LEARNER]: "/self-learner/profile",
  };

  const profileHref = PROFILE_ROUTES[role] || "/profile";

  const links = getSidebarLinks(role, user, t);

  useEffect(() => {
    const saved = localStorage.getItem("sidebarExpanded");
    if (saved !== null) setOpen(JSON.parse(saved));
  }, []);

  useEffect(() => {
    if (!compactReportNav) return;
    const media = window.matchMedia("(max-width: 1023px)");
    const collapse = () => { if (media.matches) setOpen(false); };
    collapse(); media.addEventListener("change", collapse);
    return () => media.removeEventListener("change", collapse);
  }, [compactReportNav]);

  // On a phone the menu covers the page, so this report opens with it closed.
  useEffect(() => {
    if (pathname === "/admin/reports/faculty-teaching-load" && window.matchMedia("(max-width: 767px)").matches) setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if(pathname !== '/faculty/subjects/co')return;
    const media=window.matchMedia('(max-width: 767px)');
    const collapse=()=>{if(media.matches)setOpen(false);};
    collapse();media.addEventListener('change',collapse);
    return ()=>media.removeEventListener('change',collapse);
  }, [pathname]);

  useEffect(() => {
    localStorage.setItem("sidebarExpanded", JSON.stringify(open));
  }, [open]);

  if (loading) {
    return (
      <div
        className="flex h-screen items-center justify-center"
        style={{ backgroundColor: withAlpha(color, 0.15) }}
      >
        <Spinner color={color} />
      </div>
    );
  }



  // ✅ startsWith so /faculty/evaluate-answer-script/some-id still matches
  const isActive = (href) =>
    pathname === href || pathname.startsWith(href + "/");
  const isChildActive = (children) =>
    children?.some((child) => isActive(child.href));

  // Auto-open dropdown whose child matches current path
  useEffect(() => {
    links.forEach((link, idx) => {
      if (link.children && isChildActive(link.children)) {
        setOpenDropdown(idx);
      }
    });
  }, [pathname]);

  return (
    <div
      className={cn("flex flex-col w-full h-screen overflow-hidden", compactReportNav ? "lg:flex-row" : "md:flex-row")}
      data-reports-overview={pathname?.startsWith("/admin/reports") ? "true" : undefined}
      style={{ backgroundColor: withAlpha(color, 0.12) }}
    >
      {!isExamPage && (
        <Sidebar open={open} setOpen={setOpen}>
          <SidebarBody responsiveEditor={pathname === '/admin/reports' || pathname === '/admin/reports/result-analysis' || outcomeHeatmap || semesterReport || pathname === '/faculty/subjects/co' || ['/admin/reports/consolidated-co','/admin/reports/assessment-methodology','/admin/reports/continuous-assessment','/admin/reports/student-projects','/admin/reports/graduation-success','/faculty/projects'].includes(pathname)} compactAtTablet={compactReportNav || semesterReport || outcomeHeatmap} className="bg-white flex flex-col h-full overflow-hidden">
            <div className="flex-shrink-0">
              <Logo
                open={open}
                toggleSidebar={() => setOpen(!open)}
                isSelfLearner={pathname?.startsWith("/self-learner")}
              />
            </div>

            <div className="flex-1 overflow-y-auto px-2 mt-4">
              {links.map((link, idx) => {
                const isDropdown = !!link?.children;
                const childActive = isChildActive(link?.children);
                const isOpen = openDropdown === idx;
                const active = !isDropdown && isActive(link?.href);

                if (isDropdown) {
                  const highlighted = childActive || isOpen;

                  return (
                    <div key={idx}>
                      {/* Dropdown trigger */}
                      <div
                        onClick={() => {
                          if (!isOpen && link?.defaultHref)
                            router.push(link?.defaultHref);
                          setOpenDropdown(isOpen ? null : idx);
                        }}
                        className={cn("flex items-center justify-between cursor-pointer transition-colors outline-none focus:outline-none", !isSL && "px-3 py-3 rounded-xl")}
                        style={{
                          ...pillStyle,
                          ...(highlighted
                            ? { backgroundColor: activeBg, color: "#fff" }
                            : { color: darkenColor(color) }),
                        }}
                        onMouseEnter={(e) => {
                          if (!highlighted)
                            e.currentTarget.style.backgroundColor = withAlpha(
                              color,
                              0.1,
                            );
                        }}
                        onMouseLeave={(e) => {
                          if (!highlighted)
                            e.currentTarget.style.backgroundColor = "transparent";
                        }}
                      >
                        <div className="flex items-center gap-3">
                          {React.cloneElement(link.icon, {
                            className: "h-6 w-6",
                            style: {
                              color: highlighted ? "#fff" : darkenColor(color),
                            },
                          })}
                          {open && (
                            <span className="font-bold text-sm">
                              {link.label}
                            </span>
                          )}
                        </div>

                        <IconChevronDown
                          className={cn(
                            "h-5 w-5 transition-transform duration-200",
                            isOpen && "rotate-180",
                          )}
                          style={{
                            color: highlighted ? "#fff" : darkenColor(color),
                          }}
                        />
                      </div>

                      {/* Child links */}
                      {isOpen && (
                        <div className={isSL ? "mt-1 mb-1 space-y-1" : "mt-1 ml-3 space-y-1 p-2"} style={isSL ? { paddingLeft: 22 } : undefined}>
                          {link?.children.map((child, i) => {
                            const cActive = isActive(child?.href);
                            return (
                              <Link
                                key={i}
                                href={child?.href}
                                className={cn("flex items-center gap-2 text-sm transition-all duration-150 outline-none focus:outline-none", isSL ? "" : "px-3 py-2 rounded-xl")}
                                style={
                                  cActive
                                    ? {
                                      ...(isSL ? { borderRadius: 10, padding: "9px 14px", border: "none", outline: "none", boxShadow: "none" } : {}),
                                      backgroundColor: isSL ? "#EFF6FF" : withAlpha(color, 0.12),
                                      color: isSL ? "#1D4ED8" : color,
                                      fontWeight: 600,
                                    }
                                    : {
                                      ...(isSL ? { borderRadius: 10, padding: "9px 14px" } : {}),
                                      backgroundColor: "#fff",
                                      color: darkenColor(color),
                                    }
                                }
                                onMouseEnter={(e) => {
                                  if (!cActive)
                                    e.currentTarget.style.backgroundColor =
                                      withAlpha(color, 0.08);
                                }}
                                onMouseLeave={(e) => {
                                  if (!cActive)
                                    e.currentTarget.style.backgroundColor =
                                      "#fff";
                                }}
                              >
                                {child.icon &&
                                  React.cloneElement(child.icon, {
                                    className: "h-4 w-4",
                                    style: {
                                      color: cActive ? (isSL ? "#1D4ED8" : color) : darkenColor(color),
                                    },
                                  })}
                                {child.label}
                              </Link>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                }

                // Regular link
                return (
                  <Link
                    key={idx}
                    href={link?.href}
                    onClick={() => setOpenDropdown(null)}
                    className={cn("flex items-center gap-3 transition-colors outline-none focus:outline-none", !isSL && "px-3 py-3 rounded-xl")}
                    style={{
                      ...pillStyle,
                      ...(active
                        ? { backgroundColor: activeBg, color: "#fff" }
                        : { color: darkenColor(color) }),
                    }}
                    onMouseEnter={(e) => {
                      if (!active)
                        e.currentTarget.style.backgroundColor = withAlpha(
                          color,
                          0.1,
                        );
                    }}
                    onMouseLeave={(e) => {
                      if (!active)
                        e.currentTarget.style.backgroundColor = "transparent";
                    }}
                  >
                    {React.cloneElement(link.icon, {
                      className: "h-6 w-6",
                      style: { color: active ? "#fff" : darkenColor(color) },
                    })}
                    {open && (
                      <span className="font-bold text-sm">{link.label}</span>
                    )}
                  </Link>
                );
              })}
            </div>

            {/* Profile */}
            <div className="px-2 py-2">
              <Link
                href={profileHref}
                className="flex items-center gap-3 px-3 py-2 rounded-xl transition-colors"
                style={{ color: darkenColor(color) }}
                onMouseEnter={(e) =>
                  (e.currentTarget.style.backgroundColor = withAlpha(color, 0.1))
                }
                onMouseLeave={(e) =>
                  (e.currentTarget.style.backgroundColor = "transparent")
                }
              >
                <IconUserCircle
                  className="h-6 w-6"
                  style={{ color: darkenColor(color) }}
                />
                {open && (
                  <span className="font-bold text-sm">{t("userProfile")}</span>
                )}
              </Link>
            </div>
          </SidebarBody>
        </Sidebar>
      )}

      <div
        className={`h-full min-h-0 min-w-0 overflow-y-auto ${isExamPage ? "w-full" : "flex-1"
          }`}
      >
        {children}
      </div>
    </div>
  );
}

export const Logo = ({ toggleSidebar, open, isSelfLearner }) => {
  const logoSrc = isSelfLearner ? "/pics/Logo17.png" : "/pics/Logo7.png";
  return (
    <div className="w-full flex justify-center">
      <button onClick={toggleSidebar} className="w-full py-2">
        {!open ? (
          <img src={logoSrc} className="h-8 w-20 object-contain" />
        ) : (
          <div className="w-full px-2">
            <img src={logoSrc} className="w-full object-cover" />
          </div>
        )}
      </button>
    </div>
  );
};
