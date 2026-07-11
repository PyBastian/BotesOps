export class ConnectionOverlay {
  readonly element = document.createElement("div");
  constructor() {
    this.element.className = "connection-overlay hidden";
    this.element.setAttribute("role", "status");
  }
  show(message: string) {
    this.element.textContent = message;
    this.element.classList.remove("hidden");
  }
  hide() {
    this.element.classList.add("hidden");
  }
}
