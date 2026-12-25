"use client";

import { useEffect, useRef } from "react";
import { paintHelmet, type Helmet } from "@/lib/cars/helmets";

const SIZE = 112;

/** A small helmet seen from the front corner: the same paint as the 3D one, wrapped round a ball. */
export function HelmetPicture({ helmet: { main, second, accent, pattern }, className }: { helmet: Helmet; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const sheet = document.createElement("canvas");
    sheet.width = 256;
    sheet.height = 128;
    const flat = sheet.getContext("2d", { willReadFrequently: true })!, pen = ref.current?.getContext("2d");
    if (!pen) return;
    paintHelmet(flat, { main, second, accent, pattern }, 256);
    const from = flat.getImageData(0, 0, 256, 128).data, out = pen.createImageData(SIZE, SIZE), turn = 0.8;
    for (let py = 0; py < SIZE; py++) for (let px = 0; px < SIZE; px++) {
      const y = 1.06 - (py / SIZE) * 2.12, low = Math.max(0, -y), x = ((px / SIZE) * 2.12 - 1.06 - low * 0.05) / (1 + low * 0.1), flatY = Math.max(-1, y), r = x * x + flatY * flatY;
      if (r >= 1 || y < -0.8) continue;
      const z = Math.sqrt(1 - r), around = Math.atan2(x, z) - turn, u = (((0.5 - around / (Math.PI * 2)) % 1) + 1) % 1;
      const at = (Math.min(127, Math.floor((Math.acos(y) / Math.PI) * 128)) * 256 + Math.floor(u * 256)) * 4, to = (py * SIZE + px) * 4;
      const light = 0.5 + 0.5 * Math.max(0, -x * 0.4 + y * 0.65 + z * 0.65), shine = Math.max(0, -x * 0.42 + y * 0.6 + z * 0.68) ** 40 * 90;
      for (let c = 0; c < 3; c++) out.data[to + c] = from[at + c] * light + shine;
      out.data[to + 3] = Math.min(1, (1 - Math.sqrt(r)) * SIZE * 0.45) * 255;
    }
    pen.putImageData(out, 0, 0);
  }, [main, second, accent, pattern]);
  return <canvas ref={ref} aria-hidden width={SIZE} height={SIZE} className={className} />;
}
