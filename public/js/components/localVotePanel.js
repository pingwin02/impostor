import { el, openModal, closeModal, showToast } from "../utils/dom.js";
import { createSwipeCard } from "./swipeCard.js";
import { saveLocalSession } from "../utils/storage.js";

let savedVoteListScrollTop = 0;
let pendingScrollVoterId = null;

export function openRoleReminderModal(player, lang, t) {
  if (!player || !player.secretCard) {
    return;
  }
  const content = el("div", { className: "stack" }, [
    el("div", { className: "pass-header" }, [
      el("span", { className: "badge badge-rare", text: t("passPhoneTo") }),
      el("div", { className: "pass-player-name", text: player.name })
    ]),
    el("span", { className: "muted local-setup-hint", text: t("peekRoleHint") }),
    createSwipeCard({ card: player.secretCard, lang, t, mode: "swipe" }),
    el("button", { type: "button", className: "btn btn-primary btn-block", text: t("close"), onClick: closeModal })
  ]);
  openModal(content);
}

export function tallyLocalVotes(local, alivePlayers) {
  const votes = local.localVotes || {};
  const tally = { abstain: 0 };
  const voteDetails = [];

  for (const voter of alivePlayers) {
    const choice = votes[voter.id] || "abstain";
    tally[choice] = (tally[choice] || 0) + 1;
    const targetPlayer = choice === "abstain" ? null : local.deal.players.find((p) => p.id === choice);
    voteDetails.push({
      voterId: voter.id,
      voterName: voter.name,
      targetId: choice,
      targetName: targetPlayer ? targetPlayer.name : null
    });
  }

  let topTargetId = null;
  let topCount = 0;
  let isTie = false;
  for (const [candidateId, count] of Object.entries(tally)) {
    if (candidateId === "abstain") {
      continue;
    }
    if (count > topCount) {
      topCount = count;
      topTargetId = candidateId;
      isTie = false;
    } else if (count === topCount && count > 0) {
      isTie = true;
    }
  }

  let eliminatedPlayer = null;
  let immunityTriggered = false;
  let noEliminationReason = null;
  const immunityUsed = new Set(local.immunityUsedIds || []);

  if (!topTargetId || topCount === 0) {
    noEliminationReason = "no_votes";
  } else if (isTie) {
    noEliminationReason = "tie";
  } else if (tally.abstain >= topCount) {
    noEliminationReason = "abstain_majority";
  } else {
    const candidate = local.deal.players.find((p) => p.id === topTargetId) || null;
    if (candidate && candidate.reveal.role === "phantom" && !immunityUsed.has(candidate.id)) {
      local.immunityUsedIds = [...immunityUsed, candidate.id];
      immunityTriggered = true;
      noEliminationReason = "phantom_immunity";
    } else if (candidate) {
      eliminatedPlayer = candidate;
      local.eliminatedIds = [...(local.eliminatedIds || []), candidate.id];
      local.eliminatedByRound = { ...(local.eliminatedByRound || {}), [candidate.id]: local.round || 1 };
    }
  }

  return {
    round: local.round || 1,
    tally,
    voteDetails,
    eliminated: eliminatedPlayer
      ? {
          id: eliminatedPlayer.id,
          name: eliminatedPlayer.name,
          role: eliminatedPlayer.reveal.role,
          faction: eliminatedPlayer.reveal.faction
        }
      : null,
    eliminatedPlayer,
    immunityTriggered,
    noEliminationReason
  };
}

export function createLocalVotingPanel({ local, alivePlayers, onRerender, onConfirm, t }) {
  const votes = local.localVotes || {};
  const votedCount = alivePlayers.filter((p) => Object.prototype.hasOwnProperty.call(votes, p.id)).length;
  const allVoted = votedCount === alivePlayers.length && alivePlayers.length > 0;

  const voterCards = alivePlayers.map((voter, voterIdx) => {
    const currentChoice = votes[voter.id];
    const chosenTarget =
      currentChoice && currentChoice !== "abstain"
        ? local.deal.players.find((p) => p.id === currentChoice)?.name || ""
        : null;
    const badgeText =
      currentChoice === "abstain"
        ? `✋ ${t("abstainedLabel")}`
        : chosenTarget
          ? `→ ${chosenTarget}`
          : t("localVoteNotChosen");
    const badgeClass = chosenTarget ? "badge slider-badge-primary" : "badge";

    const selectVote = (choice) => {
      const nextVotes = { ...(local.localVotes || {}), [voter.id]: choice };
      local.localVotes = nextVotes;
      const nextUnvoted =
        alivePlayers.slice(voterIdx + 1).find((p) => !Object.prototype.hasOwnProperty.call(nextVotes, p.id)) ||
        alivePlayers.slice(0, voterIdx).find((p) => !Object.prototype.hasOwnProperty.call(nextVotes, p.id)) ||
        null;
      pendingScrollVoterId = nextUnvoted ? nextUnvoted.id : null;
      saveLocalSession(local);
      onRerender();
    };

    const targetBtns = alivePlayers.map((target) =>
      el("button", {
        type: "button",
        className: `local-vote-chip ${currentChoice === target.id ? "selected" : ""}`,
        text: target.name,
        onClick: () => selectVote(target.id)
      })
    );

    targetBtns.push(
      el("button", {
        type: "button",
        className: `local-vote-chip ${currentChoice === "abstain" ? "selected" : ""}`,
        text: `✋ ${t("abstain")}`,
        onClick: () => selectVote("abstain")
      })
    );

    return el("div", { className: "local-vote-card", dataset: { voterId: voter.id } }, [
      el("div", { className: "local-vote-card-head" }, [
        el("strong", { text: voter.name }),
        el("span", { className: badgeClass, text: badgeText })
      ]),
      el("div", { className: "local-vote-options" }, targetBtns)
    ]);
  });

  if (votedCount === 0) {
    savedVoteListScrollTop = 0;
    pendingScrollVoterId = null;
  }
  const voteList = el("div", { className: "stack local-vote-list" }, voterCards);
  voteList.addEventListener(
    "scroll",
    () => {
      savedVoteListScrollTop = voteList.scrollTop;
    },
    { passive: true }
  );
  requestAnimationFrame(() => {
    voteList.scrollTop = savedVoteListScrollTop;
    if (pendingScrollVoterId) {
      const targetCard = voterCards.find((card) => card.dataset.voterId === pendingScrollVoterId);
      pendingScrollVoterId = null;
      if (targetCard && voterCards[0]) {
        const targetTop = Math.max(0, targetCard.offsetTop - voterCards[0].offsetTop);
        voteList.scrollTo({ top: targetTop, behavior: "smooth" });
      }
    }
  });

  const panel = el("section", { className: "card stack" }, [
    el("div", { className: "row space-between" }, [
      el("h3", { className: "card-title", text: `🗳️ ${t("whoVotedTitle")}` }),
      el("span", {
        className: `badge ${allVoted ? "badge-civilian" : ""}`,
        text: `${t("votedProgress")}: ${votedCount} / ${alivePlayers.length}`
      })
    ]),
    el("span", { className: "muted", text: t("localVoteHint") }),
    voteList
  ]);

  const confirmBtn = el("button", {
    type: "button",
    className: `btn btn-primary btn-block ${allVoted ? "" : "btn-inactive"}`,
    text: `✓ ${t("localVoteConfirm")}`,
    onClick: () => {
      if (!allVoted) {
        showToast(t("localVoteMissingAll"), "error");
        return;
      }
      onConfirm(tallyLocalVotes(local, alivePlayers));
    }
  });

  return { panel, confirmBtn };
}
