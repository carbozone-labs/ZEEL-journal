import { headers } from "next/headers";
import { resolveAppMode, type AppMode } from "@backend/utils/app-mode";

/** Resolve the mode for the current request inside server components/routes. */
export async function getRequestAppMode(): Promise<AppMode> {
  const hdrs = await headers();
  return resolveAppMode(hdrs).mode;
}
