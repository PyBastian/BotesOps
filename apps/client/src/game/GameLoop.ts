export class GameLoop {
  private frame = 0;
  private previous = performance.now();
  constructor(private update: (delta: number) => void) {}
  start() {
    this.previous = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }
  stop() {
    cancelAnimationFrame(this.frame);
  }
  private tick = (now: number) => {
    this.update(Math.min(0.1, (now - this.previous) / 1000));
    this.previous = now;
    this.frame = requestAnimationFrame(this.tick);
  };
}
