import { APP_DOMAIN } from "@dub/utils";
import { describe, expect, it } from "vitest";
import {
  canUseStudioQr,
  linkQrApiUrl,
  qrLinkLookupUrl,
  studioPreviewUrl,
} from "../../lib/qr/qrfreaks";

const shortLink = "https://go.qrfreaks.com/example";
const rootLink = "https://go.qrfreaks.com";

describe("QRfreaks QR URLs", () => {
  it("returns the public QR API for a saved link with the scan flag", () => {
    const api = new URL(linkQrApiUrl(shortLink));
    expect(api.origin).toBe(APP_DOMAIN);
    expect(api.pathname).toBe("/api/qr");
    expect(api.searchParams.get("url")).toBe(shortLink + "?qr=1");
  });

  it("resolves the root link with or without a slash and a scan flag", () => {
    for (const address of [rootLink, rootLink + "/", rootLink + "/?qr=1"]) {
      expect(qrLinkLookupUrl(address)).toBe(rootLink);
      expect(canUseStudioQr(new URLSearchParams(), "png", address, rootLink)).toBe(true);
    }
    const preview = new URL(studioPreviewUrl({ id: "link_root", shortLink: rootLink }));
    expect(preview.origin).toBe("https://qrfreaks.com");
    expect(preview.pathname).toBe("/api/dub/preview/link_root.png");
    expect(preview.searchParams.get("u")).toBe(rootLink);
  });

  it("uses the shared preview for the current canonical link only", () => {
    expect(qrLinkLookupUrl(shortLink + "?qr=1")).toBe(shortLink);
    const query = new URLSearchParams({ format: "png" });
    expect(canUseStudioQr(query, "png", shortLink + "?qr=1", shortLink)).toBe(true);
    expect(canUseStudioQr(query, "png", shortLink + "?campaign=may", shortLink)).toBe(false);
    expect(canUseStudioQr(query, "png", shortLink + "#section", shortLink)).toBe(false);
    expect(canUseStudioQr(query, "png", shortLink + "-renamed", shortLink)).toBe(false);
  });

  it("honors requests for vectors and custom PNG options", () => {
    expect(canUseStudioQr(new URLSearchParams(), "svg", shortLink, shortLink)).toBe(false);
    const query = new URLSearchParams({ size: "256" });
    expect(canUseStudioQr(query, "png", shortLink, shortLink)).toBe(false);
  });
});
