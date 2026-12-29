import { el, scrollToAnchor } from "../utils/dom.js";

const ROLE_GROUPS = [
  {
    key: "factionCivilian",
    faction: "civilian",
    roles: ["inquisitor", "lawyer", "inspector", "analyst"]
  },
  {
    key: "factionImpostor",
    faction: "impostor",
    roles: ["provoker", "demagogue", "infiltrator", "spy"]
  },
  {
    key: "factionRare",
    faction: "rare",
    roles: ["paranoid", "assassin", "crownWitness", "timeMaster", "copycat", "phantom"]
  }
];

const DISCUSSION_OPTIONS = [0, 60, 120, 180, 300, 420, 600];
const VOTING_OPTIONS = [10, 15, 20, 30, 45, 60];

function getSelectedCategories(settings) {
  if (!Array.isArray(settings.categories) || settings.categories.length === 0) {
    return ["all"];
  }
  return Array.from(new Set(settings.categories.filter(Boolean)));
}

function customWordsAllHaveDecoys(customWords) {
  const list = Array.isArray(customWords) ? customWords : [];
  const entries = list
    .map((raw) => String(raw || "").trim())
    .filter(Boolean)
    .map((line) => {
      const parts = line.split("|").map((p) => p.trim());
      return { word: parts[0] || "", decoy: parts[1] || "" };
    })
    .filter((entry) => Boolean(entry.word));
  return entries.length > 0 && entries.every((entry) => Boolean(entry.decoy));
}

function isParanoidLocked(settings) {
  const selected = getSelectedCategories(settings);
  if (!selected.includes("custom")) {
    return false;
  }
  if (settings.customWordsAllHaveDecoys !== undefined) {
    return !settings.customWordsAllHaveDecoys;
  }
  return !customWordsAllHaveDecoys(settings.customWords);
}

function getSingleCategoryLabel(slug, settings, packs, lang, t) {
  if (slug === "all") {
    return `🎲 ${t("allCategories")}`;
  }
  if (slug === "custom") {
    const count =
      settings.customWordsCount !== undefined ? settings.customWordsCount : (settings.customWords || []).length;
    return `✏️ ${t("customCategory")} (${count})`;
  }
  const found = packs.find((p) => p.slug === slug);
  if (!found) {
    return slug;
  }
  const name = lang === "en" ? found.nameEn : found.namePl;
  return `${found.emoji ? `${found.emoji} ` : ""}${name}`;
}

function parseDraftCustomWords(text) {
  return String(text || "")
    .split(/[\n,]+/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function buildOptionSlider({
  label,
  options,
  value,
  disabled,
  tone = "primary",
  badgeClass,
  compact = false,
  formatBadge,
  formatTick,
  onCommit
}) {
  const safeIdx = Math.max(0, options.indexOf(value));
  const badge = el("span", { className: `badge ${badgeClass || ""}`, text: formatBadge(options[safeIdx]) });

  if (options.length <= 1) {
    return el("div", { className: "slider-field slider-field-single" }, [
      el("label", { className: "field-label", text: label }),
      badge
    ]);
  }

  const ticks = options.map((opt, idx) =>
    el("span", {
      className: `slider-tick tone-${tone} ${idx === safeIdx ? "active" : ""}`,
      text: formatTick(opt)
    })
  );
  const input = el("input", {
    type: "range",
    className: `md-slider tone-${tone}`,
    min: "0",
    max: String(options.length - 1),
    step: "1",
    value: String(safeIdx),
    disabled,
    onInput: (e) => {
      const idx = Number(e.target.value) || 0;
      badge.textContent = formatBadge(options[idx]);
      ticks.forEach((tick, i) => tick.classList.toggle("active", i === idx));
    },
    onChange: (e) => {
      const idx = Number(e.target.value) || 0;
      onCommit(options[idx]);
    }
  });
  const widthStyle = compact ? "width: 100%" : `width: ${Math.min(230, Math.max(96, 48 + options.length * 26))}px`;
  return el("div", { className: `slider-field ${compact ? "slider-field-compact" : ""}` }, [
    el("div", { className: "slider-meta" }, [el("label", { className: "field-label", text: label }), badge]),
    el("div", { className: "slider-control", style: widthStyle }, [
      input,
      el("div", { className: "slider-ticks" }, ticks)
    ])
  ]);
}

function buildAccordionButton({ title, anchor, expanded, chips, onToggle }) {
  return el(
    "button",
    {
      type: "button",
      className: "accordion-sub-toggle",
      dataset: anchor ? { scrollAnchor: anchor } : null,
      "aria-expanded": String(Boolean(expanded)),
      onClick: () => {
        if (typeof onToggle === "function") {
          const nextOpen = !expanded;
          onToggle(nextOpen);
          if (nextOpen && anchor) {
            scrollToAnchor(anchor);
          }
        }
      }
    },
    [
      el("div", { className: "accordion-sub-col" }, [
        el("div", { className: "accordion-head" }, [
          el("span", { text: title }),
          el("span", { className: "accordion-chevron", text: expanded ? "▴" : "▾" })
        ]),
        chips.length > 0 ? el("div", { className: "row-wrap" }, chips) : null
      ])
    ]
  );
}

export function createSettingsPanel({
  settings,
  packs,
  playerCount,
  editable,
  showTimers = true,
  packsExpanded = false,
  rolesExpanded = false,
  onTogglePacks,
  onToggleRoles,
  onChange,
  t,
  lang
}) {
  const selectedCategories = getSelectedCategories(settings);
  const allSelected = selectedCategories.includes("all");
  const customSelected = selectedCategories.includes("custom");
  const paranoidLocked = isParanoidLocked(settings);
  const maxImpostors = Math.max(1, Math.min(5, Math.floor((playerCount - 1) / 2)));
  const impostorCount = Number(settings.impostorCount) || 1;
  const clampedImpostors = Math.min(Math.max(1, impostorCount), maxImpostors);
  const customCount =
    settings.customWordsCount !== undefined ? settings.customWordsCount : (settings.customWords || []).length;

  function applySettingsPatch(patch) {
    const nextSettings = {
      ...settings,
      ...patch,
      enabledRoles: patch.enabledRoles ? { ...patch.enabledRoles } : { ...settings.enabledRoles }
    };
    const nextCats = getSelectedCategories(nextSettings);
    const nextHasCustom = nextCats.includes("custom");
    const nextDecoysValid =
      patch.customWords !== undefined
        ? customWordsAllHaveDecoys(patch.customWords)
        : settings.customWordsAllHaveDecoys !== undefined
          ? settings.customWordsAllHaveDecoys
          : customWordsAllHaveDecoys(nextSettings.customWords);

    if (nextHasCustom && !nextDecoysValid && nextSettings.enabledRoles.paranoid) {
      patch = {
        ...patch,
        enabledRoles: { ...nextSettings.enabledRoles, paranoid: false }
      };
    }
    onChange(patch);
  }

  function toggleCategory(slug) {
    if (!editable) {
      return;
    }
    const nextSet = new Set(selectedCategories);
    if (slug === "all") {
      if (nextSet.has("all")) {
        if (nextSet.size > 1) {
          nextSet.delete("all");
        }
      } else {
        nextSet.clear();
        nextSet.add("all");
        if (customSelected) {
          nextSet.add("custom");
        }
      }
    } else if (slug === "custom") {
      if (nextSet.has("custom")) {
        nextSet.delete("custom");
      } else {
        nextSet.add("custom");
      }
      if (nextSet.size === 0) {
        nextSet.add("all");
      }
    } else {
      nextSet.delete("all");
      if (nextSet.has(slug)) {
        nextSet.delete(slug);
      } else {
        nextSet.add(slug);
      }
      if (nextSet.size === 0) {
        nextSet.add("all");
      }
    }
    applySettingsPatch({ categories: Array.from(nextSet) });
  }

  function buildPackCheckbox({ slug, label, countText, checked }) {
    const input = el("input", {
      type: "checkbox",
      checked,
      disabled: !editable,
      onChange: () => toggleCategory(slug)
    });
    return el("label", { className: `pack-checkbox ${checked ? "active" : ""} ${!editable ? "disabled" : ""}` }, [
      input,
      el("span", { className: "pack-checkbox-text" }, [
        el("span", { text: label }),
        countText ? el("span", { className: "pack-checkbox-count", text: countText }) : null
      ])
    ]);
  }

  const packSummaryChips = selectedCategories.map((slug) =>
    el("span", {
      className: "badge",
      text: getSingleCategoryLabel(slug, settings, packs, lang, t)
    })
  );

  const packsContainer = el("div", { className: "stack" }, [
    buildAccordionButton({
      title: `🗂️ ${t("wordPack")}`,
      anchor: "packs",
      expanded: packsExpanded,
      chips: packsExpanded ? [] : packSummaryChips,
      onToggle: onTogglePacks
    })
  ]);

  if (packsExpanded) {
    const totalPackWords = packs.reduce((sum, p) => sum + (Number(p.count) || 0), 0);
    const packCheckboxes = [
      buildPackCheckbox({
        slug: "all",
        label: `🎲 ${t("allCategories")}`,
        countText: `${totalPackWords}`,
        checked: allSelected
      }),
      ...packs.map((pack) => {
        const label = lang === "en" ? pack.nameEn : pack.namePl;
        const prefix = pack.emoji ? `${pack.emoji} ` : "";
        return buildPackCheckbox({
          slug: pack.slug,
          label: `${prefix}${label}`,
          countText: `${pack.count}`,
          checked: selectedCategories.includes(pack.slug)
        });
      }),
      buildPackCheckbox({
        slug: "custom",
        label: `✏️ ${t("customCategory")}`,
        countText: customCount > 0 ? `${customCount}` : null,
        checked: customSelected
      })
    ];

    packsContainer.appendChild(el("span", { className: "muted", text: t("wordPacksHint") }));
    packsContainer.appendChild(el("div", { className: "pack-grid" }, packCheckboxes));

    if (customSelected) {
      if (editable) {
        const countBadge = el("span", { className: "badge", text: `${t("customWordsCountLabel")}: ${customCount}` });
        const textarea = el("textarea", {
          className: "input",
          rows: "4",
          placeholder: t("customWordsPlaceholder"),
          onInput: (e) => {
            const cnt = parseDraftCustomWords(e.target.value).length;
            countBadge.textContent = `${t("customWordsCountLabel")}: ${cnt}`;
          },
          onBlur: (e) => {
            applySettingsPatch({ customWords: parseDraftCustomWords(e.target.value) });
          }
        });
        textarea.value = (settings.customWords || []).join("\n");
        packsContainer.appendChild(
          el("div", { className: "field" }, [
            el("div", { className: "row space-between" }, [
              el("label", { className: "field-label", text: t("customWordsLabel") }),
              countBadge
            ]),
            textarea,
            el("div", { className: "row space-between" }, [
              el("span", { className: "muted", text: t("customWordsHint") }),
              el("button", {
                type: "button",
                className: "btn btn-secondary btn-sm",
                text: t("saveCustomWords"),
                onClick: () => applySettingsPatch({ customWords: parseDraftCustomWords(textarea.value) })
              })
            ])
          ])
        );
      } else {
        packsContainer.appendChild(
          el("div", {
            className: "banner",
            text: `✏️ ${t("customCategory")} — ${t("customWordsCountLabel")}: ${customCount}`
          })
        );
      }
    }
  }

  const impostorOptions = Array.from({ length: maxImpostors }, (_, idx) => idx + 1);
  const fields = [
    packsContainer,
    buildOptionSlider({
      label: t("impostorCount"),
      options: impostorOptions,
      value: clampedImpostors,
      disabled: !editable,
      tone: "impostor",
      badgeClass: "badge-impostor",
      formatBadge: (val) => `🔴 ${val === 1 ? t("impostorOne") : t("impostorMany", { count: val })}`,
      formatTick: (val) => String(val),
      onCommit: (val) => onChange({ impostorCount: val })
    })
  ];

  if (showTimers) {
    const currentDisc = Number(settings.discussionLimitSeconds);
    const currentVote = Number(settings.votingLimitSeconds);
    fields.push(
      el("div", { className: "grid-2" }, [
        buildOptionSlider({
          label: t("discussionLimit"),
          options: DISCUSSION_OPTIONS,
          value: DISCUSSION_OPTIONS.includes(currentDisc) ? currentDisc : 180,
          disabled: !editable,
          tone: "primary",
          badgeClass: "slider-badge-primary",
          compact: true,
          formatBadge: (sec) => (sec === 0 ? `⏱️ ${t("unlimited")}` : `⏱️ ${sec / 60} ${t("minutesShort")}`),
          formatTick: (sec) => (sec === 0 ? "∞" : String(sec / 60)),
          onCommit: (sec) => onChange({ discussionLimitSeconds: sec })
        }),
        buildOptionSlider({
          label: t("votingLimit"),
          options: VOTING_OPTIONS,
          value: VOTING_OPTIONS.includes(currentVote) ? currentVote : 15,
          disabled: !editable,
          tone: "primary",
          badgeClass: "slider-badge-primary",
          compact: true,
          formatBadge: (sec) => `🗳️ ${sec} ${t("secondsShort")}`,
          formatTick: (sec) => String(sec),
          onCommit: (sec) => onChange({ votingLimitSeconds: sec })
        })
      ]),
      el(
        "label",
        {
          className: `pack-checkbox ${settings.showVoteDetails ? "active" : ""} ${!editable ? "disabled" : ""}`
        },
        [
          el("input", {
            type: "checkbox",
            checked: Boolean(settings.showVoteDetails),
            disabled: !editable,
            onChange: (e) => onChange({ showVoteDetails: e.target.checked })
          }),
          el("span", { text: t("showVoteDetailsLabel") })
        ]
      )
    );
  }

  const selectedRoleChips = [];
  for (const group of ROLE_GROUPS) {
    for (const roleKey of group.roles) {
      if (settings.enabledRoles && settings.enabledRoles[roleKey]) {
        selectedRoleChips.push(
          el("span", {
            className: `badge badge-${group.faction}`,
            text: t(`roles.${roleKey}.name`)
          })
        );
      }
    }
  }
  const roleSummaryChips =
    selectedRoleChips.length > 0
      ? selectedRoleChips
      : [el("span", { className: "badge", text: t("noSpecialRolesSelected") })];

  const rolesContainer = el("div", { className: "stack" }, [
    buildAccordionButton({
      title: `🎭 ${t("specialRoles")}`,
      anchor: "roles",
      expanded: rolesExpanded,
      chips: rolesExpanded ? [] : roleSummaryChips,
      onToggle: onToggleRoles
    })
  ]);

  if (rolesExpanded) {
    rolesContainer.appendChild(
      el("div", { className: "banner banner-note muted" }, [
        el("span", { className: "banner-note-icon", text: "ℹ️" }),
        el("span", { className: "banner-note-text", text: t("rolesDisclaimer") })
      ])
    );
    for (const group of ROLE_GROUPS) {
      const selectableRoles = group.roles.filter((roleKey) => !(roleKey === "paranoid" && paranoidLocked));
      const allGroupEnabled =
        selectableRoles.length > 0 &&
        selectableRoles.every((roleKey) => Boolean(settings.enabledRoles && settings.enabledRoles[roleKey]));
      const groupHeader = el("div", { className: "role-group-header" }, [
        el("div", { className: "role-group-title", text: t(group.key) }),
        editable
          ? el("button", {
              type: "button",
              className: "btn btn-ghost btn-xs",
              text: allGroupEnabled ? t("clearAllRoles") : t("selectAllRoles"),
              onClick: () => {
                const nextRoles = { ...settings.enabledRoles };
                for (const roleKey of selectableRoles) {
                  nextRoles[roleKey] = !allGroupEnabled;
                }
                if (paranoidLocked) {
                  nextRoles.paranoid = false;
                }
                applySettingsPatch({ enabledRoles: nextRoles });
              }
            })
          : null
      ]);
      rolesContainer.appendChild(groupHeader);
      const grid = el("div", { className: "role-grid" });
      for (const roleKey of group.roles) {
        const locked = roleKey === "paranoid" && paranoidLocked;
        const isEnabled = !locked && Boolean(settings.enabledRoles && settings.enabledRoles[roleKey]);
        const activeCls = isEnabled ? `active-${group.faction}` : "";
        const lockedCls = locked ? "role-locked" : "";
        grid.appendChild(
          el(
            "button",
            {
              type: "button",
              className: `role-toggle faction-${group.faction} ${activeCls} ${lockedCls}`,
              disabled: !editable || locked,
              onClick: () => {
                if (locked) {
                  return;
                }
                applySettingsPatch({
                  enabledRoles: {
                    ...settings.enabledRoles,
                    [roleKey]: !isEnabled
                  }
                });
              }
            },
            [
              el("span", {
                className: "role-toggle-name",
                text: `${locked ? "🔒 " : isEnabled ? "✓ " : ""}${t(`roles.${roleKey}.name`)}`
              }),
              el("span", { className: "role-toggle-desc", text: t(`roles.${roleKey}.desc`) }),
              locked ? el("span", { className: "role-locked-reason", text: t("paranoidLockedReason") }) : null
            ]
          )
        );
      }
      rolesContainer.appendChild(grid);
    }
  }

  const timeMasterField =
    settings.enabledRoles && settings.enabledRoles.timeMaster && showTimers
      ? buildOptionSlider({
          label: t("timeMasterRound"),
          options: [2, 3, 4, 5, 6],
          value: Number(settings.timeMasterTargetRound || 3),
          disabled: !editable,
          tone: "rare",
          badgeClass: "badge-rare",
          formatBadge: (r) => `⏳ ${t("round")} ${r}`,
          formatTick: (r) => String(r),
          onCommit: (r) => onChange({ timeMasterTargetRound: r })
        })
      : null;

  return el("section", { className: "card stack" }, [
    el("h3", { className: "card-title" }, [
      el("span", { text: `⚙️ ${t("settings")}` }),
      !editable ? el("span", { className: "badge", text: t("readOnlyHint") }) : null
    ]),
    ...fields,
    rolesContainer,
    timeMasterField
  ]);
}
