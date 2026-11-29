import { GeistMono } from "geist/font/mono";
import localFont from "next/font/local";

export const moderna = localFont({
  src: [
    {
      path: "../public/fonts/ModernaGrotesque-Regular.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "../public/fonts/ModernaGrotesque-SemiBold.woff2",
      weight: "600",
      style: "normal",
    },
    {
      path: "../public/fonts/ModernaGrotesque-Bold.woff2",
      weight: "700",
      style: "normal",
    },
  ],
  variable: "--font-moderna",
  display: "swap",
});

export const geistMono = GeistMono;
