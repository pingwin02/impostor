export const EN_TRANSLATIONS = {
  appTitle: "IMPOSTOR",
  heroSubtitle: "Party deduction game • give one-word clues and expose who doesn't know the word",
  nicknameLabel: "Your nickname",
  nicknamePlaceholder: "Enter name...",
  hostGame: "Host Game",
  joinGame: "Join Game",
  passAndPlay: "Pass & Play (One Device)",
  roomCodeLabel: "Room Code (6 digits)",
  roomCodePlaceholder: "e.g. 482910",
  joinBtn: "Join Lobby",
  back: "Back",
  leave: "Leave",
  leaveConfirmTitle: "Leave game?",
  leaveConfirmDesc: "Are you sure you want to leave the current game?",
  playerJoinedNotice: "{name} joined the lobby.",
  playerLeftNotice: "{name} left the game.",
  soundOn: "Sounds on",
  soundOff: "Sounds off",
  copyLink: "Copy link",
  linkCopied: "Lobby invite link copied!",
  roomCode: "Room Code",
  players: "Players",
  hostBadge: "Host",
  youBadge: "You",
  offlineBadge: "Offline",
  kick: "Kick",
  giveHost: "Make host",
  settings: "Game Settings",
  readOnlyHint: "Read-only (configured by Host)",
  wordPack: "Word Pack",
  wordPacksHint: "You can check one or multiple packs at once.",
  impostorOne: "1 Impostor",
  impostorMany: "{count} Impostors",
  summaryTimers: "Discussion: {disc} • Voting: {vote}",
  summarySpecialRoles: "Special roles: {count}",
  allCategories: "All (Random)",
  customCategory: "Custom Words",
  customWordsLabel: "Custom words (one per line or comma-separated)",
  customWordsPlaceholder: "Pizza | Lasagna\nKeys | Lock\nBicycle | Scooter",
  customWordsHint: "One word per line or comma-separated (ideally single words). For Paranoid, add a decoy after |.",
  customWordsCountLabel: "Custom words",
  gameLanguage: "Word Language",
  impostorCount: "Impostors",
  discussionLimit: "Discussion Limit",
  unlimited: "Unlimited",
  minutesShort: "min",
  secondsShort: "s",
  votingLimit: "Voting Time",
  timeMasterRound: "Time Master Round",
  specialRoles: "Roles",
  selectAllRoles: "Add all",
  clearAllRoles: "Clear all",
  noSpecialRolesSelected: "None (Civilian & Impostor only)",
  paranoidLockedReason: "🔒 Locked: custom words are missing a similar decoy after | (e.g. Pizza | Lasagna).",
  baseCivilianLockedReason: "🔒 Required when no other Civilian role is active.",
  baseImpostorLockedReason: "🔒 Required when no other Impostor role is active.",
  rolePresetsTitle: "Role Presets",
  rolePresets: {
    classic: {
      name: "Classic (default)",
      desc: "Civilian and Impostor only — fast, pure deduction."
    },
    courtroom: {
      name: "Courtroom Drama",
      desc: "Inquisition and Objection! High pressure, bluffs, and defense speeches."
    },
    espionage: {
      name: "Spy Ring",
      desc: "Information is power — inspections, faction counts, and infiltrators."
    },
    shadow: {
      name: "Shadow Night",
      desc: "Decoy words, Phantom immunity, secret targets, and Crown Witness."
    },
    chaos: {
      name: "Total Chaos",
      desc: "No base roles! Every player gets a special ability."
    },
    custom: {
      name: "Custom",
      desc: "Custom combination of roles."
    }
  },
  factionCivilian: "🟢 Civilian Roles",
  factionImpostor: "🔴 Impostor Roles",
  factionRare: "🟣 Unique Roles",
  rolesDisclaimerCivilian:
    "When the base Civilian role is enabled, each other enabled Civilian role appears at most once and only " +
    "Civilian fills remaining slots and may repeat. When disabled, Civilian cannot appear and the remaining " +
    "enabled Civilian roles may repeat.",
  rolesDisclaimerImpostor:
    "When the base Impostor role is enabled, each other enabled Impostor role appears at most once and only " +
    "Impostor fills remaining slots and may repeat. When disabled, Impostor cannot appear and the remaining " +
    "enabled Impostor roles may repeat.",
  rolesDisclaimerRare:
    "At most 1 unique role from the purple pool can appear per game, " +
    "regardless of how many are selected. " +
    "The dot shows how the role wins: 🟢 with Civilians, 🔴 with Impostors, 🟣 solo.",
  startGame: "Start Game",
  needMorePlayers: "At least 3 players required",
  round: "Round",
  phaseCircle: "Clue Circle",
  phaseDiscussion: "Discussion",
  phaseVoting: "Voting",
  phaseDefense: "Defense Speech (Objection!)",
  phaseVoteResult: "Vote Result",
  phaseRevenge: "Revenge Phase!",
  startsFirst: "Starts first",
  youStart: "You start",
  turnOrder: "Table order",
  swipeToReveal: "Tap to reveal your role & word",
  dragToReveal: "Swipe up to peek at your role & word",
  dragReleaseToHide: "Release to hide",
  revealBtn: "Show",
  hideBtn: "Hide",
  releaseToHide: "Tap Hide to conceal",
  secretWordLabel: "Secret Word",
  noWordLabel: "YOU DON'T KNOW THE WORD",
  categoryHint: "Category",
  cleanPlayerHint: "100% clean player",
  noCleanPlayer: "No other Civilian to inspect",
  factionBreakdown: "Table breakdown",
  specialCivilianHint: "Special Civilian at the table",
  noSpecialCivilian: "No Special Civilian in play",
  assassinTargetHint: "Your Target to get voted out",
  impostorsListHint: "Known Impostors",
  timeMasterHint: "Survive until round",
  copycatIdolHint: "Your Idol (you share their win condition)",
  phantomImmunityActive: "First-vote immunity: ACTIVE",
  phantomImmunityUsed: "First-vote immunity: USED",
  endCircleDiscussion: "End Circle → Discussion",
  impostorGuessedWord: "Impostor guessed word",
  startVoting: "Start Voting",
  startRevote: "Start Re-Vote",
  nextRound: "Next Round",
  backToLobby: "Back to Lobby",
  waitingForHost: "Waiting for Host...",
  hostDisconnectedBanner: "Host disconnected — waiting for reconnect or migrating Host...",
  hostMigrated: "New Host is",
  hostMigratedYou: "👑 You are now the Host!",
  notesTitle: "Notes",
  myNotesTab: "My Notes",
  othersNotesTab: "Players' Suggestions",
  missingNoteLabel: "No note",
  editNoteLabel: "Edit",
  saveNoteLabel: "Save",
  deleteNoteLabel: "Delete",
  noteTargetPlaceholder: "Who said it? (opt.)",
  noteTextPlaceholder: "Spoken association...",
  addNote: "Add",
  noNotesYet: "No notes yet",
  castSecretVote: "Cast your secret vote",
  abstain: "Abstain",
  votedProgress: "Votes cast",
  voteSubmitted: "Your vote is locked in",
  eliminatedBadge: "Eliminated",
  youAreEliminated: "You were eliminated — spectating the game.",
  eliminatedResult: "Eliminated",
  revealedRole: "Role",
  noOneEliminated: "No one was eliminated!",
  reasonTie: "The vote ended in a tie.",
  reasonAbstain: "Abstentions outweighed votes.",
  reasonNoVotes: "No votes were cast.",
  reasonPhantom: "Phantom immunity triggered! Player survived their first vote-out.",
  voteBreakdown: "Vote breakdown",
  whoVotedTitle: "Who voted for whom",
  showVoteDetailsLabel: "Secret voting",
  abstainedLabel: "Abstained",
  votesShort: "votes",
  inquisitionBtn: "⚡ Inquisition!",
  inquisitionPrompt: "Pick a player who must immediately give a second clue:",
  inquisitionAlert: "⚡ INQUISITION! {actor} forces {target} to give a second association!",
  inquisitionAlertTargetYou: "⚡ INQUISITION! {actor} forces you to give a second association!",
  inquisitionAlertActorYou: "⚡ INQUISITION! You force {target} to give a second association!",
  objectionBtn: "⚖️ Objection!",
  objectionAlert: "⚖️ OBJECTION! {actor} cancels the vote — defense speech time!",
  objectionAlertYou: "⚖️ OBJECTION! You cancel the vote — defense speech time!",
  confirm: "Confirm",
  cancel: "Cancel",
  close: "Close",
  gotIt: "Got it!",
  howToPlayTitle: "How to Play",
  helpTabRules: "Rules",
  helpTabFlow: "Flow",
  helpTabRoles: "Roles",
  helpRoleTabRare: "Unique",
  helpTabPacks: "Packs",
  helpPacksIntro:
    "Select one or multiple packs at once, or add your own custom words " +
    "(with an optional Paranoid decoy word after `|`).",
  helpExamplesLabel: "Examples",
  howToPlayGoalTitle: "Objective",
  howToPlayGoalDesc:
    "All Civilians share the same secret word. Impostors don't know it — they must blend into the conversation, " +
    "avoid suspicion, and try to deduce the word.",
  howToPlayCircleTitle: "Clue Circle",
  howToPlayCircleDesc:
    "Tap your card to reveal your role and word, then press Hide. A random player starts, then in list order each " +
    "player says one related word — specific enough to prove you're a Civilian, vague enough not to give it away. " +
    "Entered clues appear immediately in Players' Suggestions.",
  howToPlayDiscussionTitle: "Discussion",
  howToPlayDiscussionDesc:
    "After the circle ends, review Players' Suggestions grouped by round and discuss who sounds suspicious. " +
    "The Host can edit or fill in missing entries.",
  howToPlayVotingTitle: "Secret Voting",
  howToPlayVotingDesc:
    "Everyone casts a secret vote (you can abstain or vote for yourself). Players' Suggestions remain visible " +
    "read-only during voting. The top-voted player is eliminated and their role is revealed. Ties eliminate no one.",
  howToPlayAbilitiesTitle: "Abilities & Revenge Phase",
  howToPlayAbilitiesDesc:
    "'Inquisition!' is used during the clue circle (forces a second clue), while 'Objection!' is used only " +
    "during voting (cancels the vote for a defense speech). Ability buttons stay hidden inside your role card. " +
    "If a Crown Witness is in play and all Impostors are voted out, Impostors get 30 seconds to guess the Witness " +
    "and steal the win.",
  howToPlayWinTitle: "How to Win",
  howToPlayWinDesc:
    "Civilians win by voting out all Impostors. Impostors win immediately on an exact word guess " +
    "or when they match or outnumber non-Impostors.",
  howToPlayRolesTitle: "Special Roles",
  howToPlayRolesDesc:
    "Only Civilians and Impostors are active by default. The Host can enable extra roles or quick presets.",
  howToPlayLocalTitle: "Pass & Play (One Device)",
  howToPlayLocalDesc:
    "Add players in your preferred order — the first player is the host (👑). " +
    "Pass the device down the list so each person can peek at their role. Afterward, log clues, " +
    "run discussion, vote on one screen, and see the winning faction.",
  helpRoleMeta: {
    civilian: "Knows word • Base role",
    inquisitor: "Knows word • Clue Circle",
    lawyer: "Knows word • Voting",
    inspector: "Knows word • Passive",
    analyst: "Knows word • Passive",
    impostor: "No word • Base role",
    provoker: "No word • Clue Circle",
    demagogue: "No word • Voting",
    infiltrator: "Knows category",
    spy: "No word • Passive",
    paranoid: "Decoy word",
    assassin: "Knows word • Solo",
    crownWitness: "Knows Impostors",
    timeMaster: "Knows word • Solo",
    copycat: "Knows word • Idol",
    phantom: "No word • Immunity"
  },
  helpRoles: {
    civilian:
      "Core Civilian role. Knows the real secret word. Give a clue clear enough to prove you know it, " +
      "but vague enough that Impostors can't guess it. Wins with Civilians.",
    inquisitor:
      "Knows the real word. Once per game during the clue circle, open your card and trigger 'Inquisition!' " +
      "to force any alive player to immediately give a second clue.",
    lawyer:
      "Knows the real word. Once per game only during voting, open your card and shout 'Objection!' to cancel " +
      "the vote, trigger a defense speech, and force a re-vote.",
    inspector:
      "Knows the real word. Starts the game knowing one other player who is guaranteed to belong to the " +
      "Civilian faction. Use this certainty to guide the table.",
    analyst:
      "Knows the real word. Sees the exact faction breakdown at the table (number of Civilians, Impostors, " +
      "and whether a Unique role is active). Great for spotting suspicious claims.",
    impostor:
      "Core Impostor role. Doesn't know the word — listen closely and blend in. Wins immediately by guessing " +
      "the exact word or when Impostors match or outnumber non-Impostors.",
    provoker:
      "Impostor with an active ability. Doesn't know the word. Once per game during the clue circle, use " +
      "'Inquisition!' to fish for extra information or build a convincing alibi.",
    demagogue:
      "Impostor with an active ability. Doesn't know the word. Once per game only during voting, shout " +
      "'Objection!' to cancel the vote and buy time to save yourself or an ally.",
    infiltrator:
      "Doesn't know the exact word, but sees its Category (e.g. Food, Transport) on their card from the start, " +
      "making it much easier to give a believable first clue.",
    spy:
      "Doesn't know the word. Learns the name of one player holding a Special Civilian role " +
      "(Inquisitor, Lawyer, Inspector, or Analyst) so Impostors know who to watch out for.",
    paranoid:
      "Sees 'Civilian' on their card, but secretly receives a similar decoy word instead of the real word " +
      "(e.g. Lasagna instead of Pizza). Wins with Civilians, though their clues may look suspicious.",
    assassin:
      "Knows the word and is assigned a random target player. Wins solo immediately if the table votes out " +
      "that specific player before another faction wins.",
    crownWitness:
      "Knows the word and the identity of all Impostors. If Civilians vote out every Impostor, a 30-second " +
      "Revenge Phase begins — Impostors can steal the win by guessing the Crown Witness.",
    timeMaster:
      "Knows the word. Assigned a target round configured in the lobby (default Round 3). " +
      "Wins solo immediately upon surviving into that round.",
    copycat:
      "Knows the word and is secretly assigned a random Idol. Has no win condition of their own — " +
      "silently shares victory whenever their Idol wins, regardless of faction.",
    phantom:
      "Doesn't know the word (Unique pool). Immune to their first vote-out — when top-voted the first time, " +
      "immunity triggers and nobody leaves. Wins if still alive when the game ends."
  },
  helpPacks: {
    holidays: {
      name: "Holidays",
      desc: "Traditions, festive foods, decorations, and celebrations throughout the year.",
      examples: "Pine, Presents, Carol, Santa"
    },
    wildlife: {
      name: "Wildlife",
      desc: "Wild animals, habitats, and natural environments from around the globe.",
      examples: "Lion, Savanna, Jungle, Desert"
    },
    food: {
      name: "Food",
      desc: "Popular dishes, snacks, desserts, and cuisines from around the world.",
      examples: "Pizza, Burger, Fries, Sushi"
    },
    daily: {
      name: "Daily Life",
      desc: "Everyday chores, household habits, and familiar routines.",
      examples: "Groceries, Cleaning, Laundry, Ironing"
    },
    health: {
      name: "Body & Health",
      desc: "Organs, anatomy, and terms connected to health and wellness.",
      examples: "Heart, Brain, Stomach, Kidney"
    },
    fashion: {
      name: "Fashion & Clothes",
      desc: "Wardrobe staples, outfits, and accessories for every season.",
      examples: "T-shirt, Shirt, Sweater, Hoodie"
    },
    sport: {
      name: "Sports",
      desc: "Team and individual sports, equipment, and game-day classics.",
      examples: "Soccer, Basketball, Volleyball, Handball"
    },
    tech: {
      name: "Technology",
      desc: "Electronics, gadgets, and everyday digital hardware.",
      examples: "Smartphone, Laptop, Monitor, Keyboard"
    },
    transport: {
      name: "Transport",
      desc: "Land, water, and air vehicles along with travel essentials.",
      examples: "Car, Motorcycle, Bicycle, Bus"
    }
  },
  revengeTitle: "Revenge Phase — Crown Witness!",
  revengeDesc: "All Impostors were eliminated, but they can steal the win! Pick the Crown Witness:",
  revengeWaiting: "Impostors are guessing the Crown Witness...",
  gameoverTitle: "Game Over!",
  winnerCivilian: "Civilians Win!",
  winnerImpostor: "Impostors Win!",
  winnerAssassin: "Assassin Wins!",
  winnerTimeMaster: "Time Master Wins!",
  winReasonWordGuessed: "An Impostor guessed the exact word.",
  winReasonWordRevealed: "A player revealed the exact word.",
  winReasonImpostorsEliminated: "All Impostors were voted out.",
  winReasonDomination: "Impostors achieved table domination.",
  winReasonAssassin: "The Assassin's Target was voted out!",
  winReasonTimeMaster: "The Time Master survived to their target round!",
  winReasonRevengeSuccess: "Revenge succeeded! Impostors exposed the Crown Witness.",
  winReasonRevengeFailed: "Revenge failed! Civilians keep the victory.",
  winReasonRevengeTimeout: "Revenge timer expired! Civilians win.",
  winReasonNotEnoughPlayers: "A player left — not enough players to continue.",
  statActiveTime: "Play Time",
  statRounds: "Rounds",
  statVotes: "Votes",
  statsGlobalTitle: "Global Stats",
  statsTabOverview: "Overview",
  statsTabCategories: "Categories",
  statsTabPresets: "Presets",
  statsLoading: "Loading stats...",
  statsError: "Failed to load stats.",
  statsEmpty: "No completed games yet.",
  statsTotalGames: "Games Played",
  statsTotalTime: "Total Time",
  statsAvgPlayers: "Avg Players",
  statsModeOnline: "Multi-device mode",
  statsModeLocal: "One-device mode",
  statsWinsTitle: "Faction Wins",
  statsFactionCivilian: "Civilians",
  statsFactionImpostor: "Impostors",
  statsFactionAssassin: "Assassin",
  statsFactionTimeMaster: "Time Master",
  statsTopCategories: "Top Categories",
  statsTopPresets: "Top Presets",
  decoyWordLabel: "Paranoid Decoy Word",
  rolesRevealTitle: "Role Reveal",
  winnerTag: "Winner",
  localTitle: "Pass & Play (One Device)",
  localPlayersTitle:
    "Add players (min. 3) — the first player is the host (👑).\nPass the device in the order players were added.",
  localPlayerPlaceholder: "Player name...",
  addPlayer: "Add",
  passPhoneTo: "Pass the device to:",
  playerProgress: "Player {current} of {total}",
  peekFirstHint: "Swipe up the card first to see your role.",
  nextPlayer: "Next Player ➡️",
  returnToHost: "Return Device to Host ➡️",
  localTableTitle: "Live Table Session",
  localNotesHint: "Write down what each player said:",
  localAddWordPlaceholder: "Player's word...",
  localBackToNotes: "Back to notes",
  localVoteTitle: "Who gets voted out?",
  localVoteHint: "Select who each player voted for, or mark them as abstaining.",
  localVoteNotChosen: "No vote",
  localVoteMissingAll: "Please select a vote for every alive player.",
  localVoteNoOne: "No one eliminated (tie)",
  localVoteConfirm: "Confirm vote result",
  localVotePickFirst: "Select a player or 'No one eliminated' first.",
  lastVoteSummaryTitle: "Last Vote Result",
  editPlayerTitle: "Edit player nickname",
  peekRoleBtn: "Remind role",
  peekRoleHint: "Hand the device to this player — the card stays hidden until swiped up.",
  whoWonPrompt: "Who won this match?",
  playAgain: "Play Again",
  kickedNotice: "You were kicked from the room by the Host.",
  reconnecting: "Reconnecting to room...",
  errors: {
    invalid_name: "Please enter a valid nickname.",
    invalid_code: "Please enter a 6-digit room code.",
    room_not_found: "Room with this code was not found.",
    game_already_started: "Game already started.\nJoining is locked.",
    room_full: "Room is full.",
    max_players_reached: "Maximum number of players is {max}.",
    name_taken: "That nickname is already taken in this room.",
    not_enough_players: "At least 3 players are required.",
    not_enough_players_missing: "Cannot start yet.\nAdd {missing} more player(s) (min. 3).",
    not_allowed: "You do not have permission for this action.",
    ability_unavailable: "Ability already used or unavailable.",
    invalid_phase: "Action not allowed in current phase.",
    session_not_found: "Session expired.",
    custom_words_empty: "Please add at least one custom word.",
    duplicate_note: "That clue has already been used in this game."
  },
  roles: {
    civilian: { name: "Civilian" },
    inquisitor: { name: "Inquisitor" },
    lawyer: { name: "Lawyer" },
    inspector: { name: "Inspector" },
    analyst: { name: "Analyst" },
    impostor: { name: "Impostor" },
    provoker: { name: "Provoker" },
    demagogue: { name: "Demagogue" },
    infiltrator: { name: "Infiltrator" },
    spy: { name: "Spy" },
    paranoid: { name: "Paranoid" },
    assassin: { name: "Assassin" },
    crownWitness: { name: "Crown Witness" },
    timeMaster: { name: "Time Master" },
    copycat: { name: "Copycat" },
    phantom: { name: "Phantom" }
  }
};
