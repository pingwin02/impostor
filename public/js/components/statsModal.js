import { el, openModal, closeModal } from "../utils/dom.js";
import { apiUrl } from "../utils/basePath.js";

const TABS = [
  { id: "overview", labelKey: "statsTabOverview" },
  { id: "categories", labelKey: "statsTabCategories" },
  { id: "presets", labelKey: "statsTabPresets" }
];

function formatTotalTime(seconds) {
  const sec = Math.max(0, Math.round(Number(seconds) || 0));
  const days = Math.floor(sec / 86400);
  const hours = Math.floor((sec % 86400) / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  if (days > 0) {
    return `${days}d ${hours}h`;
  }
  if (hours > 0) {
    return `${hours}h ${mins}m`;
  }
  if (mins > 0) {
    return `${mins} min`;
  }
  return `${sec} s`;
}

const PRESET_EMOJIS = {
  classic: "🎭",
  courtroom: "⚖️",
  espionage: "🕵️",
  shadow: "👻",
  chaos: "🌀",
  custom: "🧩"
};

function getPresetLabel(presetId, t) {
  const safeId = Object.prototype.hasOwnProperty.call(PRESET_EMOJIS, presetId) ? presetId : "custom";
  return `${PRESET_EMOJIS[safeId]} ${t(`rolePresets.${safeId}.name`)}`;
}

function getCategoryLabel(cat, lang, t) {
  if (cat.slug === "custom") {
    return `✏️ ${t("customCategory")}`;
  }
  if (cat.slug === "all") {
    return `🎲 ${t("allCategories")}`;
  }
  const name = lang === "en" ? cat.nameEn : cat.namePl;
  return `${cat.emoji || "🎲"} ${name}`;
}

function buildBarRow(label, count, total, tone) {
  const pct = total > 0 ? Math.round((count / total) * 100) : 0;
  const fill = el("div", { className: `stats-bar-fill fill-${tone}` });
  fill.style.width = `${pct}%`;
  const badgeCls = tone === "primary" ? "badge slider-badge-primary" : `badge badge-${tone}`;
  return el("div", { className: "stats-bar-row" }, [
    el("div", { className: "row space-between" }, [
      el("span", { text: label }),
      el("span", { className: badgeCls, text: `${count} (${pct}%)` })
    ]),
    el("div", { className: "stats-bar-track" }, [fill])
  ]);
}

function buildOverviewTab(stats, t) {
  const wins = stats.winsByFaction || {};
  const totalWins = (wins.civilian || 0) + (wins.impostor || 0) + (wins.assassin || 0) + (wins.timeMaster || 0);

  const tiles = el("div", { className: "stat-grid" }, [
    el("div", { className: "stat-tile" }, [
      el("div", { className: "stat-value", text: String(stats.totalMatches) }),
      el("div", { className: "stat-label", text: t("statsTotalGames") })
    ]),
    el("div", { className: "stat-tile" }, [
      el("div", { className: "stat-value", text: formatTotalTime(stats.totalPlaySeconds) }),
      el("div", { className: "stat-label", text: t("statsTotalTime") })
    ]),
    el("div", { className: "stat-tile" }, [
      el("div", { className: "stat-value", text: String(stats.averagePlayers) }),
      el("div", { className: "stat-label", text: t("statsAvgPlayers") })
    ])
  ]);

  const modesGrid = el("div", { className: "stat-grid stats-grid-2" }, [
    el("div", { className: "stat-tile" }, [
      el("div", { className: "stat-value", text: String((stats.modes && stats.modes.online) || 0) }),
      el("div", { className: "stat-label", text: t("statsModeOnline") })
    ]),
    el("div", { className: "stat-tile" }, [
      el("div", { className: "stat-value", text: String((stats.modes && stats.modes.local) || 0) }),
      el("div", { className: "stat-label", text: t("statsModeLocal") })
    ])
  ]);

  const factionEntries = [
    { label: t("statsFactionCivilian"), count: wins.civilian || 0, tone: "civilian" },
    { label: t("statsFactionImpostor"), count: wins.impostor || 0, tone: "impostor" },
    { label: t("statsFactionAssassin"), count: wins.assassin || 0, tone: "rare" },
    { label: t("statsFactionTimeMaster"), count: wins.timeMaster || 0, tone: "rare" }
  ].filter((entry) => entry.count > 0);

  const winsSection =
    totalWins > 0
      ? el("div", { className: "stack" }, [
          el("div", { className: "role-group-title", text: t("statsWinsTitle") }),
          ...factionEntries.map((entry) => buildBarRow(entry.label, entry.count, totalWins, entry.tone))
        ])
      : null;

  return el("div", { className: "stack" }, [tiles, modesGrid, winsSection]);
}

function buildCategoriesTab(stats, lang, t) {
  const topCats = Array.isArray(stats.topCategories) ? stats.topCategories : [];
  if (topCats.length === 0) {
    return el("div", { className: "banner muted", text: t("statsEmpty") });
  }
  const total = Math.max(
    stats.totalMatches || 0,
    topCats.reduce((sum, cat) => sum + (cat.count || 0), 0)
  );
  return el("div", { className: "stack" }, [
    el("div", { className: "role-group-title", text: t("statsTopCategories") }),
    ...topCats.map((cat) => buildBarRow(getCategoryLabel(cat, lang, t), cat.count || 0, total, "primary"))
  ]);
}

function buildPresetsTab(stats, t) {
  const topPresets = Array.isArray(stats.topPresets) ? stats.topPresets : [];
  if (topPresets.length === 0) {
    return el("div", { className: "banner muted", text: t("statsEmpty") });
  }
  const total = Math.max(
    stats.totalMatches || 0,
    topPresets.reduce((sum, preset) => sum + (preset.count || 0), 0)
  );
  return el("div", { className: "stack" }, [
    el("div", { className: "role-group-title", text: t("statsTopPresets") }),
    ...topPresets.map((preset) => buildBarRow(getPresetLabel(preset.id, t), preset.count || 0, total, "primary"))
  ]);
}

export async function openGlobalStatsModal(t, lang) {
  let activeTab = "overview";
  let loadedStats = null;
  const tabsBar = el("div", { className: "tabs help-tabs hidden" });
  const contentMount = el("div", { className: "help-tab-mount" }, [
    el("div", { className: "help-tab-content" }, [el("div", { className: "muted", text: t("statsLoading") })])
  ]);

  const renderTab = () => {
    tabsBar.replaceChildren(
      ...TABS.map((tab) =>
        el("button", {
          type: "button",
          className: `tab-btn ${activeTab === tab.id ? "active" : ""}`,
          text: t(tab.labelKey),
          onClick: () => {
            if (activeTab === tab.id) {
              return;
            }
            activeTab = tab.id;
            renderTab();
          }
        })
      )
    );

    const panel =
      activeTab === "overview"
        ? buildOverviewTab(loadedStats, t)
        : activeTab === "categories"
          ? buildCategoriesTab(loadedStats, lang, t)
          : buildPresetsTab(loadedStats, t);

    contentMount.replaceChildren(el("div", { className: "help-tab-content" }, [panel]));
  };

  openModal(
    el("div", { className: "modal-stack" }, [
      el("div", { className: "row space-between" }, [
        el("h3", { className: "card-title help-modal-title", text: `📊 ${t("statsGlobalTitle")}` }),
        el("button", {
          type: "button",
          className: "btn-icon",
          "aria-label": t("close"),
          text: "×",
          onClick: closeModal
        })
      ]),
      tabsBar,
      contentMount,
      el("button", { type: "button", className: "btn btn-primary btn-block", text: t("close"), onClick: closeModal })
    ])
  );

  try {
    const res = await fetch(apiUrl("api/stats"));
    const data = await res.json();
    if (!res.ok || !data.stats) {
      contentMount.replaceChildren(
        el("div", { className: "help-tab-content" }, [el("div", { className: "banner muted", text: t("statsError") })])
      );
      return;
    }
    if (data.stats.totalMatches === 0) {
      contentMount.replaceChildren(
        el("div", { className: "help-tab-content" }, [el("div", { className: "banner muted", text: t("statsEmpty") })])
      );
      return;
    }
    loadedStats = data.stats;
    tabsBar.classList.remove("hidden");
    renderTab();
  } catch {
    contentMount.replaceChildren(
      el("div", { className: "help-tab-content" }, [el("div", { className: "banner muted", text: t("statsError") })])
    );
  }
}
