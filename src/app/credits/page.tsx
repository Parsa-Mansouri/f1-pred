import type { Metadata } from "next";
import Image from "next/image";
import { Screen } from "@/components/shell/Screen";
import { PageHeader } from "@/components/ui/PageHeader";
import { Track } from "@/components/weekend/Track";
import { carPhoto } from "@/lib/cars/photos";

export const metadata: Metadata = { title: "Credits" };

const LINK = "text-chalk underline decoration-current/40 underline-offset-4 hover:decoration-current";
const BAND = "px-5 py-10 lg:px-8 lg:py-12";
const HEADING = "title text-2xl lg:text-[2.5rem]";
const TEXT = "mt-3 max-w-[60ch] leading-relaxed text-chalk-soft lg:text-lg";

export default function Credits() {
  return (
    <Screen>
      <PageHeader title="Credits" detail="The work P22 is built on." backHref="/" backLabel="Back to P22">
        <div aria-hidden className="grid grid-cols-2 items-center gap-4 px-5 pb-8 lg:px-8 lg:pb-10">
          <Image src={carPhoto("tile", "mercedes", 12)!} alt="" width={540} height={240} unoptimized loading="eager" className="h-auto w-full lg:h-[38svh] lg:object-contain" />
          <Track location="Silverstone" road className="h-32 w-full px-4 text-chalk lg:h-[34svh]" />
        </div>
      </PageHeader>
      <div className="grid flex-1 lg:grid-cols-2">
        <section aria-labelledby="car" className={BAND}>
          <h2 id="car" className={HEADING}>The car</h2>
          <p className={TEXT}>
            <a className={LINK} href="https://sketchfab.com/3d-models/f1-2026-concept-polygon-model-ea3bde709b1e4dc9b0ec8557d106ed42">F1 2026 concept (polygon model)</a> by{" "}
            <a className={LINK} href="https://sketchfab.com/Qvist_Designs">Qvist_designs</a>, used under{" "}
            <a className={LINK} href="https://creativecommons.org/licenses/by/4.0/">Creative Commons Attribution</a>. We simplified it, separated the wheels, and added the driver, paint and lights.
          </p>
        </section>
        <section aria-labelledby="track" className={`${BAND} bg-lift`}>
          <h2 id="track" className={HEADING}>The track</h2>
          <p className={TEXT}>
            Shape based on map data from <a className={LINK} href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>, under the Open Database Licence. Hills from{" "}
            <a className={LINK} href="https://open-meteo.com/">Open-Meteo</a>, using Copernicus elevation data.
          </p>
        </section>
      </div>
    </Screen>
  );
}
