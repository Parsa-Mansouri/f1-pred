import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/** The same mark as icon.svg: two boards of three slots, meeting at a seam. */
export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", background: "#14161f", justifyContent: "center", alignItems: "center", gap: 6 }}>
        {["#2340d9", "#ffb100"].map((colour) => (
          <div key={colour} style={{ display: "flex", flexDirection: "column", gap: 7 }}>
            {[0, 1, 2].map((slot) => (
              <div key={slot} style={{ width: 56, height: 31, borderRadius: 6, background: colour }} />
            ))}
          </div>
        ))}
      </div>
    ),
    size,
  );
}
