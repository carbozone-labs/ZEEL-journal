"use client";

import { useEffect, useRef, useState } from "react";

interface LiquidRevealProps {
  children: React.ReactNode;
  delayMs?: number;
  className?: string;
}

export function LiquidReveal({
  children,
  delayMs = 0,
  className = "",
}: LiquidRevealProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.08, rootMargin: "0px 0px -24px 0px" }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{
        transitionDelay: `${delayMs}ms`,
        transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
      }}
      className={`transition-all duration-700 will-change-transform ${
        visible
          ? "opacity-100 translate-y-0 blur-0"
          : "opacity-0 translate-y-4 blur-[8px]"
      } ${className}`}
    >
      {children}
    </div>
  );
}

interface LiquidDropdownProps {
  open: boolean;
  children: React.ReactNode;
  className?: string;
}

export function LiquidDropdown({
  open,
  children,
  className = "",
}: LiquidDropdownProps) {
  return (
    <div
      aria-hidden={!open}
      className={`grid transition-all duration-300 ease-out origin-top ${
        open
          ? "grid-rows-[1fr] opacity-100 blur-0 scale-100 pointer-events-auto"
          : "grid-rows-[0fr] opacity-0 blur-[4px] scale-95 pointer-events-none"
      } ${className}`}
    >
      <div className="overflow-hidden">{children}</div>
    </div>
  );
}

interface LiquidAccordionProps {
  open: boolean;
  children: React.ReactNode;
  id?: string;
  role?: string;
  ariaLabelledBy?: string;
}

export function LiquidAccordion({
  open,
  children,
  id,
  role,
  ariaLabelledBy,
}: LiquidAccordionProps) {
  return (
    <div
      id={id}
      role={role}
      aria-labelledby={ariaLabelledBy}
      className={`grid transition-all duration-300 ease-out ${
        open
          ? "grid-rows-[1fr] opacity-100 blur-0"
          : "grid-rows-[0fr] opacity-0 blur-[3px]"
      }`}
    >
      <div className="overflow-hidden">{children}</div>
    </div>
  );
}
