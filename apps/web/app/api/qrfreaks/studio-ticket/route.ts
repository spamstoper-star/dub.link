import { DubApiError } from "@/lib/api/errors";
import { decodeLinkIfCaseSensitive } from "@/lib/api/links/case-sensitivity";
import { getPermissionsByRole } from "@/lib/api/rbac/permissions";
import { getSession } from "@/lib/auth/utils";
import { verifyFolderAccess } from "@/lib/folder/permissions";
import { prisma } from "@/lib/prisma";
import { createHmac } from "node:crypto";
import { NextResponse } from "next/server";

const noStore = { "Cache-Control": "private, no-store" };

function forbidden() {
  return NextResponse.json(
    { error: "forbidden" },
    { status: 403, headers: noStore },
  );
}

export async function GET(request: Request) {
  const session = await getSession();
  const linkId = new URL(request.url).searchParams.get("linkId");
  if (!session?.user?.id || !linkId) return forbidden();

  const userId = session.user.id;
  const link = await prisma.link.findUnique({
    where: { id: linkId },
    select: {
      id: true,
      domain: true,
      key: true,
      shortLink: true,
      folderId: true,
      project: {
        select: {
          id: true,
          plan: true,
          users: { where: { userId }, select: { role: true } },
        },
      },
    },
  });
  const workspace = link?.project;
  const membership = workspace?.users[0];
  if (!link || !workspace || !membership) return forbidden();

  const permissions = getPermissionsByRole(membership.role);
  if (!permissions.includes("links.read")) return forbidden();
  let edit = permissions.includes("links.write");

  if (link.folderId) {
    const access = { workspace, userId, folderId: link.folderId };
    try {
      await verifyFolderAccess({ ...access, requiredPermission: "folders.read" });
    } catch (error) {
      if (error instanceof DubApiError) return forbidden();
      throw error;
    }
    if (edit) {
      try {
        await verifyFolderAccess({ ...access, requiredPermission: "folders.links.write" });
      } catch (error) {
        if (!(error instanceof DubApiError)) throw error;
        edit = false;
      }
    }
  }

  const secret = process.env.QRFREAKS_STUDIO_SECRET;
  if (!secret || Buffer.byteLength(secret) < 32) {
    return NextResponse.json(
      { error: "Studio unavailable" },
      { status: 503, headers: noStore },
    );
  }
  const { shortLink } = decodeLinkIfCaseSensitive(link);
  const claims = {
    v: 1,
    ws: workspace.id,
    link: link.id,
    url: shortLink,
    edit,
    exp: Math.floor(Date.now() / 1000) + 3600,
  };
  const body = Buffer.from(JSON.stringify(claims)).toString("base64url");
  const signature = createHmac("sha256", secret).update(body).digest("base64url");
  const ticket = `${body}.${signature}`;

  return NextResponse.json(
    { ticket, studioUrl: `https://qrfreaks.com/studio/?dub=${ticket}` },
    { headers: noStore },
  );
}
