import { tb } from "@/lib/tinybird";
import * as z from "zod/v4";
import { analyticsFilterTB } from "../zod/schemas/analytics";
import {
  buildAdvancedFilters,
  ensureParsedFilter,
  extractWorkspaceLinkFilters,
  prepareFiltersForPipe,
} from "./filter-helpers";
import { metadataQueryParser } from "./metadata-query-parser";
import { type AnalyticsFilters } from "./types";
import { formatUTCDateTimeClickhouse } from "./utils/format-utc-datetime-clickhouse";
import { getStartEndDates } from "./utils/get-start-end-dates";
import { withTinybirdTimeout } from "./utils/with-tinybird-timeout";

const pipe = tb.buildPipe({
  pipe: "qrfreaks_city_points",
  parameters: analyticsFilterTB
    .omit({ eventType: true, groupBy: true })
    .extend({ workspaceId: z.string() }),
  data: z.object({
    city: z.string(),
    country: z.string(),
    lat: z.number(),
    lon: z.number(),
    value: z.number(),
  }),
});

export async function getCityPoints(
  params: AnalyticsFilters & { workspaceId: string },
) {
  const { workspaceId, interval, start, end, timezone = "UTC" } = params;
  const { startDate, endDate } = getStartEndDates({
    interval,
    start,
    end,
    timezone,
  });
  const { countryForPipe, regionForPipe, triggerForPipe } =
    prepareFiltersForPipe(params);

  const filters = [
    ...(metadataQueryParser(params.query) || []),
    ...buildAdvancedFilters({
      ...params,
      country: countryForPipe,
      trigger: triggerForPipe,
    }),
  ];

  const { data } = await withTinybirdTimeout(
    pipe({
      ...extractWorkspaceLinkFilters({
        ...params,
        linkId: ensureParsedFilter(params.linkId),
        folderId: ensureParsedFilter(params.folderId),
      }),
      workspaceId,
      customerId: params.customerId,
      root: params.root,
      region: typeof regionForPipe === "string" ? regionForPipe : undefined,
      start: formatUTCDateTimeClickhouse(startDate),
      end: formatUTCDateTimeClickhouse(endDate),
      filters: filters.length ? JSON.stringify(filters) : undefined,
    }),
  );

  return data.map(({ city, lat, lon, value }) => ({
    name: city,
    lat,
    lon,
    value,
  }));
}
