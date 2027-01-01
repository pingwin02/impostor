const { PHASES, FACTIONS } = require("../config/constants");
const { getSecretCardView } = require("./roles");
const { allCustomWordsHaveDecoys } = require("../db/database");

function buildClientState(room, viewerId, now = Date.now()) {
  const viewer = room.players.find((p) => p.id === viewerId) || null;
  const publicPlayers = room.players.map((p) => ({
    id: p.id,
    name: p.name,
    isHost: p.id === room.hostId,
    connected: p.connected,
    alive: p.alive
  }));

  const isHostViewer = Boolean(viewer && viewer.id === room.hostId);
  const visibleSettings = {
    ...room.settings,
    customWordsCount: (room.settings.customWords || []).length,
    customWordsAllHaveDecoys: allCustomWordsHaveDecoys(room.settings.customWords),
    customWords: isHostViewer ? room.settings.customWords || [] : []
  };

  const state = {
    serverNow: now,
    code: room.code,
    phase: room.phase,
    hostId: room.hostId,
    hostDisconnected: room.hostDisconnected,
    settings: visibleSettings,
    players: publicPlayers,
    me: viewer
      ? {
          id: viewer.id,
          name: viewer.name,
          isHost: viewer.id === room.hostId,
          alive: viewer.alive,
          notes: viewer.notes || []
        }
      : null,
    game: null
  };

  if (!room.game) {
    return state;
  }

  const secretCard =
    viewer && viewer.role
      ? getSecretCardView(
          {
            role: viewer.role,
            apparentRole: viewer.apparentRole,
            faction: viewer.faction,
            abilityUsed: viewer.abilityUsed,
            immunityUsed: viewer.immunityUsed,
            roleData: viewer.roleData
          },
          room.game.wordEntry
        )
      : null;

  const alivePlayers = room.players.filter((p) => p.alive);
  const votedCount = alivePlayers.filter((p) => Object.prototype.hasOwnProperty.call(room.game.votes, p.id)).length;
  const canViewOthersNotes =
    room.phase === PHASES.CIRCLE ||
    room.phase === PHASES.DISCUSSION ||
    room.phase === PHASES.VOTING ||
    room.phase === PHASES.DEFENSE ||
    room.phase === PHASES.VOTE_RESULT ||
    room.phase === PHASES.GAMEOVER;

  const sharedNotes = canViewOthersNotes
    ? room.players.map((p) => ({
        playerId: p.id,
        playerName: p.name,
        alive: p.alive,
        eliminatedAtRound: p.eliminatedAtRound || null,
        notes: p.notes || []
      }))
    : null;

  const myVote =
    viewer && Object.prototype.hasOwnProperty.call(room.game.votes, viewer.id) ? room.game.votes[viewer.id] : null;

  const canGuessRevenge = Boolean(
    room.phase === PHASES.REVENGE && viewer && (viewer.faction === FACTIONS.IMPOSTOR || viewer.id === room.hostId)
  );

  const lastVoteResult = room.game.lastVoteResult
    ? {
        ...room.game.lastVoteResult,
        voteDetails: room.settings.showVoteDetails ? room.game.lastVoteResult.voteDetails : []
      }
    : null;

  state.game = {
    round: room.game.round,
    starterPlayerId: room.game.starterPlayerId,
    roundStarters: room.game.roundStarters || {},
    discussionStartedAt: room.game.discussionStartedAt,
    votingStartedAt: room.game.votingStartedAt,
    votingEndsAt: room.game.votingEndsAt,
    revengeEndsAt: room.game.revengeEndsAt,
    votedCount,
    totalVoters: alivePlayers.length,
    myVote,
    lastVoteResult,
    activeAlert: room.game.activeAlert,
    secretCard,
    sharedNotes,
    canGuessRevenge,
    gameover: room.game.gameover
  };

  return state;
}

module.exports = { buildClientState };
