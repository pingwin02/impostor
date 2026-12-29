import { el, formatDuration } from "../utils/dom.js";
import { createWinnerSummaryCard } from "../components/winnerBanner.js";

export function renderGameoverView({ state, lang, onBackToLobby, t }) {
  const over = state.game.gameover;
  const isHost = Boolean(state.me && state.me.isHost);
  const categoryName = lang === "en" ? over.categoryNameEn : over.categoryNamePl;

  const summaryCard = createWinnerSummaryCard({
    winnerFaction: over.winnerFaction,
    winReason: over.winReason,
    categoryName,
    secretWord: over.secretWord,
    decoyWord: over.decoyWord,
    t
  });

  const statsCard = el("section", { className: "card stack" }, [
    el("div", { className: "stat-grid" }, [
      el("div", { className: "stat-tile" }, [
        el("div", { className: "stat-value", text: formatDuration(over.stats.durationSeconds) }),
        el("div", { className: "stat-label", text: t("statActiveTime") })
      ]),
      el("div", { className: "stat-tile" }, [
        el("div", { className: "stat-value", text: String(over.stats.roundsPlayed) }),
        el("div", { className: "stat-label", text: t("statRounds") })
      ]),
      el("div", { className: "stat-tile" }, [
        el("div", { className: "stat-value", text: String(over.stats.totalVotesCast) }),
        el("div", { className: "stat-label", text: t("statVotes") })
      ])
    ])
  ]);

  const revealList = over.players.map((p) => {
    const extraParts = [];
    if (p.roleData && p.roleData.target) {
      extraParts.push(`🎯 ${p.roleData.target.name}`);
    }
    if (p.roleData && p.roleData.idol) {
      extraParts.push(`🎭 ${p.roleData.idol.name}`);
    }
    return el("div", { className: `player-item ${p.alive ? "" : "is-eliminated"}` }, [
      el("div", { className: "stack" }, [
        el("div", { className: "row" }, [
          el("strong", { text: p.name }),
          p.isWinner ? el("span", { className: "badge badge-civilian", text: `🏆 ${t("winnerTag")}` }) : null
        ]),
        extraParts.length ? el("span", { className: "muted", text: extraParts.join(" • ") }) : null
      ]),
      el("span", {
        className: `badge badge-${p.faction}`,
        text: t(`roles.${p.role}.name`)
      })
    ]);
  });

  const revealCard = el("section", { className: "card stack" }, [
    el("h3", { className: "card-title", text: `🎭 ${t("rolesRevealTitle")}` }),
    el("div", { className: "player-list" }, revealList)
  ]);

  const actionNode = isHost
    ? el("button", {
        type: "button",
        className: "btn btn-primary btn-block",
        text: `🔄 ${t("backToLobby")}`,
        onClick: onBackToLobby
      })
    : el("div", { className: "banner", text: t("waitingForHost") });

  return el("div", { className: "stack" }, [summaryCard, statsCard, revealCard, actionNode]);
}
