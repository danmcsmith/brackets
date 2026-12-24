// How a thing on strings answers a tug. All in scene units and seconds.

/** Follows the hand at first, then resists more and more, like a stretching string. */
export const stretch = (d: number, most: number) => most * Math.tanh(d / most);

const DOWN = 1.4, UP = 0.35, ACROSS = 1.1;
const STEP = 1 / 120;

export class Bob {
  x = 0; y = 0; roll = 0; turn = 0;
  private vx = 0; private vy = 0; private vroll = 0; private vturn = 0;
  private hand: { x: number; y: number; lever: number } | undefined;
  private left = 0;

  /** `heft` makes it slower. `spin` is how far a tug twists it on its strings. */
  constructor(private readonly heft = 1, private readonly spin = 0.8) {}

  /** The hand has moved this far since it took hold, `lever` to the right of the middle. */
  hold(x: number, y: number, lever: number) { this.hand = { x, y, lever }; }

  release() {
    if (!this.hand) return;
    this.vturn += this.spin * Math.hypot(this.x, this.y) * (this.hand.lever < 0 ? -1 : 1);
    this.hand = undefined;
  }

  /** A tap: a small twist. */
  flick(by: number) { this.vturn += by; }

  reset() {
    this.x = this.y = this.roll = this.turn = this.vx = this.vy = this.vroll = this.vturn = 0;
    this.hand = undefined;
  }

  update(dt: number) {
    this.left = Math.min(this.left + dt, 0.25);
    for (; this.left >= STEP; this.left -= STEP) this.step(STEP);
  }

  private step(h: number) {
    const { hand } = this, slow = Math.sqrt(this.heft);
    const toX = hand ? stretch(hand.x, ACROSS) : 0;
    const toY = hand ? stretch(hand.y, hand.y < 0 ? DOWN : UP) : 0;
    // Held, it follows the hand. Let go, it bounces on its strings and swings more slowly from side to side.
    const fx = hand ? 20 / slow : 3.4 / Math.sqrt(slow), fy = hand ? 20 / slow : 8.5 / slow;
    this.vx += (fx * fx * (toX - this.x) - 2 * (hand ? 0.9 : 0.11) * fx * this.vx) * h;
    this.vy += (fy * fy * (toY - this.y) - 2 * (hand ? 0.9 : 0.12) * fy * this.vy) * h;
    this.x += this.vx * h;
    this.y += this.vy * h;

    // Pulled by one side, it tips that way.
    const tip = (hand ? Math.max(-0.38, Math.min(0.38, hand.lever * toY * 0.45)) : 0) + this.x * 0.09, fr = (hand ? 10 : 5.5) / slow;
    this.vroll += (fr * fr * (tip - this.roll) - 2 * (hand ? 0.8 : 0.13) * fr * this.vroll) * h;
    this.roll += this.vroll * h;

    // Twisted strings unwind toward the nearest whole turn.
    this.vturn += (-3 * Math.sin(this.turn) - 0.6 * this.vturn) * h;
    this.turn += this.vturn * h;
  }
}
