"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, Menu, X, FileUp, User } from "lucide-react";
import { LiquidDropdown } from "@frontend/components/ui/LiquidMotion";

interface DropdownItem {
  label: string;
  href: string;
}

const ABOUT_ITEMS: DropdownItem[] = [
  { label: "About the Journal", href: "/about" },
  { label: "Call for Papers", href: "/about#call-for-papers" },
  { label: "Ethics Policy", href: "/about#ethics-policy" },
  { label: "Peer Review Process", href: "/about#peer-review" },
  { label: "Plagiarism Policy", href: "/about#plagiarism-policy" },
];

const PUBLICATION_ITEMS: DropdownItem[] = [
  { label: "Current Issue", href: "/current-issue" },
  { label: "Archives", href: "/archives" },
  { label: "Special Issues", href: "/special-issues" },
];

export function Navbar({
  isUserLoggedIn = false,
}: {
  isUserLoggedIn?: boolean;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  const navLinkClass = (active: boolean) =>
    `px-3.5 py-1.5 rounded-full text-sm font-medium whitespace-nowrap transition-all duration-300 ${
      active
        ? "bg-white/15 text-gold shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]"
        : "text-slate-100 hover:bg-white/10 hover:text-gold"
    }`;

  return (
    <header
      className={`sticky top-0 z-40 text-white transition-all duration-300 ${
        scrolled
          ? "liquid-glass-dark liquid-glass-dark-scrolled"
          : "liquid-glass-dark"
      }`}
    >
      <nav
        aria-label="Primary Navigation"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8"
      >
        <div className="flex items-center justify-between h-14">
          <div className="hidden lg:flex items-center gap-1.5">
            <Link href="/" className={navLinkClass(isActive("/"))}>
              Home
            </Link>

            <div
              className="relative"
              onMouseEnter={() => setOpenDropdown("about")}
              onMouseLeave={() => setOpenDropdown(null)}
            >
              <button
                type="button"
                aria-expanded={openDropdown === "about"}
                onClick={() =>
                  setOpenDropdown(openDropdown === "about" ? null : "about")
                }
                className={`inline-flex items-center gap-1 ${navLinkClass(
                  isActive("/about")
                )}`}
              >
                <span>About</span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform duration-300 ${
                    openDropdown === "about" ? "rotate-180" : ""
                  }`}
                  aria-hidden="true"
                />
              </button>
              <div className="absolute left-0 top-full pt-1.5 w-56 z-50">
                <LiquidDropdown open={openDropdown === "about"}>
                  <div className="nav-dropdown-panel rounded-xl text-slate-800 py-1.5">
                    {ABOUT_ITEMS.map((item) => (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setOpenDropdown(null)}
                        className="block px-4 py-2 text-sm hover:bg-navy/10 hover:text-navy font-medium transition-colors"
                      >
                        {item.label}
                      </Link>
                    ))}
                  </div>
                </LiquidDropdown>
              </div>
            </div>

            <Link
              href="/editorial-board"
              className={navLinkClass(isActive("/editorial-board"))}
            >
              Editorial Board
            </Link>

            <div
              className="relative"
              onMouseEnter={() => setOpenDropdown("publication")}
              onMouseLeave={() => setOpenDropdown(null)}
            >
              <button
                type="button"
                aria-expanded={openDropdown === "publication"}
                onClick={() =>
                  setOpenDropdown(
                    openDropdown === "publication" ? null : "publication"
                  )
                }
                className={`inline-flex items-center gap-1 ${navLinkClass(
                  isActive("/current-issue") ||
                    isActive("/archives") ||
                    isActive("/special-issues")
                )}`}
              >
                <span>Publication</span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform duration-300 ${
                    openDropdown === "publication" ? "rotate-180" : ""
                  }`}
                  aria-hidden="true"
                />
              </button>
              <div className="absolute left-0 top-full pt-1.5 w-52 z-50">
                <LiquidDropdown open={openDropdown === "publication"}>
                  <div className="nav-dropdown-panel rounded-xl text-slate-800 py-1.5">
                    {PUBLICATION_ITEMS.map((item) => (
                      <Link
                        key={item.label}
                        href={item.href}
                        onClick={() => setOpenDropdown(null)}
                        className="block px-4 py-2 text-sm hover:bg-navy/10 hover:text-navy font-medium transition-colors"
                      >
                        {item.label}
                      </Link>
                    ))}
                  </div>
                </LiquidDropdown>
              </div>
            </div>

            <Link
              href="/authors"
              className={navLinkClass(isActive("/authors"))}
            >
              Authors
            </Link>

            <Link href="/blogs" className={navLinkClass(isActive("/blogs"))}>
              Blogs
            </Link>

            <Link
              href="/contact"
              className={navLinkClass(isActive("/contact"))}
            >
              Contact Us
            </Link>

            <Link href="/faqs" className={navLinkClass(isActive("/faqs"))}>
              FAQs
            </Link>
          </div>

          <div className="hidden sm:block lg:hidden font-serif font-semibold text-sm text-gold">
            Academic Menu
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href={isUserLoggedIn ? "/dashboard" : "/login"}
              className="liquid-pill inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs sm:text-sm font-semibold"
            >
              <User className="w-3.5 h-3.5 text-gold" aria-hidden="true" />
              <span>{isUserLoggedIn ? "My Dashboard" : "Author Login"}</span>
            </Link>

            <Link
              href="/submit-paper"
              className="liquid-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emeraldAction hover:bg-emeraldAction-700 text-white text-sm font-semibold"
            >
              <FileUp className="w-4 h-4" aria-hidden="true" />
              <span>Submit Paper</span>
            </Link>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-expanded={mobileOpen}
              aria-label="Toggle navigation menu"
              className="lg:hidden p-2 rounded-lg text-slate-200 hover:bg-white/10 transition-colors"
            >
              {mobileOpen ? (
                <X className="w-5 h-5" />
              ) : (
                <Menu className="w-5 h-5" />
              )}
            </button>
          </div>
        </div>

        <LiquidDropdown open={mobileOpen} className="lg:hidden">
          <div className="pb-4 pt-2 border-t border-white/15 space-y-1">
            <Link
              href="/"
              onClick={() => setMobileOpen(false)}
              className="block px-3 py-2 rounded-lg text-sm font-medium hover:bg-white/10"
            >
              Home
            </Link>
            <div className="px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-gold">
              About
            </div>
            {ABOUT_ITEMS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="block pl-6 pr-3 py-1.5 rounded-lg text-sm text-slate-200 hover:bg-white/10"
              >
                {item.label}
              </Link>
            ))}
            <Link
              href="/editorial-board"
              onClick={() => setMobileOpen(false)}
              className="block px-3 py-2 rounded-lg text-sm font-medium hover:bg-white/10"
            >
              Editorial Board
            </Link>
            <div className="px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-gold">
              Publication
            </div>
            {PUBLICATION_ITEMS.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="block pl-6 pr-3 py-1.5 rounded-lg text-sm text-slate-200 hover:bg-white/10"
              >
                {item.label}
              </Link>
            ))}
            <Link
              href="/authors"
              onClick={() => setMobileOpen(false)}
              className="block px-3 py-2 rounded-lg text-sm font-medium hover:bg-white/10"
            >
              Authors
            </Link>
            <Link
              href="/blogs"
              onClick={() => setMobileOpen(false)}
              className="block px-3 py-2 rounded-lg text-sm font-medium hover:bg-white/10"
            >
              Blogs
            </Link>
            <Link
              href="/contact"
              onClick={() => setMobileOpen(false)}
              className="block px-3 py-2 rounded-lg text-sm font-medium hover:bg-white/10"
            >
              Contact Us
            </Link>
            <Link
              href="/faqs"
              onClick={() => setMobileOpen(false)}
              className="block px-3 py-2 rounded-lg text-sm font-medium hover:bg-white/10"
            >
              FAQs
            </Link>
          </div>
        </LiquidDropdown>
      </nav>
    </header>
  );
}
