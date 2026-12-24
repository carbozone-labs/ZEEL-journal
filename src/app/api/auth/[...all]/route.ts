import { toNextJsHandler } from "better-auth/next-js";
import { adminAuth, authorAuth } from "@backend/auth/better-auth";

const adminHandler = toNextJsHandler(adminAuth);
const authorHandler = toNextJsHandler(authorAuth);

export async function GET(request: Request) {
  const { pathname } = new URL(request.url);
  if (pathname.startsWith("/api/auth/admin")) {
    return adminHandler.GET(request);
  }
  return authorHandler.GET(request);
}

export async function POST(request: Request) {
  const { pathname } = new URL(request.url);
  if (pathname.startsWith("/api/auth/admin")) {
    return adminHandler.POST(request);
  }
  return authorHandler.POST(request);
}
