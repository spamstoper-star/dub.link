import { QRFREAKS_ICON_PATH, QRFREAKS_NAME } from "@dub/utils";
import { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: QRFREAKS_NAME,
    short_name: QRFREAKS_NAME,
    description: "Manage short links, QR codes, and their analytics.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    icons: [{ src: QRFREAKS_ICON_PATH, sizes: "192x192", type: "image/png" }],
  };
}
