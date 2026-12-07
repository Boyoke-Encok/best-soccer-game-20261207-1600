// The two teams: five players each, placed on their formation spots. A player is a plain
// object the match steps and the renderer draws; the team that owns the ball is the one whose
// carrier dribbles, and the goalkeeper is the player whose role is GK.
import { FORMATION, PITCH, TEAMS } from './config.js';

export function createTeams() {
  return TEAMS.map((team, teamIndex) => {
    const players = FORMATION.map((spot, index) => {
      // Formation spots are measured from the team's own goal, so the away team mirrors them.
      const fx = team.attackX === 1 ? spot.x : 1 - spot.x;
      return {
        team: teamIndex,
        index,
        role: spot.role,
        number: index + 1,
        homeX: PITCH.x + fx * PITCH.width,
        homeY: PITCH.y + spot.y * PITCH.height,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        facing: team.attackX,
        stamina: 100,
        sprinting: false,
        tackleCooldown: 0,
        /** Seconds before this player may take the ball again after kicking it. */
        kickCooldown: 0,
      };
    });
    return { ...team, index: teamIndex, players, score: 0 };
  });
}

/** Put every player back on their formation spot, ready for a kickoff. */
export function resetPositions(teams) {
  for (const team of teams) {
    for (const player of team.players) {
      player.x = player.homeX;
      player.y = player.homeY;
      player.vx = 0;
      player.vy = 0;
      player.facing = team.attackX;
      player.tackleCooldown = 0;
    }
  }
}

/** The goalkeeper of a team. */
export function goalkeeper(team) {
  return team.players[0];
}
