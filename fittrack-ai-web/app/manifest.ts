import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "FitTrack AI — Bangladeshi health & fitness tracker",
    short_name: "FitTrack AI",
    description: "Track food, calories, weight, activity, water, sleep and habits — built around Bangladeshi cuisine.",
    start_url: "/", scope: "/", display: "standalone",
    background_color: "#f6faf7", theme_color: "#15803d",
    icons: [
      { src: "/icons/icon-192.svg", sizes: "192x192", type: "image/svg+xml", purpose: "any" },
      { src: "/icons/icon-512.svg", sizes: "512x512", type: "image/svg+xml", purpose: "any" },
      { src: "/icons/icon-512.svg", sizes: "512x512", type: "image/svg+xml", purpose: "maskable" },
    ],
  };
}
