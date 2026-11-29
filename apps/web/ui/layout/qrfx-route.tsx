"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

declare global {
  interface Window {
    QRFX?: {
      init: () => void;
      reveal: () => void;
    };
  }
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
        event.target.getAttribute("src") === "/qrfreaks-fx.js?v=3bb490b09987"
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
