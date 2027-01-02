// ============================================================================
// The rule book: one rule for each of the 22 ordinary stages. Each comes from
// the stage's mark and says itself in one line (`brief`).
//
// A rule is a set of answers to what happens on the stage. `w` is the stage
// (StageRules in stage_rules.js) and `s` is a place for the rule's own things:
//   begin(w, s)              the stage starts
//   step(w, s, dt)           every frame
//   turn(w, s, quarter)      a quarter more of the crowd is down
//   arrive(w, s, z, pack)    an enemy came in; spawn(...) brings it in instead
//   damage(w, s, z, n, dir)  a blow is about to land: the damage it does, null for none
//   struck(w, s, z, n, dir, power)   it landed
//   fell(w, s, z, grabbed)   an enemy is down
//   hold(w, s, z, dt, ...)   true: the rule moves this enemy, not its own mind
//   after(w, s, z, dt)       after it has moved
//   blow(w, s, blow)         the player swings; move(w, s, kind): a blow landed
//   waiting(w, s)            true: more is coming, so the exit stays shut
//   text(w, s)               the words under the stage name
//   wish(w, s)               where the rule wants the player: { x, now, hit }
//   goal                     true: reaching w.goal === 1 ends the stage
// `turns` are the words for steps two, three and four: stretch it, turn it
// over, show it at full size.
// ============================================================================
import { audio } from '../../js/engine/audio.js?v=12.2';
import { particles } from '../../js/engine/particles.js?v=12.2';
import { LUNGES, stopLunge } from './fight_questions.js?v=2.5';

export const flat = (a, b) => Math.hypot(a.x - b.x, Number.isFinite(a.z) && Number.isFinite(b.z) ? a.z - b.z : 0);
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const near = (a, b, r) => flat(a, b) < r;
const toward = (from, to, step) => from + clamp(to - from, -step, step);
const nearest = (list, at) => list.reduce((a, b) => (!a || flat(b, at) < flat(a, at) ? b : a), null);
const farthest = (list, at) => list.reduce((a, b) => (!a || flat(b, at) > flat(a, at) ? b : a), null);
const percent = (v) => `${Math.floor(clamp(v) * 100)}%`;
/** Below the last quarter mark a goal never falls. */
const setBack = (goal, by) => Math.max(Math.floor(goal * 4) / 4, goal - by);

/** The player's own kinds of blow, and how to do each. */
export const PLAYER_MOVES = Object.freeze({
  punch: 'HIT', weapon: 'WEAPON', uppercut: '↑ + HIT', slide: 'ROLL, THEN HIT', grab: 'GRAB', dive: 'JUMP, ↓ + HIT', air: 'HIT IN THE AIR'
});

// ---------------------------------------------------------------------------
// Things more than one rule uses
// ---------------------------------------------------------------------------

/** Cursors that each point at one enemy. */
function point(w, s, dt, want, { stay = Infinity, far = false } = {}) {
  s.picks = (s.picks || []).filter((p) => !p.on.isDead && (p.left -= dt) > 0);
  while (s.picks.length < want) {
    const free = w.live.filter((z) => !s.picks.some((p) => p.on === z));
    const fresh = free.filter((z) => z !== s.last);
    const on = (far ? farthest : nearest)(fresh.length ? fresh : free, w.player);
    if (!on) break;
    s.last = on;
    s.picks.push({ on, left: stay, age: 0 });
  }
  for (const p of s.picks) p.age += dt;
}
const pointedAt = (s, z) => Boolean(s.picks?.some((p) => p.on === z));

/** Wires between neighbours: groups of `size`. */
function wire(w, s, dt, size, reach = 460) {
  s.rewire = (s.rewire || 0) - dt;
  w.links = w.links.filter(([a, b]) => !a.isDead && !b.isDead);
  if (s.rewire > 0) return;
  s.rewire = 0.5;
  const line = [...w.live].sort((a, b) => a.x - b.x);
  w.links = [];
  for (let i = 1; i < line.length; i++) {
    if (i % size !== 0 && flat(line[i], line[i - 1]) < reach) w.links.push([line[i - 1], line[i]]);
  }
}
const wiredTo = (w, z) => w.links.filter((l) => l.includes(z)).map(([a, b]) => (a === z ? b : a));
function shock(w, z, dir, share) {
  if (w.busy) return;
  for (const o of wiredTo(w, z)) if (!o.isDead) w.hurt(o, share, { dir, power: 120, kind: 'wire' });
}

/** Weighs down hits on the way to a prop, so a goal is not lost in a second. */
const wear = (amount, most = 24) => clamp(amount, 4, most);

export const RULES = Object.freeze({
  // =========================================================================
  // Chapter 1
  // =========================================================================
  1: {
    name: 'The cursor',
    brief: 'It points at one of them. That one takes double damage.',
    turns: ['', 'The cursor moves on after a while', 'Now it picks the far one', 'Two cursors!'],
    step(w, s, dt) {
      point(w, s, dt, w.quarter === 3 ? 2 : 1, { stay: w.quarter ? 5 : Infinity, far: w.quarter === 2 });
    },
    damage: (w, s, z, n) => (pointedAt(s, z) ? n * 2 : n),
    fell(w, s, z) { if (pointedAt(s, z)) w.win(z, 'CLICKED!', '#58d9ff'); }
  },

  2: {
    name: 'The playhead',
    brief: 'Whoever the playhead passes stands still. Hit them then.',
    turns: ['', 'The playhead speeds up', 'Now it runs backwards', 'Both ways, fast'],
    begin(w, s) { s.x = null; s.wait = 2.5; s.turn = 0; },
    step(w, s, dt) {
      for (const z of w.live) if (z._still > 0) z._still -= dt;
      if (s.x === null) {
        s.wait -= dt;
        if (s.wait > 0 || w.idle) return;
        s.dir = w.quarter === 2 || (w.quarter === 3 && s.turn % 2) ? -1 : 1;
        s.turn++;
        s.x = -s.dir * 1000;
        audio.playWhoosh?.();
      }
      const from = s.x;
      s.x += s.dir * dt * [560, 720, 720, 900][w.quarter];
      for (const z of w.live) {
        if ((z.x - from) * (z.x - s.x) > 0) continue;
        stopLunge(z);
        z.applyStun?.(1.9);
        z._still = 1.9;
      }
      if (Math.abs(s.x) > 1000 && s.x * s.dir > 0) { s.x = null; s.wait = [3.2, 2.6, 2.4, 1.6][w.quarter]; }
    },
    damage: (w, s, z, n) => (z._still > 0 ? n * 1.6 : n),
    fell(w, s, z) { if (z._still > 0) w.win(z, 'FREEZE FRAME!', '#a78bfa'); }
  },

  3: {
    name: 'Guard the download',
    brief: 'Keep them off the file until it is complete.',
    goal: true,
    turns: ['', 'A quarter is safe', 'Halfway. More are coming', 'Almost there'],
    begin(w, s) {
      s.file = w.prop('download', 60, { w: 92, h: 96 });
      w.guard(s.file, (n) => { w.goal = setBack(w.goal, wear(n) * 0.0016); });
    },
    step(w, s, dt) {
      s.stalled = w.live.some((z) => near(z, s.file, 108) && !(z.stunTimer > 0));
      const helped = near(w.player, s.file, 150);
      if (!s.stalled) w.goal += dt * w.pace * (helped ? 1 / 19 : 1 / 27);
      s.file.fill = w.goal;
      s.file.stalled = s.stalled;
      if (w.goal >= 1) w.finish(s.file, 'DOWNLOAD COMPLETE!');
    },
    text: (w, s) => (s.stalled ? `Stopped at ${percent(w.goal)}. Get them off it!` : `RESTORE.KEY ${percent(w.goal)}`),
    wish: (w, s) => ({ x: s.file.x, now: s.stalled })
  },

  4: {
    name: 'The alarm',
    brief: 'The beam comes to your floor. Change floors, let them walk in.',
    turns: ['', 'The beam gets faster', 'Two beams: one for each floor', 'Shorter breaks'],
    death: 'The Second Coming stood still under the alarm',
    begin(w, s) { s.beams = null; s.up = -205; },
    arrive(w, s, z) { // every other one comes in upstairs
      s.n = (s.n || 0) + 1;
      if (s.n % 2) return;
      z.y = s.up;
      z.x = clamp(z.x, -860, 860);
      z.isGrounded = true;
    },
    step(w, s, dt) {
      s.beams ||= (w.sm.laserHazards || []).slice(0, 2);
      const floor = w.sm.playerLevel < -150 ? s.up : 0;
      s.beams.forEach((l, i) => {
        l.roams = true;
        if (i === 1 && w.quarter < 2) { l.timer = l.activeDuration + 0.02; return; }
        if (l.timer < l.activeDuration) l.cycleDuration = w.quarter === 3 ? 2.7 : 3.1; // never in the middle of a warning
        const left = l.cycleDuration - l.timer;
        if (l.timer < l.activeDuration || left < 1) return; // it stands still from a second before it fires
        l.y = (i ? s.up - floor : floor) - 38;
        const want = clamp(w.player.x + (i ? (w.player.facing || 1) * 160 : 0) - l.width / 2, -900, 900 - l.width);
        l.x = toward(l.x, want, dt * (w.quarter ? 760 : 520));
      });
    },
    struck(w, s, z) { if (z._arenaHit === 'laser') w.win(z, 'ACCESS DENIED!', '#ff6b6b', true); }
  },

  // =========================================================================
  // Chapter 2
  // =========================================================================
  6: {
    name: 'Out of the trash',
    brief: 'Walk the sketch to the door. Knock paper balls into the bin.',
    goal: true,
    turns: ['', 'It trusts you. Stay close', 'The bin has moved!', 'Nearly out'],
    begin(w, s) {
      s.bin = w.prop('bin', -430, { w: 96, h: 104 });
      s.sketch = w.prop('sketch', -350, { w: 60, h: 78, walk: 0 });
      s.paper = [];
      w.guard(s.sketch, (n, dir) => { s.sketch.x = clamp(s.sketch.x + dir * 46, -350, 880); s.sketch.scared = 1.1; });
    },
    turn(w, s, q) { if (q === 2) { s.bin.x = 330; particles.createDust(s.bin.x, w.groundY, 12); } },
    step(w, s, dt) {
      const { sketch, bin } = s;
      const threat = w.live.some((z) => near(z, sketch, 165) && !(z.stunTimer > 0) && !(z._shoved > 0));
      sketch.scared = threat ? 0.35 : Math.max(0, (sketch.scared || 0) - dt);
      const pace = sketch.scared > 0 ? 0 : 58 * w.pace * (near(w.player, sketch, 230) ? 1.35 : 1);
      sketch.x += pace * dt;
      sketch.walk += pace * dt;
      sketch.moving = pace > 0;
      w.goal = clamp((sketch.x + 350) / 1230);
      for (const p of [...s.paper]) {
        p.left -= dt;
        if (p.vx) {
          p.x = clamp(p.x + p.vx * dt, -930, 930);
          p.vx = Math.abs(p.vx) < 40 ? 0 : p.vx * Math.exp(-1.5 * dt);
          p.roll = (p.roll || 0) + p.vx * dt * 0.05;
          if (Math.abs(p.x - bin.x) < 56) { this.bin(w, s, p); continue; }
        }
        if (p.left > 0) continue;
        this.toss(w, s, p);
        const z = w.summon(p.type, p.x, { hp: 0.5, z: p.z });
        z._again = true;
        particles.addComicPopup(p.x, w.groundY - 70, 'RESTORED!', '#53efa6', '#ffffff');
      }
      if (w.goal >= 1) w.finish(sketch, 'OUT OF THE TRASH!');
    },
    toss(w, s, p) { s.paper.splice(s.paper.indexOf(p), 1); w.drop(p); },
    bin(w, s, p) {
      this.toss(w, s, p);
      s.bin.shake = 0.4;
      w.win(s.bin, 'BINNED!', '#53efa6');
    },
    fell(w, s, z, grabbed) {
      if (z._again || w.done) return;
      if (grabbed || near(z, s.bin, 70)) { w.win(z, 'THROWN AWAY!', '#53efa6'); return; }
      const p = w.prop('paper', z.x, { w: 40, h: 34, z: z.z || 0, type: z.type, left: [9, 7.5, 6.5, 5.5][w.quarter] });
      p.hit = (player) => { p.vx = player.facing * 760; p.left = Math.max(p.left, 2.5); };
      s.paper.push(p);
    },
    text: (w, s) => (s.sketch.scared > 0 ? 'It is scared. Clear the way!' : `${Math.max(0, Math.round((880 - s.sketch.x) / 100))} steps to the door`),
    wish: (w, s) => ({ x: s.sketch.x + 60, now: s.sketch.scared > 0 })
  },

  7: {
    name: 'The lava breathes',
    brief: 'When the floor glows, get off it. The tide is next.',
    turns: ['', 'High tide: up on a ledge!', 'It rises over the low ledges. Climb!', 'It comes back sooner'],
    death: 'The Second Coming was still down there when the tide came in',
    begin(w, s) { s.wait = 4; s.turn = 0; s.tide = null; },
    step(w, s, dt) {
      if (s.tide && !w.zones.includes(s.tide)) s.tide = null;
      if ((s.wait -= dt) > 0 || w.idle) return;
      if (!w.quarter) { // first only one half of the floor
        s.wait = 6;
        w.zone((w.player.x < 0 ? -1 : 1) * 360, 215, { warn: 1.5, hold: 1.3, kind: 'lava', damage: 14, share: 0.5, power: 200 });
        return;
      }
      s.wait = [0, 11, 11.5, 9][w.quarter];
      const high = w.quarter >= 2 && s.turn++ % 2 === 0;
      s.tide = w.zone(0, 1010, { warn: high ? 3 : 2.4, hold: high ? 2.6 : 3, kind: 'lava', damage: 12, share: 0.45, power: 60, up: 560, level: high ? 176 : 60, every: 1.1 });
      s.tide.tide = true;
    },
    struck(w, s, z) { if (z._arenaHit === 'lava') w.win(z, 'TOO HOT!', '#fb923c', true); },
    text: (w, s) => (s.tide ? (s.tide.level > 100 ? 'High tide! Up to the highest ledges' : 'The tide is coming in! Up on a ledge') : null),
    wish: (w, s) => (s.tide ? { x: (w.player.x < 0 ? -1 : 1) * (s.tide.level > 100 ? 300 : 620), y: s.tide.level > 100 ? -262 : -140, now: true } : null)
  },

  8: {
    name: 'The prompt',
    brief: 'Do what the prompt says and the command hits everyone near.',
    turns: ['', 'Longer commands', 'The other user types too. Be quick!', 'Two moves in a row'],
    list: ['punch', 'weapon', 'uppercut', 'grab', 'slide', 'dive'],
    begin(w, s) { s.sign = w.prop('prompt', 0, { y: -138, w: 250, h: 74, still: true }); s.n = 0; this.next(w, s); },
    next(w, s) {
      const pool = this.list.slice(0, [2, 4, 6, 6][w.quarter]);
      const first = pool[s.n++ % pool.length];
      s.want = w.quarter === 3 ? [first, pool[s.n++ % pool.length]] : [first];
      s.left = w.quarter >= 2 ? 11 : Infinity;
      s.wait = 0;
    },
    step(w, s, dt) {
      const { sign } = s;
      sign.x = toward(sign.x, clamp(w.player.x, -620, 620), 260 * dt);
      sign.words = s.want.map((k) => PLAYER_MOVES[k]);
      sign.ran = s.wait > 0;
      sign.left = s.left;
      if (s.wait > 0) { if ((s.wait -= dt) <= 0) this.next(w, s); return; }
      if (w.idle || (s.left -= dt) > 0) return;
      for (const z of w.live) { z.attackCooldown = 0; z._hurry = 4; }
      particles.addComicPopup(sign.x, w.groundY - 230, 'H4C3R RAN IT', '#ff5d8f', '#ffffff');
      audio.sound('RuleBad');
      s.wait = 1.6;
    },
    move(w, s, kind) {
      if (s.wait > 0 || w.busy || kind !== s.want[0]) return;
      s.want.shift();
      if (s.want.length) { audio.sound('PropHit'); return; }
      s.wait = 1.8;
      const hit = [...w.live].sort((a, b) => flat(a, w.player) - flat(b, w.player)).slice(0, 4);
      for (const z of hit) if (flat(z, w.player) < 620) { w.bolts = [...(w.bolts || []), { x: z.x, z: z.z || 0, t: 0.3 }]; w.hurt(z, 0.5, { dir: z.x >= w.player.x ? 1 : -1, power: 340, kind: 'command' }); }
      w.win({ x: w.player.x, y: w.player.y, height: 70 }, 'COMMAND RUN!', '#53efa6');
    },
    after(w, s, z, dt) { if (z._hurry > 0) { z._hurry -= dt; z.x += (z.facing || 1) * 60 * dt; } },
    text: (w, s) => (s.wait > 0 ? '> done' : `> ${s.want.map((k) => PLAYER_MOVES[k]).join('  &&  ')}`)
  },

  9: {
    name: 'One wire',
    brief: 'They are wired together. Hit one and its neighbour feels it.',
    turns: ['', 'Longer wires', 'Careful: when one falls, its neighbour gets angry', 'One wire for everyone'],
    step(w, s, dt) {
      wire(w, s, dt, [2, 3, 3, 9][w.quarter]);
      for (const z of w.live) if (z._hurry > 0) z._hurry -= dt;
    },
    struck(w, s, z, n, dir) { shock(w, z, dir, 0.1); },
    fell(w, s, z) {
      const others = wiredTo(w, z).filter((o) => !o.isDead);
      if (z._arenaHit === 'wire') w.win(z, 'SHORT CIRCUIT!', '#ff7aa8');
      if (w.quarter >= 2) for (const o of others) { o.attackCooldown = 0; o.lungeRest = 0; o._hurry = 2.5; }
    },
    after(w, s, z, dt) { if (z._hurry > 0 && !(z.windupTimer > 0)) z.x += (z.facing || 1) * 70 * dt; }
  },

  // =========================================================================
  // Chapter 3
  // =========================================================================
  12: {
    name: 'Close the tabs',
    brief: 'They climb out of open tabs. Hit the tab until it shuts.',
    turns: ['', 'Tabs open closer to you', 'Two tabs at once', 'Closed tabs come back once'],
    begin(w, s) { s.tabs = []; },
    open(w, s, pack, side) {
      const x = clamp(w.player.x + side * [520, 440, 460, 440][w.quarter], -880, 880);
      const tab = w.prop('tab', x, { w: 116, h: 104, pack, hp: 8, side, still: true, came: [] });
      tab.hit = () => { if (--tab.hp <= 0) this.close(w, s, tab); };
      s.tabs.push(tab);
      return tab;
    },
    close(w, s, tab) {
      if (w.quarter === 3 && !tab.again) { tab.again = true; tab.hp = 4; tab.x = clamp(tab.x + tab.side * -260, -880, 880); particles.addComicPopup(tab.x, w.groundY - 130, 'RESTORE TABS?', '#ff5d8f', '#ffffff'); return; }
      w.drop(tab);
      s.tabs.splice(s.tabs.indexOf(tab), 1);
      const twin = s.tabs.some((t) => t.pack === tab.pack);
      if (!twin) w.sendHome((q) => q.packIndex === tab.pack);
      for (const z of tab.came) if (!z.isDead) w.hurt(z, 0.25, { dir: z.x >= tab.x ? 1 : -1, kind: 'tab' });
      w.win(tab, 'TAB CLOSED!', '#ff5d8f');
    },
    arrive(w, s, z, pack) {
      let own = s.tabs.filter((t) => t.pack === pack);
      if (!own.length && !s.opened?.has(pack)) {
        (s.opened ||= new Set()).add(pack);
        const side = w.player.x > 0 ? -1 : 1;
        own = [this.open(w, s, pack, side)];
        if (w.quarter === 2) own.push(this.open(w, s, pack, -side));
      }
      if (!own.length) return;
      const tab = own[tabTurn(s) % own.length];
      z.x = tab.x;
      if (Number.isFinite(z.z)) z.z = 0;
      z.vy = -260;
      z.isGrounded = false;
      tab.shake = 0.25;
      tab.came.push(z);
    },
    step(w, s) {
      // A tab whose pack is all out shuts by itself.
      for (const tab of [...s.tabs]) {
        const left = w.order.length ? pending(w, tab.pack) : 0;
        if (left || tab.came.some((z) => !z.isDead)) continue;
        w.drop(tab);
        s.tabs.splice(s.tabs.indexOf(tab), 1);
      }
    },
    slow: 1.15, // s between two arrivals of one pack, so a closed tab matters
    text: (w, s) => (s.tabs.length ? `${s.tabs.length === 1 ? 'A tab is' : 'Two tabs are'} open. Hit it shut!` : 'They climb out of open tabs. Hit them shut.'),
    wish: (w, s) => (s.tabs[0] ? { x: nearest(s.tabs, w.player).x, hit: true } : null)
  },

  13: {
    name: 'The one with a shadow',
    brief: 'Only one is real. Knock it out and its copies go too.',
    turns: ['', 'Copies come back faster', 'The real one hides at the back', 'Two real ones'],
    begin(w, s) { s.real = {}; s.back = []; s.seen = {}; },
    arrive(w, s, z, pack) {
      const n = (s.seen[pack] = (s.seen[pack] || 0) + 1);
      z._pack = pack;
      const reals = (s.real[pack] ||= []);
      if (n === (w.quarter === 0 ? 2 : 4) || (w.quarter === 3 && n === 3)) reals.push(z);
      else z._copy = true;
    },
    step(w, s, dt) {
      for (const b of [...s.back]) {
        if ((b.t -= dt) > 0) continue;
        s.back.splice(s.back.indexOf(b), 1);
        if (!this.lives(s, b.pack)) continue;
        const z = w.summon(b.type, b.x, { hp: 0.5, z: b.z });
        Object.assign(z, { _copy: true, _pack: b.pack });
      }
    },
    lives: (s, pack) => !s.real[pack]?.length || s.real[pack].some((z) => !z.isDead), // or it is still to come
    fell(w, s, z) {
      if (w.busy) return;
      if (z._copy) {
        if (this.lives(s, z._pack)) s.back.push({ type: z.type, x: z.x, z: z.z || 0, pack: z._pack, t: [6.5, 5, 5, 4.5][w.quarter] });
        return;
      }
      if (this.lives(s, z._pack)) return;
      const copies = w.live.filter((c) => c._copy && c._pack === z._pack && !c.isDead);
      w.win(z, copies.length ? 'THE REAL ONE!' : 'REAL ENOUGH!', '#b09bff');
      for (const c of copies) w.hurt(c, 9, { dir: c.x >= z.x ? 1 : -1, kind: 'copy' });
      s.back = s.back.filter((b) => b.pack !== z._pack);
    },
    text: (w) => (w.live.some((z) => z._copy) ? 'Find the one with the dark shadow, or knock it off the cloud' : null)
  },

  14: {
    name: 'Root access',
    brief: 'Whoever stands on the # hits twice as hard. They do too.',
    turns: ['', 'The # moves', 'A smaller one', 'Two of them'],
    begin(w, s) { s.pads = [{ x: 0, half: 130, left: 14 }]; },
    turn(w, s, q) { if (q === 3) s.pads.push({ x: -420, half: 100, left: 6 }); if (q === 2) s.pads[0].half = 96; },
    step(w, s, dt) {
      for (const p of s.pads) {
        if (w.quarter) p.left -= dt;
        if (p.left > 0) continue;
        const from = p.x;
        const spots = [-560, -280, 0, 280, 560].filter((x) => Math.abs(x - from) > 200 && !s.pads.some((o) => o !== p && Math.abs(o.x - x) < 220));
        p.x = spots[(Math.round(w.time) + w.down) % spots.length] ?? 0;
        p.left = 8;
        p.fresh = 0.8;
        audio.sound('RuleTurn');
      }
      for (const p of s.pads) p.fresh = Math.max(0, (p.fresh || 0) - dt);
    },
    on: (s, who) => s.pads.some((p) => Math.abs(who.x - p.x) < p.half),
    damage(w, s, z, n) { return this.on(s, w.player) ? n * 2 : n; },
    after(w, s, z) {
      const on = this.on(s, z);
      if (on === Boolean(z._root)) return;
      z.damage = on ? (z._plain = z.damage) * 2 : z._plain;
      z._root = on;
    },
    fell(w, s, z) { if (this.on(s, w.player)) w.win(z, 'SUDO!', '#53efa6', w.used % 2 === 1); },
    text(w, s) { return this.on(s, w.player) ? 'You have root: double damage' : 'Get on the # for double damage'; },
    wish: (w, s) => ({ x: nearest(s.pads, w.player).x })
  },

  // =========================================================================
  // Chapters 4 and 5
  // =========================================================================
  18: {
    name: 'Stop, thief!',
    brief: 'One of them carries a key and runs. Each key opens the vault.',
    turns: ['', 'The shelves slide back', 'Now they pass the key on', 'Two thieves'],
    width: [430, 610, 790, 990],
    begin(w, s) {
      s.keys = 0;
      s.seen = {};
      if (w.sm?.walls) Object.assign(w.sm.walls, { left: -this.width[0], right: this.width[0], to: this.width[0] });
    },
    leave(w) { if (w.sm?.walls) w.sm.walls.to = 990; },
    step(w, s) {
      const { walls } = w.sm;
      if (!walls) return;
      const want = w.alone ? 990 : this.width[Math.min(3, Math.max(w.quarter, s.keys))];
      if (want > walls.to) { walls.to = want; audio.sound('ZoneUp'); w.camera?.addShake?.(0.25); }
    },
    arrive(w, s, z, pack) {
      const { walls } = w.sm;
      if (walls && walls.right < 940) { // they climb out of a drawer
        z.x = Math.sign(z.x || 1) * (walls.right - 34);
        z.vy = -240;
        z.isGrounded = false;
        particles.createDust(z.x, w.groundY - 40, 8);
      }
      const n = (s.seen[pack] = (s.seen[pack] || 0) + 1);
      if (n === 1 || (w.quarter === 3 && n === 2)) z._key = 1;
    },
    hold(w, s, z, dt, groundY, blocks, platforms) {
      if (!z._key || z.hurtTimer > 0 || z.stunTimer > 0 || z.freezeTimer > 0 || z.hookPullTimer > 0 || !w.player || w.player.isDead) return false;
      const gap = z.x - w.player.x;
      const dir = gap >= 0 ? 1 : -1;
      if (Math.abs(z.x) > (w.sm.walls ? Math.min(880, w.sm.walls.right - 50) : 880) && z.x * dir > 0) return false; // cornered: it turns and fights
      if ((z._ran = (z._ran || 0) + dt) > 9) return false;       // ...and it does not run forever
      z.platforms = platforms;
      z.sketchBlocks = blocks;
      const running = Math.abs(gap) < 560;
      z.facing = running ? dir : -dir;
      z.vx = running ? dir * [225, 262, 250, 262][w.quarter] : 0;
      z.pose = running ? 'run' : 'idle';
      z.animTimer += dt * (running ? 1.4 : 1);
      z.applyPhysics(dt, groundY, blocks);
      return true;
    },
    struck(w, s, z) {
      if (!z._key || z.isDead || w.quarter !== 2 || z._passed) return;
      const to = nearest(w.live.filter((o) => o !== z && !o.isDead && !o._key), z);
      if (!to) return;
      z._key = 0;
      to._key = 1;
      to._passed = true;
      particles.addComicPopup(to.x, to.y - 90, 'CATCH!', '#ffd23e', '#ffffff');
    },
    fell(w, s, z) {
      if (!z._key) return;
      s.keys++;
      w.win(z, 'GOT A KEY!', '#ffd23e');
      for (const o of w.live) if (!o.isDead) { stopLunge(o); o.applyStun?.(2.2); }
    },
    text: (w, s) => (w.live.some((z) => z._key) ? `Catch the one with the key${s.keys ? ` (${s.keys} so far)` : ''}` : null)
  },

  20: {
    name: 'Tailwind',
    brief: 'Knock them into the wind. Jump into a draught and ride it up.',
    turns: ['', 'Longer gusts', 'It turns halfway through', 'A storm'],
    begin(w, s) { s.dir = 1; s.state = 'calm'; s.left = 3; },
    step(w, s, dt) {
      if ((s.left -= dt) > 0) {
        if (s.state === 'blow' && w.quarter === 2 && !s.turned && s.left < 1.3) { s.dir = -s.dir; s.turned = true; audio.playWhoosh?.(); }
        return;
      }
      if (s.state === 'calm') { s.state = 'warn'; s.left = 1; s.dir = w.player.x > 250 ? 1 : w.player.x < -250 ? -1 : -s.dir; s.turned = false; }
      else if (s.state === 'warn') { s.state = 'blow'; s.left = [2.6, 3.4, 3, 4.5][w.quarter]; audio.playWhoosh?.(); }
      else { s.state = 'calm'; s.left = [2.6, 2.2, 2, 1.2][w.quarter]; }
    },
    struck(w, s, z, n, dir, power) {
      if (s.state !== 'blow' || z.isDead || power < 150) return;
      z._fly = 0.95;
      z.vy = Math.min(z.vy, -250);
      z.isGrounded = false;
    },
    after(w, s, z, dt) {
      if (z._lofted) {
        if (z.y < -190 && !z._high) { z._high = true; w.win(z, 'UP YOU GO!', '#7ef0b8', true); }
        if (z.isGrounded) { // it comes down like a sack
          if (z._high) w.hurt(z, 0.4, { dir: z.facing || 1, power: 120, kind: 'fall' });
          z._lofted = z._high = false;
        }
      }
      if (s.state !== 'blow') { z._fly = 0; return; }
      if (z._fly > 0) {
        z._fly -= dt;
        z.x += s.dir * 600 * dt;
        if (Math.abs(z.x) > 985 && !z._gone) { z._gone = true; w.win({ x: Math.sign(z.x) * 930, y: w.groundY }, 'GONE WITH THE WIND!', '#7ef0b8'); }
      } else if (!z.isGrounded) z.x += s.dir * 150 * dt;
    },
    text: (w, s) => (s.state === 'calm' ? 'Knock them into a draught, or wait for the wind' : s.state === 'warn' ? 'Here it comes' : `It blows ${s.dir > 0 ? 'right' : 'left'}: hit them off the island!`)
  },

  23: {
    name: 'Thin ice',
    brief: 'Whoever you knock back slides into the others.',
    turns: ['', 'Freshly polished', 'Hit the wall and they crack', 'Ice everywhere'],
    arrive(w, s, z) { // they slide as well
      const own = LUNGES[z.type];
      if (own) z._lunge = { ...own, reach: own.reach * 1.25, speed: own.speed * 1.2 };
    },
    struck(w, s, z, n, dir, power) {
      if (z.isDead || power < 140) return;
      z._slide = { v: dir * clamp(power * 1.25, 380, [640, 760, 820, 920][w.quarter]), hits: 0, left: 1.3 };
    },
    after(w, s, z, dt) {
      const slide = z._slide;
      if (!slide) return;
      slide.left -= dt;
      slide.v *= Math.exp(-0.75 * dt);
      z.x += slide.v * dt;
      if (slide.left <= 0 || Math.abs(slide.v) < 120) { z._slide = null; return; }
      if (Math.abs(z.x) > 935) {
        z.x = Math.sign(z.x) * 935;
        z._slide = null;
        if (w.quarter >= 2) { w.win(z, 'CRACK!', '#9beeff'); w.hurt(z, 0.6, { dir: -Math.sign(z.x), power: 100, kind: 'ice' }); }
        return;
      }
      for (const o of w.live) {
        if (o === z || o.isDead || o._slide || flat(o, z) > 52 || Math.abs(o.y - z.y) > 50) continue;
        slide.hits++;
        w.hurt(o, 0.22, { dir: Math.sign(slide.v), power: 420, kind: 'ice' });
        if (!o.isDead && !o._slide) o._slide = { v: slide.v * 0.85, hits: 0, left: 1 };
        w.win(o, slide.hits > 1 ? 'STRIKE!' : 'KNOCK-ON!', '#9beeff', slide.hits > 1);
      }
    }
  },

  // =========================================================================
  // Chapter 6
  // =========================================================================
  24: {
    name: 'Under the sand',
    brief: 'They dig, but not in stone. Hold the steps, throw them down.',
    turns: ['', 'Faster diggers', 'From both sides', 'The sand is full of them'],
    foot: 566, // where the sand begins
    begin(w, s) { s.mounds = []; s.n = 0; },
    spawn(w, s, type) {
      const side = (w.quarter === 2 ? s.n++ % 2 : w.player.x > 0) ? -1 : 1;
      const m = w.prop('mound', this.sand(w.player.x + side * (430 + 60 * (s.n % 3)), side), { w: 84, h: 46, type, run: 1.5, wait: 0.75, dir: -side, moving: true });
      m.hit = (player) => {
        if (!m.moving) { this.up(w, s, m, true); return; }
        if (m.ducked) return;
        m.ducked = true; // too early: it slips under and comes up on the other side
        m.run = 0.7;
        m.x = this.sand(player.x - player.facing * 190, Math.sign(m.x) || 1);
        particles.addComicPopup(player.x, w.groundY - 96, 'TOO EARLY!', '#ffc265', '#ffffff');
      };
      s.mounds.push(m);
      return true;
    },
    step(w, s, dt) {
      const speed = [330, 430, 430, 500][w.quarter];
      for (const m of [...s.mounds]) {
        const gap = w.player.x - m.x;
        const edge = Math.abs(w.player.x) < this.foot && Math.abs(m.x) < this.foot + 6; // the stone stops it
        if (m.run > 0 && Math.abs(gap) > 66 && !edge) {
          m.run -= dt;
          m.x = this.sand(m.x + Math.sign(gap) * speed * dt, Math.sign(m.x) || 1);
          m.dir = Math.sign(gap);
          m.moving = true;
          continue;
        }
        m.run = 0;
        m.moving = false;
        if ((m.wait -= dt) <= 0) this.up(w, s, m, false);
      }
    },
    up(w, s, m, dug) {
      if (!s.mounds.includes(m)) return;
      s.mounds.splice(s.mounds.indexOf(m), 1);
      w.drop(m);
      const z = w.summon(m.type, m.x, { ink: true });
      z.vy = -430;
      z.isGrounded = false;
      z.attackCooldown = z.lungeRest = 0.35; // it comes up swinging, with its warning
      particles.createDust(m.x, w.groundY, 16);
      audio.sound('ZoneUp');
      if (!dug) return;
      w.win(z, 'DUG UP!', '#ffc265');
      w.hurt(z, 0.2, { dir: m.dir, power: 160, kind: 'sand' });
      z.applyStun?.(1.2);
    },
    sand(x, side) { return Math.abs(x) >= this.foot ? clamp(x, -930, 930) : side * this.foot; },
    after(w, s, z) { // a long way down
      if (!z.isGrounded) { z._peak = Math.min(z._peak ?? z.y, z.y); if (z.hurtTimer > 0) z._thrown = true; return; }
      const drop = z.y - (z._peak ?? z.y);
      if (z._thrown && drop > 100) {
        w.hurt(z, 0.3, { dir: Math.sign(z.x) || 1, power: 90, kind: 'fall' });
        w.win(z, 'DOWN THE STEPS!', '#ffc265', w.used % 2 === 1);
      }
      z._peak = z.y;
      z._thrown = false;
    },
    waiting: (w, s) => s.mounds.length > 0,
    text: (w, s) => (s.mounds.some((m) => !m.moving) ? 'Hit the mound!' : s.mounds.length ? 'Something moves under the sand' : null),
    wish: (w, s) => (s.mounds[0] ? { x: nearest(s.mounds, w.player).x, hit: true } : null)
  },

  25: {
    name: 'Shelter the village',
    brief: 'They pull the houses apart. Each knock-out draws a piece back.',
    goal: true,
    turns: ['', 'The roofs are next', 'Brutes at the gate', 'Finish the drawing'],
    begin(w, s) {
      s.houses = [-440, 40, 520].map((x, i) => {
        const h = w.prop('house', x, { w: 128, h: 124, fill: [0.55, 0.7, 0.45][i], look: i });
        w.guard(h, (n) => {
          h.fill = Math.max(0, h.fill - wear(n) * 0.0042);
          h.isTargetable = h.fill > 0;
          if (!h.isTargetable) { particles.addComicPopup(h.x, w.groundY - 120, 'RUBBED OUT!', '#ff6b6b', '#ffffff'); }
        });
        return h;
      });
    },
    step(w, s, dt) {
      for (const h of s.houses) {
        const safe = !w.live.some((z) => near(z, h, 130));
        if (w.alone) h.fill += dt * 0.5;
        else if (safe && near(w.player, h, 120)) h.fill += dt * 0.09;
        h.fill = clamp(h.fill);
        if (h.fill > 0.2) h.isTargetable = true;
      }
      w.goal = s.houses.reduce((n, h) => n + h.fill, 0) / 3;
      if (w.alone && w.goal > 0.995) w.finish(s.houses[1], 'VILLAGE REDRAWN!');
    },
    fell(w, s, z) {
      const h = nearest(s.houses.filter((o) => o.fill < 1), z);
      if (!h) return;
      h.fill = clamp(h.fill + 0.15);
      h.drawn = 0.6;
      w.win({ x: h.x, h: h.h }, 'REDRAWN!', '#6fd35a', w.used % 2 === 1);
    },
    text: (w, s) => (s.houses.some((h) => h.fill <= 0) ? 'A house is gone! Draw it back' : `Village ${percent(w.goal)}`),
    wish(w, s) {
      const hurt = s.houses.filter((h) => h.fill > 0 && w.live.some((z) => near(z, h, 140)));
      return hurt.length ? { x: hurt.sort((a, b) => a.fill - b.fill)[0].x, now: true } : null;
    }
  },

  27: {
    name: 'Someone plays it back',
    brief: 'Every blow is played back a moment later, in the same place.',
    turns: ['', 'It plays louder', 'Now it answers from your other side', 'It plays everything twice'],
    begin(w, s) { s.echo = []; },
    blow(w, s, { player, move, range, damage }) {
      if (s.lastBlow === player.activeMove && player.activeMove) return;
      s.lastBlow = player.activeMove;
      const from = { x: player.x, z: player.z || 0, y: player.y, facing: player.facing, pose: player.pose, move, range, damage };
      s.echo.push({ ...from, t: 0.85 });
      if (w.quarter === 3) s.echo.push({ ...from, t: 1.6 });
    },
    step(w, s, dt) {
      for (const e of s.echo) {
        const before = e.t;
        e.t -= dt;
        if (w.quarter === 2 && !e.turned) { e.turned = true; e.x = clamp(e.x + e.facing * 170, -900, 900); e.facing = -e.facing; }
        if (!(before > 0 && e.t <= 0)) continue;
        audio.playWhoosh?.();
        for (const z of w.live) {
          const dx = (z.x - e.x) * e.facing;
          if (z.isDead || dx < -30 || dx > e.range + 34 || Math.abs(z.y - e.y) > 90 || Math.abs((z.z || 0) - e.z) > 140) continue;
          w.hurt(z, (e.damage * [0.6, 0.8, 0.8, 0.7][w.quarter]) / (z.maxHp || 60), { dir: e.facing, power: 260, kind: 'echo' });
          if (z.isDead) w.win(z, 'ENCORE!', '#5fe6d8');
        }
      }
      s.echo = s.echo.filter((e) => e.t > -0.25);
    }
  },

  // =========================================================================
  // Chapter 7
  // =========================================================================
  28: {
    name: 'Ride the scrubber',
    brief: 'Stay with the red dot. New moves bring viewers, and speed.',
    goal: true,
    turns: ['', 'People are sharing it', 'The comments are wild', 'Going viral'],
    begin(w, s) { s.dot = w.prop('dot', -420, { w: 60, h: 60 }); s.viewers = 1; s.recent = []; },
    step(w, s, dt) {
      s.on = Math.abs(w.player.x - s.dot.x) < 150;
      const speed = (1 / 36) * (1 + Math.min(1.3, Math.log10(s.viewers) * 0.34));
      if (s.on || w.alone) w.goal += dt * speed * w.pace;
      s.dot.x = -420 + 840 * clamp(w.goal);
      s.dot.on = s.on;
      s.viewers = Math.max(1, s.viewers * (1 - 0.012 * dt));
      const bar = w.sm.movingPlatforms?.[0];
      if (bar) { bar.speed = 0; bar.x = toward(bar.x, clamp(s.dot.x, -400, 400), 300 * dt); } // the scrubber overhead rides along
      if (w.goal >= 1) w.finish(s.dot, 'THAT IS THE VIDEO!');
    },
    move(w, s, kind) {
      if (w.busy || !PLAYER_MOVES[kind]) return;
      const fresh = !s.recent.includes(kind);
      s.recent = [kind, ...s.recent.filter((k) => k !== kind)].slice(0, 3);
      s.viewers = Math.min(9.9e6, fresh ? s.viewers * 2.1 + 12 : s.viewers * 1.02);
      if (fresh && s.recent.length > 2 && w.used < 40) w.win({ x: w.player.x, y: w.player.y - 30, height: 60 }, 'NEW VIEWERS!', '#ff3b5e', true);
    },
    text: (w, s) => (s.on ? `${Math.round(s.viewers).toLocaleString('en-US')} watching` : 'Buffering. Get back to the red dot!'),
    wish: (w, s) => ({ x: s.dot.x, now: !s.on })
  },

  29: {
    name: 'Two tabs',
    brief: 'Only the tab in front moves. Hit the switch to swap them.',
    turns: ['', 'The tabs switch by themselves', 'Whoever stands near the switch gets shoved', 'Faster'],
    begin(w, s) { s.front = 0; s.n = 0; s.left = Infinity; s.sign = w.prop('switch', -120, { w: 104, h: 92, front: 0 }); s.sign.hit = () => this.flip(w, s, true); },
    arrive(w, s, z) { z._tab = w.order.length < 2 ? 0 : s.n++ % 2; },
    turn(w, s, q) { s.left = [Infinity, 11, 9, 7][q]; },
    flip(w, s, own) {
      s.front = 1 - s.front;
      s.sign.front = s.front;
      s.left = [Infinity, 11, 9, 7][w.quarter];
      audio.sound('RuleTurn');
      for (const z of w.live) {
        if (z._tab !== s.front) stopLunge(z);
        else if (w.quarter >= 2 && near(z, s.sign, 210)) w.hurt(z, 0.2, { dir: z.x >= s.sign.x ? 1 : -1, power: 640, kind: 'tab' });
        else z.applyStun?.(0.25);
      }
      if (own) w.win(s.sign, s.front ? 'TAB 2' : 'TAB 1', '#ff5d8f', true);
    },
    step(w, s, dt) {
      if ((s.left -= dt) <= 0) this.flip(w, s, false);
      else if (w.live.length && !w.live.some((z) => z._tab === s.front) && w.told <= 0) this.flip(w, s, false);
      for (const z of w.live) z._away = z._tab !== s.front;
    },
    hold(w, s, z, dt, groundY, blocks, platforms) {
      if (z._tab === s.front) return false;
      z._away = true;
      z.vx = 0;
      z.windupTimer = 0;
      z.pose = 'idle';
      z.platforms = platforms;
      z.applyPhysics(dt, groundY, blocks);
      return true;
    },
    damage: (w, s, z, n) => (z._tab === s.front ? n : null),
    text: (w, s) => `Tab ${s.front + 1} is in front${Number.isFinite(s.left) ? ` for ${Math.ceil(s.left)}s` : ''}`
  },

  30: {
    name: 'On the beat',
    brief: 'They strike on the beat. Keep the record spinning.',
    goal: true,
    turns: ['', 'Second verse', 'The bass drops', 'Last chorus'],
    begin(w, s) {
      s.deck = w.prop('record', -330, { w: 120, h: 92, spin: 0 });
      s.playing = true;
      s.clock = 0;
      s.stop = 0;
      s.deck.hit = () => { if (!s.playing) this.play(w, s); };
      w.guard(s.deck, () => { if (s.playing) { s.playing = false; s.stop = 6; w.goal = setBack(w.goal, 0.02); audio.sound('RuleBad'); particles.addComicPopup(s.deck.x, w.groundY - 110, 'SCRATCH!', '#ff6b6b', '#ffffff'); } });
    },
    play(w, s) { s.playing = true; w.win(s.deck, 'PLAY!', '#3ddc7a'); },
    step(w, s, dt) {
      const bar = beatOf(s, dt, [1.15, 1.05, 0.95, 0.85][w.quarter]);
      s.phase = bar;
      s.open = bar < 0.2;
      s.deck.playing = s.playing;
      s.deck.phase = bar;
      if (s.playing) { w.goal += dt * w.pace / 31; s.deck.spin += dt * 3.4; }
      else if ((s.stop -= dt) <= 0) s.playing = true; // it finds its groove again
      if (w.goal >= 1) w.finish(s.deck, 'WHAT A TUNE!');
    },
    hold(w, s, z) {
      // Between two beats nobody starts anything.
      if (s.open) z.lungeRest = Math.min(z.lungeRest || 0, 0.02); // ...and on it, they all want to
      else if (z.attackCooldown < 0.08 && !(z.windupTimer > 0)) z.attackCooldown = 0.08;
      return false;
    },
    text: (w, s) => (s.playing ? `♪ ${clockOf((1 - w.goal) * 31)} left` : 'It stopped! Hit the record player'),
    wish: (w, s) => ({ x: s.deck.x, now: !s.playing, hit: !s.playing })
  },

  31: {
    name: 'Next slide, please',
    brief: 'Every slide changes the room. Read its title first.',
    turns: ['', '', '', ''],
    death: 'The Second Coming did not read the slide',
    slides: ['GROWTH', 'SYNERGY', 'CUTBACKS', 'ANY QUESTIONS?'],
    says: ['Bars rise where the floor is marked', 'Everyone is on one wire', 'Half the room gets cut: leave the marked side', 'The pointed one takes double damage'],
    begin(w, s) { s.i = -1; s.left = 2.5; s.wait = 0; s.board = w.prop('slide', 0, { y: -160, w: 300, h: 96, still: true }); s.board.words = 'AGENDA'; },
    step(w, s, dt) {
      if ((s.left -= dt) <= 0) {
        s.i = (s.i + 1) % 4;
        s.left = [10, 10, 9, 8][w.quarter];
        s.wait = 1.6;
        s.board.words = this.slides[s.i];
        s.board.shake = 0.3;
        s.picks = [];
        w.links = [];
        audio.sound('RuleTurn');
      }
      if (s.i === 1) wire(w, s, dt, 9);
      if (s.i === 3) point(w, s, dt, 1);
      if ((s.wait -= dt) > 0 || w.idle || s.left < 1.4) return;
      if (s.i === 0) {
        s.wait = 2.7;
        for (const d of [-300, 0, 300]) w.zone(clamp(w.player.x + d, -900, 900), 58, { warn: 1.15, hold: 0.45, kind: 'bar', damage: 13, share: 0.35, power: 220, lift: 380 });
      } else if (s.i === 2) {
        s.wait = 3.8;
        s.side = -(s.side || -1);
        w.zone(s.side * 490, 480, { warn: 2, hold: 0.35, kind: 'cut', damage: 14, share: 0.4, power: 320 });
      }
    },
    damage: (w, s, z, n) => (s.i === 3 && pointedAt(s, z) ? n * 2 : n),
    struck(w, s, z, n, dir) {
      if (s.i === 1) shock(w, z, dir, 0.14);
      else if (z._arenaHit === 'bar' || z._arenaHit === 'cut') w.win(z, z._arenaHit === 'bar' ? 'UP AND TO THE RIGHT!' : 'DOWNSIZED!', '#ffc24a', true);
    },
    fell(w, s, z) { if (s.i === 3 && pointedAt(s, z)) w.win(z, 'GOOD QUESTION!', '#ffc24a'); },
    text(w, s) { return s.i < 0 ? this.brief : `${this.slides[s.i]}: ${this.says[s.i]}`; }
  },

  32: {
    name: 'Race the eraser',
    brief: 'Up three flights of stairs, ahead of the eraser.',
    goal: true,
    turns: ['', 'Up, and back the other way!', 'It is getting faster', 'One last flight'],
    death: 'The Second Coming was rubbed out from behind',
    floors: [0, -250, -500],
    flags: [650, -650, 650],
    begin(w, s) {
      s.laps = 0;
      s.dir = 1;
      s.wait = 3;
      s.front = null;
      s.flag = w.prop('flag', this.flags[0], { w: 60, h: 128, up: 0 });
      this.stairs(w, true);
    },
    leave(w) { this.stairs(w, false); },
    stairs(w, off) { for (const p of w.sm?.platforms || []) if (p.stairs) p.off = off; },
    arrive(w, s, z) { // they wait on the floor you are heading for
      const y = this.floors[Math.min(2, s.laps)];
      if (!y || !w.sm.climbs) return;
      z.y = y;
      z.x = s.laps === 1 ? clamp(z.x, -940, 540) : clamp(z.x, -540, 940);
      z.isGrounded = true;
    },
    step(w, s, dt) {
      const { flag, dir } = s;
      const { player } = w;
      const here = (e) => e.y < flag.y + 70;
      if (s.laps && !here(player)) { // it waits until somebody is up here
        s.front = null;
        s.wait = Math.max(s.wait, 1);
      } else if (s.front === null) {
        if ((s.wait -= dt) <= 0) { s.front = -dir * 1090; audio.playWhoosh?.(); }
      } else {
        s.front += dir * dt * [92, 104, 116][s.laps];
        const behind = (s.front - player.x) * dir;
        if (behind > 0 && Math.abs(s.front) < 960) {
          s.age = (s.age || 0) + dt;
          w.hurtPlayer({ kind: 'eraser', age: 9 }, 8, dir, 420);
          player.x = clamp(s.front + dir * 34, -960, 960);
        }
        for (const z of w.live) {
          if (z.isDead || !here(z) || (s.front - z.x) * dir < 6 || z._wiped > w.time) continue;
          z._wiped = w.time + 1.1;
          z.x = clamp(s.front + dir * 26, -960, 960);
          w.hurt(z, 0.55, { dir, power: 380, kind: 'eraser' });
          w.win(z, z.isDead ? 'RUBBED OUT!' : 'SMUDGED!', '#ff7d98', true);
        }
        if (s.front * dir > 420) s.front = dir * 420; // it leaves the last few steps
      }
      s.held = w.live.some((z) => near(z, flag, 150) && here(z) && !(z.stunTimer > 0));
      const on = near(player, flag, 74) && here(player);
      flag.up = on && !s.held ? Math.min(1, flag.up + dt / 0.7) : Math.max(0, flag.up - dt);
      w.goal = (s.laps + flag.up * 0.5) / 3;
      if (flag.up < 1) return;
      s.laps++;
      w.goal = s.laps / 3;
      if (s.laps === 3) { w.finish(flag, 'TOP OF THE STAIRS!'); return; }
      w.win(flag, `FLIGHT ${s.laps} OF 3!`, '#ffb02e');
      s.dir = -dir;
      s.front = null;
      s.wait = 2.6;
      const stairs = w.sm.platforms?.filter((p) => p.off)[0];
      if (stairs) {
        stairs.off = false;
        stairs.age = 0;
        particles.addShockwave(stairs.x, stairs.y - 10, 150, '#ffb02e', 8);
      }
      // The floor below is next: whoever stays there is rubbed out with it.
      w.zones.length = 0;
      w.zone(0, 1010, { warn: 5, hold: 999, kind: 'erased', damage: 8, share: 0.34, power: 90, up: 700, level: -this.floors[s.laps] - 60, every: 1.1 });
      flag.x = this.flags[s.laps];
      flag.y = w.groundY + this.floors[s.laps];
      flag.up = 0;
    },
    text(w, s) {
      if (s.held && near(w.player, s.flag, 260)) return 'The flag is guarded. Clear it!';
      const off = w.player ? w.player.y - s.flag.y : 0;
      if (off < -90) return `Flight ${s.laps + 1} of 3: the flag is downstairs`;
      return off > 90 ? `Flight ${s.laps + 1} of 3: up the stairs!` : `Flight ${s.laps + 1} of 3: get to the flag`;
    },
    wish(w, s) {
      const under = w.player.y > s.flag.y + 60; // first to the foot of the stairs
      const now = s.front !== null && (s.front - w.player.x) * s.dir > -260;
      if (!under) return { x: s.flag.x, y: s.flag.y, now, down: w.player.y < s.flag.y - 60 };
      const side = s.laps === 1 ? 1 : -1;
      const onStep = Math.abs(w.sm.playerLevel - s.flag.y - 125) < 12;
      return onStep ? { x: side * 540, y: s.flag.y, now: true, leap: 270 } : { x: side * 790, y: s.flag.y + 125, now: true };
    }
  }
});

export const RULE_STAGES = Object.freeze(Object.keys(RULES).map(Number));
export const GOAL_STAGES = Object.freeze(RULE_STAGES.filter((n) => RULES[n].goal));

const tabTurn = (s) => (s.turnTab = (s.turnTab || 0) + 1);
/** How many of a pack are still to come. */
const pending = (w, pack) => w.queued(pack);
const clockOf = (seconds) => `${Math.floor(Math.max(0, seconds) / 60)}:${String(Math.ceil(Math.max(0, seconds) % 60)).padStart(2, '0')}`;

/** Where in the bar the music is (0 to 1, 0 on the beat); its own clock while the sound is off. */
function beatOf(s, dt, gap) {
  const m = audio.enabled && audio.ctx?.state === 'running' ? audio.barClock : null;
  if (m && m.gap > 0 && audio.ctx.currentTime - m.at < 6) return (((audio.ctx.currentTime - m.at) / m.gap) % 1 + 1) % 1;
  s.clock = (s.clock + dt / gap) % 1;
  return s.clock;
}
