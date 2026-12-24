import type { Metadata } from "next";
import { headers } from "next/headers";
import "@frontend/styles/globals.css";
import {
  getActiveAnnouncement,
  getDownloadTemplates,
  getJournalConfig,
} from "@backend/data/journal-data";
import { getUserSession } from "@backend/auth/user-auth";
import { resolveAppMode } from "@backend/utils/app-mode";
import { TopBar } from "@frontend/components/layout/TopBar";
import { Masthead } from "@frontend/components/layout/Masthead";
import { Navbar } from "@frontend/components/layout/Navbar";
import { AnnouncementTicker } from "@frontend/components/layout/AnnouncementTicker";
import { Footer } from "@frontend/components/layout/Footer";
import { PublicShell } from "@frontend/components/layout/PublicShell";

export async function generateMetadata(): Promise<Metadata> {
  const { mode } = resolveAppMode(await headers());

  if (mode === "admin") {
    return {
      title: "Zeel Journal Editorial Console",
      robots: { index: false, follow: false, nocache: true },
    };
  }

  return {
    title:
      "ZEEL MULTIDISCIPLINARY RESEARCH JOURNAL | Open-Access Peer-Reviewed Journal",
    description:
      "Bi-monthly Multilingual Academic Research Multidisciplinary Journal published by Eagle Leap Publication in English, Hindi, and Marathi.",
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { mode } = resolveAppMode(await headers());

  // Admin service: no public header/footer, no public-site data fetching.
  if (mode === "admin") {
    return (
      <html lang="en">
        <body className="font-sans min-h-screen flex flex-col ambient-mesh-bg text-slate-800">
          <PublicShell bare>{children}</PublicShell>
        </body>
      </html>
    );
  }

  const [config, announcement, templates, userSession] = await Promise.all([
    getJournalConfig(),
    getActiveAnnouncement(),
    getDownloadTemplates(),
    getUserSession(),
  ]);

  return (
    <html lang="en">
      <body className="font-sans min-h-screen flex flex-col ambient-mesh-bg text-slate-800">
        <PublicShell
          header={
            <>
              <TopBar email={config.contactEmail} phone={config.contactPhone} />
              <Masthead config={config} />
              <Navbar isUserLoggedIn={Boolean(userSession)} />
              <AnnouncementTicker
                text={
                  announcement?.text ??
                  `*** Important Announcement: Call for Papers! Submissions are now open for the upcoming issue. Please visit the "Submit Paper" section to learn more. ***`
                }
                ctaLabel={announcement?.ctaLabel ?? "Submit Paper"}
                ctaUrl={announcement?.ctaUrl ?? "/submit-paper"}
              />
            </>
          }
          footer={<Footer config={config} templates={templates} />}
        >
          {children}
        </PublicShell>
      </body>
    </html>
  );
}
