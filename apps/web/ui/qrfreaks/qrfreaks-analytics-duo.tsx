"use client";

import { editQueryString } from "@/lib/analytics/utils";
import { AnalyticsContext } from "@/ui/analytics/analytics-provider";
import { type QrfxCityPoint, waitForQrfx } from "@/ui/layout/qrfx-route";
import { fetcher } from "@dub/utils";
import { useContext, useEffect, useRef } from "react";
import useSWR from "swr";

const cardClassName =
  "group relative z-0 flex min-w-0 flex-col gap-4 overflow-hidden rounded-lg border border-neutral-200 bg-white p-5 sm:rounded-xl sm:p-6";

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
    return waitForQrfx((qrfx) => {
      qrfx.donut(
        chart,
        [
          ["QR scan", qr, "#ff4a03"],
          ["Link click", link, "#141414"],
        ],
        labels,
      );
      chart.setAttribute("viewBox", "6 6 108 108");
    });
  }, [qr, link, clicksQuery]);

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <div className={cardClassName}>
        <h1 className="text-lg font-semibold">Where people scan</h1>
        <div className="relative min-h-[clamp(200px,32vw,264px)] flex-1">
          <canvas
            key={mapKey}
            ref={canvas}
            className="absolute inset-0 block size-full"
          />
        </div>
      </div>
      <div className={cardClassName}>
        <h1 className="text-lg font-semibold">QR scan vs link click</h1>
        {qr || link ? (
          <div className="flex min-w-0 flex-1 flex-wrap items-center justify-center gap-x-4 gap-y-3 md:flex-nowrap">
            <svg
              className="aspect-square w-[min(55vw,180px)] shrink-0 md:w-[clamp(180px,16vw,220px)]"
              ref={svg}
            />
            <div className="min-w-max md:min-w-0" ref={legend} />
          </div>
        ) : triggers ? (
          <p>No clicks yet</p>
        ) : null}
      </div>
    </div>
  );
}
