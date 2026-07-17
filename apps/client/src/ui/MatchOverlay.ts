import type { WorldState } from "@game/protocol";
import { t } from "../i18n";

export class MatchOverlay {
  readonly element = document.createElement("section");
  private readonly title = document.createElement("h2");
  private readonly copy = document.createElement("p");
  private readonly scores = document.createElement("div");
  private readonly rematch = document.createElement("button");
  private readonly leave = document.createElement("button");
  private readonly requestRematch: () => void;
  private lastScores = "";
  private currentRound = -1;
  private requestedRound = -1;

  constructor(leave: () => void, requestRematch: () => void) {
    this.requestRematch = requestRematch;
    this.element.className = "match-overlay";
    this.element.dataset.matchOverlay = "true";
    this.element.hidden = true;
    const card = document.createElement("div");
    card.className = "match-card";
    this.title.className = "match-title";
    this.copy.className = "match-copy";
    this.scores.className = "match-scores";
    this.rematch.type = "button";
    this.rematch.className = "primary-action";
    this.rematch.onclick = () => {
      this.requestedRound = this.currentRound;
      this.requestRematch();
    };
    this.leave.type = "button";
    this.leave.className = "danger";
    this.leave.textContent = t("Leave arena");
    this.leave.onclick = leave;
    const actions = document.createElement("div");
    actions.className = "match-actions";
    actions.append(this.rematch, this.leave);
    card.append(this.title, this.copy, this.scores, actions);
    this.element.append(card);
  }

  update(state: WorldState, localId: string) {
    const match = state.matchState;
    if (match === "PLAYING" || match === "WAITING") {
      this.element.hidden = true;
      this.lastScores = "";
      return;
    }
    this.currentRound = state.matchRound;
    this.element.hidden = false;
    if (match === "COUNTDOWN") {
      const remaining = Math.max(
        1,
        Math.ceil(state.matchCountdownEndsAt - state.simulationTime),
      );
      this.title.textContent = t("Battle stations");
      this.copy.textContent = t("Match {round} begins in {remaining}", {
        round: state.matchRound,
        remaining,
      });
      this.scores.replaceChildren();
      this.rematch.hidden = true;
      this.leave.hidden = true;
      return;
    }
    const winner = state.players.get(state.winnerId);
    this.title.textContent = state.winnerId
      ? winner?.id === localId
        ? t("Victory")
        : t("{name} wins", {
            name: winner?.displayName ?? t("Enemy captain"),
          })
      : t("Drawn waters");
    this.copy.textContent = t("The arena is quiet. Ready to sail again?");
    this.renderScores(state);
    this.rematch.hidden = false;
    this.leave.hidden = false;
    this.rematch.disabled = this.requestedRound === state.matchRound;
    this.rematch.textContent = this.rematch.disabled
      ? t("Rematch requested · {votes}", { votes: state.rematchVotes })
      : t("Request rematch · {votes}", { votes: state.rematchVotes });
  }

  dispose() {
    this.element.remove();
  }

  private renderScores(state: WorldState) {
    const signature = `${state.matchState}:${state.matchRound}:${state.winnerId}:${[
      ...state.players.values(),
    ]
      .map((player) => `${player.id}:${player.kills}:${player.deaths}`)
      .join(",")}`;
    if (signature === this.lastScores) return;
    this.lastScores = signature;
    this.scores.replaceChildren();
    [...state.players.values()]
      .sort(
        (a, b) =>
          b.kills - a.kills || a.displayName.localeCompare(b.displayName),
      )
      .forEach((player) => {
        const row = document.createElement("div");
        row.className = "match-score-row";
        row.dataset.winner = String(player.id === state.winnerId);
        const name = document.createElement("strong");
        name.textContent = player.displayName;
        const score = document.createElement("span");
        score.textContent = `${player.kills} K · ${player.deaths} D`;
        row.append(name, score);
        this.scores.append(row);
      });
  }
}
