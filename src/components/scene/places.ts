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
  /** Buildings around it: lowest and highest, in metres. */
  skyline?: [number, number];
  /** The direction of open water, on the map: east, south. */
  sea?: [number, number];
}

const PLACES: Record<string, Place> = {
  Bahrain: { track: "bahrain", name: "Bahrain", ground: "sand", trees: "palm", relief: 0.35, light: "night" },
  Jeddah: { track: "jeddah", name: "Jeddah", ground: "city", trees: "palm", relief: 0, light: "night", skyline: [10, 60], sea: [-1, 0] },
  Melbourne: { track: "melbourne", name: "Melbourne", ground: "grass", trees: "round", relief: 0.1, light: "day", skyline: [12, 70] },
  Suzuka: { track: "suzuka", name: "Suzuka", ground: "grass", trees: "round", relief: 1.1, light: "day" },
  Shanghai: { track: "shanghai", name: "Shanghai", ground: "grass", trees: "round", relief: 0.05, light: "cloud", skyline: [15, 60] },
  "Miami Gardens": { track: "miami-gardens", name: "Miami", ground: "city", trees: "palm", relief: 0, light: "day", skyline: [8, 40] },
  Montréal: { track: "montreal", name: "Montréal", ground: "grass", trees: "round", relief: 0.1, light: "cloud", skyline: [15, 70] },
  "Monte Carlo": { track: "monte-carlo", name: "Monaco", ground: "city", trees: "palm", relief: 2.2, light: "day", skyline: [14, 48], sea: [0.8, 0.6] },
  Portimão: { track: "portimao", name: "Portimão", ground: "grass", trees: "pine", relief: 1, light: "day" },
  Silverstone: { track: "silverstone", name: "Silverstone", ground: "grass", trees: "round", relief: 0.12, light: "cloud" },
  Spielberg: { track: "spielberg", name: "Spielberg", ground: "grass", trees: "fir", relief: 4, light: "day" },
  "Spa-Francorchamps": { track: "spa-francorchamps", name: "Spa-Francorchamps", ground: "grass", trees: "fir", relief: 2, light: "cloud" },
  Budapest: { track: "budapest", name: "Budapest", ground: "dry", trees: "round", relief: 1.2, light: "day" },
  Monza: { track: "monza", name: "Monza", ground: "grass", trees: "round", relief: 0.1, light: "day" },
  Madrid: { track: "madrid", name: "Madrid", ground: "dry", trees: "pine", relief: 0.5, light: "day", skyline: [15, 80] },
  Baku: { track: "baku", name: "Baku", ground: "city", trees: "round", relief: 0.4, light: "day", skyline: [14, 70], sea: [0.6, 0.8] },
  Istanbul: { track: "istanbul", name: "Istanbul", ground: "dry", trees: "pine", relief: 1, light: "day" },
  "Marina Bay": { track: "marina-bay", name: "Singapore", ground: "city", trees: "round", relief: 0, light: "night", skyline: [25, 190], sea: [0.9, 0.4] },
  Austin: { track: "austin", name: "Austin", ground: "dry", trees: "round", relief: 0.7, light: "day" },
  "Mexico City": { track: "mexico-city", name: "Mexico City", ground: "grass", trees: "round", relief: 0.1, light: "day", skyline: [12, 60] },
  "São Paulo": { track: "sao-paulo", name: "São Paulo", ground: "grass", trees: "round", relief: 0.6, light: "cloud", skyline: [18, 80] },
  "Las Vegas": { track: "las-vegas", name: "Las Vegas", ground: "city", trees: "palm", relief: 0, light: "night", skyline: [20, 160] },
  Lusail: { track: "lusail", name: "Lusail", ground: "sand", trees: "none", relief: 0.2, light: "night", skyline: [15, 90] },
  "Yas Marina": { track: "yas-marina", name: "Yas Marina", ground: "sand", trees: "palm", relief: 0.1, light: "dusk", skyline: [12, 60], sea: [-0.7, 0.7] },
};

/** The place for a weekend's location. A circuit nobody has drawn yet borrows Portimão. */
export const placeFor = (location: string | undefined): Place => PLACES[location ?? ""] ?? PLACES[location === "Sakhir" ? "Bahrain" : "Portimão"];
export const LOCATIONS = Object.keys(PLACES);
/** Where the cars set off: 60 m before the line, which is the end of the lap when the data starts at the line. */
export const setOff = (line: number, length: number) => (line - 60 + length) % length;
