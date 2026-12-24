import type { MetadataRoute } from "next";

// Colours are the board and ink tokens from globals.css, which a manifest can't read.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Pit Board",
    short_name: "Pit Board",
    description: "Two cousins, one season of race predictions.",
    start_url: "/",
    display: "standalone",
    background_color: "#f3f5f7",
    theme_color: "#f3f5f7",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "maskable" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
}
