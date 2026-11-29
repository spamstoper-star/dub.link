import { handleAndReturnErrorResponse } from "@/lib/api/errors";
import { ratelimitOrThrow } from "@/lib/api/utils";
import { getShortLinkViaEdge, getWorkspaceViaEdge } from "@/lib/planetscale";
import { getDomainViaEdge } from "@/lib/planetscale/get-domain-via-edge";
import { getQRAsSVG } from "@/lib/qr/api";
import { DEFAULT_BGCOLOR } from "@/lib/qr/constants";
import {
  canUseStudioQr,
  qrLinkLookupUrl,
  studioPreviewUrl,
} from "@/lib/qr/qrfreaks";
import { QRCodeSVG } from "@/lib/qr/utils";
import { getQRCodeQuerySchema } from "@/lib/zod/schemas/qr";
import { DUB_QR_LOGO, getSearchParams, isDubDomain } from "@dub/utils";
import { ImageResponse } from "next/og";
import { NextRequest } from "next/server";

export const runtime = "edge";

const CORS_HEADERS = new Headers({
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
});

export async function GET(req: NextRequest) {
  try {
    const paramsParsed = getQRCodeQuerySchema.parse(getSearchParams(req.url));

    await ratelimitOrThrow(req, "qr");

    const {
      logo,
      url,
      size,
      level,
      fgColor,
      bgColor,
      margin,
      hideLogo,
      format,
    } = paramsParsed;

    const shortLink = await getShortLinkViaEdge(qrLinkLookupUrl(url));
    if (
      shortLink &&
      canUseStudioQr(req.nextUrl.searchParams, format, url, shortLink.shortLink)
    ) {
      const preview = await getStudioQr(shortLink);
      if (preview) return preview;
    }

    const qrCodeLogo = await getQRCodeLogo({ shortLink, logo, hideLogo });

    const qrProps = {
      value: url,
      size,
      level,
      fgColor,
      margin,
      ...(qrCodeLogo
        ? {
            imageSettings: {
              src: qrCodeLogo,
              height: size / 4,
              width: size / 4,
              excavate: true,
            },
          }
        : {}),
    };

    if (format === "svg") {
      const svgString = await getQRAsSVG({
        ...qrProps,
        ...(bgColor ? { bgColor } : {}),
      });
      const headers = new Headers(CORS_HEADERS);
      headers.set("Content-Type", "image/svg+xml");
      headers.set("Content-Disposition", "inline; filename=qr.svg");
      return new Response(svgString, { headers });
    }

    return new ImageResponse(
      QRCodeSVG({
        ...qrProps,
        bgColor: bgColor ?? DEFAULT_BGCOLOR,
        isOGContext: true,
      }),
      {
        width: size,
        height: size,
        headers: CORS_HEADERS,
      },
    );
  } catch (error) {
    return handleAndReturnErrorResponse(error, CORS_HEADERS);
  }
}

type LookupLink = Awaited<ReturnType<typeof getShortLinkViaEdge>>;

async function getStudioQr(shortLink: NonNullable<LookupLink>) {
  try {
    const response = await fetch(studioPreviewUrl(shortLink), {
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(2500),
    });
    if (
      response.status !== 200 ||
      response.headers.get("Content-Type")?.split(";")[0] !== "image/png"
    ) {
      return null;
    }
    const headers = new Headers(CORS_HEADERS);
    headers.set("Content-Type", "image/png");
    headers.set("Cache-Control", "no-cache");
    return new Response(response.body, { headers });
  } catch {
    return null;
  }
}

const getQRCodeLogo = async ({
  shortLink,
  logo,
  hideLogo,
}: {
  shortLink: LookupLink;
  logo: string | undefined;
  hideLogo: boolean;
}) => {

  // Not a Dub link
  if (!shortLink) {
    return DUB_QR_LOGO;
  }

  const workspace = await getWorkspaceViaEdge({
    workspaceId: shortLink.projectId,
  });

  if (workspace?.plan === "free") {
    return DUB_QR_LOGO;
  }

  // if hideLogo is set, return null
  if (hideLogo) {
    return null;
  }

  // if logo is passed, return it
  if (logo) {
    return logo;
  }

  // if it's a Dub owned domain and no  workspace logo is set, use the Dub logo
  if (isDubDomain(shortLink.domain) && !workspace?.logo) {
    return DUB_QR_LOGO;
  }

  // if it's a custom domain, check if it has a logo
  const domain = await getDomainViaEdge(shortLink.domain);

  // return domain logo if it has one, otherwise fallback to workspace logo, and finally fallback to Dub logo
  return domain?.logo || workspace?.logo || DUB_QR_LOGO;
};

export function OPTIONS() {
  return new Response(null, {
    status: 204,
    headers: CORS_HEADERS,
  });
}
