import { el, openModal, closeModal, formatDuration } from "../utils/dom.js";
import { createSwipeCard } from "../components/swipeCard.js";
import { createNotesPanel } from "../components/notesPanel.js";
import { createVoteResultHeader } from "../components/voteResultHeader.js";

function buildAlertBanner(alert, myName, t) {
  if (!alert) {
    return null;
  }
  let text = "";
  if (alert.type === "inquisition") {
    if (myName && alert.targetName === myName) {
      text = t("inquisitionAlertTargetYou", { actor: alert.actorName });
    } else if (myName && alert.actorName === myName) {
      text = t("inquisitionAlertActorYou", { target: alert.targetName });
    } else {
      text = t("inquisitionAlert", { actor: alert.actorName, target: alert.targetName });
    }
  } else if (myName && alert.actorName === myName) {
    text = t("objectionAlertYou");
  } else {
    text = t("objectionAlert", { actor: alert.actorName });
  }
  return el("div", { className: "banner banner-alert", text });
}

function openTargetPickerModal(title, players, onPick, t) {
  const buttons = players.map((p) =>
    el("button", {
      type: "button",
      className: "btn btn-secondary btn-block",
      text: p.name,
      onClick: () => {
        closeModal();
        onPick(p.id);
      }
    })
  );
  openModal(
    el("div", { className: "stack" }, [
      el("h3", { className: "card-title", text: title }),
      ...buttons,
      el("button", { type: "button", className: "btn btn-ghost btn-block", text: t("cancel"), onClick: closeModal })
    ])
  );
}

export function renderGameView({
  state,
  lang,
  serverOffsetMs,
  notesTab,
  onNotesTabChange,
  cardRevealed,
  onCardRevealChange,
  actions,
  t
}) {
  const game = state.game;
  const me = state.me;
  const isHost = Boolean(me && me.isHost);
  const alivePlayers = state.players.filter((p) => p.alive);
  const phaseLabels = {
    circle: t("phaseCircle"),
    discussion: t("phaseDiscussion"),
    voting: t("phaseVoting"),
    defense: t("phaseDefense"),
    vote_result: t("phaseVoteResult"),
    revenge: t("phaseRevenge")
  };

  const nodes = [];
  let timerInterval = null;
  const cardOptions = { initiallyRevealed: Boolean(cardRevealed), onRevealChange: onCardRevealChange };

  const buildAbilityButton = (ability, label, onClick) => {
    const available =
      me && me.alive && game.secretCard && game.secretCard.activeAbility === ability && !game.secretCard.abilityUsed;
    return available
      ? el("button", { type: "button", className: "btn btn-warning btn-block", text: label, onClick })
      : null;
  };

  nodes.push(
    el("section", { className: "card game-header-card" }, [
      el("div", { className: "game-header-left" }, [
        el("span", { className: "badge badge-rare game-round-badge", text: `${t("round")} ${game.round}` }),
        el("strong", { className: "game-phase-label", text: phaseLabels[state.phase] || state.phase })
      ]),
      el("div", { className: "game-header-meta" }, [
        me ? el("span", { className: "badge badge-civilian", text: `${me.isHost ? "👑 " : ""}${me.name}` }) : null,
        el("span", { className: "badge", text: `#${state.code}` })
      ])
    ])
  );

  if (state.hostDisconnected) {
    nodes.push(el("div", { className: "banner banner-warning", text: t("hostDisconnectedBanner") }));
  }

  const alertNode = buildAlertBanner(game.activeAlert, me ? me.name : "", t);
  if (alertNode) {
    nodes.push(alertNode);
  }

  if (me && !me.alive) {
    nodes.push(el("div", { className: "banner banner-warning", text: `💀 ${t("youAreEliminated")}` }));
  }

  if (state.phase === "circle") {
    const starter = state.players.find((p) => p.id === game.starterPlayerId);
    const youStart = Boolean(starter && me && starter.id === me.id);

    nodes.push(
      el("section", { className: "card stack" }, [
        el("div", { className: "starter-banner" }, [
          el("span", { className: "starter-banner-label", text: youStart ? t("youStart") : t("startsFirst") }),
          el("div", {
            className: "starter-banner-name",
            text: `👉 ${youStart ? t("youBadge") : starter ? starter.name : "-"}`
          }),
          el("span", { className: "starter-banner-hint", text: t("clockwiseHint") })
        ])
      ])
    );

    if (game.secretCard) {
      nodes.push(
        createSwipeCard({
          ...cardOptions,
          card: game.secretCard,
          lang,
          t,
          actionNode: buildAbilityButton("inquisition", t("inquisitionBtn"), () =>
            openTargetPickerModal(
              t("inquisitionPrompt"),
              alivePlayers.filter((p) => p.id !== me.id),
              actions.triggerInquisition,
              t
            )
          )
        })
      );
    }

    nodes.push(
      createNotesPanel({
        myId: me ? me.id : "",
        sharedNotes: game.sharedNotes,
        currentRound: game.round,
        roundStarters: game.roundStarters,
        canEdit: true,
        canHostEdit: isHost,
        onAdd: actions.addNote,
        onDelete: actions.deleteNote,
        onHostEditNote: actions.editNote,
        t
      })
    );

    if (isHost) {
      nodes.push(
        el("section", { className: "card stack" }, [
          el("button", {
            type: "button",
            className: "btn btn-primary btn-block",
            text: `💬 ${t("endCircleDiscussion")}`,
            onClick: actions.startDiscussion
          }),
          el("button", {
            type: "button",
            className: "btn btn-danger btn-block",
            text: `🎯 ${t("impostorGuessedWord")}`,
            onClick: () => actions.impostorGuessed(null)
          })
        ])
      );
    }
  } else if (state.phase === "discussion") {
    const timerValueEl = el("div", { className: "timer-value", text: "00:00" });
    const limitSec = Number(state.settings.discussionLimitSeconds) || 0;
    const updateDiscussionTimer = () => {
      const now = Date.now() + serverOffsetMs;
      const elapsedSec = Math.max(0, Math.floor((now - (game.discussionStartedAt || now)) / 1000));
      if (limitSec > 0) {
        const remaining = Math.max(0, limitSec - elapsedSec);
        timerValueEl.textContent = formatDuration(remaining);
        timerValueEl.classList.toggle("urgent", remaining <= 30);
      } else {
        timerValueEl.textContent = formatDuration(elapsedSec);
      }
    };
    updateDiscussionTimer();
    timerInterval = setInterval(updateDiscussionTimer, 250);

    nodes.push(
      el("section", { className: "timer-display" }, [
        el("div", { className: "muted", text: t("phaseDiscussion") }),
        timerValueEl
      ])
    );

    if (game.secretCard) {
      nodes.push(createSwipeCard({ ...cardOptions, card: game.secretCard, lang, t }));
    }

    nodes.push(
      createNotesPanel({
        myId: me ? me.id : "",
        sharedNotes: game.sharedNotes,
        currentRound: game.round,
        roundStarters: game.roundStarters,
        canEdit: false,
        canHostEdit: isHost,
        onAdd: actions.addNote,
        onDelete: actions.deleteNote,
        onHostEditNote: actions.editNote,
        t
      })
    );

    if (isHost) {
      nodes.push(
        el("section", { className: "card stack" }, [
          el("button", {
            type: "button",
            className: "btn btn-primary btn-block",
            text: `🗳️ ${t("startVoting")}`,
            onClick: actions.startVoting
          }),
          el("button", {
            type: "button",
            className: "btn btn-danger btn-block",
            text: `🎯 ${t("impostorGuessedWord")}`,
            onClick: () => actions.impostorGuessed(null)
          })
        ])
      );
    }
  } else if (state.phase === "voting") {
    const timerValueEl = el("div", { className: "timer-value", text: "00:15" });
    const updateVoteTimer = () => {
      const now = Date.now() + serverOffsetMs;
      const remaining = Math.max(0, Math.ceil(((game.votingEndsAt || now) - now) / 1000));
      timerValueEl.textContent = formatDuration(remaining);
      timerValueEl.classList.toggle("urgent", remaining <= 5);
    };
    updateVoteTimer();
    timerInterval = setInterval(updateVoteTimer, 200);

    nodes.push(
      el("section", { className: "timer-display" }, [
        el("div", { className: "muted", text: `${t("votedProgress")}: ${game.votedCount} / ${game.totalVoters}` }),
        timerValueEl
      ])
    );

    if (game.secretCard) {
      nodes.push(
        createSwipeCard({
          ...cardOptions,
          card: game.secretCard,
          lang,
          t,
          actionNode: buildAbilityButton("objection", t("objectionBtn"), actions.triggerObjection)
        })
      );
    }

    if (me && me.alive) {
      const grid = el(
        "div",
        { className: "vote-grid" },
        alivePlayers.map((p) =>
          el("button", {
            type: "button",
            className: `vote-btn ${game.myVote === p.id ? "selected" : ""}`,
            text: p.id === me.id ? `${p.name} (${t("youBadge")})` : p.name,
            onClick: () => actions.castVote(p.id)
          })
        )
      );

      nodes.push(
        el("section", { className: "card stack" }, [
          el("h3", { className: "card-title", text: `🗳️ ${t("castSecretVote")}` }),
          grid,
          el("button", {
            type: "button",
            className: `vote-btn btn-block ${game.myVote === "abstain" ? "selected" : ""}`,
            text: `✋ ${t("abstain")}`,
            onClick: () => actions.castVote("abstain")
          }),
          game.myVote ? el("div", { className: "badge badge-civilian", text: `✓ ${t("voteSubmitted")}` }) : null
        ])
      );
    }

    nodes.push(
      createNotesPanel({
        myId: me ? me.id : "",
        sharedNotes: game.sharedNotes,
        currentRound: game.round,
        roundStarters: game.roundStarters,
        canEdit: false,
        canHostEdit: false,
        onAdd: null,
        onDelete: null,
        onHostEditNote: null,
        t
      })
    );
  } else if (state.phase === "defense") {
    nodes.push(
      createNotesPanel({
        myId: me ? me.id : "",
        sharedNotes: game.sharedNotes,
        currentRound: game.round,
        roundStarters: game.roundStarters,
        canEdit: false,
        canHostEdit: isHost,
        onAdd: actions.addNote,
        onDelete: actions.deleteNote,
        onHostEditNote: actions.editNote,
        t
      })
    );
    if (isHost) {
      nodes.push(
        el("button", {
          type: "button",
          className: "btn btn-primary btn-block",
          text: `🗳️ ${t("startRevote")}`,
          onClick: actions.startVoting
        })
      );
    } else {
      nodes.push(el("div", { className: "banner", text: t("waitingForHost") }));
    }
  } else if (state.phase === "vote_result") {
    const res = game.lastVoteResult;
    const reasonMap = {
      tie: t("reasonTie"),
      abstain_majority: t("reasonAbstain"),
      no_votes: t("reasonNoVotes"),
      phantom_immunity: t("reasonPhantom")
    };

    const resultHeader = createVoteResultHeader({
      eliminated: res.eliminated,
      noEliminationReason: reasonMap[res.noEliminationReason] || "",
      t
    });

    const tallyItems = Object.entries(res.tally)
      .filter(([, count]) => count > 0)
      .sort((a, b) => b[1] - a[1])
      .map(([id, count]) => {
        const label = id === "abstain" ? t("abstain") : state.players.find((p) => p.id === id)?.name || id;
        return el("div", { className: "note-item" }, [
          el("strong", { text: label }),
          el("span", { className: "badge", text: `${count} ${t("votesShort")}` })
        ]);
      });

    const showDetails = Boolean(state.settings.showVoteDetails) && res.voteDetails.length > 0;
    const detailItems = showDetails
      ? res.voteDetails.map((d) =>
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

    nodes.push(
      el("section", { className: "card stack" }, [
        resultHeader,
        el("div", { className: "divider" }),
        el("strong", { text: t("voteBreakdown") }),
        el("div", { className: "stack" }, tallyItems),
        showDetails ? el("div", { className: "divider" }) : null,
        showDetails ? el("strong", { text: t("whoVotedTitle") }) : null,
        showDetails ? el("div", { className: "stack" }, detailItems) : null
      ])
    );

    if (isHost) {
      nodes.push(
        el("button", {
          type: "button",
          className: "btn btn-success btn-block",
          text: `▶️ ${t("nextRound")}`,
          onClick: actions.nextRound
        })
      );
    } else {
      nodes.push(el("div", { className: "banner", text: t("waitingForHost") }));
    }
  } else if (state.phase === "revenge") {
    const timerValueEl = el("div", { className: "timer-value urgent", text: "00:30" });
    const updateRevengeTimer = () => {
      const now = Date.now() + serverOffsetMs;
      const remaining = Math.max(0, Math.ceil(((game.revengeEndsAt || now) - now) / 1000));
      timerValueEl.textContent = formatDuration(remaining);
    };
    updateRevengeTimer();
    timerInterval = setInterval(updateRevengeTimer, 200);

    nodes.push(
      el("section", { className: "card stack" }, [
        el("h3", { className: "card-title", text: `⚔️ ${t("revengeTitle")}` }),
        el("p", { className: "muted", text: t("revengeDesc") }),
        el("div", { className: "timer-display" }, [timerValueEl]),
        game.canGuessRevenge
          ? el(
              "div",
              { className: "vote-grid" },
              state.players.map((p) =>
                el("button", {
                  type: "button",
                  className: "vote-btn",
                  text: p.name,
                  onClick: () => actions.revengeGuess(p.id)
                })
              )
            )
          : el("div", { className: "banner", text: t("revengeWaiting") })
      ])
    );
  }

  nodes.push(
    el("button", {
      type: "button",
      className: "btn btn-ghost btn-block",
      text: t("leave"),
      onClick: actions.leaveGame
    })
  );

  return {
    node: el("div", { className: "stack" }, nodes),
    cleanup: () => {
      if (timerInterval) {
        clearInterval(timerInterval);
      }
    }
  };
}
