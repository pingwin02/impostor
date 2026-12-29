const { FACTIONS, ROLES } = require("../config/constants");

function evaluateAfterVote(players, eliminatedPlayer) {
  if (eliminatedPlayer) {
    const winningAssassin = players.find(
      (p) => p.alive && p.role === ROLES.ASSASSIN && p.roleData.target && p.roleData.target.id === eliminatedPlayer.id
    );
    if (winningAssassin) {
      return {
        type: "gameover",
        winnerFaction: ROLES.ASSASSIN,
        winReason: "assassin_target_eliminated",
        winnerId: winningAssassin.id,
        winnerName: winningAssassin.name
      };
    }
  }

  const aliveImpostors = players.filter((p) => p.alive && p.faction === FACTIONS.IMPOSTOR);
  const aliveNonImpostors = players.filter((p) => p.alive && p.faction !== FACTIONS.IMPOSTOR);

  if (aliveImpostors.length === 0) {
    const crownWitness = players.find((p) => p.role === ROLES.CROWN_WITNESS);
    if (crownWitness) {
      return {
        type: "revenge",
        crownWitnessId: crownWitness.id
      };
    }
    return {
      type: "gameover",
      winnerFaction: FACTIONS.CIVILIAN,
      winReason: "impostors_eliminated"
    };
  }

  if (aliveImpostors.length >= aliveNonImpostors.length) {
    return {
      type: "gameover",
      winnerFaction: FACTIONS.IMPOSTOR,
      winReason: "impostor_domination"
    };
  }

  return null;
}

function evaluateOnNewRound(players, nextRound) {
  const timeMaster = players.find(
    (p) => p.alive && p.role === ROLES.TIME_MASTER && nextRound >= (p.roleData.targetRound || 3)
  );
  if (timeMaster) {
    return {
      type: "gameover",
      winnerFaction: ROLES.TIME_MASTER,
      winReason: "time_master_survived",
      winnerId: timeMaster.id,
      winnerName: timeMaster.name,
      targetRound: timeMaster.roleData.targetRound || 3
    };
  }
  return null;
}

function resolveWinners(players, outcome) {
  const winners = new Set();

  for (const player of players) {
    if (player.role === ROLES.COPYCAT) {
      continue;
    }
    if (player.role === ROLES.PHANTOM) {
      if (player.alive) {
        winners.add(player.id);
      }
      continue;
    }
    if (outcome.winnerFaction === FACTIONS.CIVILIAN) {
      if (
        player.faction === FACTIONS.CIVILIAN ||
        player.role === ROLES.PARANOID ||
        player.role === ROLES.CROWN_WITNESS
      ) {
        winners.add(player.id);
      }
    } else if (outcome.winnerFaction === FACTIONS.IMPOSTOR) {
      if (player.faction === FACTIONS.IMPOSTOR) {
        winners.add(player.id);
      }
    } else if (outcome.winnerFaction === ROLES.ASSASSIN) {
      if (player.id === outcome.winnerId) {
        winners.add(player.id);
      }
    } else if (outcome.winnerFaction === ROLES.TIME_MASTER) {
      if (player.id === outcome.winnerId) {
        winners.add(player.id);
      }
    }
  }

  for (const player of players) {
    if (player.role === ROLES.COPYCAT && player.roleData.idol && winners.has(player.roleData.idol.id)) {
      winners.add(player.id);
    }
  }

  return Array.from(winners);
}

module.exports = {
  evaluateAfterVote,
  evaluateOnNewRound,
  resolveWinners
};
