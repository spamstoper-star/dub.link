import { getFirstFilterValue } from "@/lib/analytics/filter-helpers";
import { getCityPoints } from "@/lib/analytics/get-city-points";
import { getLinkOrThrow } from "@/lib/api/links/get-link-or-throw";
import { throwIfClicksUsageExceeded } from "@/lib/api/links/usage-checks";
import { assertValidDateRangeForPlan } from "@/lib/api/utils/assert-valid-date-range-for-plan";
import { withWorkspace } from "@/lib/auth";
import { verifyFolderAccess } from "@/lib/folder/permissions";
import { parseAnalyticsQuery } from "@/lib/zod/schemas/analytics";
import { NextResponse } from "next/server";

export const GET = withWorkspace(
  async ({ searchParams, workspace, session }) => {
    throwIfClicksUsageExceeded(workspace);

    const filters = parseAnalyticsQuery(searchParams);
    const { interval, start, end, folderId, domain, key, linkId, externalId } =
      filters;
    let folderToVerify = getFirstFilterValue(folderId);

    if (!linkId && (externalId || (domain && key))) {
      const link = await getLinkOrThrow({
        workspaceId: workspace.id,
        linkId,
        externalId,
        domain: getFirstFilterValue(domain),
        key,
      });
      filters.linkId = { operator: "IS", sqlOperator: "IN", values: [link.id] };
      filters.domain = undefined;
      folderToVerify ??= link.folderId ?? undefined;
    }

    if (folderToVerify) {
      await verifyFolderAccess({
        workspace,
        userId: session.user.id,
        folderId: folderToVerify,
        requiredPermission: "folders.read",
      });
    }

    assertValidDateRangeForPlan({
      plan: workspace.plan,
      dataAvailableFrom: workspace.createdAt,
      interval,
      start,
      end,
    });

    const data = await getCityPoints({ ...filters, workspaceId: workspace.id });
    return NextResponse.json(data);
  },
  { requiredPermissions: ["analytics.read"] },
);
