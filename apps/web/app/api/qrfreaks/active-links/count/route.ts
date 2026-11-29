import { withWorkspace } from "@/lib/auth";
import { getPlanCapabilities } from "@/lib/plan-capabilities";
import { prisma } from "@/lib/prisma";
import { WorkspaceRole } from "@prisma/client";
import { NextResponse } from "next/server";

export const GET = withWorkspace(
  async ({ workspace, session }) => {
    const userId = session.user.id;
    const restricted =
      getPlanCapabilities(workspace.plan).canManageFolderPermissions &&
      workspace.users[0]?.role !== WorkspaceRole.owner;

    const count = await prisma.link.count({
      where: {
        projectId: workspace.id,
        archived: false,
        ...(restricted && {
          OR: [
            { folderId: null },
            {
              folder: {
                projectId: workspace.id,
                OR: [
                  { accessLevel: { not: null } },
                  { users: { some: { userId, role: { not: null } } } },
                ],
                users: { none: { userId, role: null } },
              },
            },
          ],
        }),
      },
    });

    return NextResponse.json(count);
  },
  { requiredPermissions: ["links.read"] },
);
