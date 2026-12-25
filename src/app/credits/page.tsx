import type { Metadata } from "next";
import { Screen } from "@/components/shell/Screen";
import { Band } from "@/components/ui/Band";
import { PageHeader } from "@/components/ui/PageHeader";

export const metadata: Metadata = { title: "Credits" };

const LINK = "text-chalk underline decoration-current/40 underline-offset-4 hover:decoration-current";
const TEXT = "max-w-[60ch] leading-relaxed text-chalk-soft lg:text-lg";

export default function Credits() {
  return (
    <Screen>
      <PageHeader title="Credits" detail="The work P22 is built on." backHref="/" backLabel="Back to P22" />
      <Band raised title="The car">
        <p className={TEXT}>
          <a className={LINK} href="https://sketchfab.com/3d-models/f1-2026-concept-polygon-model-ea3bde709b1e4dc9b0ec8557d106ed42">F1 2026 concept (polygon model)</a> by{" "}
          <a className={LINK} href="https://sketchfab.com/Qvist_Designs">Qvist_designs</a>, used under{" "}
          <a className={LINK} href="https://creativecommons.org/licenses/by/4.0/">Creative Commons Attribution</a>. We simplified it, separated the wheels, and added the driver, paint and lights.
        </p>
      </Band>
      <Band title="The track">
        <p className={TEXT}>
          Shape based on map data from <a className={LINK} href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>, under the Open Database Licence. Hills from{" "}
          <a className={LINK} href="https://open-meteo.com/">Open-Meteo</a>, using Copernicus elevation data.
        </p>
      </Band>
    </Screen>
  );
}
