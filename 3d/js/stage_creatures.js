// Stage residents inhabit existing wave slots. Keeping z.type and z.behavior
// intact preserves goals, ally targeting, rewards and the crowd attack cap.
const RESIDENTS = {
  2: { type: 'crawler', id: 'flipbook', name: 'Flipbook', tip: 'Strike as its pages fold for a dash.' },
  6: { type: 'boom_bug', id: 'tick', name: 'Tin Tick', tip: 'Back away when the lid rattles.' },
  7: { type: 'crawler', id: 'newt', name: 'Cinder Newt', tip: 'Jump over its low, fiery leap.' },
  12: { type: 'stalker', id: 'moth', name: 'Tab Moth', tip: 'Roll under its glide, then turn and strike.' },
  23: { type: 'crawler', id: 'pup', name: 'Frost Pup', tip: 'Dodge its dash and catch it skidding.' },
  30: { type: 'runner', id: 'bat', name: 'Bass Bat', tip: 'Hit Skip near a bat, then uppercut it.' }
};

export function stageCreatureInfo(stage) {
  return RESIDENTS[stage] || null;
}

export function assignCreature(z, stage) {
  const resident = stageCreatureInfo(stage);
  if (!resident || !z || z.isBoss || z.type !== resident.type) return false;
  z.stageCreature = resident.id;
  return true;
}

export function creatureFor(z) {
  return z?.stageCreature || null;
}

// Read contact speed before crowd steering blends in the previous frame.
// Adjust movement only. The original timers and contact checks still
// decide damage and a hit, hook or stun can interrupt the move as usual.
export function stepCreature(z, dt) {
  if (!(dt > 0)) return;
  if (z.hurtTimer > 0 || z.stunTimer > 0 || z.hookPullTimer > 0 || z.isDead) {
    z._residentMove = false;
    z._skid = 0;
    return;
  }
  switch (z.stageCreature) {
    case 'flipbook': {
      const folding = z._lungeTell && z.windupTimer > 0;
      if (folding && !z._residentMove) z._windupTotal = z.windupTimer += .14;
      z._residentMove = folding;
      break;
    }
    case 'tick': {
      const rattling = z.actionPhase === 'windup';
      if (rattling && !z._residentMove) {
        z.actionDuration += .18;
        z.actionTimer += .18;
      }
      z._residentMove = rattling;
      break;
    }
    case 'newt': {
      const dashing = z.crawlerDashTimer > 0;
      if (dashing && !z._residentMove && z.isGrounded) z.vy = -165;
      z._residentMove = dashing;
      break;
    }
    case 'moth':
      if (z.leapActive && !z._residentMove) {
        z.vy *= 1.24;
        z.vx *= .74;
      }
      z._residentMove = z.leapActive;
      break;
    case 'pup': {
      // Contact brakes the core dash to one quarter speed. A miss keeps
      // its full velocity, then a short, harmless slide carries it past.
      const dashing = z.crawlerDashTimer > 0;
      if (!dashing && z._residentMove) {
        if (Math.abs(z.vx) > z.speed * 1.5) {
          z._skid = .2;
          z._skidVx = z.vx * .7;
        } else {
          z._walkVx = z.vx;
        }
      }
      z._residentMove = dashing;
      if (z._skid > 0) {
        z.vx = z._skidVx * z._skid / .2;
        z._skid = Math.max(0, z._skid - dt);
      }
      break;
    }
  }
}

export function creaturePose(z, reduced = false, out = {}) {
  const charging = z.actionPhase === 'windup' && z.actionDuration > 0;
  const windup = charging ? z.actionTimer / z.actionDuration
    : z.windupTimer > 0 ? z.windupTimer / (z._windupTotal || .3) : 1;
  out.time = reduced ? 0 : z.animTimer || 0;
  out.speed = Math.min(1, Math.abs(z.vx || 0) / (z.speed || 180));
  out.cycle = out.time * 11;
  out.windup = Math.max(0, Math.min(1, 1 - windup));
  out.air = z.isGrounded === false;
  out.stunned = z.stunTimer > 0;
  out.hurt = z.isHurt || z.hurtTimer > 0;
  out.charging = charging || z.windupTimer > 0;
  return out;
}
