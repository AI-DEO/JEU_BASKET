// Le « ressenti » : sons, vibrations, ralentis et petites phrases déclenchés par les actions du match.
import { HUMAN_TEAM } from './game/match.js';
import { PHASE } from './game/rules.js';
import { PHRASES, pick } from './data/phrases.js';

export class Feedback {
  constructor(sound, renderer) {
    this.sound = sound;
    this.renderer = renderer;
    this.vibrate = true;
    this.slow = 0; // secondes de ralenti restantes
    this.gullTimer = 6;
  }

  /** Vitesse du temps : 1 normalement, plus lent pendant un ralenti. */
  get timeScale() {
    return this.slow > 0 ? 0.35 : 1;
  }

  buzz(pattern) {
    if (this.vibrate && navigator.vibrate) navigator.vibrate(pattern);
  }

  say(list, chance = 1) {
    if (Math.random() < chance) this.renderer.say(pick(list));
  }

  /** Lit les événements du match sans les effacer (l'affichage s'en charge ensuite). */
  handle(match, dt) {
    const s = this.sound;
    const r = match.rules;
    const clutch = r.phase === PHASE.GOLDEN || (r.timeLeft > 0 && r.timeLeft < 6);
    this.slow = Math.max(0, this.slow - dt);

    for (const e of match.events) {
      const mine = e.player ? e.player.team === HUMAN_TEAM : e.team === HUMAN_TEAM;
      const controlled = e.player && e.player === match.controlled;
      switch (e.type) {
        case 'dribble':
          s.dribble(controlled ? 0.9 : 0.35);
          break;
        case 'bounce':
          s.dribble(0.3 + e.strength * 0.6);
          break;
        case 'board':
          s.board();
          break;
        case 'cut':
          if (controlled) s.squeak();
          break;
        case 'jump':
          s.jump();
          break;
        case 'pass':
          s.pass();
          break;
        case 'catch':
          s.catchBall();
          break;
        case 'shot':
          if (controlled && e.timing > 0.85) this.renderer.popup('PARFAIT !', e.player, '#5ce08a');
          break;
        case 'rim':
          s.rim();
          if (match.lastShooterTeam === HUMAN_TEAM) this.buzz(12);
          break;
        case 'score':
          s.swish();
          s.crowd(clutch ? 1 : e.points === 3 ? 0.8 : 0.5);
          if (mine) {
            this.buzz(e.points === 3 ? [30, 40, 60] : 35);
            this.say(e.points === 3 ? PHRASES.three : PHRASES.score, e.points === 3 ? 0.9 : 0.45);
          } else {
            this.say(PHRASES.conceded, 0.3);
          }
          if (e.points === 3 || clutch) this.slow = 0.55;
          break;
        case 'block':
          s.slap();
          s.crowd(0.7, 'ooh');
          this.slow = 0.4;
          if (mine) {
            this.buzz([40, 30, 40]);
            this.say(PHRASES.block, 0.8);
          } else {
            this.buzz(25);
          }
          break;
        case 'steal':
          s.slap();
          s.crowd(0.45, 'ooh');
          if (mine) {
            this.buzz(30);
            this.say(PHRASES.steal, 0.7);
          } else {
            this.buzz(20);
          }
          break;
        case 'needClear':
          if (s.ready) s.tone({ freq: 160, dur: 0.15, vol: 0.2, type: 'square' });
          this.buzz(15);
          break;
        case 'violation':
          s.whistle();
          break;
        case 'golden':
          s.whistle();
          s.crowd(0.9);
          break;
        case 'buzzer':
          s.buzzer();
          s.crowd(1);
          this.buzz([80, 60, 120]);
          break;
        default:
          break;
      }
    }

    // les mouettes passent de temps en temps (souvent chez les Mouettes)
    this.gullTimer -= dt;
    if (this.gullTimer <= 0) {
      s.gull();
      const often = match.teams[HUMAN_TEAM].id === 'mouettes';
      this.gullTimer = (often ? 5 : 14) + Math.random() * 8;
    }
  }
}
