import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Credits" };

const LINK = "underline decoration-current/40 underline-offset-4 hover:decoration-current";

export default function Credits() {
  return (
    <main className="look over min-h-svh bg-[#10151b] px-6 py-8 lg:px-8">
      <Link href="/" className={`${LINK} inline-flex min-h-11 items-center`}>Back to P22</Link>
      <h1 className="big mt-6 text-3xl">Credits</h1>
      <dl className="mt-8 flex max-w-xl flex-col gap-8 text-tarmac-soft">
        <div>
          <dt className="text-lg font-semibold text-white">The car</dt>
          <dd className="mt-1">
            <a className={LINK} href="https://sketchfab.com/3d-models/f1-2026-concept-polygon-model-ea3bde709b1e4dc9b0ec8557d106ed42">F1 2026 concept (polygon model)</a> by{" "}
            <a className={LINK} href="https://sketchfab.com/Qvist_Designs">Qvist_designs</a>, used under{" "}
            <a className={LINK} href="https://creativecommons.org/licenses/by/4.0/">Creative Commons Attribution</a>. We simplified it, separated the wheels, and added the driver, paint and lights.
          </dd>
        </div>
        <div>
          <dt className="text-lg font-semibold text-white">The track</dt>
          <dd className="mt-1">Shape based on map data from <a className={LINK} href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>, under the Open Database Licence. Hills from <a className={LINK} href="https://open-meteo.com/">Open-Meteo</a>, using Copernicus elevation data.</dd>
        </div>
      </dl>
    </main>
  );
}
