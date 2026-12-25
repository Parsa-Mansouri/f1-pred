import { ImageResponse } from "next/og";
import { TWO } from "@/components/ui/Mark";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/** The same mark as icon.svg: two racing lines, one for each player. */
export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", background: "#10151b" }}>
        <svg width="180" height="180" viewBox="0 0 64 64" fill="none" strokeWidth="9" strokeLinejoin="round">
          <path d={TWO} transform="translate(9.5 14.5) scale(.62)" stroke="#5fc29f" />
          <path d={TWO} transform="translate(32.5 14.5) scale(.62)" stroke="#f08a5d" />
        </svg>
      </div>
    ),
    size,
  );
}
