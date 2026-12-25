import type { MetadataRoute } from "next";

// Colours are the night token from globals.css, which a manifest can't read.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "P22 with Parsa and Amir",
    short_name: "P22",
    description: "Two cousins, one season of race predictions.",
    start_url: "/",
    display: "standalone",
    background_color: "#10151b",
    theme_color: "#10151b",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "maskable" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
}
