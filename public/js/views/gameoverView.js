import { el, formatDuration } from "../utils/dom.js";

function getWinnerTitle(winnerFaction, t) {
  if (winnerFaction === "civilian") {
    return t("winnerCivilian");
  }
  if (winnerFaction === "impostor") {
    return t("winnerImpostor");
  }
  if (winnerFaction === "assassin") {
    return t("winnerAssassin");
  }
  if (winnerFaction === "timeMaster") {
    return t("winnerTimeMaster");
  }
  return t("gameoverTitle");
}

function getWinnerTone(winnerFaction) {
  if (winnerFaction === "civilian") {
    return "civilian";
  }
  if (winnerFaction === "impostor") {
    return "impostor";
  }
  return "rare";
}

function getWinReasonText(reason, t) {
  const map = {
    word_guessed: t("winReasonWordGuessed"),
    impostors_eliminated: t("winReasonImpostorsEliminated"),
    impostor_domination: t("winReasonDomination"),
    assassin_target_eliminated: t("winReasonAssassin"),
    time_master_survived: t("winReasonTimeMaster"),
    revenge_success: t("winReasonRevengeSuccess"),
    revenge_failed: t("winReasonRevengeFailed"),
    revenge_timeout: t("winReasonRevengeTimeout"),
    not_enough_players: t("winReasonNotEnoughPlayers")
  };
  return map[reason] || "";
}

function getConfettiPalette(winnerFaction) {
  if (winnerFaction === "impostor") {
    return ["#ef4444", "#f97316", "#facc15", "#fda4af", "#ffffff"];
  }
  if (winnerFaction === "assassin" || winnerFaction === "timeMaster") {
    return ["#a855f7", "#e879f9", "#facc15", "#c4b5fd", "#ffffff"];
  }
  return ["#22c55e", "#2dd4bf", "#facc15", "#86efac", "#ffffff"];
}

function createConfettiLayer(winnerFaction) {
  const palette = getConfettiPalette(winnerFaction);
  const layer = el("div", { className: "confetti-layer", "aria-hidden": "true" });
  const count = 28;
  for (let i = 0; i < count; i += 1) {
    const piece = el("span", { className: "confetti-piece" });
    const leftPct = 8 + Math.random() * 84;
    const dx = (Math.random() - 0.5) * 140;
    const dy = 70 + Math.random() * 110;
    const rot = (Math.random() - 0.5) * 540;
    const delay = Math.random() * 0.35;
    const dur = 1.2 + Math.random() * 0.8;
    const size = 6 + Math.random() * 5;
    piece.style.left = `${leftPct}%`;
    piece.style.width = `${size}px`;
    piece.style.height = `${Math.round(size * 0.55)}px`;
    piece.style.background = palette[i % palette.length];
    piece.style.setProperty("--dx", `${dx}px`);
    piece.style.setProperty("--dy", `${dy}px`);
    piece.style.setProperty("--rot", `${rot}deg`);
    piece.style.animationDelay = `${delay}s`;
    piece.style.animationDuration = `${dur}s`;
    layer.appendChild(piece);
  }
  setTimeout(() => layer.remove(), 2600);
  return layer;
}

export function renderGameoverView({ state, lang, onBackToLobby, t }) {
  const over = state.game.gameover;
  const isHost = Boolean(state.me && state.me.isHost);
  const categoryName = lang === "en" ? over.categoryNameEn : over.categoryNamePl;

  const summaryCard = el(
    "section",
    { className: `card hero-card stack confetti-host winner-${getWinnerTone(over.winnerFaction)}` },
    [
      createConfettiLayer(over.winnerFaction),
      el("h2", { className: "hero-title confetti-title", text: getWinnerTitle(over.winnerFaction, t) }),
      el("p", { className: "hero-subtitle", text: getWinReasonText(over.winReason, t) }),
      el("div", { className: "divider" }),
      el("span", { className: "muted", text: `${t("secretWordLabel")} (${categoryName})` }),
      el("div", { className: "secret-word", text: over.secretWord }),
      over.decoyWord
        ? el("span", { className: "badge badge-rare", text: `${t("decoyWordLabel")}: ${over.decoyWord}` })
        : null
    ]
  );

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
