const {
  FACTIONS,
  ROLES,
  BASIC_SPECIAL_CIVILIAN_ROLES,
  SPECIAL_IMPOSTOR_ROLES,
  RARE_SPECIAL_ROLES,
  ROLE_PRESET_DEFINITIONS,
  DEFAULT_SETTINGS
} = require("../config/constants");

const ROLE_META = {
  [ROLES.CIVILIAN]: { faction: FACTIONS.CIVILIAN, knowsWord: true, activeAbility: null },
  [ROLES.INQUISITOR]: { faction: FACTIONS.CIVILIAN, knowsWord: true, activeAbility: "inquisition" },
  [ROLES.LAWYER]: { faction: FACTIONS.CIVILIAN, knowsWord: true, activeAbility: "objection" },
  [ROLES.INSPECTOR]: { faction: FACTIONS.CIVILIAN, knowsWord: true, activeAbility: null },
  [ROLES.ANALYST]: { faction: FACTIONS.CIVILIAN, knowsWord: true, activeAbility: null },
  [ROLES.IMPOSTOR]: { faction: FACTIONS.IMPOSTOR, knowsWord: false, activeAbility: null },
  [ROLES.PROVOKER]: { faction: FACTIONS.IMPOSTOR, knowsWord: false, activeAbility: "inquisition" },
  [ROLES.DEMAGOGUE]: { faction: FACTIONS.IMPOSTOR, knowsWord: false, activeAbility: "objection" },
  [ROLES.INFILTRATOR]: { faction: FACTIONS.IMPOSTOR, knowsWord: false, activeAbility: null },
  [ROLES.SPY]: { faction: FACTIONS.IMPOSTOR, knowsWord: false, activeAbility: null },
  [ROLES.PARANOID]: { faction: FACTIONS.RARE, knowsWord: "decoy", activeAbility: null },
  [ROLES.ASSASSIN]: { faction: FACTIONS.RARE, knowsWord: true, activeAbility: null },
  [ROLES.CROWN_WITNESS]: { faction: FACTIONS.RARE, knowsWord: true, activeAbility: null },
  [ROLES.TIME_MASTER]: { faction: FACTIONS.RARE, knowsWord: true, activeAbility: null },
  [ROLES.COPYCAT]: { faction: FACTIONS.RARE, knowsWord: true, activeAbility: null },
  [ROLES.PHANTOM]: { faction: FACTIONS.RARE, knowsWord: false, activeAbility: null }
};

function shuffle(list, rng = Math.random) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function pickOne(list, rng = Math.random) {
  if (!list.length) {
    return null;
  }
  return list[Math.floor(rng() * list.length)];
}

function getRoleMeta(role) {
  return ROLE_META[role] || ROLE_META[ROLES.CIVILIAN];
}

function getMaxImpostors(playerCount) {
  return Math.max(1, Math.min(5, Math.floor((playerCount - 1) / 2)));
}

function fillFactionSlots(slotCount, baseRole, baseEnabled, enabledSpecials, rng) {
  const result = [];
  if (!baseEnabled && enabledSpecials.length > 0) {
    for (let i = 0; i < slotCount; i += 1) {
      result.push(pickOne(enabledSpecials, rng));
    }
    return result;
  }
  const shuffledSpecials = shuffle(enabledSpecials, rng);
  for (let i = 0; i < slotCount; i += 1) {
    result.push(shuffledSpecials[i] || baseRole);
  }
  return result;
}

function assignRoles(players, settings, wordEntry, rng = Math.random) {
  const total = players.length;
  const maxImpostors = getMaxImpostors(total);
  const impostorCount = Math.min(Math.max(1, Number(settings.impostorCount) || 1), maxImpostors);
  const enabled = settings.enabledRoles || {};

  const shuffledPlayers = shuffle(players, rng);
  const assignments = new Map();

  const enabledSpecialImpostors = SPECIAL_IMPOSTOR_ROLES.filter((role) => Boolean(enabled[role]));
  const impostorRoles = fillFactionSlots(
    impostorCount,
    ROLES.IMPOSTOR,
    enabled.impostor !== false,
    enabledSpecialImpostors,
    rng
  );

  const nonImpostorCount = total - impostorCount;
  const enabledRare = RARE_SPECIAL_ROLES.filter((role) => Boolean(enabled[role]));
  const rareRoles = [];
  if (enabledRare.length > 0 && nonImpostorCount >= 2) {
    rareRoles.push(pickOne(enabledRare, rng));
  }

  const civilianSlots = nonImpostorCount - rareRoles.length;
  const enabledSpecialCivilians = BASIC_SPECIAL_CIVILIAN_ROLES.filter((role) => Boolean(enabled[role]));
  const civilianRoles = fillFactionSlots(
    civilianSlots,
    ROLES.CIVILIAN,
    enabled.civilian !== false,
    enabledSpecialCivilians,
    rng
  );

  const allRoles = shuffle([...impostorRoles, ...rareRoles, ...civilianRoles], rng);
  shuffledPlayers.forEach((player, idx) => {
    const role = allRoles[idx];
    const meta = getRoleMeta(role);
    assignments.set(player.id, {
      role,
      apparentRole: role === ROLES.PARANOID ? ROLES.CIVILIAN : role,
      faction: meta.faction,
      abilityUsed: false,
      immunityUsed: false,
      roleData: {}
    });
  });

  const factionCounts = { civilian: 0, impostor: 0, rare: 0 };
  for (const info of assignments.values()) {
    factionCounts[info.faction] += 1;
  }

  const impostorList = players
    .filter((p) => assignments.get(p.id).faction === FACTIONS.IMPOSTOR)
    .map((p) => ({ id: p.id, name: p.name }));

  const basicSpecialCivilians = players
    .filter((p) => BASIC_SPECIAL_CIVILIAN_ROLES.includes(assignments.get(p.id).role))
    .map((p) => ({ id: p.id, name: p.name }));

  const cleanCivilians = players
    .filter((p) => assignments.get(p.id).faction === FACTIONS.CIVILIAN)
    .map((p) => ({ id: p.id, name: p.name }));

  const targetRound = Math.max(2, Number(settings.timeMasterTargetRound) || 3);

  for (const player of players) {
    const info = assignments.get(player.id);
    const others = players.filter((p) => p.id !== player.id);

    if (info.role === ROLES.INSPECTOR) {
      const cleanOthers = cleanCivilians.filter((c) => c.id !== player.id);
      info.roleData.cleanPlayer = pickOne(cleanOthers, rng);
    } else if (info.role === ROLES.ANALYST) {
      info.roleData.factionCounts = { ...factionCounts };
    } else if (info.role === ROLES.INFILTRATOR) {
      info.roleData.category = {
        slug: wordEntry.categorySlug,
        namePl: wordEntry.categoryNamePl,
        nameEn: wordEntry.categoryNameEn
      };
    } else if (info.role === ROLES.SPY) {
      info.roleData.specialCivilian = pickOne(basicSpecialCivilians, rng);
    } else if (info.role === ROLES.ASSASSIN) {
      const target = pickOne(others, rng);
      info.roleData.target = target ? { id: target.id, name: target.name } : null;
    } else if (info.role === ROLES.CROWN_WITNESS) {
      info.roleData.impostors = impostorList;
    } else if (info.role === ROLES.TIME_MASTER) {
      info.roleData.targetRound = targetRound;
    } else if (info.role === ROLES.COPYCAT) {
      const idol = pickOne(others, rng);
      info.roleData.idol = idol ? { id: idol.id, name: idol.name } : null;
    }
  }

  return assignments;
}

function getSecretCardView(assignment, wordEntry) {
  const meta = getRoleMeta(assignment.role);
  let visibleWord = null;
  if (meta.knowsWord === true) {
    visibleWord = wordEntry.word;
  } else if (meta.knowsWord === "decoy") {
    visibleWord = wordEntry.decoy;
  }

  return {
    role: assignment.apparentRole,
    faction: assignment.role === ROLES.PARANOID ? FACTIONS.CIVILIAN : assignment.faction,
    word: visibleWord,
    activeAbility: meta.activeAbility,
    abilityUsed: assignment.abilityUsed,
    immunityUsed: assignment.immunityUsed,
    roleData: assignment.roleData
  };
}

function detectRolePreset(enabledRoles) {
  const safe = enabledRoles && typeof enabledRoles === "object" ? enabledRoles : {};
  const allKeys = Object.keys(DEFAULT_SETTINGS.enabledRoles);
  for (const preset of ROLE_PRESET_DEFINITIONS) {
    const expected = new Set(preset.enabled);
    const matches = allKeys.every((key) => {
      const actual = key === ROLES.CIVILIAN || key === ROLES.IMPOSTOR ? safe[key] !== false : Boolean(safe[key]);
      return actual === expected.has(key);
    });
    if (matches) {
      return preset.id;
    }
  }
  return "custom";
}

module.exports = {
  ROLE_META,
  shuffle,
  pickOne,
  getRoleMeta,
  getMaxImpostors,
  detectRolePreset,
  assignRoles,
  getSecretCardView
};
