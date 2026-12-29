import { el, openModal, closeModal } from "../utils/dom.js";
import { apiUrl } from "../utils/basePath.js";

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

function buildFactionRow(label, count, totalWins, tone) {
  const pct = totalWins > 0 ? Math.round((count / totalWins) * 100) : 0;
  const fill = el("div", { className: `stats-bar-fill fill-${tone}` });
  fill.style.width = `${pct}%`;
  return el("div", { className: "stats-bar-row" }, [
    el("div", { className: "row space-between" }, [
      el("span", { text: label }),
      el("span", { className: `badge badge-${tone}`, text: `${count} (${pct}%)` })
    ]),
    el("div", { className: "stats-bar-track" }, [fill])
  ]);
}

function buildStatsContent(stats, t, lang) {
  if (!stats || stats.totalMatches === 0) {
    return el("div", { className: "banner muted", text: t("statsEmpty") });
  }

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

  const winsSection = el("div", { className: "stack" }, [
    el("div", { className: "role-group-title", text: t("statsWinsTitle") }),
    ...factionEntries.map((entry) => buildFactionRow(entry.label, entry.count, totalWins, entry.tone))
  ]);

  const topCats = Array.isArray(stats.topCategories) ? stats.topCategories : [];
  const catsSection = topCats.length
    ? el("div", { className: "stack" }, [
        el("div", { className: "role-group-title", text: t("statsTopCategories") }),
        ...topCats.map((cat) =>
          el("div", { className: "note-item" }, [
            el("span", { text: getCategoryLabel(cat, lang, t) }),
            el("span", { className: "badge", text: String(cat.count) })
          ])
        )
      ])
    : null;

  const topPresets = Array.isArray(stats.topPresets) ? stats.topPresets : [];
  const presetsSection = topPresets.length
    ? el("div", { className: "stack" }, [
        el("div", { className: "role-group-title", text: t("statsTopPresets") }),
        ...topPresets.map((preset) =>
          el("div", { className: "note-item" }, [
            el("span", { text: getPresetLabel(preset.id, t) }),
            el("span", { className: "badge", text: String(preset.count) })
          ])
        )
      ])
    : null;

  return el("div", { className: "stack" }, [
    tiles,
    modesGrid,
    totalWins > 0 ? winsSection : null,
    catsSection,
    presetsSection
  ]);
}

export async function openGlobalStatsModal(t, lang) {
  const body = el("div", { className: "stack" }, [el("div", { className: "muted", text: t("statsLoading") })]);
  openModal(
    el("div", { className: "stack" }, [
      el("h3", { className: "card-title", text: `📊 ${t("statsGlobalTitle")}` }),
      body,
      el("button", { type: "button", className: "btn btn-primary btn-block", text: t("close"), onClick: closeModal })
    ])
  );

  try {
    const res = await fetch(apiUrl("api/stats"));
    const data = await res.json();
    if (!res.ok || !data.stats) {
      body.replaceChildren(el("div", { className: "banner muted", text: t("statsError") }));
      return;
    }
    body.replaceChildren(buildStatsContent(data.stats, t, lang));
  } catch {
    body.replaceChildren(el("div", { className: "banner muted", text: t("statsError") }));
  }
}
