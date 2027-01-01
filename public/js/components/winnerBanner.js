import { el } from "../utils/dom.js";

export function getWinnerTitle(winnerFaction, t) {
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

export function getWinnerTone(winnerFaction) {
  if (winnerFaction === "civilian") {
    return "civilian";
  }
  if (winnerFaction === "impostor") {
    return "impostor";
  }
  if (winnerFaction === "assassin" || winnerFaction === "timeMaster") {
    return "rare";
  }
  return null;
}

export function getWinReasonText(reason, t) {
  const map = {
    word_guessed: t("winReasonWordGuessed"),
    word_revealed: t("winReasonWordRevealed"),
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

export function createWinnerSummaryCard({
  winnerFaction,
  winReason,
  categoryName,
  secretWord,
  decoyWord,
  extraNode = null,
  t
}) {
  const tone = getWinnerTone(winnerFaction);
  const reasonText = getWinReasonText(winReason, t);
  const cls = tone ? `card hero-card stack confetti-host winner-${tone}` : "card hero-card stack";
  return el("section", { className: cls }, [
    tone ? createConfettiLayer(winnerFaction) : null,
    el("h2", { className: "hero-title confetti-title", text: getWinnerTitle(winnerFaction, t) }),
    reasonText ? el("p", { className: "hero-subtitle", text: reasonText }) : null,
    el("div", { className: "divider" }),
    el("span", { className: "muted", text: `${t("secretWordLabel")} (${categoryName})` }),
    el("div", { className: "secret-word", text: secretWord }),
    decoyWord
      ? el("span", {
          className: "badge badge-rare decoy-word-pill",
          text: `${t("decoyWordLabel")}: ${decoyWord}`
        })
      : null,
    extraNode
  ]);
}
