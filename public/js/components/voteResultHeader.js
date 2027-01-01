import { el, buildBarRow } from "../utils/dom.js";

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

export function createVoteResultDetails({ tally, voteDetails, players, showDetails, t }) {
  const tallyEntries = Object.entries(tally || {})
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1]);
  const totalVotes = tallyEntries.reduce((sum, [, count]) => sum + count, 0);
  const tallyItems = tallyEntries.map(([id, count]) => {
    const label = id === "abstain" ? t("abstain") : players.find((p) => p.id === id)?.name || id;
    return buildBarRow(label, count, totalVotes, "primary", t("votesShort"));
  });

  const detailItems =
    showDetails && Array.isArray(voteDetails) && voteDetails.length > 0
      ? voteDetails.map((d) =>
          el("div", { className: "vote-detail-row" }, [
            el("span", { className: "vote-detail-voter", text: d.voterName }),
            el("span", { className: "vote-detail-arrow", text: "→" }),
            el("span", {
              className: `badge ${d.targetName ? "slider-badge-primary" : ""}`,
              text: d.targetName || t("abstainedLabel")
            })
          ])
        )
      : [];

  return el("div", { className: "stack" }, [
    el("div", { className: "divider" }),
    el("strong", { text: t("voteBreakdown") }),
    el("div", { className: "stack" }, tallyItems),
    detailItems.length > 0 ? el("div", { className: "divider" }) : null,
    detailItems.length > 0 ? el("strong", { text: t("whoVotedTitle") }) : null,
    detailItems.length > 0 ? el("div", { className: "stack" }, detailItems) : null
  ]);
}
