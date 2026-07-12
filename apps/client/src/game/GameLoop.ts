export class GameLoop {
  private frame = 0;
  private previous = performance.now();
  private running = false;
  constructor(
    private update: (delta: number) => void,
    private onError: (error: unknown) => void = () => undefined,
  ) {}
  start() {
    if (this.running) return;
    this.running = true;
    this.previous = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }
  stop() {
    if (!this.running) return;
    this.running = false;
    cancelAnimationFrame(this.frame);
  }
  private tick = (now: number) => {
    if (!this.running) return;
    try {
      this.update(Math.min(0.1, (now - this.previous) / 1000));
    } catch (error) {
      this.stop();
      this.onError(error);
      return;
    }
    this.previous = now;
    if (!this.running) return;
    this.frame = requestAnimationFrame(this.tick);
  };
}
