import { currentAdmin } from "@/server/auth";
import { prisma } from "@/server/db";
import { readUpload } from "@/server/uploads";

export async function GET(_req: Request, ctx: RouteContext<"/api/files/[id]">) {
  if (!(await currentAdmin())) {
    return Response.json({ error: "Not signed in" }, { status: 401 });
  }
  const { id } = await ctx.params;
  const known =
    (await prisma.application.count({ where: { birthCertificateId: id } })) +
    (await prisma.student.count({ where: { birthCertificateId: id } }));
  const file = known > 0 ? await readUpload(id) : null;
  if (!file) return Response.json({ error: "File not found" }, { status: 404 });

  return new Response(new Uint8Array(file.bytes), {
    headers: {
      "Content-Type": file.contentType,
      "Content-Disposition": "inline",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
