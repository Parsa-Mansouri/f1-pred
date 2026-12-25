/** Track data from scripts/build-tracks.mjs. x is east, y is up, z is south; the right-hand side is positive. */
export interface TrackData {
  length: number;
  /** Half the width of the road. */
  road: number;
  /** The point on the finish line. */
  start: number;
  /** Metres free on the left and on the right before another part of the track is closer. */
  room: number[][];
  /** Where the track passes over itself. */
  bridge?: number;
  /** x, y, z of the centre line, one point about every four metres. */
  centre: number[];
  /** How far right of the centre the racing line runs. */
  line: number[];
  /** Curvature of the centre line, positive when it turns right. */
  bend: number[];
  /** Metres per second. */
  speed: number[];
}

export interface Spot { x: number; y: number; z: number; tx: number; ty: number; tz: number; speed: number; bend: number }

export class Track {
  readonly n: number;
  readonly step: number;
  /** Unit direction of travel at each point, on the flat. */
  readonly dir: Float32Array;

  constructor(readonly data: TrackData) {
    this.n = data.line.length;
    this.step = data.length / this.n;
    this.dir = new Float32Array(this.n * 2);
    const c = data.centre;
    for (let i = 0; i < this.n; i++) {
      const a = this.wrap(i - 1) * 3, b = this.wrap(i + 1) * 3;
      const dx = c[b] - c[a], dz = c[b + 2] - c[a + 2], l = Math.hypot(dx, dz);
      this.dir[i * 2] = dx / l;
      this.dir[i * 2 + 1] = dz / l;
    }
  }

  get road() { return this.data.road; }
  wrap(i: number) { return ((i % this.n) + this.n) % this.n; }

  /** A point beside the track. On the inside of a tight corner it stops short of the centre of the turn. */
  beside(i: number, offset: number): [number, number, number] {
    const k = this.wrap(i), bend = this.data.bend[k];
    const o = offset * bend > 0 ? Math.sign(offset) * Math.min(Math.abs(offset), 0.85 / Math.abs(bend)) : offset;
    const c = this.data.centre;
    return [c[k * 3] - this.dir[k * 2 + 1] * o, c[k * 3 + 1], c[k * 3 + 2] + this.dir[k * 2] * o];
  }

  /** How far right the racing line runs after `s` metres. */
  line(s: number) {
    const f = s / this.step, i = Math.floor(f), t = f - i, u = t * t * (3 - 2 * t), l = this.data.line;
    return l[this.wrap(i)] + (l[this.wrap(i + 1)] - l[this.wrap(i)]) * u;
  }

  /** An offset kept clear of other parts of the track. */
  clear(i: number, offset: number) { return Math.sign(offset) * Math.min(Math.abs(offset), Math.max(this.road, this.data.room[offset < 0 ? 0 : 1][this.wrap(i)])); }
  free(i: number, side: number) { return this.data.room[side < 0 ? 0 : 1][this.wrap(i)]; }

  /** Where the car is after `s` metres, on the racing line or at a fixed offset. */
  at(s: number, offset?: number): Spot {
    const f = s / this.step, i = Math.floor(f), t = f - i;
    const p = [-1, 0, 1, 2].map((d) => this.beside(i + d, offset ?? this.data.line[this.wrap(i + d)]));
    const mix = (k: number) => {
      const [a, b, c, d] = [p[0][k], p[1][k], p[2][k], p[3][k]];
      return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
    };
    const slope = (k: number) => {
      const [a, b, c, d] = [p[0][k], p[1][k], p[2][k], p[3][k]];
      return 0.5 * (c - a + 2 * (2 * a - 5 * b + 4 * c - d) * t + 3 * (3 * b - a - 3 * c + d) * t * t);
    };
    const [tx, ty, tz] = [slope(0), slope(1), slope(2)], l = Math.hypot(tx, ty, tz) || 1;
    const [i0, i1] = [this.wrap(i), this.wrap(i + 1)], { speed, bend } = this.data;
    return {
      x: mix(0), y: mix(1), z: mix(2), tx: tx / l, ty: ty / l, tz: tz / l,
      speed: speed[i0] + (speed[i1] - speed[i0]) * t, bend: bend[i0] + (bend[i1] - bend[i0]) * t,
    };
  }

  /** Distance to the nearest centre point, and that point. */
  nearest(x: number, z: number): { d: number; i: number } {
    const c = this.data.centre;
    let best = Infinity, at = 0;
    for (let i = 0; i < this.n; i++) {
      const d = (c[i * 3] - x) ** 2 + (c[i * 3 + 2] - z) ** 2;
      if (d < best) { best = d; at = i; }
    }
    return { d: Math.sqrt(best), i: at };
  }
}
