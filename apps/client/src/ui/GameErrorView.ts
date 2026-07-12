export class GameErrorView {
  readonly element = document.createElement("section");

  constructor(
    message: string,
    details: string,
    retry: () => void,
    leave: () => void,
  ) {
    this.element.className = "game-error";
    this.element.setAttribute("role", "alert");
    const heading = document.createElement("h1");
    heading.textContent = "The arena could not be rendered";
    const copy = document.createElement("p");
    copy.textContent = message;
    const subsystem = document.createElement("strong");
    subsystem.textContent = "Gameplay renderer";
    const actions = document.createElement("div");
    actions.className = "game-error-actions";
    const retryButton = document.createElement("button");
    retryButton.textContent = "Retry arena";
    retryButton.addEventListener("click", retry);
    const leaveButton = document.createElement("button");
    leaveButton.className = "danger";
    leaveButton.textContent = "Return to menu";
    leaveButton.addEventListener("click", leave);
    actions.append(retryButton, leaveButton);
    this.element.append(heading, subsystem, copy, actions);
    if (import.meta.env.DEV) {
      const technical = document.createElement("pre");
      technical.textContent = details;
      this.element.append(technical);
    }
  }
}
