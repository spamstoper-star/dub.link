import { Metadata } from "next";
import {
  QRFREAKS_ICON_PATH,
  QRFREAKS_NAME,
  QRFREAKS_PORTAL_URL,
  QRFREAKS_SHARE_IMAGE,
} from "../constants/qrfreaks-brand";

export function constructMetadata({
  title,
  fullTitle,
  description = "QRfreaks is the portal for managing short links, QR codes, and their analytics.",
  image = QRFREAKS_SHARE_IMAGE,
  video,
  icons = [
    {
      rel: "icon",
      type: "image/png",
      sizes: "192x192",
      url: QRFREAKS_ICON_PATH,
    },
    {
      rel: "apple-touch-icon",
      sizes: "192x192",
      url: QRFREAKS_ICON_PATH,
    },
  ],
  url,
  canonicalUrl,
  noIndex = false,
  manifest,
}: {
  title?: string;
  fullTitle?: string;
  description?: string;
  image?: string | null;
  video?: string | null;
  icons?: Metadata["icons"];
  url?: string;
  canonicalUrl?: string;
  noIndex?: boolean;
  manifest?: string | URL | null;
} = {}): Metadata {
  return {
    title:
      fullTitle ||
      (title ? `${title} | ${QRFREAKS_NAME}` : QRFREAKS_NAME),
    description,
    openGraph: {
      title,
      description,
      ...(image && {
        images: image,
      }),
      url,
      ...(video && {
        videos: video,
      }),
    },
    twitter: {
      title,
      description,
      ...(image && {
        card: "summary_large_image",
        images: [image],
      }),
      ...(video && {
        player: video,
      }),
    },
    icons,
    metadataBase: new URL(QRFREAKS_PORTAL_URL),
    ...((url || canonicalUrl) && {
      alternates: {
        canonical: url || canonicalUrl,
      },
    }),
    ...(noIndex && {
      robots: {
        index: false,
        follow: false,
      },
    }),
    ...(manifest && {
      manifest,
    }),
  };
}
