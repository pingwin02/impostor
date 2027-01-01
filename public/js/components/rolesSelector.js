import { el } from "../utils/dom.js";

const RARE_ROLE_WIN_DOTS = {
  paranoid: "🟢",
  assassin: "🟣",
  crownWitness: "🟢",
  timeMaster: "🟣",
  copycat: "🟢🔴🟣",
  phantom: "🟣"
};

export function getRareRoleWinDot(roleKey) {
  return RARE_ROLE_WIN_DOTS[roleKey] || "";
}

const ROLE_GROUPS = [
  {
    key: "factionCivilian",
    faction: "civilian",
    baseRole: "civilian",
    baseLockKey: "baseCivilianLockedReason",
    roles: ["inquisitor", "lawyer", "inspector", "analyst"]
  },
  {
    key: "factionImpostor",
    faction: "impostor",
    baseRole: "impostor",
    baseLockKey: "baseImpostorLockedReason",
    roles: ["provoker", "demagogue", "infiltrator", "spy"]
  },
  {
    key: "factionRare",
    faction: "rare",
    baseRole: null,
    baseLockKey: null,
    roles: ["paranoid", "assassin", "crownWitness", "timeMaster", "copycat", "phantom"]
  }
];

const ALL_ROLE_KEYS = [
  "civilian",
  "inquisitor",
  "lawyer",
  "inspector",
  "analyst",
  "impostor",
  "provoker",
  "demagogue",
  "infiltrator",
  "spy",
  "paranoid",
  "assassin",
  "crownWitness",
  "timeMaster",
  "copycat",
  "phantom"
];

const ROLE_PRESETS = [
  {
    id: "classic",
    emoji: "🎭",
    wide: true,
    enabled: ["civilian", "impostor"]
  },
  {
    id: "courtroom",
    emoji: "⚖️",
    enabled: ["civilian", "inquisitor", "lawyer", "impostor", "provoker", "demagogue"]
  },
  {
    id: "espionage",
    emoji: "🕵️",
    enabled: ["civilian", "inspector", "analyst", "impostor", "infiltrator", "spy"]
  },
  {
    id: "shadow",
    emoji: "👻",
    enabled: ["civilian", "inspector", "impostor", "infiltrator", "paranoid", "assassin", "crownWitness", "phantom"]
  },
  {
    id: "chaos",
    emoji: "🌀",
    enabled: [
      "inquisitor",
      "lawyer",
      "inspector",
      "analyst",
      "provoker",
      "demagogue",
      "infiltrator",
      "spy",
      "paranoid",
      "assassin",
      "crownWitness",
      "timeMaster",
      "copycat",
      "phantom"
    ]
  }
];

function buildPresetRoles(preset, paranoidLocked) {
  const activeSet = new Set(preset.enabled);
  const result = {};
  for (const key of ALL_ROLE_KEYS) {
    result[key] = activeSet.has(key);
  }
  return normalizeEnabledRoles(result, paranoidLocked);
}

function matchesPreset(enabledRoles, preset, paranoidLocked) {
  const expected = buildPresetRoles(preset, paranoidLocked);
  return ALL_ROLE_KEYS.every((key) => {
    const actual = key === "civilian" || key === "impostor" ? enabledRoles[key] !== false : Boolean(enabledRoles[key]);
    return actual === expected[key];
  });
}

function isBaseEnabled(enabledRoles, baseRole) {
  if (!baseRole) {
    return false;
  }
  return enabledRoles[baseRole] !== false;
}

function normalizeEnabledRoles(nextRoles, paranoidLocked) {
  const normalized = { ...nextRoles };
  if (paranoidLocked) {
    normalized.paranoid = false;
  }
  for (const group of ROLE_GROUPS) {
    if (!group.baseRole) {
      continue;
    }
    const hasSpecial = group.roles.some((roleKey) => Boolean(normalized[roleKey]));
    if (!hasSpecial) {
      normalized[group.baseRole] = true;
    } else if (normalized[group.baseRole] === undefined) {
      normalized[group.baseRole] = true;
    }
  }
  return normalized;
}

export function buildRolesSection({
  settings,
  editable,
  paranoidLocked,
  rolesExpanded,
  onToggleRoles,
  applySettingsPatch,
  buildAccordionButton,
  t
}) {
  const enabledRoles = settings.enabledRoles || {};
  const selectedRoleChips = [];
  for (const group of ROLE_GROUPS) {
    if (group.baseRole && isBaseEnabled(enabledRoles, group.baseRole)) {
      selectedRoleChips.push(
        el("span", {
          className: `badge badge-${group.faction}`,
          text: t(`roles.${group.baseRole}.name`)
        })
      );
    }
    for (const roleKey of group.roles) {
      if (enabledRoles[roleKey]) {
        selectedRoleChips.push(
          el("span", {
            className: `badge badge-${group.faction}`,
            text: t(`roles.${roleKey}.name`)
          })
        );
      }
    }
  }

  const matchedPreset = ROLE_PRESETS.find((preset) => matchesPreset(enabledRoles, preset, paranoidLocked));
  const presetLabel = matchedPreset
    ? `${matchedPreset.emoji} ${t(`rolePresets.${matchedPreset.id}.name`)}`
    : `🧩 ${t("rolePresets.custom.name")}`;
  const summaryChips = [
    el("span", { className: "badge slider-badge-primary", text: presetLabel }),
    ...selectedRoleChips
  ];

  const rolesContainer = el("div", { className: "stack" }, [
    buildAccordionButton({
      title: `🎭 ${t("specialRoles")}`,
      anchor: "roles",
      expanded: rolesExpanded,
      chips: rolesExpanded ? [] : summaryChips,
      onToggle: onToggleRoles
    })
  ]);

  if (!rolesExpanded) {
    return rolesContainer;
  }

  rolesContainer.appendChild(el("div", { className: "role-group-title", text: t("rolePresetsTitle") }));
  const presetGrid = el("div", { className: "role-grid" });
  for (const preset of ROLE_PRESETS) {
    const isActive = matchesPreset(enabledRoles, preset, paranoidLocked);
    presetGrid.appendChild(
      el(
        "button",
        {
          type: "button",
          className: `role-toggle preset-toggle ${preset.wide ? "role-toggle-wide" : ""} ${isActive ? "active" : ""}`,
          disabled: !editable,
          onClick: () => applySettingsPatch({ enabledRoles: buildPresetRoles(preset, paranoidLocked) })
        },
        [
          el("span", {
            className: "role-toggle-name",
            text: `${preset.emoji} ${t(`rolePresets.${preset.id}.name`)}`
          }),
          el("span", { className: "role-toggle-desc", text: t(`rolePresets.${preset.id}.desc`) })
        ]
      )
    );
  }
  rolesContainer.appendChild(presetGrid);

  for (const group of ROLE_GROUPS) {
    const selectableRoles = group.roles.filter((roleKey) => !(roleKey === "paranoid" && paranoidLocked));
    const allGroupEnabled =
      selectableRoles.length > 0 && selectableRoles.every((roleKey) => Boolean(enabledRoles[roleKey]));

    const groupHeader = el("div", { className: "role-group-header" }, [
      el("div", { className: "role-group-title", text: t(group.key) }),
      editable
        ? el("button", {
            type: "button",
            className: "btn btn-ghost btn-xs",
            text: allGroupEnabled ? t("clearAllRoles") : t("selectAllRoles"),
            onClick: () => {
              const nextRoles = { ...enabledRoles };
              for (const roleKey of selectableRoles) {
                nextRoles[roleKey] = !allGroupEnabled;
              }
              applySettingsPatch({ enabledRoles: normalizeEnabledRoles(nextRoles, paranoidLocked) });
            }
          })
        : null
    ]);
    rolesContainer.appendChild(groupHeader);

    const grid = el("div", { className: "role-grid" });

    if (group.baseRole) {
      const hasOtherSpecial = group.roles.some((roleKey) => Boolean(enabledRoles[roleKey]));
      const baseEnabled = !hasOtherSpecial || isBaseEnabled(enabledRoles, group.baseRole);
      const baseLocked = !hasOtherSpecial;
      grid.appendChild(
        el(
          "button",
          {
            type: "button",
            className:
              `role-toggle role-toggle-wide faction-${group.faction} ` +
              `${baseEnabled ? `active-${group.faction}` : ""} ${baseLocked ? "role-locked" : ""}`,
            disabled: !editable || baseLocked,
            onClick: () => {
              if (baseLocked) {
                return;
              }
              const nextRoles = { ...enabledRoles, [group.baseRole]: !baseEnabled };
              applySettingsPatch({ enabledRoles: normalizeEnabledRoles(nextRoles, paranoidLocked) });
            }
          },
          [
            el("span", {
              className: "role-toggle-name",
              text: `${baseEnabled ? "✓ " : ""}${t(`roles.${group.baseRole}.name`)}`
            }),
            el("span", { className: "role-toggle-desc", text: t(`helpRoleMeta.${group.baseRole}`) }),
            baseLocked ? el("span", { className: "role-locked-reason", text: t(group.baseLockKey) }) : null
          ]
        )
      );
    }

    for (const roleKey of group.roles) {
      const locked = roleKey === "paranoid" && paranoidLocked;
      const isEnabled = !locked && Boolean(enabledRoles[roleKey]);
      const activeCls = isEnabled ? `active-${group.faction}` : "";
      const lockedCls = locked ? "role-locked" : "";
      const winDot = group.faction === "rare" ? getRareRoleWinDot(roleKey) : "";
      const prefix = locked ? "🔒 " : isEnabled ? "✓ " : "";
      const suffix = winDot ? ` ${winDot}` : "";
      const roleName = `${prefix}${t(`roles.${roleKey}.name`)}${suffix}`;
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
              const nextRoles = { ...enabledRoles, [roleKey]: !isEnabled };
              applySettingsPatch({ enabledRoles: normalizeEnabledRoles(nextRoles, paranoidLocked) });
            }
          },
          [
            el("span", {
              className: "role-toggle-name",
              text: roleName
            }),
            el("span", { className: "role-toggle-desc", text: t(`helpRoleMeta.${roleKey}`) }),
            locked ? el("span", { className: "role-locked-reason", text: t("paranoidLockedReason") }) : null
          ]
        )
      );
    }

    rolesContainer.appendChild(grid);
  }

  return rolesContainer;
}
