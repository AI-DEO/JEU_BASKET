// Commandes : croix flottante tactile à gauche, boutons TIR / PASSE / SAUT à droite, et clavier.
// Tout passe par les « pointer events », ce qui gère le multitouch.

export class Input {
  constructor({ stickZone, stickBase, stickKnob, buttons, vibrate = true }) {
    this.stickZone = stickZone;
    this.stickBase = stickBase;
    this.stickKnob = stickKnob;
    this.buttons = buttons; // { shoot, pass, jump } éléments HTML
    this.vibrate = vibrate;
    this.enabled = false;

    this.stick = { id: null, ox: 0, oy: 0, mx: 0, mz: 0 };
    this.held = { shoot: false, pass: false, jump: false };
    this.pressed = { shoot: false, pass: false, jump: false };
    this.btnPointers = { shoot: new Set(), pass: new Set(), jump: new Set() };
    this.keys = new Set();

    this.bindStick();
    for (const name of Object.keys(buttons)) this.bindButton(name, buttons[name]);
    this.bindKeyboard();
  }

  bindStick() {
    const z = this.stickZone;
    const radius = 46; // pixels d'écran pour une poussée maximale
    z.addEventListener('pointerdown', (e) => {
      if (!this.enabled || this.stick.id !== null) return;
      e.preventDefault();
      z.setPointerCapture?.(e.pointerId);
      this.stick.id = e.pointerId;
      this.stick.ox = e.clientX;
      this.stick.oy = e.clientY;
      this.stick.mx = 0;
      this.stick.mz = 0;
      const r = z.getBoundingClientRect();
      this.stickBase.style.left = `${e.clientX - r.left}px`;
      this.stickBase.style.top = `${e.clientY - r.top}px`;
      this.stickBase.classList.add('active');
      this.stickKnob.style.transform = 'translate(-50%, -50%)';
    });
    const move = (e) => {
      if (e.pointerId !== this.stick.id) return;
      e.preventDefault();
      let dx = e.clientX - this.stick.ox;
      let dy = e.clientY - this.stick.oy;
      const d = Math.hypot(dx, dy);
      if (d > radius) {
        // la croix suit le pouce s'il dépasse
        this.stick.ox += (dx / d) * (d - radius);
        this.stick.oy += (dy / d) * (d - radius);
        const r = z.getBoundingClientRect();
        this.stickBase.style.left = `${this.stick.ox - r.left}px`;
        this.stickBase.style.top = `${this.stick.oy - r.top}px`;
        dx = (dx / d) * radius;
        dy = (dy / d) * radius;
      }
      const dead = 8;
      const len = Math.hypot(dx, dy);
      if (len < dead) {
        this.stick.mx = 0;
        this.stick.mz = 0;
      } else {
        // 8 directions : on arrondit l'angle au huitième de tour
        const a = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
        const k = Math.min(1, (len - dead) / (radius - dead) * 1.6);
        this.stick.mx = Math.round(Math.cos(a) * 100) / 100 * k;
        this.stick.mz = Math.round(Math.sin(a) * 100) / 100 * k;
      }
      this.stickKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    };
    const end = (e) => {
      if (e.pointerId !== this.stick.id) return;
      this.stick.id = null;
      this.stick.mx = 0;
      this.stick.mz = 0;
      this.stickBase.classList.remove('active');
    };
    z.addEventListener('pointermove', move);
    z.addEventListener('pointerup', end);
    z.addEventListener('pointercancel', end);
    z.addEventListener('lostpointercapture', end);
  }

  bindButton(name, el) {
    const set = this.btnPointers[name];
    el.addEventListener('pointerdown', (e) => {
      if (!this.enabled) return;
      e.preventDefault();
      el.setPointerCapture?.(e.pointerId);
      set.add(e.pointerId);
      this.press(name);
      el.classList.add('down');
      if (this.vibrate && navigator.vibrate) navigator.vibrate(12);
    });
    const up = (e) => {
      if (!set.has(e.pointerId)) return;
      set.delete(e.pointerId);
      if (set.size === 0) {
        this.held[name] = this.keyHeld(name);
        el.classList.remove('down');
      }
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('lostpointercapture', up);
  }

  press(name) {
    if (!this.held[name]) this.pressed[name] = true;
    this.held[name] = true;
  }

  keyHeld(name) {
    const map = { shoot: ['KeyX'], pass: ['KeyC'], jump: ['Space'] };
    return map[name].some((k) => this.keys.has(k));
  }

  bindKeyboard() {
    const action = { KeyX: 'shoot', KeyC: 'pass', Space: 'jump' };
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape') {
        this.onPause?.();
        return;
      }
      if (!this.enabled) return;
      if (e.code.startsWith('Arrow') || action[e.code]) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.code);
      if (action[e.code]) this.press(action[e.code]);
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      const a = action[e.code];
      if (a && this.btnPointers[a].size === 0) this.held[a] = this.keyHeld(a);
    });
    window.addEventListener('blur', () => this.reset());
  }

  /** Renvoie les commandes du joueur pour ce pas de temps et efface les appuis déjà lus. */
  consume() {
    let mx = this.stick.mx;
    let mz = this.stick.mz;
    if (this.keys.size) {
      const kx = (this.keys.has('ArrowRight') ? 1 : 0) - (this.keys.has('ArrowLeft') ? 1 : 0);
      const kz = (this.keys.has('ArrowDown') ? 1 : 0) - (this.keys.has('ArrowUp') ? 1 : 0);
      if (kx || kz) {
        const l = Math.hypot(kx, kz);
        mx = kx / l;
        mz = kz / l;
      }
    }
    const it = {
      mx,
      mz,
      shootHeld: this.held.shoot,
      shootPressed: this.pressed.shoot,
      passPressed: this.pressed.pass,
      jumpPressed: this.pressed.jump,
    };
    this.pressed.shoot = this.pressed.pass = this.pressed.jump = false;
    return it;
  }

  reset() {
    this.keys.clear();
    this.stick.id = null;
    this.stick.mx = this.stick.mz = 0;
    this.stickBase.classList.remove('active');
    for (const n of Object.keys(this.held)) {
      this.held[n] = false;
      this.pressed[n] = false;
      this.btnPointers[n].clear();
      this.buttons[n].classList.remove('down');
    }
  }
}
