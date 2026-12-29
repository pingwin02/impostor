const APP_VERSION = "v1.0.0";

const PHASES = {
  LOBBY: "lobby",
  CIRCLE: "circle",
  DISCUSSION: "discussion",
  VOTING: "voting",
  DEFENSE: "defense",
  VOTE_RESULT: "vote_result",
  REVENGE: "revenge",
  GAMEOVER: "gameover"
};

const FACTIONS = {
  CIVILIAN: "civilian",
  IMPOSTOR: "impostor",
  RARE: "rare"
};

const ROLES = {
  CIVILIAN: "civilian",
  INQUISITOR: "inquisitor",
  LAWYER: "lawyer",
  INSPECTOR: "inspector",
  ANALYST: "analyst",
  IMPOSTOR: "impostor",
  PROVOKER: "provoker",
  DEMAGOGUE: "demagogue",
  INFILTRATOR: "infiltrator",
  SPY: "spy",
  PARANOID: "paranoid",
  ASSASSIN: "assassin",
  CROWN_WITNESS: "crownWitness",
  TIME_MASTER: "timeMaster",
  COPYCAT: "copycat",
  PHANTOM: "phantom"
};

const BASIC_SPECIAL_CIVILIAN_ROLES = [ROLES.INQUISITOR, ROLES.LAWYER, ROLES.INSPECTOR, ROLES.ANALYST];

const SPECIAL_IMPOSTOR_ROLES = [ROLES.PROVOKER, ROLES.DEMAGOGUE, ROLES.INFILTRATOR, ROLES.SPY];

const RARE_SPECIAL_ROLES = [
  ROLES.PARANOID,
  ROLES.ASSASSIN,
  ROLES.CROWN_WITNESS,
  ROLES.TIME_MASTER,
  ROLES.COPYCAT,
  ROLES.PHANTOM
];

const DEFAULT_SETTINGS = {
  language: "pl",
  categories: [],
  customWords: [],
  impostorCount: 1,
  discussionLimitSeconds: 180,
  votingLimitSeconds: 15,
  showVoteDetails: false,
  timeMasterTargetRound: 3,
  enabledRoles: {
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
  }
};

const TIMING = {
  HOST_MIGRATION_MS: 15000,
  ROOM_IDLE_CLEANUP_MS: 1000 * 60 * 45,
  ROOM_MAX_IDLE_MS: 1000 * 60 * 60 * 6,
  ROOM_CLEANUP_INTERVAL_MS: 1000 * 60 * 5,
  REVENGE_SECONDS: 30,
  MIN_PLAYERS: 3,
  MAX_PLAYERS: 20
};

module.exports = {
  APP_VERSION,
  PHASES,
  FACTIONS,
  ROLES,
  BASIC_SPECIAL_CIVILIAN_ROLES,
  SPECIAL_IMPOSTOR_ROLES,
  RARE_SPECIAL_ROLES,
  DEFAULT_SETTINGS,
  TIMING
};
