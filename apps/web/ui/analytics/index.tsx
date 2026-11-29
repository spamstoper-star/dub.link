"use client";
import { cn } from "@dub/utils";
/* 
  This Analytics component lives in several different places:
  1. Workspace analytics page, e.g. app.dub.co/dub/analytics
  2. Public stats page, e.g. app.dub.co/share/dash_6NSA6vNm017MZwfzt8SubNSZ
*/

import useWorkspace from "@/lib/swr/use-workspace";
import { QrfreaksAnalyticsDuo } from "@/ui/qrfreaks/qrfreaks-analytics-duo";
import { useContext } from "react";
import { SWRConfig, type Middleware } from "swr";
import AnalyticsProvider, {
  AnalyticsContext,
  AnalyticsDashboardProps,
} from "./analytics-provider";
import { ChartSection } from "./chart-section";
import { DeviceSection } from "./device-section";
import { LocationSection } from "./location-section";
import { ReferrersUTMs } from "./referrers-utms";
import { AnalyticsToggle } from "./toggle";
import { TopLinks } from "./top-links";

const reuseAnalyticsRequests: Middleware =
  (useSWRNext) => (key, fetcher, options) => {
    if (typeof key !== "string") return useSWRNext(key, fetcher, options);

    const queryStart = key.indexOf("?");
    const path = queryStart === -1 ? key : key.slice(0, queryStart);
    if (path !== "/api/analytics" && path !== "/api/qrfreaks/city-points") {
      return useSWRNext(key, fetcher, options);
    }

    const params = new URLSearchParams(key.slice(queryStart + 1));
    params.sort();
    return useSWRNext(
      params.get("workspaceId") ? `${path}?${params}` : null,
      fetcher,
      {
        ...options,
        dedupingInterval: 120_000,
        revalidateOnFocus: false,
        revalidateOnReconnect: false,
        onErrorRetry: () => {},
      },
    );
  };

const analyticsSWRConfig = { use: [reuseAnalyticsRequests] };

export default function Analytics({
  dashboardProps,
  showQrfreaks,
}: {
  dashboardProps?: AnalyticsDashboardProps;
  showQrfreaks?: boolean;
}) {
  const analytics = (
    <AnalyticsProvider {...{ dashboardProps }}>
      <AnalyticsContext.Consumer>
        {({ dashboardProps }) => {
          return (
            <div
              className={cn("pb-10", dashboardProps && "bg-neutral-50 pt-10")}
            >
              <AnalyticsToggle />
              <div
                className={cn(
                  "mx-auto grid max-w-screen-xl gap-5 px-3 lg:px-10",
                  // TODO: [PageContent] Remove once all pages are migrated to the new PageContent
                  !dashboardProps && "lg:px-6",
                )}
              >
                <ChartSection />
                {showQrfreaks && <QrfreaksAnalyticsDuo />}
                <StatsGrid />
              </div>
            </div>
          );
        }}
      </AnalyticsContext.Consumer>
    </AnalyticsProvider>
  );
  return dashboardProps ? (
    analytics
  ) : (
    <SWRConfig value={analyticsSWRConfig}>{analytics}</SWRConfig>
  );
}

function StatsGrid() {
  const { dashboardProps, selectedTab, view } = useContext(AnalyticsContext);
  const { plan } = useWorkspace();

  const hide =
    (selectedTab === "leads" || selectedTab === "sales" || view === "funnel") &&
    (plan === "free" || plan === "pro");

  return hide ? null : (
    <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
      {!dashboardProps?.key && <TopLinks />}
      <ReferrersUTMs />
      <LocationSection />
      <DeviceSection />
    </div>
  );
}
