export class NetworkDiagnostics {
  rtt = 0;
  private sent = new Map<number, number>();
  createProbe(): number {
    const nonce = Math.floor(Math.random() * Number.MAX_SAFE_INTEGER);
    this.sent.set(nonce, performance.now());
    return nonce;
  }
  receive(nonce: number): void {
    const time = this.sent.get(nonce);
    if (time !== undefined) this.rtt = Math.round(performance.now() - time);
    this.sent.delete(nonce);
  }
  clear(): void {
    this.sent.clear();
  }
}
