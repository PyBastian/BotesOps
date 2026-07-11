import { MAX_INPUT_QUEUE, type PlayerInputMessage } from "@game/protocol";
export class PlayerInputQueue {
  private readonly entries: PlayerInputMessage[] = [];
  get lastSequence(): number {
    return this.entries.at(-1)?.sequence ?? this.processedSequence;
  }
  private processedSequence = -1;
  push(input: PlayerInputMessage): void {
    this.entries.push(input);
    if (this.entries.length > MAX_INPUT_QUEUE)
      this.entries.splice(0, this.entries.length - MAX_INPUT_QUEUE);
  }
  latest(): PlayerInputMessage | undefined {
    const value = this.entries.at(-1);
    this.entries.length = 0;
    if (value) this.processedSequence = value.sequence;
    return value;
  }
  clear(): void {
    this.entries.length = 0;
  }
}
