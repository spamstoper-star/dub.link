"use client";

import { editQueryString } from "@/lib/analytics/utils";
import { AnalyticsContext } from "@/ui/analytics/analytics-provider";
import { type QrfxCityPoint, waitForQrfx } from "@/ui/layout/qrfx-route";
import { fetcher } from "@dub/utils";
import { useContext, useEffect, useRef } from "react";
import useSWR from "swr";

const cardClassName =
  "group relative z-0 h-[400px] overflow-hidden rounded-lg border border-neutral-200 bg-white sm:rounded-xl";

export function QrfreaksAnalyticsDuo() {
  const { baseApiPath, queryString } = useContext(AnalyticsContext);
  const ready = new URLSearchParams(queryString).has("workspaceId");
  const clicksQuery = editQueryString(queryString, { event: "clicks" });
  const { data: cities } = useSWR<QrfxCityPoint[]>(
    ready ? `/api/qrfreaks/city-points?${clicksQuery}` : null,
    fetcher,
  );
  const { data: triggers } = useSWR<{ trigger: string; clicks: number }[]>(
    ready
      ? `${baseApiPath}?${editQueryString(clicksQuery, { groupBy: "triggers" })}`
      : null,
    fetcher,
  );
  const qr = triggers?.find((event) => event.trigger === "qr")?.clicks ?? 0;
  const link = triggers?.find((event) => event.trigger === "link")?.clicks ?? 0;
  const canvas = useRef<HTMLCanvasElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const legend = useRef<HTMLDivElement>(null);
  const mapKey = clicksQuery + JSON.stringify(cities);

  useEffect(() => {
    const element = canvas.current;
    if (!element || !cities) return;
    return waitForQrfx((qrfx) => qrfx.dotMap(element, cities));
  }, [cities, mapKey]);

  useEffect(() => {
    const chart = svg.current;
    const labels = legend.current;
    if (!chart || !labels || (!qr && !link)) return;
    return waitForQrfx((qrfx) =>
      qrfx.donut(
        chart,
        [
          ["QR scan", qr, "#ff4a03"],
          ["Link click", link, "#141414"],
        ],
        labels,
      ),
    );
  }, [qr, link, clicksQuery]);

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <div className={cardClassName}>
        <h1 className="text-lg font-semibold">Where people scan</h1>
        <canvas
          key={mapKey}
          ref={canvas}
          style={{ width: "100%", height: 260, display: "block" }}
        />
      </div>
      <div className={cardClassName}>
        <h1 className="text-lg font-semibold">QR scan vs link click</h1>
        {qr || link ? (
          <div style={{ display: "flex", gap: 18, alignItems: "center" }}>
            <svg width="120" height="120" ref={svg} />
            <div ref={legend} />
          </div>
        ) : triggers ? (
          <p>No clicks yet</p>
        ) : null}
      </div>
    </div>
  );
}
