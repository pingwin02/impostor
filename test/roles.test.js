const test = require("node:test");
const assert = require("node:assert/strict");
const { DEFAULT_SETTINGS, ROLES, FACTIONS, RARE_SPECIAL_ROLES } = require("../src/config/constants");
const { assignRoles, getMaxImpostors, getSecretCardView } = require("../src/game/roles");

function createMockPlayers(count) {
  return Array.from({ length: count }, (_, idx) => ({
    id: `p-${idx + 1}`,
    name: `Player${idx + 1}`
  }));
}

const SAMPLE_WORD = {
  word: "Pizza",
  decoy: "Lazania",
  categorySlug: "food",
  categoryNamePl: "Jedzenie",
  categoryNameEn: "Food"
};

test("assigns only Civilian and Impostor by default", () => {
  const players = createMockPlayers(6);
  const assignments = assignRoles(players, { ...DEFAULT_SETTINGS, impostorCount: 2 }, SAMPLE_WORD);
  const roles = Array.from(assignments.values()).map((a) => a.role);

  assert.equal(roles.filter((r) => r === ROLES.IMPOSTOR).length, 2);
  assert.equal(roles.filter((r) => r === ROLES.CIVILIAN).length, 4);
});

test("enforces max 1 Rare Special per game even when all are enabled", () => {
  const players = createMockPlayers(8);
  const enabledRoles = { ...DEFAULT_SETTINGS.enabledRoles };
  for (const rare of RARE_SPECIAL_ROLES) {
    enabledRoles[rare] = true;
  }
  const assignments = assignRoles(players, { ...DEFAULT_SETTINGS, impostorCount: 2, enabledRoles }, SAMPLE_WORD);
  const rareAssigned = Array.from(assignments.values()).filter((a) => a.faction === FACTIONS.RARE);

  assert.equal(rareAssigned.length, 1);
});

test("Paranoid appears as Civilian and receives decoy word", () => {
  const players = createMockPlayers(5);
  const settings = {
    ...DEFAULT_SETTINGS,
    impostorCount: 1,
    enabledRoles: { ...DEFAULT_SETTINGS.enabledRoles, paranoid: true }
  };
  const assignments = assignRoles(players, settings, SAMPLE_WORD);
  const paranoid = Array.from(assignments.values()).find((a) => a.role === ROLES.PARANOID);

  assert.ok(paranoid);
  const card = getSecretCardView(paranoid, SAMPLE_WORD);
  assert.equal(card.role, ROLES.CIVILIAN);
  assert.equal(card.faction, FACTIONS.CIVILIAN);
  assert.equal(card.word, SAMPLE_WORD.decoy);
});

test("Infiltrator, Inspector, Analyst, and Spy receive accurate role intel", () => {
  const players = createMockPlayers(6);
  const settings = {
    ...DEFAULT_SETTINGS,
    impostorCount: 2,
    enabledRoles: {
      ...DEFAULT_SETTINGS.enabledRoles,
      infiltrator: true,
      spy: true,
      inspector: true,
      analyst: true
    }
  };
  const assignments = assignRoles(players, settings, SAMPLE_WORD);

  const infiltrator = Array.from(assignments.values()).find((a) => a.role === ROLES.INFILTRATOR);
  assert.ok(infiltrator);
  assert.equal(infiltrator.roleData.category.slug, "food");
  assert.equal(getSecretCardView(infiltrator, SAMPLE_WORD).word, null);

  const inspectorEntry = Array.from(assignments.entries()).find(([, a]) => a.role === ROLES.INSPECTOR);
  assert.ok(inspectorEntry);
  const cleanId = inspectorEntry[1].roleData.cleanPlayer.id;
  assert.notEqual(cleanId, inspectorEntry[0]);
  assert.equal(assignments.get(cleanId).faction, FACTIONS.CIVILIAN);

  const analyst = Array.from(assignments.values()).find((a) => a.role === ROLES.ANALYST);
  assert.deepEqual(analyst.roleData.factionCounts, { civilian: 4, impostor: 2, rare: 0 });

  const spy = Array.from(assignments.values()).find((a) => a.role === ROLES.SPY);
  assert.ok(spy.roleData.specialCivilian);
  const targetRole = assignments.get(spy.roleData.specialCivilian.id).role;
  assert.ok([ROLES.INQUISITOR, ROLES.LAWYER, ROLES.INSPECTOR, ROLES.ANALYST].includes(targetRole));
});

test("keeps special roles unique when base role is enabled", () => {
  const players = createMockPlayers(10);
  const settings = {
    ...DEFAULT_SETTINGS,
    impostorCount: 3,
    enabledRoles: {
      ...DEFAULT_SETTINGS.enabledRoles,
      lawyer: true,
      provoker: true
    }
  };
  const assignments = assignRoles(players, settings, SAMPLE_WORD);
  const roles = Array.from(assignments.values()).map((a) => a.role);

  assert.equal(roles.filter((r) => r === ROLES.LAWYER).length, 1);
  assert.equal(roles.filter((r) => r === ROLES.PROVOKER).length, 1);
  assert.equal(roles.filter((r) => r === ROLES.IMPOSTOR).length, 2);
  assert.equal(roles.filter((r) => r === ROLES.CIVILIAN).length, 6);
});

test("allows repeating special roles when base role is disabled", () => {
  const players = createMockPlayers(6);
  const settings = {
    ...DEFAULT_SETTINGS,
    impostorCount: 2,
    enabledRoles: {
      ...DEFAULT_SETTINGS.enabledRoles,
      civilian: false,
      impostor: false,
      lawyer: true,
      infiltrator: true
    }
  };
  const assignments = assignRoles(players, settings, SAMPLE_WORD);
  const roles = Array.from(assignments.values()).map((a) => a.role);

  assert.equal(roles.filter((r) => r === ROLES.LAWYER).length, 4);
  assert.equal(roles.filter((r) => r === ROLES.INFILTRATOR).length, 2);
  assert.equal(roles.filter((r) => r === ROLES.CIVILIAN).length, 0);
  assert.equal(roles.filter((r) => r === ROLES.IMPOSTOR).length, 0);
});

test("caps impostor count strictly below non-impostors", () => {
  assert.equal(getMaxImpostors(3), 1);
  assert.equal(getMaxImpostors(4), 1);
  assert.equal(getMaxImpostors(5), 2);
  assert.equal(getMaxImpostors(6), 2);
  assert.equal(getMaxImpostors(7), 3);
  assert.equal(getMaxImpostors(12), 5);
  assert.equal(getMaxImpostors(15), 7);
  assert.equal(getMaxImpostors(20), 9);

  const threePlayers = createMockPlayers(3);
  const assignments = assignRoles(threePlayers, { ...DEFAULT_SETTINGS, impostorCount: 2 }, SAMPLE_WORD);
  const roles = Array.from(assignments.values()).map((a) => a.role);
  assert.equal(roles.filter((r) => r === ROLES.IMPOSTOR).length, 1);
  assert.equal(roles.filter((r) => r === ROLES.CIVILIAN).length, 2);
});
