// Règles du match, sans dessin : score, chrono, temps de possession, prolongation « panier en or ».

export const PHASE = {
  REGULATION: 'regulation',
  GOLDEN: 'golden',
  FINISHED: 'finished',
};

export class MatchRules {
  constructor({ duration = 120, shotClock = 12 } = {}) {
    this.duration = duration;
    this.shotClockLength = shotClock;
    this.timeLeft = duration;
    this.shotClock = shotClock;
    this.score = [0, 0];
    this.phase = PHASE.REGULATION;
    this.winner = null;
    this.possession = null;
    this.stats = [newStats(), newStats()];
  }

  /**
   * Fait avancer les chronos.
   * @param {number} dt secondes
   * @param {{running: boolean, shotClockRunning?: boolean}} opts
   *   running : le jeu est en cours (faux pendant une remise en jeu ou une pause)
   *   shotClockRunning : faux quand le ballon est en l'air sur un tir
   * @returns {string[]} événements : 'timeUp', 'shotClockViolation'
   */
  tick(dt, { running, shotClockRunning = true }) {
    const events = [];
    if (this.phase === PHASE.FINISHED || !running) return events;

    if (this.phase === PHASE.REGULATION && this.timeLeft > 0) {
      this.timeLeft = Math.max(0, this.timeLeft - dt);
      if (this.timeLeft === 0) events.push('timeUp');
    }

    if (this.possession !== null && shotClockRunning && this.shotClock > 0) {
      this.shotClock = Math.max(0, this.shotClock - dt);
      if (this.shotClock === 0) events.push('shotClockViolation');
    }
    return events;
  }

  /** Une équipe prend le ballon : le temps de possession repart à 12 s. */
  setPossession(team) {
    this.possession = team;
    this.shotClock = this.shotClockLength;
  }

  /** Remet le temps de possession à zéro sans changer d'équipe (rebond offensif). */
  resetShotClock() {
    this.shotClock = this.shotClockLength;
  }

  /**
   * Enregistre un panier.
   * @returns {boolean} vrai si ce panier termine le match (panier en or)
   */
  registerBasket(team, points, { dunk = false } = {}) {
    if (this.phase === PHASE.FINISHED) return false;
    if (points !== 2 && points !== 3) throw new Error(`Panier de ${points} points impossible`);
    this.score[team] += points;
    const s = this.stats[team];
    s.baskets += 1;
    if (points === 3) s.threes += 1;
    if (dunk) s.dunks += 1;
    if (this.phase === PHASE.GOLDEN) {
      this.phase = PHASE.FINISHED;
      this.winner = team;
      return true;
    }
    return false;
  }

  addStat(team, key) {
    this.stats[team][key] += 1;
  }

  /**
   * À appeler quand le chrono est à zéro et que plus aucun tir n'est en l'air.
   * @returns {'finished'|'golden'}
   */
  endRegulation() {
    if (this.score[0] === this.score[1]) {
      this.phase = PHASE.GOLDEN;
      return 'golden';
    }
    this.phase = PHASE.FINISHED;
    this.winner = this.score[0] > this.score[1] ? 0 : 1;
    return 'finished';
  }

  get finished() {
    return this.phase === PHASE.FINISHED;
  }
}

function newStats() {
  return { baskets: 0, threes: 0, dunks: 0, blocks: 0, steals: 0, shots: 0 };
}

/** Affiche un temps en m:ss (le chrono arrondit vers le haut, comme un vrai tableau). */
export function formatClock(seconds) {
  const s = Math.ceil(Math.max(0, seconds));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}
