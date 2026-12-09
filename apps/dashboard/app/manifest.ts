import type { MetadataRoute } from "next";

// Lets people add the team phone to their home screen and open it like an app.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "HAJIB.AI",
    short_name: "HAJIB",
    description: "Your AI receptionist and team phone.",
    start_url: "/dashboard/dialer",
    scope: "/",
    display: "standalone",
    background_color: "#0B1015",
    theme_color: "#0B1015",
    icons: [
      { src: "/app-icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/app-icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/app-icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
