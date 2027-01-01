import { audio } from '../engine/audio.js?v=12.1';
import { particles } from '../engine/particles.js?v=12.1';
export class CombatSystem {
  constructor() {
	this.score = 0;
	this.ink = 0;
	this.combo = 0;
	this.maxCombo = 0;
	this.stageMaxCombo = 0;
	this.comboTimer = 0;
	this.comboDuration = 3.2;
	this.totalKills = 0;
	this.inkDrops = [];
	this.simTime = 0;
	this.resetCombo();
  }
  resetRun(startingInk = 0) {
	this.score = 0;
	this.ink = startingInk;
	this.resetCombo();
	this.maxCombo = 0;
	this.stageMaxCombo = 0;
	this.totalKills = 0;
	this.inkDrops.length = 0;
	this.simTime = 0;
  }
  clearArena() {
	this.resetCombo();
	this.stageMaxCombo = 0;
	this.inkDrops.length = 0;
  }
  update(dt, player) {
	this.simTime += Math.max(0, Math.min(Number(dt) || 0, 0.1));
	if (this.combo > 0) {
	  this.comboTimer -= dt;
	  if (this.comboTimer <= 0) {
		this.resetCombo();
	  }
	}
	for (let i = this.inkDrops.length - 1; i >= 0; i--) {
	  const drop = this.inkDrops[i];
	  drop.life -= dt;
	  if (player && !player.isDead) {
		const dx = player.x - drop.x;
		const dy = (player.y - 30) - drop.y;
		const dist = Math.hypot(dx, dy);
		if (dist < 180) {
		  const pullSpeed = 450;
		  drop.vx += (dx / dist) * pullSpeed * dt;
		  drop.vy += (dy / dist) * pullSpeed * dt;
		}
		if (dist < 28) {
		  this.addInk(drop.value);
		  this.addScore(drop.value * 10);
		  audio.playInkPickup();
		  particles.createHitSparks(drop.x, drop.y, 4, '#44ddff');
		  this.inkDrops.splice(i, 1);
		  continue;
		}
	  }
	  drop.x += drop.vx * dt;
	  drop.y += drop.vy * dt;
	  drop.vy += 250 * dt;
	  if (drop.y > 0) {
		drop.y = 0;
		drop.vy = 0;
		drop.vx *= 0.9;
	  }
	  if (drop.life <= 0) {
		this.inkDrops.splice(i, 1);
	  }
	}
  }
  registerHit(amount, isCrit = false, move = '') {
	this.registerStrike(amount, 1, isCrit, move);
  }
  // A move outside your last two lifts the rank; the same one over and over stops lifting it.
  noteMove(move) {
	const [last, prior] = this.moves;
	this.repeats = move === last ? this.repeats + 1 : 1;
	if (move !== last) this.moves = [move, last];
	if (this.repeats > 5) {
	  this.variety--;
	  return 0.5;
	}
	if (!last || move === last || move === prior) return 1;
	this.variety += 2;
	return 1.5;
  }
  get rankPoints() { return Math.max(0, this.combo + this.variety); }
  get scoreMultiplier() { return 1 + Math.floor(this.rankPoints / 10) * 0.25; }
  registerStrike(totalApplied, hitCount = 1, isCrit = false, move = '') {
	const style = move ? this.noteMove(move) : 1;
	this.combo++;
	this.comboTimer = this.comboDuration;
	if (this.combo > this.maxCombo) {
	  this.maxCombo = this.combo;
	}
	if (this.combo > this.stageMaxCombo) {
	  this.stageMaxCombo = this.combo;
	}
	const crowdBonus = 1 + 0.08 * Math.max(0, hitCount - 1);
	this.addScore(Math.round(totalApplied * this.scoreMultiplier * crowdBonus * style));
	if (this.combo % 10 === 0) {
	  audio.playComboMilestone(this.combo);
	}
  }
  registerKill(zombie) {
	this.totalKills++;
	this.addScore(Math.round(zombie.scoreReward * this.scoreMultiplier));
	this.spawnInkDrop(zombie.x, zombie.y - 30, zombie.inkReward);
  }
  spawnInkDrop(x, y, value) {
	if (this.inkDrops.length >= 32) this.inkDrops.shift();
	this.inkDrops.push({
	  x,
	  y,
	  vx: (Math.random() - 0.5) * 120,
	  vy: -150 - Math.random() * 100,
	  value,
	  life: 15.0
	});
  }
  addScore(pts) {
	this.score += pts;
  }
  addInk(amount) {
	this.ink += amount;
  }
  spendInk(amount) {
	if (this.ink >= amount) {
	  this.ink -= amount;
	  return true;
	}
	return false;
  }
  resetCombo() {
	this.combo = 0;
	this.comboTimer = 0;
	this.variety = 0;
	this.repeats = 0;
	this.moves = [];
  }
  // Getting hit halves the chain and wipes the variety bonus. Returns the hits lost.
  breakCombo() {
	const before = this.combo;
	const timer = this.comboTimer;
	this.resetCombo();
	this.combo = before >> 1;
	if (this.combo) this.comboTimer = timer;
	return before - this.combo;
  }
  getRankTitle() {
	const info = this.rankFor(this.rankPoints);
	return this.repeats > 5 ? { rank: info.rank, title: 'MIX IT UP!' } : info;
  }
  rankFor(points) {
	if (points >= 30) return { rank: 'SSS', title: 'GODLIKE STICKMAN!' };
	if (points >= 22) return { rank: 'S', title: 'STICK-TACULAR!' };
	if (points >= 15) return { rank: 'A', title: 'ANIMATOR POWER!' };
	if (points >= 8) return { rank: 'B', title: 'BRUTAL CHAIN!' };
	if (points >= 4) return { rank: 'C', title: 'COMBO RUNNER!' };
	return { rank: 'D', title: 'NICE HIT' };
  }
  draw(ctx) {
	if (this.inkDrops.length === 0) return;
	ctx.save();
	ctx.fillStyle = '#44ddff';
	for (const drop of this.inkDrops) {
	  const bob = Math.sin(this.simTime * 8 + drop.x) * 3;
	  const x = drop.x;
	  const y = drop.y + bob;
	  ctx.globalAlpha = 0.22;
	  ctx.beginPath();
	  ctx.arc(x, y, 11, 0, Math.PI * 2);
	  ctx.fill();
	  ctx.globalAlpha = 1;
	  ctx.beginPath();
	  ctx.moveTo(x, y - 8);
	  ctx.quadraticCurveTo(x + 6, y, x + 6, y + 4);
	  ctx.arc(x, y + 4, 6, 0, Math.PI);
	  ctx.quadraticCurveTo(x - 6, y, x, y - 8);
	  ctx.closePath();
	  ctx.fill();
	}
	ctx.restore();
  }
}
export const combat = new CombatSystem();
