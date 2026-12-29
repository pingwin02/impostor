import { el } from "../utils/dom.js";

export function createVoteResultHeader({ eliminated, noEliminationReason, t }) {
  if (eliminated) {
    return el("div", { className: "vote-result-header" }, [
      el("strong", { className: "vote-result-title", text: `💀 ${t("eliminatedResult")}: ${eliminated.name}` }),
      el("span", { className: "muted", text: t("revealedRole") }),
      el("span", {
        className: `badge badge-${eliminated.faction} vote-result-role`,
        text: t(`roles.${eliminated.role}.name`)
      })
    ]);
  }
  return el("div", { className: "vote-result-header" }, [
    el("strong", { className: "vote-result-title", text: `🛡️ ${t("noOneEliminated")}` }),
    noEliminationReason ? el("span", { className: "muted", text: noEliminationReason }) : null
  ]);
}
