// The campaign already owns the keys, stage clear, and exit. This little
// drawing only listens, so retries and stage selection need no saved state.
const KEYS = [5, 10, 11];
const NOTES = [14, 18, 23, 27];
const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(x, hi));

export class DoorMotif {
  constructor(game) {
    this.game = game;
    game.comboCam.onMeleeContact = player => {
      if (this.stage === 1 && player === game.player && this.started == null && this.available()) {
        this.started = game.stageManager.stageTime;
      }
    };
    game.comboCam.onBossDefeat = enemy => {
      if (this.stage === 34 && enemy?.type === 'h4c3r' && enemy.isDead && enemy.hp <= 0 && this.available()) {
        this.defeated = true;
      }
    };
  }

  begin() {
    const stage = this.game.stageManager.currentStage;
    this.stage = stage === 1 || stage === 34 || KEYS.includes(stage) || NOTES.includes(stage) ? stage : 0;
    this.started = null;
    this.defeated = false;
  }

  available() {
    const { route, player, state, stageManager, creativeMode } = this.game;
    return state === 'PLAYING' && route?.active && !route.sideMode && !creativeMode &&
      route.mega?.mode === 'campaign' && player && !player.isDead &&
      !stageManager.isTrophyRoom && stageManager.currentStage === this.stage;
  }

  draw(ctx, camera, width, height, portalZ = 0) {
    if (!this.stage || !this.available()) return;
    const { game, stage } = this;
    const { route, comboCam, stageManager } = game;
    const final = stage === 34;
    if (this.started == null) {
      if (stage === 1 || !route.cleared || !stageManager.exitDoor.isOpen || route.mega?.perkPickerOpen ||
          (final && !this.defeated)) return;
      this.started = stageManager.stageTime;
    }
    const age = stageManager.stageTime - this.started;
    const lifetime = final ? 1.65 : stage === 1 ? 2.25 : 2.8;
    if (age > lifetime) {
      this.stage = 0;
      return;
    }
    const remaining = final && stageManager.exitFocusTimer > 0
      ? Math.min(lifetime - age, stageManager.exitFocusTimer)
      : lifetime - age;
    paint(ctx, camera, width, height, portalZ, game, stage, age, remaining, comboCam.reducedMotion);
  }
}

const INK = '#181937';
const GOLD = '#ffbf35';
const PAPER = '#fff8d8';
const COLORS = ['#55dbff', '#68edaa', '#bf9aff', GOLD];
// The missing edges run up the left post, across, down, then back to the start.
const EDGES = [
  [-22,30, -21,-1, -23,-31],
  [-23,-31, -1,-32, 21,-31],
  [21,-31, 22,-7, 21,30],
  [21,30, -5,31, -22,30]
];

function path(ctx, xy, stroke, width, fill) {
  ctx.beginPath();
  ctx.moveTo(xy[0], xy[1]);
  for (let i = 2; i < xy.length; i += 2) ctx.lineTo(xy[i], xy[i+1]);
  if (fill) {
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.lineWidth = width;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

function spark(ctx, x, y, r, color) {
  path(ctx, [x,y-r, x+2,y-2, x+r*.8,y, x+2,y+2, x,y+r, x-2,y+2, x-r*.8,y, x-2,y-2], INK, 1.5, color);
}

function pencil(ctx, x, y) {
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(-.87);
  path(ctx, [0,0, 13,-5, 52,-5, 55,-3, 55,3, 52,5, 13,5], INK, 2.5, '#ff8c19');
  path(ctx, [14,-2, 42,-2], '#ffe578', 2);
  path(ctx, [0,0, 13,-5, 13,5], INK, 1, '#ffdfab');
  path(ctx, [0,0, 6,-2, 6,2], null, 0, INK);
  path(ctx, [43,-5, 48,-5, 48,5, 43,5], INK, 1, '#c5d7ed');
  path(ctx, [48,-4, 52,-4, 54,-2, 54,2, 52,4, 48,4], null, 0, '#ff7d98');
  ctx.restore();
}

function emblem(ctx, stage) {
  if (stage === 1) {
    // The middle of a key has gone missing.
    path(ctx, [-8,1, -5,-3], GOLD, 4);
    path(ctx, [3,-5, 11,-13, 15,-9], GOLD, 4);
    path(ctx, [-7,0, -14,0, -17,6, -14,11, -7,12, -3,7, -5,2], GOLD, 3);
  } else if (stage === 14) {
    path(ctx, [-12,-8, -6,-2, 0,-12, 6,-2, 12,-8, 9,7, -9,7], INK, 2, GOLD);
    path(ctx, [-8,10, 8,10], GOLD, 2);
  } else if (stage === 18) {
    spark(ctx, 0,-3,13,GOLD);
    spark(ctx, 10,10,5,PAPER);
  } else if (stage === 23) {
    for (let i = 0; i < 6; i++) {
      ctx.rotate(Math.PI / 3);
      path(ctx, [0,0, 0,-14], '#89eaff', 2);
      path(ctx, [-4,-11, 0,-8, 4,-11], '#89eaff', 2);
    }
  } else if (stage === 27) {
    path(ctx, [-7,7, -7,-8, 9,-12, 9,4], '#ff9979', 3);
    path(ctx, [-7,-4, 9,-8], '#ff9979', 2);
    for (const x of [-10,6]) {
      ctx.beginPath();
      ctx.arc(x, x < 0 ? 8 : 5, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#ff9979';
      ctx.fill();
    }
  } else {
    ctx.beginPath();
    ctx.arc(-6,4,6,0,Math.PI * 2);
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 4;
    ctx.stroke();
    path(ctx, [-1,0, 11,-12, 15,-8], GOLD, 4);
    path(ctx, [6,-7, 9,-4], GOLD, 3);
  }
}

function drawPage(ctx, stage, progress) {
  const key = KEYS.indexOf(stage);
  const final = stage === 34;
  const active = final ? 3 : key;
  const count = stage === 1 ? 0 : active >= 0 ? active + 1 : 3;
  ctx.lineJoin = ctx.lineCap = 'round';
  // A torn page with the same blue ruling as the chapter-one notebook.
  path(ctx, [-38,-45, 23,-46, 38,-32, 39,45, -36,48], INK, 4, PAPER);
  for (let y = -35; y < 45; y += 11) path(ctx, [-36,y, y < -32 ? 24 : 36,y-2], '#c1e1ea', 1);
  path(ctx, [23,-46, 24,-31, 38,-32], INK, 2, '#96c8df');
  path(ctx, [-32,-42, -31,45], '#e58a85', 1);
  path(ctx, [-22,30, -23,-31, 21,-31, 21,30], INK, 2, '#303751');
  for (let i = 0; i < 4; i++) {
    const edge = EDGES[i];
    ctx.setLineDash([4,5]);
    path(ctx, edge, '#9494ab', 3);
    ctx.setLineDash([]);
    if (i >= count) continue;
    const fraction = i === active ? progress : 1;
    const x = edge[0] + (edge[4] - edge[0]) * fraction;
    const y = edge[1] + (edge[5] - edge[1]) * fraction;
    const stroke = fraction < 1 ? [edge[0],edge[1], x,y] : edge;
    path(ctx, stroke, INK, 7);
    path(ctx, stroke, COLORS[i], 4);
  }
  if (final && progress >= 1) {
    // A window, a pitched roof and a little path home.
    path(ctx, [-18,27, -19,-27, 18,-27, 18,27], null, 0, '#9deee9');
    path(ctx, [-18,27, -18,10, 18,8, 18,27], null, 0, '#76cf97');
    path(ctx, [-12,27, -2,8, 2,8, 14,27], null, 0, PAPER);
    path(ctx, [-10,-3, -10,10, 10,10, 10,-3, 0,-14], INK, 2, '#ffe288');
    path(ctx, [-13,-3, 0,-15, 13,-3], INK, 3);
    path(ctx, [-3,9, -3,2, 3,2, 3,9], INK, 1, '#f97546');
    spark(ctx, 17,-26,9,PAPER);
  } else {
    path(ctx, [-17,23, -16,-25, 14,-22, 14,26], '#69769a', 1.7);
    path(ctx, [12,4, 9,4], PAPER, 3.5);
    emblem(ctx, stage);
  }
  if (stage === 1) {
    path(ctx, [-26,29, -23,30, -22,18], GOLD, 3);
    path(ctx, [11,-31, 21,-31, 21,-23], GOLD, 3);
  }
  if (key >= 0) {
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * 12;
      path(ctx, [x-4,38, x,34, x+4,38, x,42], INK, 1.6, i <= key ? COLORS[i] : '#dedcd5');
    }
  }
  if (active >= 0 && progress < 1) {
    const e = EDGES[active];
    pencil(ctx, e[0]+(e[4]-e[0])*progress, e[1]+(e[5]-e[1])*progress);
  } else if (stage === 1) pencil(ctx, 17,22);
  else if (active >= 0) spark(ctx, -32, -36, 8, GOLD);
}

function paint(ctx, camera, width, height, portalZ, game, stage, age, remaining, reduced) {
  const final = stage === 34;
  const scale = clamp(Math.min(width / 680, height / 500), .65, final ? 1.35 : 1.05);
  const progress = reduced ? 1 : clamp((age - .06) / (final ? .55 : .9));
  const player = game.player;
  const hero = camera.worldToScreen(player.x, player.y - 40, player.z);
  const heroX = hero.x, heroY = hero.y;
  const portrait = width <= 500 && height > width;
  let x = width * (heroX > width * .57 ? .25 : .75);
  let y = height * .475;
  if (portrait) {
    // Leave room for the mission strip and the touch players' row of allies.
    y = clamp(height * (heroY > height * .57 ? .38 : .625), 254, height - 290);
  } else if (stage === 1) {
    const behind = heroX - player.facing * 170 * scale;
    x = behind > 78 && behind < width - 92 ? behind
      : clamp(heroX + player.facing * 245 * scale, 78, width - 92);
  }
  ctx.save();
  if (!reduced) ctx.globalAlpha *= Math.min(clamp(age/.1), clamp(remaining/.26));
  if (final) {
    // Project the actual door. When it is off screen, land on the same
    // guide as the stage renderer. Projection adapters reuse one point.
    const door = game.stageManager.exitDoor;
    const guide = camera.worldToScreen(door.x, door.y - 50);
    const outside = guide.x < 24 || guide.x > width - 24;
    const left = guide.x < 0;
    const exitX = outside ? (left ? 54 : width-54) : guide.x;
    const exitY = outside ? clamp(guide.y,120,height-118) : guide.y;
    const portal = camera.worldToScreen(door.x, door.y - 50, portalZ || 0);
    const tx = outside ? exitX : portal.x;
    const ty = outside ? exitY : portal.y;
    const gap = 186 * scale;
    const leftX = tx - gap, rightX = tx + gap;
    const useRight = leftX < 62 || (rightX < width-77 && heroX < tx);
    x = clamp(useRight ? rightX : leftX, 62, width-77);
    if (portrait && Math.abs(y-ty) > 58) {
      x = clamp(tx, 62, width-64);
    } else if (!portrait && Math.abs(heroX - x) < 124 * scale && Math.abs(heroY - y) < 120 * scale) {
      // Beside the portal, drop the sketch below the actor.
      x = clamp(tx, 62, width-77);
      y = height * .635;
    }
    if (progress >= 1) {
      ctx.lineCap = 'round';
      ctx.setLineDash([3,6]);
      path(ctx, [x,y, tx,ty], '#ffcf5d', 3);
      ctx.setLineDash([]);
      if (!outside) spark(ctx, tx,ty,13,GOLD);
    }
  }
  ctx.translate(x,y);
  ctx.scale(scale,scale);
  ctx.rotate(-.085);
  drawPage(ctx, stage, progress);
  ctx.restore();
}
