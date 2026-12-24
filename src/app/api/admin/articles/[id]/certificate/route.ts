import { requireApiSession } from "@backend/auth/auth";
import { GET as certificateGET } from "@backend/services/certificate-download";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await requireApiSession();
  if ("errorResponse" in session) return session.errorResponse;
  return certificateGET(request, context);
}
