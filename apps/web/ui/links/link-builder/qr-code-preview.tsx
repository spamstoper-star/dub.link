import { studioPreviewUrl } from "@/lib/qr/qrfreaks";
import { useLinkBuilderContext } from "@/ui/links/link-builder/link-builder-provider";
import { Button } from "@dub/ui";
import { useEffect, useState } from "react";
import {
  designSavedEvent,
  useLinkQRModal,
} from "../../modals/link-qr-modal";
import { useLinkBuilderKeyboardShortcut } from "./use-link-builder-keyboard-shortcut";

export function QRCodePreview() {
  const { props: link } = useLinkBuilderContext();
  const [timestamp, setTimestamp] = useState(0);
  const [result, setResult] = useState<{ url: string; found: boolean }>();
  const { LinkQRModal, setShowLinkQRModal } = useLinkQRModal({ props: link });

  useLinkBuilderKeyboardShortcut("q", () => setShowLinkQRModal(true), {
    enabled: Boolean(link?.id),
  });

  useEffect(() => {
    setTimestamp(Date.now());
    const onSaved = (event: Event) => {
      if ((event as CustomEvent<string>).detail === link?.id) {
        setTimestamp((previous) => Math.max(Date.now(), previous + 1));
      }
    };
    window.addEventListener(designSavedEvent, onSaved);
    return () => window.removeEventListener(designSavedEvent, onSaved);
  }, [link?.id]);

  const url = link?.id && timestamp ? studioPreviewUrl(link, timestamp) : "";
  const found = result?.url === url ? result.found : undefined;

  return (
    <div data-qrfx-tilt>
      <LinkQRModal />
      <h2 className="text-sm font-medium text-neutral-700">QR Code</h2>
      <div
        data-qrfx-tilt-art
        className="mt-2 flex min-h-24 items-center justify-center gap-3 rounded-md border border-neutral-300 p-3"
      >
        {!link?.id ? (
          <p className="text-center text-sm text-neutral-700">
            Save the link first, then design your QR code.
          </p>
        ) : url && (
          <>
            {found !== false && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={url}
                src={url}
                alt="QR code"
                width={72}
                height={72}
                hidden={found !== true}
                onLoad={() => setResult({ url, found: true })}
                onError={() => setResult({ url, found: false })}
              />
            )}
            {found === false && (
              <p className="text-sm text-neutral-700">No design yet</p>
            )}
            {found !== undefined && (
              <Button
                type="button"
                variant="secondary"
                className="w-fit"
                text={found ? "Open in Studio" : "Design in Studio"}
                onClick={() => setShowLinkQRModal(true)}
              />
            )}
          </>
        )}
      </div>
    </div>
  );
}
