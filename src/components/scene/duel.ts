import type { Spot, Track } from "./track";

/** The space between two cars side by side. */
export const GAP = 3.3;
/** How far from the middle a car may go: its wheels stay on the road. */
export const edgeOf = (track: Track) => track.road - 1.2;
/** How firmly a car steers to its place, and how far ahead the driver looks so it arrives there on time. */
const GRIP = 4.5, SIGHT = 2 / GRIP;

/** From the middle of the car to its wheels. */
const AXLE = 1.8;

const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
const smooth = (v: number, low: number, high: number) => { const t = clamp((v - low) / (high - low), 0, 1); return t * t * (3 - 2 * t); };

export interface Seat {
  /** Metres round the lap. */
  at: number;
  /** Metres right of the middle, and how fast that changes. A car has weight, so it can't jump sideways. */
  x: number;
  drift: number;
}

/** Two cars on one road. They follow the racing line and make room when they come level. */
export class Duel {
  readonly mine: Seat;
  readonly theirs: Seat;
  /** 0 when each has the road to itself, 1 when they need to be side by side. */
  apart = 0;
  private side = 1;
  private clock = 7;

  constructor(private readonly track: Track, start: number) {
    const speed = track.at(start).speed, behind = this.behind(speed);
    this.apart = this.near(behind);
    this.side = this.room(start);
    this.mine = { at: start, x: this.want(start, false), drift: 0 };
    this.theirs = { at: start - behind, x: this.want(start - behind, true), drift: 0 };
  }

  private near(behind: number) { return 1 - smooth(Math.abs(behind), 7, 20); }
  /** The side of the racing line with more road. */
  private room(at: number) { return this.track.line(at) > 0 ? -1 : 1; }

  /** Where on the road a car belongs: the racing line, or beside it when they're level. Yours moves over only if there's no room. */
  private want(at: number, rival: boolean) {
    const need = GAP * this.apart, { side } = this, EDGE = edgeOf(this.track);
    const base = clamp(this.track.line(at), -EDGE + (side < 0 ? need : 0), EDGE - (side > 0 ? need : 0));
    return rival ? base + side * need : base;
  }

  /** The lead swings back and forth by up to a third of a second, so they close up in corners and pass now and then. */
  private behind(speed: number) {
    return (0.2 * Math.sin(this.clock * 0.17) + 0.11 * Math.sin(this.clock * 0.41 + 1) - 0.05) * speed;
  }

  step(dt: number) {
    const { track, mine, theirs } = this, speed = track.at(mine.at).speed;
    mine.at = (mine.at + speed * dt) % track.data.length;
    this.clock += dt;
    const behind = this.behind(speed), near = this.near(behind);
    theirs.at = mine.at - behind;
    if (near > 0 && this.apart < 0.02) this.side = this.room(mine.at + speed);
    // Once side by side they stay there a while, instead of parting and closing up again at every corner.
    this.apart = near > this.apart ? near : Math.max(near, this.apart - dt * 0.2);
    this.steer(mine, speed, false, dt);
    this.steer(theirs, speed, true, dt);
  }

  private steer(seat: Seat, speed: number, rival: boolean, dt: number) {
    const want = this.want(seat.at + speed * SIGHT, rival);
    // A spring that settles without swinging past, solved exactly so a slow frame can't unsettle it.
    const off = seat.x - want, pull = (seat.drift + GRIP * off) * dt, fade = Math.exp(-GRIP * dt);
    seat.x = want + (off + pull) * fade;
    seat.drift = (seat.drift - GRIP * pull) * fade;
  }

  /** Where the car is, and the direction it points: from its rear wheels to its front ones. */
  place(seat: Seat): Spot {
    const spot = this.track.at(seat.at, seat.x), slip = seat.drift / Math.max(spot.speed, 12) * AXLE;
    const back = this.track.at(seat.at - AXLE, seat.x - slip), front = this.track.at(seat.at + AXLE, seat.x + slip);
    const x = front.x - back.x, y = front.y - back.y, z = front.z - back.z, l = Math.hypot(x, y, z);
    // The middle of the wheels rather than the point itself also rounds off the joins in the road.
    return { ...spot, x: (front.x + back.x + spot.x * 2) / 4, y: (front.y + back.y + spot.y * 2) / 4, z: (front.z + back.z + spot.z * 2) / 4, tx: x / l, ty: y / l, tz: z / l };
  }
}
