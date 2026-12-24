"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Award,
  BarChart3,
  BookCopy,
  BookOpen,
  ChevronDown,
  ChevronRight,
  CreditCard,
  ExternalLink,
  FileText,
  Inbox,
  LayoutDashboard,
  LogOut,
  ScrollText,
  Settings,
  Shield,
  Sliders,
  UserCheck,
  UserCog,
  Users,
} from "lucide-react";
import type { SessionUser } from "@backend/auth/auth";
import type { Permission } from "@backend/auth/rbac";

const PUBLIC_SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://bjddjournal.org"
).replace(/\/$/, "");

interface NavItem {
  code: string;
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  show: boolean;
}

interface NavGroup {
  id: string;
  title: string;
  items: NavItem[];
}

export function AdminSidebar({
  user,
  permissions,
}: {
  user: SessionUser;
  permissions: Permission[];
}) {
  const pathname = usePathname();
  const router = useRouter();
  const permSet = new Set(permissions);
  const isReviewer = user.role === "REVIEWER";

  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    main: true,
    more: false,
  });

  const groups: NavGroup[] = [
    {
      id: "core",
      title: "Core Operations",
      items: [
        {
          code: "01",
          href: "/admin",
          label: "Dashboard",
          icon: LayoutDashboard,
          show: !isReviewer && permSet.has("DASHBOARD_VIEW"),
        },
        {
          code: "02",
          href: "/admin/submissions",
          label: "Manuscripts",
          icon: FileText,
          show: !isReviewer && permSet.has("MANUSCRIPTS_MANAGE"),
        },
        {
          code: "03",
          href: "/admin/reviews",
          label: "Peer Review",
          icon: UserCheck,
          show: isReviewer || permSet.has("REVIEWS_ASSIGN"),
        },
        {
          code: "04",
          href: "/admin/authors",
          label: "Authors",
          icon: Users,
          show: !isReviewer && permSet.has("AUTHORS_VIEW"),
        },
        {
          code: "4B",
          href: "/admin/analytics",
          label: "Analytics & Reports",
          icon: BarChart3,
          show: !isReviewer && permSet.has("ANALYTICS_VIEW"),
        },
      ],
    },
    {
      id: "publishing",
      title: "Publishing & Content",
      items: [
        {
          code: "05",
          href: "/admin/issues",
          label: "Volumes & Issues",
          icon: BookCopy,
          show: !isReviewer && permSet.has("ISSUES_MANAGE"),
        },
        {
          code: "5B",
          href: "/admin/publications",
          label: "Publications & Notices",
          icon: FileText,
          show: !isReviewer && permSet.has("PUBLICATIONS_MANAGE"),
        },
        {
          code: "06",
          href: "/admin/editorial-board",
          label: "Editorial Board",
          icon: BookOpen,
          show: !isReviewer && permSet.has("BOARD_MANAGE"),
        },
        {
          code: "07",
          href: "/admin/subjects",
          label: "Subject Areas",
          icon: Sliders,
          show: !isReviewer && permSet.has("SUBJECTS_MANAGE"),
        },
        {
          code: "08",
          href: "/admin/cms",
          label: "Website CMS",
          icon: Settings,
          show: !isReviewer && permSet.has("CMS_MANAGE"),
        },
      ],
    },
    {
      id: "finance",
      title: "Finance & Support",
      items: [
        {
          code: "09",
          href: "/admin/finance",
          label: "Payments & Finance",
          icon: CreditCard,
          show: !isReviewer && permSet.has("FINANCE_MANAGE"),
        },
        {
          code: "10",
          href: "/admin/inbox",
          label: "Contact Inbox",
          icon: Inbox,
          show: !isReviewer && permSet.has("INBOX_MANAGE"),
        },
        {
          code: "11",
          href: "/admin/certificates",
          label: "Certificates",
          icon: Award,
          show: !isReviewer && permSet.has("CERTIFICATES_MANAGE"),
        },
      ],
    },
    {
      id: "governance",
      title: "Governance & System",
      items: [
        {
          code: "12",
          href: "/admin/users",
          label: "Users & Roles",
          icon: UserCog,
          show: !isReviewer && permSet.has("USERS_MANAGE"),
        },
        {
          code: "13",
          href: "/admin/audit",
          label: "Audit & Security",
          icon: ScrollText,
          show: !isReviewer && permSet.has("AUDIT_VIEW"),
        },
        {
          code: "14",
          href: "/admin/settings",
          label: "System Settings",
          icon: Settings,
          show: !isReviewer && permSet.has("SETTINGS_MANAGE"),
        },
      ],
    },
  ];

  // Daily tasks stay on top; everything else sits under "More tools".
  const main: Record<string, string> = {
    "/admin": "Dashboard",
    "/admin/submissions": "Papers",
    "/admin/reviews": "Reviews",
    "/admin/issues": "Volumes & Issues",
    "/admin/editorial-board": "Editorial Board",
    "/admin/finance": "Payments",
    "/admin/inbox": "Messages",
  };
  const items = groups.flatMap((g) => g.items).filter((i) => i.show);
  const visibleGroups = [
    {
      id: "main",
      title: "Daily work",
      items: items.filter((i) => i.href in main).map((i) => ({ ...i, label: main[i.href] })),
    },
    { id: "more", title: "More tools", items: items.filter((i) => !(i.href in main)) },
  ].filter((g) => g.items.length > 0);

  const [menuOpen, setMenuOpen] = useState(false);
  // Close the phone menu after moving to another page.
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setMenuOpen(false);
  }

  async function handleLogout() {
    await fetch("/api/admin/logout", { method: "POST" });
    router.push("/admin/login");
    router.refresh();
  }

  return (
    <aside className="w-full lg:w-72 lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto bg-navy text-white shrink-0 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-navy-800 transition-all duration-300 ease-out">
      <button
        type="button"
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen((v) => !v)}
        className="lg:hidden w-full flex items-center justify-between px-5 py-3 text-sm font-semibold"
      >
        <span>Editorial Portal</span>
        <span className="rounded-lg border border-navy-600 px-3 py-1.5">{menuOpen ? "Close ✕" : "Menu ☰"}</span>
      </button>
      <div className={`p-5 space-y-5 ${menuOpen ? "" : "hidden lg:block"}`}>
        <div className="flex items-center gap-2.5 border-b border-navy-600 pb-4">
          <Shield className="w-6 h-6 text-gold shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-sm font-serif font-bold text-white truncate">
              Editorial Portal
            </p>
            <p className="text-xs text-gold font-semibold uppercase">
              {user.role.replace(/_/g, " ")}
            </p>
          </div>
        </div>

        <nav aria-label="Admin Navigation" className="space-y-4">
          {visibleGroups.map((group) => {
            const isOpen =
              openGroups[group.id] || group.items.some((i) => i.href !== "/admin" && pathname.startsWith(i.href));
            return (
              <div key={group.id} className="space-y-1">
                <button
                  type="button"
                  onClick={() =>
                    setOpenGroups({ ...openGroups, [group.id]: !isOpen })
                  }
                  className="w-full flex items-center justify-between px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 hover:text-gold"
                >
                  <span>{group.title}</span>
                  {isOpen ? (
                    <ChevronDown className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5" />
                  )}
                </button>

                {isOpen && (
                  <div className="space-y-0.5">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const active =
                        item.href === "/admin"
                          ? pathname === "/admin"
                          : pathname.startsWith(item.href);

                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                            active
                              ? "bg-gold text-white"
                              : "text-slate-200 hover:bg-navy-600 hover:text-white"
                          }`}
                        >
                          <Icon
                            className="w-4 h-4 shrink-0"
                            aria-hidden="true"
                          />
                          <span className="truncate">{item.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>
      </div>

      <div className={`p-5 border-t border-navy-600 space-y-3 ${menuOpen ? "" : "hidden lg:block"}`}>
        <div className="text-sm">
          <p className="font-semibold text-white truncate">{user.fullName}</p>
          <p className="text-slate-400 truncate">{user.email}</p>
        </div>
        <a
          href={PUBLIC_SITE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-navy-600 hover:bg-navy-600 text-sm font-semibold text-slate-200 transition-colors"
        >
          <ExternalLink className="w-3.5 h-3.5 text-gold" />
          <span>View Public Website</span>
        </a>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-navy-800 hover:bg-red-700 text-sm font-semibold text-slate-200 hover:text-white transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>
    </aside>
  );
}
