"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

type QrfxHeroItem = {
  id: string;
  title: string;
  image: string;
  city: string;
  client: string;
  trigger: "qr" | "click";
};

export type QrfxHeroOptions = {
  items: QrfxHeroItem[];
  count: number;
  foot: [string | number, string][];
  poll: () => Promise<QrfxHeroItem[]>;
  pollMs: number;
};

export type QrfxCityPoint = { name: string; lat: number; lon: number; value: number };

declare global {
  interface Window {
    QRFX?: {
      init: () => void;
      reveal: () => void;
      hero: (element: HTMLDivElement, options: QrfxHeroOptions) => { stop: () => void };
      dotMap: (canvas: HTMLCanvasElement, cities: QrfxCityPoint[]) => void;
      donut: (svg: SVGSVGElement, parts: [string, number, string][], legend: HTMLDivElement) => void;
    };
  }
}

export function waitForQrfx(ready: (qrfx: NonNullable<Window["QRFX"]>) => void) {
  if (window.QRFX) {
    ready(window.QRFX);
    return;
  }

  let attempts = 0;
  const timer = window.setInterval(() => {
    if (window.QRFX || ++attempts >= 50) window.clearInterval(timer);
    if (window.QRFX) ready(window.QRFX);
  }, 100);
  return () => window.clearInterval(timer);
}

export function QRFXRoute() {
  const pathname = usePathname();
  const previousPathname = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (window.QRFX) {
      window.QRFX.init();
      return;
    }

    // The root layout loads the library after hydration.
    const onLoad = (event: Event) => {
      if (
        event.target instanceof HTMLScriptElement &&
        event.target.getAttribute("src") === "/qrfreaks-fx.js?v=86480dd04a59"
      ) {
        window.QRFX?.init();
      }
    };
    document.addEventListener("load", onLoad, true);
    return () => document.removeEventListener("load", onLoad, true);
  }, []);

  useEffect(() => {
    if (
      previousPathname.current !== undefined &&
      previousPathname.current !== pathname
    ) {
      window.QRFX?.reveal();
    }
    previousPathname.current = pathname;
  }, [pathname]);

  return null;
}
