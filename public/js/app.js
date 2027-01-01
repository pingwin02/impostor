import { createTranslator } from "./i18n.js";
import { el, showToast, openModal, closeModal, formatPlayerName } from "./utils/dom.js";
import { apiUrl, socketPath } from "./utils/basePath.js";
import {
  getSavedLanguage,
  saveLanguage,
  getSavedTheme,
  saveTheme,
  getSavedName,
  saveName,
  getSavedSession,
  saveSession,
  clearSession,
  getSavedLocalSetup,
  saveLocalSetup,
  setLocalSetupActive,
  getSavedLocalSession,
  clearLocalSession,
  getSavedSoundEnabled,
  saveSoundEnabled
} from "./utils/storage.js";
import {
  unlockSound,
  playJoinSound,
  playLeaveSound,
  playStartSound,
  playGameOverSound,
  playLobbySound,
  playDiscussionSound,
  playVotingSound,
  playVoteResultSound,
  playNewRoundSound,
  playAlertSound
} from "./utils/sound.js";
import { toggleFullscreen } from "./utils/fullscreen.js";
import { renderHomeView } from "./views/homeView.js";
import { renderLobbyView } from "./views/lobbyView.js";
import { renderGameView } from "./views/gameView.js";
import { renderGameoverView } from "./views/gameoverView.js";
import { createLocalPlayState, renderLocalPlayView } from "./views/localPlayView.js";
import { openHowToPlayModal } from "./components/helpModal.js";
import { openGlobalStatsModal } from "./components/statsModal.js";
import { openChangelogModal } from "./components/changelogModal.js";
import { renderTopBarView } from "./components/topBar.js";

const topBar = document.getElementById("top-bar");
const viewRoot = document.getElementById("view-root");
const versionLabel = document.getElementById("version-label");
const copyrightYear = document.getElementById("copyright-year");

const urlParams = new URLSearchParams(window.location.search);
const urlCode = urlParams.get("code") || "";
const urlLang = urlParams.get("lang");

const store = {
  lang: urlLang === "en" || urlLang === "pl" ? urlLang : getSavedLanguage(),
  theme: getSavedTheme(),
  soundEnabled: getSavedSoundEnabled(),
  playerName: getSavedName(),
  homeMode: urlCode ? "join" : "menu",
  inviteCode: urlCode.replace(/\D/g, "").slice(0, 6),
  packs: [],
  roomState: null,
  serverOffsetMs: 0,
  notesTab: "mine",
  cardRevealed: false,
  packsExpanded: false,
  rolesExpanded: false,
  localState: null,
  activeCleanup: null,
  lastPhase: null,
  lastAlertKey: null,
  lastViewKey: null,
  autoJoinAttempted: false
};

const socket = window.io({
  path: socketPath(),
  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 800,
  reconnectionDelayMax: 4000
});

function t(key, vars) {
  return createTranslator(store.lang)(key, vars);
}

async function fetchPacks() {
  try {
    const res = await fetch(apiUrl(`api/packs?lang=${store.lang}`));
    const data = await res.json();
    if (Array.isArray(data.packs)) {
      store.packs = data.packs;
    }
    if (data.version && versionLabel) {
      versionLabel.textContent = data.version;
    }
  } catch {
    showToast("Failed to load word packs", "error");
  }
}

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  const meta = document.getElementById("theme-color-meta");
  if (meta) {
    meta.setAttribute("content", theme === "light" ? "#f4f6f7" : "#111315");
  }
}

function isInActiveGame() {
  if (store.roomState && store.roomState.phase !== "lobby" && store.roomState.phase !== "gameover") {
    return true;
  }
  return Boolean(store.localState && store.localState.stage !== "setup" && store.localState.stage !== "reveal");
}

function performLeaveToHome() {
  if (store.roomState) {
    socket.emit("room:leave", () => {
      clearSession();
      store.roomState = null;
      store.homeMode = "menu";
      clearInviteQuery();
      playLeaveSound(store.soundEnabled);
      render();
    });
    return;
  }
  const wasInLocal = Boolean(store.localState);
  setLocalSetupActive(false);
  clearLocalSession();
  store.localState = null;
  store.homeMode = "menu";
  clearInviteQuery();
  if (wasInLocal) {
    playLeaveSound(store.soundEnabled);
  }
  render();
}

function confirmLeaveGame() {
  openModal(
    el("div", { className: "stack" }, [
      el("h3", { className: "card-title", text: t("leaveConfirmTitle") }),
      el("p", { className: "muted", text: t("leaveConfirmDesc") }),
      el("div", { className: "grid-2" }, [
        el("button", {
          type: "button",
          className: "btn btn-ghost btn-block",
          text: t("cancel"),
          onClick: closeModal
        }),
        el("button", {
          type: "button",
          className: "btn btn-danger btn-block",
          text: t("leave"),
          onClick: () => {
            closeModal();
            performLeaveToHome();
          }
        })
      ])
    ])
  );
}

function goHome() {
  if (isInActiveGame()) {
    confirmLeaveGame();
    return;
  }
  performLeaveToHome();
}

function renderTopBar() {
  renderTopBarView({
    container: topBar,
    theme: store.theme,
    lang: store.lang,
    soundEnabled: store.soundEnabled,
    t,
    onGoHome: goHome,
    onToggleSound: () => {
      store.soundEnabled = !store.soundEnabled;
      saveSoundEnabled(store.soundEnabled);
      if (store.soundEnabled) {
        playJoinSound(true);
      }
      renderTopBar();
    },
    onOpenHelp: () => openHowToPlayModal(t),
    onOpenStats: () => openGlobalStatsModal(t, store.lang),
    onToggleTheme: () => {
      store.theme = store.theme === "dark" ? "light" : "dark";
      saveTheme(store.theme);
      applyTheme(store.theme);
      renderTopBar();
    },
    onToggleLang: async () => {
      store.lang = store.lang === "pl" ? "en" : "pl";
      saveLanguage(store.lang);
      document.documentElement.lang = store.lang;
      if (store.localState) {
        store.localState.settings.language = store.lang;
        saveLocalSetup(store.localState, true);
      }
      if (store.roomState && store.roomState.phase === "lobby" && store.roomState.me && store.roomState.me.isHost) {
        emitWithAck("room:settings", { language: store.lang });
      }
      await fetchPacks();
      render();
    },
    onToggleFullscreen: () => toggleFullscreen()
  });
}

function handleError(code) {
  showToast(t(`errors.${code}`), "error");
}

function emitWithAck(event, payload, onOk) {
  socket.emit(event, payload, (res) => {
    if (!res || res.error) {
      handleError(res ? res.error : "invalid_phase");
      return;
    }
    if (typeof onOk === "function") {
      onOk(res);
    }
  });
}

function clearInviteQuery() {
  if (window.location.search.includes("code=") || window.location.search.includes("lang=")) {
    const clean = new URL(window.location.href);
    clean.searchParams.delete("code");
    clean.searchParams.delete("lang");
    window.history.replaceState({}, "", clean.toString());
  }
}

function getViewKey() {
  if (store.localState) {
    return `local:${store.localState.stage}`;
  }
  if (!store.roomState) {
    return `home:${store.homeMode}`;
  }
  return `room:${store.roomState.phase}`;
}

function render() {
  const prevScrollY = window.scrollY;
  const nextViewKey = getViewKey();
  const keepScroll = store.lastViewKey === nextViewKey;
  store.lastViewKey = nextViewKey;

  if (store.activeCleanup) {
    store.activeCleanup();
    store.activeCleanup = null;
  }

  renderTopBar();

  const mount = (node) => {
    viewRoot.replaceChildren(node);
    if (!keepScroll) {
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    } else if (Math.abs(window.scrollY - prevScrollY) > 1) {
      window.scrollTo({ top: prevScrollY, left: 0, behavior: "instant" });
    }
  };

  if (store.localState) {
    const rendered = renderLocalPlayView({
      local: store.localState,
      packs: store.packs,
      lang: store.lang,
      onRerender: render,
      onExit: performLeaveToHome,
      onLeaveActive: confirmLeaveGame,
      t
    });
    store.activeCleanup = rendered.cleanup || null;
    mount(rendered.node);
    return;
  }

  if (!store.roomState) {
    mount(
      renderHomeView({
        lang: store.lang,
        initialName: store.playerName,
        initialCode: store.inviteCode,
        mode: store.homeMode,
        onModeChange: (nextMode, draftName) => {
          if (draftName !== undefined) {
            store.playerName = draftName;
          }
          store.homeMode = nextMode;
          render();
        },
        onClearName: () => {
          store.playerName = "";
          saveName("");
        },
        onHost: (name) => {
          const clean = formatPlayerName(name);
          if (!clean) {
            handleError("invalid_name");
            return;
          }
          store.playerName = clean;
          saveName(clean);
          emitWithAck("room:create", { playerName: clean, language: store.lang }, (res) => {
            saveSession(res.code, res.playerToken);
            clearInviteQuery();
            playJoinSound(store.soundEnabled);
          });
        },
        onJoin: (code, name) => {
          const clean = formatPlayerName(name);
          if (!clean) {
            handleError("invalid_name");
            return;
          }
          store.playerName = clean;
          saveName(clean);
          emitWithAck("room:join", { code, playerName: clean }, (res) => {
            saveSession(res.code, res.playerToken);
            clearInviteQuery();
            playJoinSound(store.soundEnabled);
          });
        },
        onLocal: () => {
          store.localState = createLocalPlayState(
            store.lang,
            store.packs.map((p) => p.slug)
          );
          saveLocalSetup(store.localState, true);
          render();
        },
        t
      })
    );
    return;
  }

  const state = store.roomState;

  if (state.phase === "lobby") {
    mount(
      renderLobbyView({
        state,
        packs: store.packs,
        lang: store.lang,
        packsExpanded: store.packsExpanded,
        rolesExpanded: store.rolesExpanded,
        onTogglePacks: (open) => {
          store.packsExpanded = open;
          render();
        },
        onToggleRoles: (open) => {
          store.rolesExpanded = open;
          render();
        },
        onUpdateSettings: (patch) => emitWithAck("room:settings", patch),
        onStartGame: () => {
          socket.emit("game:start", (res) => {
            if (!res || res.error) {
              handleError(res ? res.error : "invalid_phase");
            }
          });
        },
        onKick: (targetId) => emitWithAck("room:kick", { targetId }),
        onTransferHost: (targetId) => emitWithAck("room:transferHost", { targetId }),
        onLeave: performLeaveToHome,
        t
      })
    );
    return;
  }

  if (state.phase === "gameover") {
    mount(
      renderGameoverView({
        state,
        lang: store.lang,
        onBackToLobby: () => {
          socket.emit("game:backToLobby", (res) => {
            if (!res || res.error) {
              handleError(res ? res.error : "invalid_phase");
            }
          });
        },
        t
      })
    );
    return;
  }

  const rendered = renderGameView({
    state,
    lang: store.lang,
    serverOffsetMs: store.serverOffsetMs,
    notesTab: store.notesTab,
    cardRevealed: store.cardRevealed,
    onCardRevealChange: (revealed) => {
      store.cardRevealed = revealed;
    },
    onNotesTabChange: (tab) => {
      store.notesTab = tab;
      render();
    },
    actions: {
      startDiscussion: () => socket.emit("game:startDiscussion"),
      startVoting: () => socket.emit("game:startVoting"),
      castVote: (targetId) => emitWithAck("game:vote", { targetId }),
      nextRound: () => socket.emit("game:nextRound"),
      impostorGuessed: (impostorId) => emitWithAck("game:impostorGuessed", { impostorId }),
      revengeGuess: (targetId) => emitWithAck("game:revengeGuess", { targetId }),
      triggerInquisition: (targetId) => emitWithAck("game:inquisition", { targetId }),
      triggerObjection: () => {
        socket.emit("game:objection", (res) => {
          if (!res || res.error) {
            handleError(res ? res.error : "ability_unavailable");
          }
        });
      },
      editNote: (targetPlayerId, round, noteId, text) =>
        emitWithAck("game:editNote", { targetPlayerId, round, noteId, text }),
      deleteNote: (noteId, targetPlayerId) => emitWithAck("game:deleteNote", { noteId, targetPlayerId }),
      leaveGame: confirmLeaveGame
    },
    t
  });
  store.activeCleanup = rendered.cleanup;
  mount(rendered.node);
}

function tryAutoJoinFromInvite() {
  if (
    store.autoJoinAttempted ||
    store.inviteCode.length !== 6 ||
    getSavedSession() ||
    store.roomState ||
    store.localState ||
    !socket.connected
  ) {
    return;
  }
  const cleanName = formatPlayerName(store.playerName);
  if (!cleanName) {
    return;
  }
  store.autoJoinAttempted = true;
  emitWithAck("room:join", { code: store.inviteCode, playerName: cleanName }, (res) => {
    saveSession(res.code, res.playerToken);
    clearInviteQuery();
    playJoinSound(store.soundEnabled);
  });
}

socket.on("connect", () => {
  const saved = getSavedSession();
  if (saved && !store.localState) {
    socket.emit("room:reconnect", saved, (res) => {
      if (!res || res.error) {
        clearSession();
        if (store.roomState) {
          store.roomState = null;
          render();
        }
        tryAutoJoinFromInvite();
      }
    });
    return;
  }
  tryAutoJoinFromInvite();
});

socket.on("room:state", (state) => {
  store.serverOffsetMs = (state.serverNow || Date.now()) - Date.now();
  const prevPhase = store.lastPhase;
  const alert = state.game && state.game.activeAlert;
  const alertKey = alert ? `${alert.type}:${alert.actorName}:${alert.targetName}:${alert.createdAt || ""}` : null;
  const hasNewAlert = Boolean(prevPhase && alertKey && alertKey !== store.lastAlertKey);
  if (prevPhase !== state.phase) {
    store.cardRevealed = false;
  }
  store.lastPhase = state.phase;
  store.lastAlertKey = alertKey;
  store.roomState = state;
  if (state.phase === "circle") {
    store.notesTab = "mine";
  }
  if (prevPhase === "lobby" && state.phase === "circle") {
    playStartSound(store.soundEnabled);
  } else if (prevPhase === "vote_result" && state.phase === "circle") {
    playNewRoundSound(store.soundEnabled);
  } else if (prevPhase === "circle" && state.phase === "discussion") {
    playDiscussionSound(store.soundEnabled);
  } else if ((prevPhase === "discussion" || prevPhase === "defense") && state.phase === "voting") {
    playVotingSound(store.soundEnabled);
  } else if (prevPhase === "voting" && state.phase === "vote_result") {
    playVoteResultSound(store.soundEnabled);
  } else if (prevPhase && prevPhase !== state.phase && (state.phase === "defense" || state.phase === "revenge")) {
    playAlertSound(store.soundEnabled);
  } else if (prevPhase && prevPhase !== "lobby" && prevPhase !== "gameover" && state.phase === "gameover") {
    playGameOverSound(store.soundEnabled);
  } else if (prevPhase && prevPhase !== "lobby" && state.phase === "lobby") {
    playLobbySound(store.soundEnabled);
  } else if (hasNewAlert) {
    playAlertSound(store.soundEnabled);
  }
  render();
});

socket.on("room:notice", (notice) => {
  if (!notice) {
    return;
  }
  if (notice.type === "host_migrated") {
    const me = store.roomState && store.roomState.me;
    const isMe = Boolean(me && ((notice.hostId && notice.hostId === me.id) || notice.hostName === me.name));
    showToast(isMe ? t("hostMigratedYou") : `${t("hostMigrated")}: ${notice.hostName}`, "info", 4000);
    playJoinSound(store.soundEnabled);
  } else if (notice.type === "player_joined") {
    showToast(t("playerJoinedNotice", { name: notice.playerName }), "success", 3200);
    playJoinSound(store.soundEnabled);
  } else if (notice.type === "player_left") {
    showToast(t("playerLeftNotice", { name: notice.playerName }), "info", 3500);
    playLeaveSound(store.soundEnabled);
  }
});

socket.on("room:kicked", () => {
  clearSession();
  store.roomState = null;
  playLeaveSound(store.soundEnabled);
  showToast(t("kickedNotice"), "error", 4000);
  render();
});

document.addEventListener(
  "pointerdown",
  () => {
    if (store.soundEnabled) {
      unlockSound();
    }
  },
  { passive: true }
);

async function bootstrap() {
  document.documentElement.lang = store.lang;
  applyTheme(store.theme);
  if (copyrightYear) {
    copyrightYear.textContent = String(new Date().getFullYear());
  }
  if (versionLabel) {
    versionLabel.addEventListener("click", () => openChangelogModal(t, store.lang));
  }
  await fetchPacks();
  const savedLocal = getSavedLocalSetup();
  if (!getSavedSession() && !urlCode && ((savedLocal && savedLocal.active) || getSavedLocalSession())) {
    store.localState = createLocalPlayState(
      store.lang,
      store.packs.map((p) => p.slug)
    );
  }
  render();
  tryAutoJoinFromInvite();
}

bootstrap();
