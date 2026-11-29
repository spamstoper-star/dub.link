"use client";

import useWorkspace from "@/lib/swr/use-workspace";
import { type QrfxHeroOptions, waitForQrfx } from "@/ui/layout/qrfx-route";
import { fetcher } from "@dub/utils";
import { useEffect, useRef, useState } from "react";

type ClickEvent = {
  timestamp: string;
  click: { id: string; city: string; trigger?: string | null };
  link: { id: string; shortLink: string };
};

function toHeroItem({ click, link }: ClickEvent) {
  return {
    id: click.id,
    title: link.shortLink.replace(/^https:\/\//, ""),
    image: `https://qrfreaks.com/api/dub/preview/${link.id}.png?u=${encodeURIComponent(link.shortLink)}`,
    city: click.city,
    client: "",
    trigger: click.trigger === "qr" ? ("qr" as const) : ("click" as const),
  };
}

export function QrfreaksLiveHero() {
  const { id, plan } = useWorkspace();
  return id && plan ? (
    <WorkspaceHero
      key={id + plan}
      workspaceId={id}
      useExactCount={plan === "enterprise"}
    />
  ) : null;
}

function WorkspaceHero({
  workspaceId,
  useExactCount,
}: {
  workspaceId: string;
  useExactCount: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [options, setOptions] = useState<QrfxHeroOptions>();

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const workspace = new URLSearchParams({ workspaceId });
    const analytics = `${workspace}&event=clicks`;
    const events = `/api/events?${analytics}&sortOrder=desc&interval=24h`;
    const now = new Date();
    const midnight = new Date(now);
    midnight.setHours(0, 0, 0, 0);
    const today = new URLSearchParams({
      start: midnight.toISOString(),
      end: now.toISOString(),
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    });

    const links = useExactCount
      ? fetcher<number>(`/api/qrfreaks/active-links/count?${workspace}`, {
          signal,
        })
      : fetcher<{ _count: number }[]>(
          `/api/links/count?${workspace}&groupBy=domain`,
          { signal },
        ).then((domains) =>
          domains.reduce((sum, domain) => sum + domain._count, 0),
        );

    Promise.all([
      fetcher<ClickEvent[]>(`${events}&limit=6`, { signal }),
      fetcher<{ clicks: number }>(
        `/api/analytics?${analytics}&groupBy=count&${today}`,
        { signal },
      ),
      fetcher<{ clicks: number }>(
        `/api/analytics?${analytics}&groupBy=count&interval=30d`,
        { signal },
      ),
      links,
      fetcher<{ city: string }[]>(
        `/api/analytics?${analytics}&groupBy=cities&interval=30d`,
        { signal },
      ),
    ])
      .then(([recent, today, month, activeLinks, cities]) => {
        if (signal.aborted) return;
        const seen = new Set<string>();
        let newest = -Infinity;

        function uniqueEvents(rows: ClickEvent[], after: number) {
          return rows.filter((row) => {
            const timestamp = Date.parse(row.timestamp);
            if (!(timestamp > after) || seen.has(row.click.id)) return false;
            seen.add(row.click.id);
            newest = Math.max(newest, timestamp);
            return true;
          });
        }

        setOptions({
          items: uniqueEvents(recent, -Infinity).map(toHeroItem),
          count: today.clicks,
          foot: [
            [month.clicks.toLocaleString("en-US"), "clicks in 30 days"],
            [activeLinks, "active links"],
            [
              // The library inserts foot values as HTML.
              (cities[0]?.city ?? "–")
                .replace(/&/g, "&amp;")
                .replace(/</g, "&lt;")
                .replace(/>/g, "&gt;"),
              "top city",
            ],
          ],
          poll: async () => {
            const rows = await fetcher<ClickEvent[]>(`${events}&limit=10`, {
              signal,
            });
            return signal.aborted
              ? []
              : uniqueEvents(rows, newest).map(toHeroItem);
          },
          pollMs: 300_000,
        });
      })
      .catch((err: unknown) => {
        if (!signal.aborted) console.warn("qrfx hero", err);
      });

    return () => controller.abort();
  }, [workspaceId, useExactCount]);

  useEffect(() => {
    const element = ref.current;
    if (!element || !options) return;
    let instance: ReturnType<NonNullable<Window["QRFX"]>["hero"]> | undefined;
    const cancel = waitForQrfx((qrfx) => {
      instance = qrfx.hero(element, options);
    });

    return () => {
      cancel?.();
      instance?.stop();
    };
  }, [options]);

  return options ? (
    <div ref={ref} data-qrfx-hero="links" className="mb-4" />
  ) : null;
}
