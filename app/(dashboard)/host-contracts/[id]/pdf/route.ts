import { z } from "zod";
import { executeAdminPdf } from "@/lib/api/transport";
import { AdminApiError } from "@/lib/api/errors";
import { requireAdminSession } from "@/lib/auth/session";
import { AdminAuthError } from "@/lib/auth/errors";
export const runtime = "nodejs";
const headers = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
};
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireAdminSession();
    if (session.adminRole !== "super")
      return new Response("다운로드 권한이 없습니다.", {
        status: 403,
        headers,
      });
    const { id } = await params;
    if (!z.uuid().safeParse(id).success)
      return new Response("계약을 찾을 수 없습니다.", { status: 404, headers });
    const bytes = await executeAdminPdf({
      operationId: "HCT-07",
      session,
      pathParameters: { id },
    });
    return new Response(bytes as BodyInit, {
      headers: {
        ...headers,
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="host-contract-${id.toLowerCase()}.pdf"`,
        "Content-Length": String(bytes.length),
      },
    });
  } catch (error) {
    if (error instanceof AdminAuthError)
      return new Response("로그인 후 다시 다운로드해 주세요.", {
        status: 401,
        headers,
      });
    if (error instanceof AdminApiError) {
      const status =
        error.status === 401
          ? 401
          : error.status === 403
            ? 403
            : error.status === 404
              ? 404
              : error.status === 409
                ? 409
                : 502;
      return new Response(
        status === 401
          ? "로그인이 만료되었습니다. 계약 상세에서 새로고침 후 다시 다운로드해 주세요."
          : status === 409
            ? "PDF 준비 후 다시 다운로드해 주세요."
            : "PDF를 다운로드하지 못했습니다. 계약 상세에서 새로고침 후 다시 시도해 주세요.",
        { status, headers },
      );
    }
    throw error;
  }
}
