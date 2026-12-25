/** What each circuit looks like: its ground, trees, skyline and the light at its usual start time. */

export interface Place {
  /** File in src/data/tracks. */
  track: string;
  name: string;
  ground: "grass" | "dry" | "sand" | "city";
  trees: "pine" | "round" | "fir" | "palm" | "none";
  /** How high the land rises around the track. 1 is Portimão. */
  relief: number;
  light: "day" | "cloud" | "dusk" | "night";
  /** Metres from the edge of the road to the wall. */
  runoff: number;
  /** A street circuit: how much of the road has buildings right beside it, up to 1. */
  streets?: number;
  /** Buildings around it: lowest and highest, in metres. */
  skyline?: [number, number];
  /** The direction of open water, on the map: east, south. */
  sea?: [number, number];
}

const PLACES: Record<string, Place> = {
  Bahrain: { track: "bahrain", name: "Bahrain", ground: "sand", trees: "palm", relief: 0.35, light: "night", runoff: 13.5 },
  Jeddah: { track: "jeddah", name: "Jeddah", ground: "city", trees: "palm", relief: 0, light: "night", skyline: [10, 60], sea: [-1, 0], runoff: 2, streets: 0.3 },
  Melbourne: { track: "melbourne", name: "Melbourne", ground: "grass", trees: "round", relief: 0.1, light: "day", skyline: [12, 70], runoff: 7 },
  Suzuka: { track: "suzuka", name: "Suzuka", ground: "grass", trees: "round", relief: 1.1, light: "day", runoff: 11 },
  Shanghai: { track: "shanghai", name: "Shanghai", ground: "grass", trees: "round", relief: 0.05, light: "cloud", skyline: [15, 60], runoff: 13.5 },
  "Miami Gardens": { track: "miami-gardens", name: "Miami", ground: "city", trees: "palm", relief: 0, light: "day", skyline: [8, 40], runoff: 3.6, streets: 0.3 },
  Montréal: { track: "montreal", name: "Montréal", ground: "grass", trees: "round", relief: 0.1, light: "cloud", skyline: [15, 70], runoff: 5.5 },
  "Monte Carlo": { track: "monte-carlo", name: "Monaco", ground: "city", trees: "palm", relief: 2.2, light: "day", skyline: [14, 48], sea: [0.8, 0.6], runoff: 1.7, streets: 0.95 },
  Portimão: { track: "portimao", name: "Portimão", ground: "grass", trees: "pine", relief: 1, light: "day", runoff: 13.5 },
  Silverstone: { track: "silverstone", name: "Silverstone", ground: "grass", trees: "round", relief: 0.12, light: "cloud", runoff: 13.5 },
  Spielberg: { track: "spielberg", name: "Spielberg", ground: "grass", trees: "fir", relief: 4, light: "day", runoff: 13.5 },
  "Spa-Francorchamps": { track: "spa-francorchamps", name: "Spa-Francorchamps", ground: "grass", trees: "fir", relief: 2, light: "cloud", runoff: 12 },
  Budapest: { track: "budapest", name: "Budapest", ground: "dry", trees: "round", relief: 1.2, light: "day", runoff: 13.5 },
  Monza: { track: "monza", name: "Monza", ground: "grass", trees: "round", relief: 0.1, light: "day", runoff: 11 },
  Madrid: { track: "madrid", name: "Madrid", ground: "dry", trees: "pine", relief: 0.5, light: "day", skyline: [15, 80], runoff: 5.5 },
  Baku: { track: "baku", name: "Baku", ground: "city", trees: "round", relief: 0.4, light: "day", skyline: [14, 70], sea: [0.6, 0.8], runoff: 1.9, streets: 0.85 },
  Istanbul: { track: "istanbul", name: "Istanbul", ground: "dry", trees: "pine", relief: 1, light: "day", runoff: 13.5 },
  "Marina Bay": { track: "marina-bay", name: "Singapore", ground: "city", trees: "round", relief: 0, light: "night", skyline: [25, 190], sea: [0.9, 0.4], runoff: 2.2, streets: 0.6 },
  Austin: { track: "austin", name: "Austin", ground: "dry", trees: "round", relief: 0.7, light: "day", runoff: 13.5 },
  "Mexico City": { track: "mexico-city", name: "Mexico City", ground: "grass", trees: "round", relief: 0.1, light: "day", skyline: [12, 60], runoff: 11 },
  "São Paulo": { track: "sao-paulo", name: "São Paulo", ground: "grass", trees: "round", relief: 0.6, light: "cloud", skyline: [18, 80], runoff: 11 },
  "Las Vegas": { track: "las-vegas", name: "Las Vegas", ground: "city", trees: "palm", relief: 0, light: "night", skyline: [20, 160], runoff: 2.6, streets: 0.55 },
  Lusail: { track: "lusail", name: "Lusail", ground: "sand", trees: "none", relief: 0.2, light: "night", skyline: [15, 90], runoff: 13.5 },
  "Yas Marina": { track: "yas-marina", name: "Yas Marina", ground: "sand", trees: "palm", relief: 0.1, light: "dusk", skyline: [12, 60], sea: [-0.7, 0.7], runoff: 10 },
};

/** The place for a weekend's location. A circuit nobody has drawn yet borrows Portimão. */
export const placeFor = (location: string | undefined): Place => PLACES[location ?? ""] ?? PLACES[location === "Sakhir" ? "Bahrain" : "Portimão"];
export const LOCATIONS = Object.keys(PLACES);
/** Where the cars set off: 60 m before the line, which is the end of the lap when the data starts at the line. */
export const setOff = (line: number, length: number) => (line - 60 + length) % length;
