import { APP_DOMAIN } from "@dub/utils";

export type StudioLink = { id: string; shortLink: string };
export const studioOrigin = "https://qrfreaks.com";

export function studioPreviewUrl(link: StudioLink, timestamp?: number) {
  const url = new URL(
    `/api/dub/preview/${encodeURIComponent(link.id)}.png`,
    studioOrigin,
  );
  url.searchParams.set("u", link.shortLink);
  if (timestamp !== undefined) {
    url.searchParams.set("t", String(timestamp));
  }
  return url.toString();
}

export function linkQrApiUrl(shortLink: string) {
  const url = new URL("/api/qr", APP_DOMAIN);
  url.searchParams.set("url", `${shortLink}?qr=1`);
  return url.toString();
}

export function qrLinkLookupUrl(address: string) {
  const url = new URL(address);
  if (url.pathname === "/") return url.origin;
  return address.split(/[?#]/, 1)[0];
}

const qrAppearanceOptions = [
  "size",
  "level",
  "logo",
  "hideLogo",
  "fgColor",
  "bgColor",
  "margin",
  "includeMargin",
];

export function canUseStudioQr(
  query: URLSearchParams,
  format: "png" | "svg",
  payload: string,
  shortLink: string,
) {
  if (format !== "png" || qrAppearanceOptions.some((key) => query.has(key))) {
    return false;
  }

  const requested = new URL(payload);
  if (requested.search && requested.search !== "?qr=1") return false;
  requested.search = "";
  return requested.href === new URL(shortLink).href;
}
