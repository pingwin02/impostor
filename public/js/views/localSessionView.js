import { el, formatDuration, showToast } from "../utils/dom.js";
import { apiUrl } from "../utils/basePath.js";
import { playGameOverSound, playLobbySound } from "../utils/sound.js";
import { createVoteResultHeader } from "../components/voteResultHeader.js";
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

function finishLocalGame(local, onRerender) {
  local.durationSeconds = Math.max(0, Math.round((Date.now() - (local.startedAt || Date.now())) / 1000));
  local.winnerFaction = "reveal";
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
      winnerFaction: "reveal",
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

function buildReadOnlyNotes(local, t) {
  const starterIdx = local.deal.players.findIndex((p) => p.id === local.deal.starterPlayerId);
  const allPlayers =
    starterIdx >= 0
      ? [...local.deal.players.slice(starterIdx), ...local.deal.players.slice(0, starterIdx)]
      : local.deal.players;
  const allNotes = [];
  for (const p of allPlayers) {
    const words = local.playerNotes[p.id] || [];
    for (const entry of words) {
      allNotes.push(el("div", { className: "note-item" }, [el("span", { text: `[${p.name}] ${getNoteText(entry)}` })]));
    }
  }
  return el("section", { className: "card stack" }, [
    el("h3", { className: "card-title", text: `📝 ${t("notesTitle")}` }),
    allNotes.length
      ? el("div", { className: "stack" }, allNotes)
      : el("div", { className: "muted", text: t("noNotesYet") })
  ]);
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
        placeholder: t("localAddWordPlaceholder")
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
            saveLocalSession(local);
            onRerender();
          }
        },
        [input, el("button", { type: "submit", className: "btn btn-secondary btn-sm", text: "+" })]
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
        buildReadOnlyNotes(local, t),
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
            if (local.selectedVoteId === "none") {
              local.lastVoteResult = { eliminated: null };
            } else {
              const target = local.deal.players.find((p) => p.id === local.selectedVoteId) || null;
              if (target) {
                local.eliminatedIds = [...(local.eliminatedIds || []), target.id];
              }
              local.lastVoteResult = { eliminated: target };
            }
            if (getAlivePlayers(local).length < 3) {
              finishLocalGame(local, onRerender);
              return;
            }
            local.stage = "vote_result";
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
            local.round = (local.round || 1) + 1;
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

  return wrap(
    el("div", { className: "stack" }, [
      el("section", { className: "card hero-card stack" }, [
        el("h2", { className: "hero-title", text: t("gameoverTitle") }),
        el("span", { className: "muted", text: `${t("secretWordLabel")} (${catName})` }),
        el("div", { className: "secret-word", text: wordEntry.word }),
        wordEntry.decoy
          ? el("span", { className: "badge badge-rare", text: `${t("decoyWordLabel")}: ${wordEntry.decoy}` })
          : null,
        el("span", { className: "badge", text: `${t("statActiveTime")}: ${formatDuration(local.durationSeconds)}` })
      ]),
      el("section", { className: "card stack" }, [
        el("h3", { className: "card-title", text: `🎭 ${t("rolesRevealTitle")}` }),
        el(
          "div",
          { className: "player-list" },
          local.deal.players.map((p) =>
            el("div", { className: `player-item ${eliminatedSet.has(p.id) ? "is-eliminated" : ""}` }, [
              el("strong", { text: p.name }),
              el("span", { className: `badge badge-${p.reveal.faction}`, text: t(`roles.${p.reveal.role}.name`) })
            ])
          )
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
