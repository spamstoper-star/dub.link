import { BrandWordmark } from "@/ui/shared/brand-wordmark";
import { QRFREAKS_HELP_URL, QRFREAKS_PORTAL_URL, QRFREAKS_SITE_URL } from "@dub/utils";

export default function ExternalPagesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-neutral-50/80">
      <header className="mx-auto flex w-full max-w-screen-lg flex-wrap items-center justify-between gap-4 px-4 py-4">
        <a href={QRFREAKS_SITE_URL}>
          <BrandWordmark className="h-7" />
        </a>
        <nav aria-label="QRfreaks">
          <div className="flex items-center gap-4 text-sm font-medium">
            <a href={QRFREAKS_PORTAL_URL}>Portal</a>
            <a href={QRFREAKS_HELP_URL}>Help</a>
          </div>
        </nav>
      </header>
      <div className="grow">{children}</div>
      <footer className="mx-auto flex w-full max-w-screen-lg flex-wrap gap-4 px-4 py-6 text-sm text-neutral-600">
        <a href="https://github.com/spamstoper-star/dub.link/tree/qrfreaks-pilot">Source code</a>
        <a href="https://dub.co/legal/terms">Terms of Service</a>
        <a href="https://dub.co/legal/privacy">Privacy Policy</a>
      </footer>
    </div>
  );
}
