import { Modal } from "@dub/ui";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type StudioLink = { id: string; shortLink: string };
const studioOrigin = "https://qrfreaks.com";
export const designSavedEvent = "qrfreaks:design-saved";

export function studioPreviewUrl(link: StudioLink, timestamp: number) {
  const url = new URL(`/api/dub/preview/${encodeURIComponent(link.id)}.png`, studioOrigin);
  url.searchParams.set("u", link.shortLink);
  url.searchParams.set("t", String(timestamp));
  return url.toString();
}

function StudioFrame({ link: { id, shortLink } }: { link: StudioLink }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [src, setSrc] = useState("");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const image = new Image();
    const hasDesign = new Promise<boolean>((resolve) => {
      image.onload = () => resolve(true);
      image.onerror = () => resolve(false);
      controller.signal.addEventListener("abort", () => resolve(false), { once: true });
      image.src = studioPreviewUrl({ id, shortLink }, Date.now());
    });
    const ticket = fetch(
      `/api/qrfreaks/studio-ticket?linkId=${encodeURIComponent(id)}`,
      { cache: "no-store", signal: controller.signal },
    ).then(async (response) => {
      if (!response.ok) throw new Error("Studio unavailable");
      const result = await response.json();
      return new URL(result.studioUrl);
    });
    Promise.all([ticket, hasDesign]).then(([url, exists]) => {
      if (controller.signal.aborted) return;
      if (exists) url.searchParams.set("open", "download");
      setSrc(url.toString());
    }).catch(() => {
      if (!controller.signal.aborted) setFailed(true);
    });

    return () => controller.abort();
  }, [id, shortLink]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (
        event.origin === studioOrigin &&
        event.source === frame.current?.contentWindow &&
        event.data?.type === designSavedEvent &&
        event.data.link === id
      ) {
        window.dispatchEvent(new CustomEvent(designSavedEvent, { detail: id }));
      }
    };
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [id]);

  if (!src) {
    return (
      <p role="status" className="p-6 text-sm text-neutral-700">
        {failed ? "Couldn’t open Studio. Close this window and try again." : "Opening Studio…"}
      </p>
    );
  }
  return (
    <iframe
      ref={frame}
      src={src}
      title="QRfreaks Studio"
      className="block h-[85dvh] w-full border-0"
    />
  );
}

export function useLinkQRModal({ props }: { props?: StudioLink }) {
  const [showLinkQRModal, setShowLinkQRModal] = useState(false);
  const id = props?.id;
  const shortLink = props?.shortLink;

  const LinkQRModal = useCallback(
    () => showLinkQRModal && id && shortLink ? (
      <Modal
        showModal={showLinkQRModal}
        setShowModal={setShowLinkQRModal}
        className="max-w-screen-lg"
      >
        <StudioFrame link={{ id, shortLink }} />
      </Modal>
    ) : null,
    [id, shortLink, showLinkQRModal],
  );

  return useMemo(
    () => ({ setShowLinkQRModal, LinkQRModal }),
    [LinkQRModal],
  );
}
