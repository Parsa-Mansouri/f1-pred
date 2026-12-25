import { describe, expect, it } from "vitest";
import { imageType } from "./image";

const bytes = (text: string) => Uint8Array.from(text, (c) => c.charCodeAt(0));

describe("imageType", () => {
  it("goes by the bytes", () => {
    expect(imageType(bytes("\x89PNG\r\n\x1a\nrest"))).toBe("image/png");
    expect(imageType(bytes("\xff\xd8\xff\xe0rest"))).toBe("image/jpeg");
    expect(imageType(bytes("RIFF1234WEBPVP8 "))).toBe("image/webp");
  });
  it("refuses everything else", () => {
    for (const text of ["", "<svg onload=alert(1)>", "<!doctype html>", "GIF89a", "RIFF1234WAVE"]) expect(imageType(bytes(text))).toBeNull();
  });
});
