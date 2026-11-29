import { geistMono, moderna } from "@/styles/fonts";
import "@/styles/globals.css";
import { cn, constructMetadata } from "@dub/utils";
import Script from "next/script";
import RootProviders from "./providers";

export const metadata = constructMetadata();

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={cn(moderna.className, moderna.variable, geistMono.variable)}
      style={{ colorScheme: "light" }}
    >
      <body>
        <RootProviders>{children}</RootProviders>
        <Script
          src="/qrfreaks-fx.js?v=b57ab3487573"
          strategy="afterInteractive"
        />
      </body>
    </html>
  );
}
