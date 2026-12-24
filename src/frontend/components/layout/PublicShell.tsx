"use client";

import { useEffect } from "react";

interface PublicShellProps {
  header?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
  /** Render only <main> (used by the admin service, which has no public chrome). */
  bare?: boolean;
}

export function PublicShell({
  header,
  footer,
  children,
  bare = false,
}: PublicShellProps) {
  useEffect(() => {
    const onUnhandledRejection = (event: PromiseRejectionEvent) => {
      const reason = event.reason;
      if (reason instanceof Event || String(reason) === "[object Event]") {
        event.preventDefault();
      }
    };
    window.addEventListener("unhandledrejection", onUnhandledRejection);
    return () => window.removeEventListener("unhandledrejection", onUnhandledRejection);
  }, []);

  if (bare) {
    return <main className="min-h-screen flex flex-col">{children}</main>;
  }

  return (
    <>
      {header}
      <main className="flex-1">{children}</main>
      {footer}
    </>
  );
}
