import { el, formatDuration } from "../utils/dom.js";
import { apiUrl } from "../utils/basePath.js";
import {
  playGameOverSound,
  playLobbySound,
  playDiscussionSound,
  playVotingSound,
  playVoteResultSound,
  playNewRoundSound
} from "../utils/sound.js";
import { createVoteResultHeader, createVoteResultDetails } from "../components/voteResultHeader.js";
import { createWinnerSummaryCard } from "../components/winnerBanner.js";
import { createNotesPanel, normalizeNoteText } from "../components/notesPanel.js";
import { createLocalVotingPanel, openRoleReminderModal } from "../components/localVotePanel.js";
import { saveLocalSession, clearLocalSession } from "../utils/storage.js";

function findNextStarter(players, eliminatedSet, startAfterId, includeStart = false) {
  if (!players.length) {
    return null;
  }
  const idx = players.findIndex((p) => p.id === startAfterId);
  if (idx === -1) {
    return players.find((p) => !eliminatedSet.has(p.id)) || null;
  }
  const startOffset = includeStart ? 0 : 1;
  for (let offset = startOffset; offset < players.length; offset += 1) {
    const candidate = players[(idx + offset) % players.length];
    if (!eliminatedSet.has(candidate.id)) {
      return candidate;
    }
  }
  return null;
}

function getAlivePlayers(local) {
  const eliminated = new Set(local.eliminatedIds || []);
  return local.deal.players.filter((p) => !eliminated.has(p.id));
}

function getCurrentRoundStarter(local) {
  const eliminatedSet = new Set(local.eliminatedIds || []);
  const roundKey = local.round || 1;
  const savedId = local.roundStarters ? local.roundStarters[roundKey] || local.roundStarters[String(roundKey)] : null;
  const baseId = savedId || local.deal.starterPlayerId;
  return findNextStarter(local.deal.players, eliminatedSet, baseId, true);
}

function evaluateLocalOutcome(local, eliminatedPlayer) {
  const alive = getAlivePlayers(local);
  if (eliminatedPlayer) {
    const winningAssassin = alive.find(
      (p) =>
        p.reveal.role === "assassin" &&
        p.secretCard &&
        p.secretCard.roleData &&
        p.secretCard.roleData.target &&
        p.secretCard.roleData.target.id === eliminatedPlayer.id
    );
    if (winningAssassin) {
      return {
        winnerFaction: "assassin",
        winReason: "assassin_target_eliminated",
        winnerId: winningAssassin.id
      };
    }
  }
  const aliveImpostors = alive.filter((p) => p.reveal.faction === "impostor");
  const aliveNonImpostors = alive.filter((p) => p.reveal.faction !== "impostor");
  if (aliveImpostors.length === 0) {
    return { winnerFaction: "civilian", winReason: "impostors_eliminated", winnerId: null };
  }
  if (aliveImpostors.length >= aliveNonImpostors.length) {
    return { winnerFaction: "impostor", winReason: "impostor_domination", winnerId: null };
  }
  return null;
}

function evaluateLocalNewRound(local, nextRound) {
  const alive = getAlivePlayers(local);
  const timeMaster = alive.find(
    (p) =>
      p.reveal.role === "timeMaster" &&
      nextRound >= ((p.secretCard && p.secretCard.roleData && p.secretCard.roleData.targetRound) || 3)
  );
  if (timeMaster) {
    return {
      winnerFaction: "timeMaster",
      winReason: "time_master_survived",
      winnerId: timeMaster.id
    };
  }
  return null;
}

function isLocalPlayerWinner(player, eliminatedSet, local) {
  const faction = local.winnerFaction;
  if (!faction || faction === "reveal") {
    return false;
  }
  if (player.reveal.role === "phantom") {
    return !eliminatedSet.has(player.id);
  }
  if (faction === "civilian") {
    return (
      player.reveal.faction === "civilian" || player.reveal.role === "paranoid" || player.reveal.role === "crownWitness"
    );
  }
  if (faction === "impostor") {
    return player.reveal.faction === "impostor";
  }
  if (faction === "assassin" || faction === "timeMaster") {
    return player.id === local.winnerId;
  }
  return false;
}

function finishLocalGame(local, onRerender, outcome = null) {
  local.durationSeconds = Math.max(0, Math.round((Date.now() - (local.startedAt || Date.now())) / 1000));
  local.winnerFaction = outcome ? outcome.winnerFaction : "reveal";
  local.winReason = outcome ? outcome.winReason : null;
  local.winnerId = outcome ? outcome.winnerId || null : null;
  local.stage = "reveal";
  saveLocalSession(local);
  playGameOverSound();
  onRerender();
  fetch(apiUrl("api/local/finish"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      language: local.settings.language,
      category: local.deal.wordEntry.categorySlug,
      secretWord: local.deal.wordEntry.word,
      winnerFaction: local.winnerFaction,
      winReason: local.winReason || "local_ended",
      durationSeconds: local.durationSeconds,
      roundsPlayed: local.round || 1,
      playerCount: local.deal.players.length,
      enabledRoles: local.settings.enabledRoles
    })
  }).catch(() => {});
}

function buildRoundHeader(local, roundLabel, phaseLabel) {
  return el("section", { className: "card game-header-card" }, [
    el("div", { className: "game-header-left" }, [
      el("span", { className: "badge badge-rare game-round-badge", text: `${roundLabel} ${local.round || 1}` }),
      el("strong", { className: "game-phase-label", text: phaseLabel })
    ])
  ]);
}

function getNoteText(entry) {
  return typeof entry === "string" ? entry : entry.text;
}

function getNoteRound(entry) {
  return typeof entry === "string" ? 1 : Number(entry.round) || 1;
}

function buildReadOnlyNotes(local, lang, onRerender, t, canHostEdit = true, allowPeekRole = false) {
  const eliminatedSet = new Set(local.eliminatedIds || []);
  const eliminatedByRound = local.eliminatedByRound || {};
  const sharedNotes = local.deal.players.map((p) => ({
    playerId: p.id,
    playerName: p.name,
    alive: !eliminatedSet.has(p.id),
    eliminatedAtRound: eliminatedByRound[p.id] || null,
    notes: (local.playerNotes[p.id] || []).map((entry, idx) => ({
      id: `${p.id}-${idx}`,
      round: getNoteRound(entry),
      text: getNoteText(entry),
      createdAt: idx
    }))
  }));
  const deleteNoteAt = (noteId, playerId) => {
    const list = local.playerNotes[playerId] || [];
    const idx = Number(String(noteId).split("-").pop());
    if (Number.isInteger(idx) && idx >= 0 && idx < list.length) {
      list.splice(idx, 1);
      local.playerNotes[playerId] = list;
      saveLocalSession(local);
      onRerender();
    }
  };
  const onPeekRole = allowPeekRole
    ? (playerId) => {
        const player = local.deal.players.find((p) => p.id === playerId);
        openRoleReminderModal(player, lang, t);
      }
    : null;
  const currentStarter = getCurrentRoundStarter(local);
  const roundStarters = currentStarter ? { [local.round || 1]: currentStarter.id } : local.roundStarters || {};
  return createNotesPanel({
    sharedNotes,
    currentRound: local.round || 1,
    roundStarters,
    canEditOwn: false,
    canHostEdit,
    onDelete: canHostEdit ? deleteNoteAt : null,
    onSaveNote: canHostEdit
      ? (playerId, round, noteId, text) => {
          const list = local.playerNotes[playerId] || [];
          if (noteId) {
            const idx = Number(String(noteId).split("-").pop());
            if (!text) {
              list.splice(idx, 1);
            } else if (list[idx] !== undefined) {
              list[idx] = { round, text };
            }
          } else if (text) {
            list.push({ round, text });
          }
          local.playerNotes[playerId] = list;
          saveLocalSession(local);
          const targetPlayer = local.deal.players.find((p) => p.id === playerId);
          const isAlive = !(local.eliminatedIds || []).includes(playerId);
          if (
            text &&
            isAlive &&
            targetPlayer &&
            targetPlayer.reveal &&
            normalizeNoteText(text) === normalizeNoteText(local.deal.wordEntry.word)
          ) {
            const winReason = targetPlayer.reveal.faction === "impostor" ? "word_guessed" : "word_revealed";
            finishLocalGame(local, onRerender, {
              winnerFaction: "impostor",
              winReason,
              winnerId: targetPlayer.id
            });
            return;
          }
          onRerender();
        }
      : null,
    onPeekRole,
    t
  });
}

export function renderLocalSessionView({ local, lang, onRerender, onExit, onLeaveActive, t }) {
  const roundLabel = t("round");
  const alivePlayers = getAlivePlayers(local);
  const starter = getCurrentRoundStarter(local);
  let timerInterval = null;

  const wrap = (node) => ({
    node,
    cleanup: () => {
      if (timerInterval) {
        clearInterval(timerInterval);
      }
    }
  });

  if (local.stage === "table") {
    return wrap(
      el("div", { className: "stack" }, [
        buildRoundHeader(local, roundLabel, t("localTableTitle")),
        el("section", { className: "card stack" }, [
          el("div", { className: "starter-banner" }, [
            el("span", { className: "starter-banner-label", text: t("startsFirst") }),
            el("div", { className: "starter-banner-name", text: starter ? starter.name : "-" })
          ])
        ]),
        buildReadOnlyNotes(local, lang, onRerender, t, true, true),
        el("button", {
          type: "button",
          className: "btn btn-primary btn-block",
          text: `💬 ${t("endCircleDiscussion")}`,
          onClick: () => {
            local.discussionStartedAt = Date.now();
            local.stage = "discussion";
            saveLocalSession(local);
            playDiscussionSound();
            onRerender();
          }
        }),
        el("button", {
          type: "button",
          className: "btn btn-danger btn-block",
          text: `🎯 ${t("impostorGuessedWord")}`,
          onClick: () =>
            finishLocalGame(local, onRerender, { winnerFaction: "impostor", winReason: "word_guessed", winnerId: null })
        }),
        el("button", {
          type: "button",
          className: "btn btn-ghost btn-block",
          text: t("leave"),
          onClick: onLeaveActive
        })
      ])
    );
  }

  if (local.stage === "discussion") {
    const limitSec =
      Number(local.settings.discussionLimitSeconds) > 0 ? Number(local.settings.discussionLimitSeconds) : 180;
    const timerValueEl = el("div", { className: "timer-value", text: formatDuration(limitSec) });

    const updateTimer = () => {
      const elapsedSec = Math.max(0, Math.floor((Date.now() - (local.discussionStartedAt || Date.now())) / 1000));
      const remaining = Math.max(0, limitSec - elapsedSec);
      timerValueEl.textContent = formatDuration(remaining);
      timerValueEl.classList.toggle("urgent", remaining <= 30);
    };
    updateTimer();
    timerInterval = setInterval(updateTimer, 250);

    return wrap(
      el("div", { className: "stack" }, [
        buildRoundHeader(local, roundLabel, t("phaseDiscussion")),
        el("section", { className: "timer-display" }, [
          el("div", { className: "muted", text: t("phaseDiscussion") }),
          timerValueEl
        ]),
        buildReadOnlyNotes(local, lang, onRerender, t, true, true),
        el("button", {
          type: "button",
          className: "btn btn-primary btn-block",
          text: `🗳️ ${t("startVoting")}`,
          onClick: () => {
            local.localVotes = {};
            local.selectedVoteId = null;
            local.stage = "voting";
            saveLocalSession(local);
            playVotingSound();
            onRerender();
          }
        }),
        el("button", {
          type: "button",
          className: "btn btn-secondary btn-block",
          text: `← ${t("localBackToNotes")}`,
          onClick: () => {
            local.stage = "table";
            saveLocalSession(local);
            onRerender();
          }
        }),
        el("button", {
          type: "button",
          className: "btn btn-danger btn-block",
          text: `🎯 ${t("impostorGuessedWord")}`,
          onClick: () =>
            finishLocalGame(local, onRerender, { winnerFaction: "impostor", winReason: "word_guessed", winnerId: null })
        }),
        el("button", {
          type: "button",
          className: "btn btn-ghost btn-block",
          text: t("leave"),
          onClick: onLeaveActive
        })
      ])
    );
  }

  if (local.stage === "voting") {
    const { panel, confirmBtn } = createLocalVotingPanel({
      local,
      alivePlayers,
      onRerender,
      onConfirm: (result) => {
        local.lastVoteResult = {
          round: result.round,
          tally: result.tally,
          voteDetails: result.voteDetails,
          eliminated: result.eliminated,
          immunityTriggered: result.immunityTriggered,
          noEliminationReason: result.noEliminationReason
        };
        const outcome = evaluateLocalOutcome(local, result.eliminatedPlayer);
        if (outcome) {
          finishLocalGame(local, onRerender, outcome);
          return;
        }
        if (getAlivePlayers(local).length < 3) {
          finishLocalGame(local, onRerender, null);
          return;
        }
        local.stage = "vote_result";
        saveLocalSession(local);
        playVoteResultSound();
        onRerender();
      },
      t
    });

    return wrap(
      el("div", { className: "stack" }, [
        buildRoundHeader(local, roundLabel, t("phaseVoting")),
        panel,
        confirmBtn,
        buildReadOnlyNotes(local, lang, onRerender, t, false, true),
        el("button", {
          type: "button",
          className: "btn btn-ghost btn-block",
          text: t("leave"),
          onClick: onLeaveActive
        })
      ])
    );
  }

  if (local.stage === "vote_result") {
    const res = local.lastVoteResult || { eliminated: null, tally: {}, voteDetails: [], noEliminationReason: "tie" };
    const reasonMap = {
      tie: t("reasonTie"),
      abstain_majority: t("reasonAbstain"),
      no_votes: t("reasonNoVotes"),
      phantom_immunity: t("reasonPhantom")
    };
    const resultNode = createVoteResultHeader({
      eliminated: res.eliminated,
      noEliminationReason: reasonMap[res.noEliminationReason] || t("reasonTie"),
      t
    });

    return wrap(
      el("div", { className: "stack" }, [
        buildRoundHeader(local, roundLabel, t("phaseVoteResult")),
        el("section", { className: "card stack" }, [
          resultNode,
          createVoteResultDetails({
            tally: res.tally,
            voteDetails: res.voteDetails,
            players: local.deal.players,
            showDetails: true,
            t
          })
        ]),
        el("button", {
          type: "button",
          className: "btn btn-success btn-block",
          text: `▶️ ${t("nextRound")}`,
          onClick: () => {
            const nextRound = (local.round || 1) + 1;
            const timeOutcome = evaluateLocalNewRound(local, nextRound);
            if (timeOutcome) {
              local.round = nextRound;
              finishLocalGame(local, onRerender, timeOutcome);
              return;
            }
            const nextStarter = getCurrentRoundStarter({ ...local, round: nextRound });
            local.round = nextRound;
            local.roundStarters = { ...(local.roundStarters || {}), [nextRound]: nextStarter ? nextStarter.id : null };
            local.localVotes = {};
            local.selectedVoteId = null;
            local.lastVoteResult = null;
            local.stage = "table";
            saveLocalSession(local);
            playNewRoundSound();
            onRerender();
          }
        }),
        el("button", {
          type: "button",
          className: "btn btn-ghost btn-block",
          text: t("leave"),
          onClick: onLeaveActive
        })
      ])
    );
  }

  const wordEntry = local.deal.wordEntry;
  const catName = lang === "en" ? wordEntry.categoryNameEn : wordEntry.categoryNamePl;
  const eliminatedSet = new Set(local.eliminatedIds || []);

  const summaryCard = createWinnerSummaryCard({
    winnerFaction: local.winnerFaction,
    winReason: local.winReason,
    categoryName: catName,
    secretWord: wordEntry.word,
    decoyWord: wordEntry.decoy,
    extraNode: el("span", {
      className: "badge playtime-pill",
      text: `${t("statActiveTime")}: ${formatDuration(local.durationSeconds)}`
    }),
    t
  });

  const lastVote = local.lastVoteResult;
  const lastVoteCard =
    lastVote && lastVote.voteDetails && lastVote.voteDetails.length > 0
      ? el("section", { className: "card stack" }, [
          el("h3", { className: "card-title", text: `🗳️ ${t("lastVoteSummaryTitle")}` }),
          createVoteResultDetails({
            tally: lastVote.tally,
            voteDetails: lastVote.voteDetails,
            players: local.deal.players,
            showDetails: true,
            t
          })
        ])
      : null;

  return wrap(
    el("div", { className: "stack" }, [
      summaryCard,
      lastVoteCard,
      el("section", { className: "card stack" }, [
        el("h3", { className: "card-title", text: `🎭 ${t("rolesRevealTitle")}` }),
        el(
          "div",
          { className: "player-list" },
          local.deal.players.map((p) => {
            const isWinner = isLocalPlayerWinner(p, eliminatedSet, local);
            return el("div", { className: `player-item ${eliminatedSet.has(p.id) ? "is-eliminated" : ""}` }, [
              el("div", { className: "row" }, [
                el("strong", { text: p.name }),
                isWinner ? el("span", { className: "badge badge-civilian", text: `🏆 ${t("winnerTag")}` }) : null
              ]),
              el("span", { className: `badge badge-${p.reveal.faction}`, text: t(`roles.${p.reveal.role}.name`) })
            ]);
          })
        )
      ]),
      el("button", {
        type: "button",
        className: "btn btn-primary btn-block",
        text: `🔄 ${t("playAgain")}`,
        onClick: () => {
          local.stage = "setup";
          clearLocalSession();
          playLobbySound();
          onRerender();
        }
      }),
      el("button", {
        type: "button",
        className: "btn btn-ghost btn-block",
        text: `← ${t("back")}`,
        onClick: onExit
      })
    ])
  );
}
