import { el, showToast } from "../utils/dom.js";
import { buildInviteUrl } from "../utils/basePath.js";
import { createSettingsPanel } from "../components/settingsPanel.js";

function createLinkIcon() {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", "16");
  svg.setAttribute("height", "16");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2.25");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  for (const d of [
    "M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71",
    "M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"
  ]) {
    const path = document.createElementNS(ns, "path");
    path.setAttribute("d", d);
    svg.appendChild(path);
  }
  return svg;
}

export function renderLobbyView({
  state,
  packs,
  lang,
  packsExpanded,
  rolesExpanded,
  onTogglePacks,
  onToggleRoles,
  onUpdateSettings,
  onStartGame,
  onKick,
  onTransferHost,
  onLeave,
  t
}) {
  const isHost = Boolean(state.me && state.me.isHost);
  const canStartPlayers = state.players.length >= 3;
  const selectedCats = Array.isArray(state.settings.categories) ? state.settings.categories : [];
  const customOnlyEmpty =
    selectedCats.length === 1 && selectedCats[0] === "custom" && (Number(state.settings.customWordsCount) || 0) === 0;
  const canStart = canStartPlayers && !customOnlyEmpty;

  const copyInvite = async () => {
    const url = buildInviteUrl(state.code, lang);
    try {
      await navigator.clipboard.writeText(url);
      showToast(t("linkCopied"), "success");
    } catch {
      const temp = document.createElement("textarea");
      temp.value = url;
      document.body.appendChild(temp);
      temp.select();
      document.execCommand("copy");
      temp.remove();
      showToast(t("linkCopied"), "success");
    }
  };

  const codeCard = el("section", { className: "card stack" }, [
    el("div", { className: "room-code-box" }, [
      el("div", { className: "stack" }, [
        el("span", { className: "field-label", text: t("roomCode") }),
        el("span", { className: "room-code-digits", text: state.code })
      ]),
      el(
        "button",
        {
          type: "button",
          className: "btn btn-primary btn-sm",
          onClick: copyInvite
        },
        [createLinkIcon(), el("span", { text: t("copyLink") })]
      )
    ]),
    state.hostDisconnected ? el("div", { className: "banner banner-warning", text: t("hostDisconnectedBanner") }) : null
  ]);

  const playerItems = state.players.map((p) => {
    const isMe = state.me && state.me.id === p.id;
    return el("div", { className: "player-item" }, [
      el("div", { className: "row" }, [
        el("span", { className: `status-dot ${p.connected ? "" : "offline"}` }),
        el("strong", { text: p.name }),
        p.isHost ? el("span", { className: "badge badge-rare", text: `👑 ${t("hostBadge")}` }) : null,
        isMe ? el("span", { className: "badge badge-civilian", text: t("youBadge") }) : null,
        !p.connected ? el("span", { className: "badge badge-warning", text: t("offlineBadge") }) : null
      ]),
      isHost && !p.isHost
        ? el("div", { className: "row" }, [
            el("button", {
              type: "button",
              className: "btn btn-ghost btn-sm",
              title: t("giveHost"),
              "aria-label": `${t("giveHost")} ${p.name}`,
              text: "👑",
              onClick: () => onTransferHost(p.id)
            }),
            el("button", {
              type: "button",
              className: "btn btn-ghost btn-sm",
              text: t("kick"),
              onClick: () => onKick(p.id)
            })
          ])
        : null
    ]);
  });

  const playersCard = el("section", { className: "card stack" }, [
    el("h3", { className: "card-title" }, [
      el("span", { text: `👥 ${t("players")} (${state.players.length})` }),
      !canStart ? el("span", { className: "badge badge-warning", text: t("needMorePlayers") }) : null
    ]),
    el("div", { className: "player-list" }, playerItems)
  ]);

  const settingsCard = createSettingsPanel({
    settings: state.settings,
    packs,
    playerCount: state.players.length,
    editable: isHost,
    showTimers: true,
    packsExpanded,
    rolesExpanded,
    onTogglePacks,
    onToggleRoles,
    onChange: onUpdateSettings,
    t,
    lang
  });

  const footerActions = el("div", { className: "stack" }, [
    isHost
      ? el("button", {
          type: "button",
          className: `btn btn-success btn-block ${canStart ? "" : "btn-inactive"}`,
          "aria-disabled": String(!canStart),
          text: `🚀 ${t("startGame")}`,
          onClick: () => {
            if (!canStartPlayers) {
              const missing = 3 - state.players.length;
              showToast(t("errors.not_enough_players_missing", { missing }), "error");
              return;
            }
            if (customOnlyEmpty) {
              showToast(t("errors.custom_words_empty"), "error");
              if (typeof onTogglePacks === "function") {
                onTogglePacks(true);
              }
              return;
            }
            onStartGame();
          }
        })
      : el("div", { className: "banner", text: t("waitingForHost") }),
    el("button", {
      type: "button",
      className: "btn btn-ghost btn-block",
      text: t("leave"),
      onClick: onLeave
    })
  ]);

  return el("div", { className: "stack" }, [codeCard, playersCard, settingsCard, footerActions]);
}
