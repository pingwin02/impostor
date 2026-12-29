import { el, formatDuration, showToast } from "../utils/dom.js";
import { apiUrl } from "../utils/basePath.js";
import { playGameOverSound, playLobbySound } from "../utils/sound.js";
import { createVoteResultHeader } from "../components/voteResultHeader.js";
import { createWinnerSummaryCard } from "../components/winnerBanner.js";
import { createNotesPanel } from "../components/notesPanel.js";
import { saveLocalSession, clearLocalSession } from "../utils/storage.js";

function getAlivePlayers(local) {
  const eliminated = new Set(local.eliminatedIds || []);
  return local.deal.players.filter((p) => !eliminated.has(p.id));
}

function getOrderedAlivePlayers(local) {
  const alive = getAlivePlayers(local);
  const starterIdx = alive.findIndex((p) => p.id === local.deal.starterPlayerId);
  return starterIdx >= 0 ? [...alive.slice(starterIdx), ...alive.slice(0, starterIdx)] : alive;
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
      durationSeconds: local.durationSeconds,
      roundsPlayed: local.round || 1,
      playerCount: local.deal.players.length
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

function buildReadOnlyNotes(local, onRerender, t, canHostEdit = true) {
  const starterIdx = local.deal.players.findIndex((p) => p.id === local.deal.starterPlayerId);
  const allPlayers =
    starterIdx >= 0
      ? [...local.deal.players.slice(starterIdx), ...local.deal.players.slice(0, starterIdx)]
      : local.deal.players;
  const sharedNotes = allPlayers.map((p) => ({
    playerId: p.id,
    playerName: p.name,
    notes: (local.playerNotes[p.id] || []).map((entry, idx) => ({
      id: `${p.id}-${idx}`,
      round: getNoteRound(entry),
      text: getNoteText(entry),
      createdAt: idx
    }))
  }));
  return createNotesPanel({
    sharedNotes,
    currentRound: local.round || 1,
    canEdit: false,
    canHostEdit,
    onHostEditNote: canHostEdit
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
          onRerender();
        }
      : null,
    t
  });
}

export function renderLocalSessionView({ local, lang, onRerender, onExit, onLeaveActive, t }) {
  const roundLabel = t("round");
  const alivePlayers = getAlivePlayers(local);
  const ordered = getOrderedAlivePlayers(local);
  const starter = ordered[0] || null;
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
    const currentRound = local.round || 1;
    const noteCards = ordered.map((p, idx) => {
      const notes = local.playerNotes[p.id] || [];
      const hasNoteThisRound = notes.some((entry) => getNoteRound(entry) === currentRound);
      const input = el("input", {
        type: "text",
        className: "input",
        maxlength: "80",
        enterkeyhint: "next",
        dataset: { notePlayerId: p.id },
        placeholder: t("localAddWordPlaceholder")
      });
      const submitBtn = el("button", { type: "submit", className: "btn btn-secondary btn-sm", text: "+" });
      submitBtn.addEventListener("pointerdown", (e) => {
        e.preventDefault();
      });
      const form = el(
        "form",
        {
          className: "row",
          onSubmit: (e) => {
            e.preventDefault();
            const val = input.value.trim();
            if (!val || notes.some((entry) => getNoteRound(entry) === currentRound)) {
              return;
            }
            notes.push({ round: currentRound, text: val });
            input.value = "";
            let nextPlayer = null;
            for (let step = 1; step < ordered.length; step += 1) {
              const candidate = ordered[(idx + step) % ordered.length];
              const candidateNotes = local.playerNotes[candidate.id] || [];
              if (!candidateNotes.some((entry) => getNoteRound(entry) === currentRound)) {
                nextPlayer = candidate;
                break;
              }
            }
            saveLocalSession(local);
            onRerender();
            if (nextPlayer) {
              const nextInput = document.querySelector(`[data-note-player-id="${nextPlayer.id}"]`);
              if (nextInput) {
                nextInput.focus();
              }
            }
          }
        },
        [input, submitBtn]
      );

      const chips = el(
        "div",
        { className: "note-chips" },
        notes.map((entry, wIdx) =>
          el("span", { className: "note-chip" }, [
            el("span", { text: getNoteText(entry) }),
            el("button", {
              type: "button",
              text: "×",
              onClick: () => {
                notes.splice(wIdx, 1);
                saveLocalSession(local);
                onRerender();
              }
            })
          ])
        )
      );

      return el("div", { className: "local-player-note-card" }, [
        el("div", { className: "row space-between" }, [
          el("strong", { text: `${idx + 1}. ${p.name}` }),
          idx === 0 ? el("span", { className: "badge badge-civilian", text: t("startsFirst") }) : null
        ]),
        notes.length ? chips : null,
        hasNoteThisRound ? null : form
      ]);
    });

    const eliminatedCount = (local.eliminatedIds || []).length;

    return wrap(
      el("div", { className: "stack" }, [
        buildRoundHeader(local, roundLabel, t("localTableTitle")),
        el("section", { className: "card stack" }, [
          el("div", { className: "starter-banner" }, [
            el("span", { className: "starter-banner-label", text: t("startsFirst") }),
            el("div", { className: "starter-banner-name", text: `👉 ${starter ? starter.name : "-"}` }),
            el("span", { className: "starter-banner-hint", text: t("clockwiseHint") })
          ]),
          eliminatedCount > 0 ? el("span", { className: "muted", text: t("localEliminatedSkip") }) : null
        ]),
        el("section", { className: "card stack" }, [
          el("h3", { className: "card-title", text: `📝 ${t("notesTitle")}` }),
          el("span", { className: "muted", text: t("localNotesHint") }),
          ...noteCards
        ]),
        el("button", {
          type: "button",
          className: "btn btn-primary btn-block",
          text: `💬 ${t("endCircleDiscussion")}`,
          onClick: () => {
            local.discussionStartedAt = Date.now();
            local.stage = "discussion";
            saveLocalSession(local);
            onRerender();
          }
        }),
        el("button", {
          type: "button",
          className: "btn btn-danger btn-block",
          text: `🏁 ${t("endAndReveal")}`,
          onClick: () => finishLocalGame(local, onRerender)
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
        buildReadOnlyNotes(local, onRerender, t),
        el("button", {
          type: "button",
          className: "btn btn-primary btn-block",
          text: `🗳️ ${t("startVoting")}`,
          onClick: () => {
            local.selectedVoteId = null;
            local.stage = "voting";
            saveLocalSession(local);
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
          text: `🏁 ${t("endAndReveal")}`,
          onClick: () => finishLocalGame(local, onRerender)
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
    const grid = el(
      "div",
      { className: "vote-grid" },
      alivePlayers.map((p) =>
        el("button", {
          type: "button",
          className: `vote-btn ${local.selectedVoteId === p.id ? "selected" : ""}`,
          text: p.name,
          onClick: () => {
            local.selectedVoteId = p.id;
            saveLocalSession(local);
            onRerender();
          }
        })
      )
    );

    return wrap(
      el("div", { className: "stack" }, [
        buildRoundHeader(local, roundLabel, t("phaseVoting")),
        el("section", { className: "card stack" }, [
          el("h3", { className: "card-title", text: `🗳️ ${t("localVoteTitle")}` }),
          el("span", { className: "muted", text: t("localVoteHint") }),
          grid,
          el("button", {
            type: "button",
            className: `vote-btn btn-block ${local.selectedVoteId === "none" ? "selected" : ""}`,
            text: `✋ ${t("localVoteNoOne")}`,
            onClick: () => {
              local.selectedVoteId = "none";
              saveLocalSession(local);
              onRerender();
            }
          })
        ]),
        el("button", {
          type: "button",
          className: `btn btn-primary btn-block ${local.selectedVoteId ? "" : "btn-inactive"}`,
          text: `✓ ${t("localVoteConfirm")}`,
          onClick: () => {
            if (!local.selectedVoteId) {
              showToast(t("localVotePickFirst"), "error");
              return;
            }
            let target = null;
            if (local.selectedVoteId === "none") {
              local.lastVoteResult = { eliminated: null };
            } else {
              target = local.deal.players.find((p) => p.id === local.selectedVoteId) || null;
              if (target) {
                local.eliminatedIds = [...(local.eliminatedIds || []), target.id];
              }
              local.lastVoteResult = { eliminated: target };
            }
            const outcome = evaluateLocalOutcome(local, target);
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
            onRerender();
          }
        }),
        buildReadOnlyNotes(local, onRerender, t, false),
        el("button", {
          type: "button",
          className: "btn btn-danger btn-block",
          text: `🏁 ${t("endAndReveal")}`,
          onClick: () => finishLocalGame(local, onRerender)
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

  if (local.stage === "vote_result") {
    const eliminated = local.lastVoteResult ? local.lastVoteResult.eliminated : null;
    const resultNode = createVoteResultHeader({
      eliminated: eliminated
        ? { name: eliminated.name, faction: eliminated.reveal.faction, role: eliminated.reveal.role }
        : null,
      noEliminationReason: t("reasonTie"),
      t
    });

    return wrap(
      el("div", { className: "stack" }, [
        buildRoundHeader(local, roundLabel, t("phaseVoteResult")),
        el("section", { className: "card stack" }, [resultNode]),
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
            local.round = nextRound;
            local.selectedVoteId = null;
            local.lastVoteResult = null;
            local.stage = "table";
            saveLocalSession(local);
            onRerender();
          }
        }),
        el("button", {
          type: "button",
          className: "btn btn-danger btn-block",
          text: `🏁 ${t("endAndReveal")}`,
          onClick: () => finishLocalGame(local, onRerender)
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
      className: "badge",
      text: `${t("statActiveTime")}: ${formatDuration(local.durationSeconds)}`
    }),
    t
  });

  return wrap(
    el("div", { className: "stack" }, [
      summaryCard,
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
