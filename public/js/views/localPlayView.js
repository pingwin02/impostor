import {
  el,
  clear,
  formatPlayerName,
  capitalizeFirst,
  scrollToAnchor,
  showToast,
  wrapClearableInput
} from "../utils/dom.js";
import { apiUrl } from "../utils/basePath.js";
import { createSettingsPanel } from "../components/settingsPanel.js";
import { createSwipeCard } from "../components/swipeCard.js";
import { createPlayerOrderList } from "../components/playerOrderList.js";
import { renderLocalSessionView } from "./localSessionView.js";
import { getSavedLocalSetup, saveLocalSetup, getSavedLocalSession, saveLocalSession } from "../utils/storage.js";
import { playAddSound, playStartSound } from "../utils/sound.js";

const MAX_LOCAL_PLAYERS = 20;

const DEFAULT_ROLES = {
  civilian: true,
  inquisitor: false,
  lawyer: false,
  inspector: false,
  analyst: false,
  impostor: true,
  provoker: false,
  demagogue: false,
  infiltrator: false,
  spy: false,
  paranoid: false,
  assassin: false,
  crownWitness: false,
  timeMaster: false,
  copycat: false,
  phantom: false
};

export function createLocalPlayState(defaultLang, validPackSlugs = []) {
  const savedSession = getSavedLocalSession();
  const saved = getSavedLocalSetup();
  const savedSettings = (savedSession && savedSession.settings) || (saved && saved.settings) || {};
  const allowed = new Set([...validPackSlugs, "all", "custom"]);
  const rawCats = Array.isArray(savedSettings.categories) ? savedSettings.categories : [];
  const categories = validPackSlugs.length > 0 ? rawCats.filter((c) => allowed.has(c)) : rawCats;
  const baseState = {
    stage: "setup",
    players: saved && Array.isArray(saved.players) ? [...saved.players] : [],
    usedWords: [],
    settings: {
      language: defaultLang === "en" ? "en" : "pl",
      categories,
      customWords: Array.isArray(savedSettings.customWords) ? [...savedSettings.customWords] : [],
      impostorCount: Number(savedSettings.impostorCount) || 1,
      discussionLimitSeconds:
        savedSettings.discussionLimitSeconds !== undefined ? Number(savedSettings.discussionLimitSeconds) : 180,
      votingLimitSeconds:
        savedSettings.votingLimitSeconds !== undefined ? Number(savedSettings.votingLimitSeconds) : 15,
      timeMasterTargetRound: Number(savedSettings.timeMasterTargetRound) || 3,
      enabledRoles: { ...DEFAULT_ROLES, ...(savedSettings.enabledRoles || {}) }
    },
    deal: null,
    passIndex: 0,
    hasPeekedCurrent: false,
    round: 1,
    eliminatedIds: [],
    eliminatedByRound: {},
    immunityUsedIds: [],
    roundStarters: {},
    localVotes: {},
    discussionStartedAt: null,
    selectedVoteId: null,
    lastVoteResult: null,
    startedAt: null,
    durationSeconds: 0,
    winnerFaction: null,
    winReason: null,
    winnerId: null,
    playerNotes: {},
    packsExpanded: false,
    rolesExpanded: false,
    playersExpanded: false
  };
  if (savedSession) {
    return {
      ...baseState,
      ...savedSession,
      settings: baseState.settings
    };
  }
  return baseState;
}

export function renderLocalPlayView({ local, packs, lang, onRerender, onExit, onLeaveActive, t }) {
  if (local.stage === "setup") {
    const nameErrorEl = el("span", { className: "field-error hidden" });
    const clearNameError = () => {
      nameInput.classList.remove("input-invalid");
      nameErrorEl.classList.add("hidden");
      nameErrorEl.textContent = "";
    };
    const showNameError = (message) => {
      nameInput.classList.add("input-invalid");
      nameErrorEl.textContent = message;
      nameErrorEl.classList.remove("hidden");
    };
    const nameInput = el("input", {
      type: "text",
      className: "input",
      maxlength: "24",
      autocapitalize: "words",
      autocomplete: "off",
      enterkeyhint: "next",
      placeholder: t("localPlayerPlaceholder"),
      onInput: (e) => {
        const formatted = capitalizeFirst(e.target.value);
        if (e.target.value !== formatted) {
          e.target.value = formatted;
        }
        clearNameError();
      }
    });
    const nameInputWrap = wrapClearableInput(nameInput, clearNameError);

    const list = el("div", { className: "player-list" });
    const settingsSlot = el("div");
    function isCustomOnlyEmpty() {
      const cats = Array.isArray(local.settings.categories) ? local.settings.categories : [];
      return cats.length === 1 && cats[0] === "custom" && (local.settings.customWords || []).length === 0;
    }

    function updateStartBtnState() {
      const ready = local.players.length >= 3 && !isCustomOnlyEmpty();
      startBtn.classList.toggle("btn-inactive", !ready);
      startBtn.setAttribute("aria-disabled", String(!ready));
    }

    const startBtn = el("button", {
      type: "button",
      className: "btn btn-success btn-block",
      text: `🚀 ${t("startGame")}`
    });
    updateStartBtnState();

    function buildSettingsPanelNode() {
      return createSettingsPanel({
        settings: local.settings,
        packs,
        playerCount: Math.max(3, local.players.length),
        editable: true,
        showTimers: false,
        packsExpanded: local.packsExpanded,
        rolesExpanded: local.rolesExpanded,
        onTogglePacks: (open) => {
          local.packsExpanded = open;
          refreshSettingsSlot();
        },
        onToggleRoles: (open) => {
          local.rolesExpanded = open;
          refreshSettingsSlot();
        },
        onChange: (patch) => {
          local.settings = {
            ...local.settings,
            ...patch,
            enabledRoles: patch.enabledRoles ? { ...patch.enabledRoles } : local.settings.enabledRoles
          };
          saveLocalSetup(local, true);
          refreshSettingsSlot();
        },
        t,
        lang
      });
    }

    function refreshSettingsSlot() {
      const prevScrollY = window.scrollY;
      settingsSlot.replaceChildren(buildSettingsPanelNode());
      updateStartBtnState();
      if (Math.abs(window.scrollY - prevScrollY) > 1) {
        window.scrollTo({ top: prevScrollY, left: 0, behavior: "instant" });
      }
    }

    function refreshPlayersList() {
      const prevWindowScrollY = window.scrollY;
      const prevListEl = list.querySelector(".player-order-list");
      const prevListScrollTop = prevListEl ? prevListEl.scrollTop : 0;
      updateStartBtnState();
      if (local.players.length === 0) {
        clear(list);
        return;
      }

      const previewChips = !local.playersExpanded
        ? el(
            "div",
            { className: "row-wrap" },
            local.players.map((p, idx) =>
              el("span", {
                className: "badge",
                text: idx === 0 ? `👑 ${p}` : p
              })
            )
          )
        : null;
      const toggleBtn = el(
        "button",
        {
          type: "button",
          className: "accordion-sub-toggle",
          dataset: { scrollAnchor: "players" },
          "aria-expanded": String(Boolean(local.playersExpanded)),
          onClick: () => {
            const nextOpen = !local.playersExpanded;
            local.playersExpanded = nextOpen;
            refreshPlayersList();
            if (nextOpen) {
              scrollToAnchor("players");
            }
          }
        },
        [
          el("div", { className: "accordion-sub-col" }, [
            el("div", { className: "accordion-head" }, [
              el("span", { text: `👥 ${t("players")} (${local.players.length})` }),
              el("span", { className: "accordion-chevron", text: local.playersExpanded ? "▴" : "▾" })
            ]),
            previewChips
          ])
        ]
      );

      const children = [toggleBtn];
      if (local.playersExpanded) {
        const orderList = createPlayerOrderList({
          players: local.players,
          kickLabel: t("kick"),
          hostLabel: t("hostBadge"),
          editLabels: {
            editLabel: t("editNoteLabel"),
            editTitle: t("editPlayerTitle"),
            placeholder: t("localPlayerPlaceholder"),
            saveLabel: t("saveNoteLabel"),
            cancelLabel: t("cancel"),
            nameTaken: t("errors.name_taken")
          },
          onReorder: (from, to) => {
            const [moved] = local.players.splice(from, 1);
            local.players.splice(to, 0, moved);
            saveLocalSetup(local, true);
            refreshPlayersList();
          },
          onEdit: (idx, nextName) => {
            local.players[idx] = nextName;
            saveLocalSetup(local, true);
            refreshPlayersList();
          },
          onRemove: (idx) => {
            local.players.splice(idx, 1);
            saveLocalSetup(local, true);
            refreshPlayersList();
            refreshSettingsSlot();
          }
        });
        children.push(orderList);
      }

      list.replaceChildren(...children);
      const nextListEl = list.querySelector(".player-order-list");
      if (nextListEl && prevListScrollTop > 0) {
        nextListEl.scrollTop = prevListScrollTop;
      }
      if (Math.abs(window.scrollY - prevWindowScrollY) > 1) {
        window.scrollTo({ top: prevWindowScrollY, left: 0, behavior: "instant" });
      }
    }

    const addPlayer = () => {
      if (local.players.length >= MAX_LOCAL_PLAYERS) {
        showNameError(t("errors.max_players_reached", { max: MAX_LOCAL_PLAYERS }));
        return;
      }
      const val = formatPlayerName(nameInput.value);
      if (!val) {
        showNameError(t("errors.invalid_name"));
        nameInput.focus({ preventScroll: true });
        return;
      }
      if (local.players.some((p) => p.toLowerCase() === val.toLowerCase())) {
        showNameError(t("errors.name_taken"));
        nameInput.focus({ preventScroll: true });
        return;
      }
      clearNameError();
      local.players.push(val);
      nameInput.value = "";
      nameInputWrap.syncClear();
      saveLocalSetup(local, true);
      playAddSound();
      refreshPlayersList();
      refreshSettingsSlot();
      nameInput.focus({ preventScroll: true });
    };

    const addBtn = el("button", {
      type: "submit",
      className: "btn btn-primary",
      text: t("addPlayer")
    });
    addBtn.addEventListener("pointerdown", (e) => {
      e.preventDefault();
    });

    const form = el(
      "form",
      {
        className: "row",
        onSubmit: (e) => {
          e.preventDefault();
          addPlayer();
        }
      },
      [nameInputWrap, addBtn]
    );

    refreshPlayersList();
    refreshSettingsSlot();

    const startLocal = async () => {
      if (local.players.length < 3) {
        const missing = 3 - local.players.length;
        showToast(t("errors.not_enough_players_missing", { missing }), "error");
        nameInput.focus({ preventScroll: true });
        return;
      }
      if (local.players.length > MAX_LOCAL_PLAYERS) {
        showToast(t("errors.max_players_reached", { max: MAX_LOCAL_PLAYERS }), "error");
        return;
      }
      if (isCustomOnlyEmpty()) {
        showToast(t("errors.custom_words_empty"), "error");
        local.packsExpanded = true;
        refreshSettingsSlot();
        scrollToAnchor("packs");
        return;
      }
      try {
        const res = await fetch(apiUrl("api/local/deal"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            players: local.players,
            settings: local.settings,
            usedWords: local.usedWords
          })
        });
        const data = await res.json();
        if (!res.ok) {
          showToast(t(`errors.${data.error}`), "error");
          return;
        }
        local.deal = data;
        local.usedWords.push(data.wordEntry.word);
        local.passIndex = 0;
        local.hasPeekedCurrent = false;
        local.round = 1;
        local.eliminatedIds = [];
        local.eliminatedByRound = {};
        local.immunityUsedIds = [];
        local.roundStarters = { 1: data.starterPlayerId };
        local.localVotes = {};
        local.discussionStartedAt = null;
        local.selectedVoteId = null;
        local.lastVoteResult = null;
        local.winnerFaction = null;
        local.winReason = null;
        local.winnerId = null;
        local.playerNotes = {};
        for (const p of data.players) {
          local.playerNotes[p.id] = [];
        }
        local.stage = "pass";
        saveLocalSession(local);
        playStartSound();
        onRerender();
      } catch {
        showToast("Network error", "error");
      }
    };

    startBtn.addEventListener("click", startLocal);

    return {
      node: el("div", { className: "stack" }, [
        el("section", { className: "card stack" }, [
          el("h3", { className: "card-title", text: `📱 ${t("localTitle")}` }),
          el("span", { className: "muted local-setup-hint", text: t("localPlayersTitle") }),
          form,
          nameErrorEl,
          list
        ]),
        settingsSlot,
        startBtn,
        el("button", {
          type: "button",
          className: "btn btn-ghost btn-block",
          text: `← ${t("back")}`,
          onClick: onExit
        })
      ]),
      cleanup: null
    };
  }

  if (local.stage === "pass") {
    const currentPlayer = local.deal.players[local.passIndex];
    const isLast = local.passIndex >= local.deal.players.length - 1;

    const nextBtn = el("button", {
      type: "button",
      className: "btn btn-primary btn-block",
      disabled: !local.hasPeekedCurrent,
      text: isLast ? t("returnToHost") : t("nextPlayer"),
      onClick: () => {
        if (isLast) {
          local.stage = "table";
          local.startedAt = Date.now();
        } else {
          local.passIndex += 1;
          local.hasPeekedCurrent = false;
        }
        saveLocalSession(local);
        onRerender();
      }
    });

    const card = createSwipeCard({
      card: currentPlayer.secretCard,
      lang,
      t,
      mode: "swipe",
      onRevealed: () => {
        if (!local.hasPeekedCurrent) {
          local.hasPeekedCurrent = true;
          nextBtn.disabled = false;
          saveLocalSession(local);
        }
      }
    });

    return {
      node: el("div", { className: "stack" }, [
        el("section", { className: "pass-header" }, [
          el("span", {
            className: "badge badge-rare",
            text: t("playerProgress", { current: local.passIndex + 1, total: local.deal.players.length })
          }),
          el("div", {
            className: "pass-player-name",
            text: local.passIndex === 0 ? `👑 ${currentPlayer.name}` : currentPlayer.name
          })
        ]),
        card,
        !local.hasPeekedCurrent ? el("div", { className: "muted", text: t("peekFirstHint") }) : null,
        nextBtn,
        el("button", {
          type: "button",
          className: "btn btn-ghost btn-block",
          text: t("leave"),
          onClick: onLeaveActive
        })
      ]),
      cleanup: null
    };
  }

  return renderLocalSessionView({ local, lang, onRerender, onExit, onLeaveActive, t });
}
