const edges = new Map();
/** The line around a figure: ink, or a pale one around somebody who is nearly black. */
function edgeOf(color) {
  let edge = edges.get(color);
  if (!edge) {
	const n = parseInt(color.slice(1, 7), 16);
	edge = (n >> 16) * 0.3 + (n >> 8 & 255) * 0.59 + (n & 255) * 0.11 < 42 ? '#c9d3e6' : '#1a1c2e';
	edges.set(color, edge);
  }
  return edge;
}
export class StickFigureRenderer {
  constructor(color = '#ff7700', strokeWidth = 5, scale = 1.0, isHollowHead = false) {
	this.color = color;
	this.strokeWidth = strokeWidth;
	this.scale = scale;
	this.glowColor = null;
	this.isHunched = false;
	this.isZombie = false;
	this.isHollowHead = isHollowHead;
	this.boneScratch = createBoneScratch();
  }
  draw(ctx, state) {
	const {
	  x, y, facing, pose, animTimer, isGrounded, isHurt,
	  isAwakened, weaponType, weaponAngle, scale = 1.0, alpha = 1.0,
	  squashX = 1.0, squashY = 1.0, leanAngle = 0, actionPhase = null,
	  suppressGlow = false, drawProgress = 1
	} = state;
	const reveal = Math.max(0, Math.min(1, drawProgress));
	const hasActionPhase = Number.isFinite(actionPhase);
	const easedActionPhase = hasActionPhase ? smoothstep(actionPhase) : 0;
	const clip = hasActionPhase && !isHurt && !this.isZombie && state.contactPhase > 0 && state.contactPhase < 1 && STRIKES[pose];
	const frame = clip ? strikeTime(actionPhase, state.contactPhase) : 0;
	const authoredLean = !clip && hasActionPhase && (pose === 'weapon_slash' || pose?.startsWith('attack'))
	  ? -0.07 + easedActionPhase * 0.15
	  : 0;
	ctx.save();
	ctx.globalAlpha = alpha;
	ctx.translate(x, y);
	ctx.rotate((leanAngle + authoredLean) * (facing >= 0 ? 1 : -1));
	ctx.scale(facing * scale * this.scale * squashX, scale * this.scale * squashY);
	if (isAwakened) {
	  ctx.shadowColor = '#ffbb00';
	  ctx.shadowBlur = 28;
	} else if (this.isZombie && !suppressGlow) {
	  ctx.shadowColor = 'rgba(30, 160, 30, 0.45)';
	  ctx.shadowBlur = 10;
	} else if (this.isZombie) {
	  ctx.shadowColor = 'transparent';
	  ctx.shadowBlur = 0;
	}
	ctx.lineCap = 'round';
	ctx.lineJoin = 'round';
	const bones = clip
	  ? strikeBones(this.boneScratch, clip, frame)
	  : this.computePoseBones(pose, animTimer, isGrounded, isHurt, state.stridePhase, state.rollAngle);
	if (weaponType === 'pencil' && pose === 'idle' && !isHurt) bones.handR.y -= 7;
	if (!clip && hasActionPhase) applyActionEnvelope(bones, easedActionPhase);
	if (pose !== 'idle' || isHurt || !isGrounded) applyLineBoil(bones, animTimer, x);
	this.gear?.(ctx, bones, state, false);
	// A line of ink around the whole figure keeps it readable on any wall; the glow is the ink's
	if (alpha > 0.8) {
	  this.drawBody(ctx, bones, pose, reveal, edgeOf(this.color), this.strokeWidth + 5.5);
	  ctx.shadowBlur = 0;
	}
	this.drawBody(ctx, bones, pose, reveal, this.color, this.strokeWidth);
	if (this.officeTie && reveal >= 0.4) {
	  ctx.save();
	  ctx.translate(bones.neck.x + 2, bones.neck.y + 4);
	  ctx.rotate(-0.16 + (pose === 'zombie_walk' ? 0.24 * Math.sin(animTimer * 8 - 0.6) : 0));
	  ctx.shadowBlur = 0;
	  ctx.fillStyle = '#ff685b';
	  ctx.strokeStyle = '#742332';
	  ctx.lineWidth = 1;
	  ctx.beginPath();
	  ctx.moveTo(-4, 0);
	  ctx.lineTo(4, 0);
	  ctx.lineTo(1.5, 5);
	  ctx.lineTo(4, 17);
	  ctx.lineTo(0, 21);
	  ctx.lineTo(-4, 17);
	  ctx.lineTo(-1.5, 5);
	  ctx.closePath();
	  ctx.fill();
	  ctx.stroke();
	  ctx.restore();
	}
	if (reveal < 0.82) {
	} else if (isAwakened) {
	  ctx.fillStyle = '#ffffff';
	  ctx.shadowColor = '#ffffff';
	  ctx.shadowBlur = 14;
	  ctx.beginPath();
	  ctx.arc(bones.head.x + 4, bones.head.y - 2, 4, 0, Math.PI * 2);
	  ctx.fill();
	  ctx.fillStyle = '#ffea00';
	  ctx.beginPath();
	  ctx.arc(bones.head.x + 5, bones.head.y - 2, 2, 0, Math.PI * 2);
	  ctx.fill();
	} else if (this.isZombie) {
	  ctx.fillStyle = '#ff1122';
	  if (!suppressGlow) {
		ctx.shadowColor = '#ff0000';
		ctx.shadowBlur = 10;
	  } else {
		ctx.shadowColor = 'transparent';
		ctx.shadowBlur = 0;
	  }
	  ctx.beginPath();
	  ctx.arc(bones.head.x + 4, bones.head.y - 3, 3.5, 0, Math.PI * 2);
	  ctx.fill();
	  ctx.fillStyle = '#ffee33';
	  ctx.beginPath();
	  ctx.arc(bones.head.x + 5, bones.head.y - 3, 1.5, 0, Math.PI * 2);
	  ctx.fill();
	  ctx.strokeStyle = '#ffffff';
	  ctx.lineWidth = 1.6;
	  ctx.beginPath();
	  ctx.moveTo(bones.head.x + 2, bones.head.y + 4);
	  ctx.lineTo(bones.head.x + 6, bones.head.y + 3);
	  ctx.moveTo(bones.head.x + 4, bones.head.y + 3);
	  ctx.lineTo(bones.head.x + 4, bones.head.y + 6);
	  ctx.stroke();
	} else if (isHurt) {
	  ctx.strokeStyle = '#ffffff';
	  ctx.lineWidth = 2;
	  ctx.beginPath();
	  ctx.moveTo(bones.head.x + 2, bones.head.y - 4);
	  ctx.lineTo(bones.head.x + 6, bones.head.y);
	  ctx.moveTo(bones.head.x + 6, bones.head.y - 4);
	  ctx.lineTo(bones.head.x + 2, bones.head.y);
	  ctx.stroke();
	} else if (pose.startsWith('attack') || pose === 'weapon_slash' || pose === 'dive_kick') {
	  ctx.strokeStyle = '#ffffff';
	  ctx.lineWidth = 2.2;
	  ctx.beginPath();
	  ctx.moveTo(bones.head.x + 1, bones.head.y - 4);
	  ctx.lineTo(bones.head.x + 7, bones.head.y - 1);
	  ctx.stroke();
	}
	if (weaponType && reveal >= 1 && pose !== 'roll') {
	  let angle = weaponAngle !== undefined ? weaponAngle : -0.6;
	  if (weaponType === 'pencil' && weaponAngle === undefined) {
		// Carry the pencil clear of the face. Let the point lag behind a stride.
		if (pose === 'run') angle = -1.14 + 0.09 * Math.sin((state.stridePhase ?? animTimer * 14) * 2 - 0.6);
		else if (pose === 'idle') angle = 0.38 + 0.009 * breath(animTimer - 0.24);
		else if (pose === 'jump_rise' || pose === 'jump_fall') angle = 0.52;
	  }
	  if (pose === 'weapon_slash') {
		angle = hasActionPhase ? -1.12 + easedActionPhase * 2.47 : 1.35;
	  } else if (pose.startsWith('attack')) {
		angle = -1.1;
		if (clip && weaponType === 'pencil') {
		  angle = pose === 'attack_cross' ? 1.27 : -.95;
		  if (pose === 'attack_uppercut') angle = 1.28 - .8 * smoothstep(frame - 1);
		}
	  }
	  this.drawWeapon(ctx, bones.handR, weaponType, angle, isAwakened, !!clip);
	  if (weaponType === 'vira_blades') {
		this.drawWeapon(ctx, bones.handL, weaponType, -angle * 0.85, isAwakened);
	  }
	}
	this.gear?.(ctx, bones, state, true);
	ctx.restore();
  }
  drawBody(ctx, bones, pose, reveal, color, width) {
	ctx.strokeStyle = color;
	ctx.lineWidth = width;
	if (reveal >= 0.12) this.drawLimb(ctx, bones.hip, bones.kneeL, bones.footL);
	if (reveal >= 0.26) this.drawLimb(ctx, bones.hip, bones.kneeR, bones.footR);
	if (reveal >= 0.4) {
	  ctx.beginPath();
	  ctx.moveTo(bones.hip.x, bones.hip.y);
	  if (this.isHunched) {
		ctx.quadraticCurveTo(bones.hip.x + 12, (bones.hip.y + bones.neck.y) * 0.5, bones.neck.x, bones.neck.y);
	  } else if (pose === 'run' || pose === 'jump_rise') {
		ctx.quadraticCurveTo((bones.hip.x + bones.neck.x) * 0.5 + 4, (bones.hip.y + bones.neck.y) * 0.5, bones.neck.x, bones.neck.y);
	  } else if (pose === 'attack_kick' || pose === 'dive_kick') {
		ctx.quadraticCurveTo((bones.hip.x + bones.neck.x) * 0.5 - 5, (bones.hip.y + bones.neck.y) * 0.5, bones.neck.x, bones.neck.y);
	  } else {
		ctx.lineTo(bones.neck.x, bones.neck.y);
	  }
	  ctx.stroke();
	}
	if (reveal >= 0.55) this.drawLimb(ctx, bones.neck, bones.elbowL, bones.handL);
	if (reveal >= 0.68) this.drawLimb(ctx, bones.neck, bones.elbowR, bones.handR);
	if (reveal >= 0.82) {
	  ctx.beginPath();
	  ctx.arc(bones.head.x, bones.head.y, bones.headRadius, 0, Math.PI * 2);
	  if (this.isHollowHead) {
		ctx.stroke();
	  } else {
		ctx.fillStyle = color;
		ctx.fill();
		ctx.stroke();
	  }
	}
  }
  drawLimb(ctx, start, mid, end) {
	ctx.beginPath();
	ctx.moveTo(start.x, start.y);
	ctx.lineTo(mid.x, mid.y);
	ctx.lineTo(end.x, end.y);
	ctx.stroke();
  }
  drawWeapon(ctx, handPos, weaponType, angle, isAwakened, striking) {
	ctx.save();
	ctx.translate(handPos.x, handPos.y);
	ctx.rotate(angle);
	if (weaponType === 'pencil') {
	  if (striking) ctx.translate(0, -14);
	  ctx.fillStyle = isAwakened ? '#fff176' : '#ffb74d';
	  ctx.fillRect(-7, -68, 4, 68);
	  ctx.fillStyle = isAwakened ? '#ffee33' : '#ff9800';
	  ctx.fillRect(-3, -68, 6, 68);
	  ctx.fillStyle = isAwakened ? '#fbc02d' : '#e65100';
	  ctx.fillRect(3, -68, 4, 68);
	  ctx.strokeStyle = isAwakened ? '#f57f17' : '#bf360c';
	  ctx.lineWidth = 1.2;
	  ctx.beginPath();
	  ctx.moveTo(-3, -68); ctx.lineTo(-3, 0);
	  ctx.moveTo(3, -68); ctx.lineTo(3, 0);
	  ctx.stroke();
	  ctx.fillStyle = '#ffcc80';
	  ctx.beginPath();
	  ctx.moveTo(-7, -68);
	  ctx.lineTo(7, -68);
	  ctx.lineTo(0, -92);
	  ctx.closePath();
	  ctx.fill();
	  ctx.fillStyle = '#212121';
	  ctx.beginPath();
	  ctx.moveTo(-3.5, -78);
	  ctx.lineTo(3.5, -78);
	  ctx.lineTo(0, -92);
	  ctx.closePath();
	  ctx.fill();
	  ctx.fillStyle = '#ffffff';
	  ctx.beginPath();
	  ctx.arc(-0.5, -84, 1.2, 0, Math.PI * 2);
	  ctx.fill();
	  ctx.fillStyle = '#b0bec5';
	  ctx.fillRect(-7, 0, 14, 8);
	  ctx.fillStyle = '#78909c';
	  ctx.fillRect(-7, 3, 14, 2);
	  ctx.fillStyle = '#ff80ab';
	  ctx.beginPath();
	  ctx.roundRect ? ctx.roundRect(-7, 8, 14, 14, [0, 0, 4, 4]) : ctx.fillRect(-7, 8, 14, 14);
	  ctx.fill();
	} else if (weaponType === 'staff') {
	  ctx.fillStyle = isAwakened ? '#ffee33' : '#d32f2f';
	  ctx.fillRect(-4.5, -70, 9, 140);
	  ctx.fillStyle = '#ffd700';
	  ctx.fillRect(-5.5, -70, 11, 12);
	  ctx.fillRect(-5.5, 58, 11, 12);
	  ctx.fillRect(-5.5, -6, 11, 12);
	  ctx.strokeStyle = '#ffffff';
	  ctx.lineWidth = 1.2;
	  ctx.beginPath();
	  ctx.moveTo(-5.5, -4); ctx.lineTo(5.5, 4);
	  ctx.moveTo(-5.5, 0); ctx.lineTo(5.5, 8);
	  ctx.stroke();
	} else if (weaponType === 'eraser') {
	  ctx.fillStyle = '#ff80ab';
	  ctx.fillRect(-18, -44, 36, 54);
	  ctx.fillStyle = '#f50057';
	  ctx.fillRect(14, -44, 4, 54);
	  ctx.strokeStyle = '#ffffff';
	  ctx.lineWidth = 2;
	  ctx.strokeRect(-18, -44, 36, 54);
	} else if (weaponType === 'vira_blades') {
	  ctx.fillStyle = '#111111';
	  ctx.fillRect(-3, -12, 6, 22);
	  ctx.fillStyle = '#ff0033';
	  ctx.fillRect(-7, -12, 14, 5);
	  ctx.shadowColor = '#ff0033';
	  ctx.shadowBlur = 22;
	  ctx.fillStyle = '#ff1744';
	  ctx.beginPath();
	  ctx.moveTo(-5, -12);
	  ctx.lineTo(5, -12);
	  ctx.lineTo(1.5, -84);
	  ctx.lineTo(-1.5, -84);
	  ctx.closePath();
	  ctx.fill();
	  ctx.fillStyle = '#ffffff';
	  ctx.beginPath();
	  ctx.moveTo(-2, -12);
	  ctx.lineTo(2, -12);
	  ctx.lineTo(0.8, -78);
	  ctx.lineTo(-0.8, -78);
	  ctx.closePath();
	  ctx.fill();
	}
	ctx.restore();
  }
  computePoseBones(pose, timer, isGrounded, isHurt, stridePhase, rollAngle) {
	const bones = this.boneScratch;
	resetBoneScratch(bones);
	if (this.isHunched) {
	  bones.neck.x += 8;
	  bones.shoulder.x += 8;
	  bones.head.x += 14;
	  bones.head.y += 4;
	}
	if (isHurt) {
	  bones.head.x -= 12;
	  bones.neck.x -= 8;
	  bones.hip.x -= 4;
	  setPoint(bones.handL, -18, -35);
	  setPoint(bones.handR, -12, -40);
	  setPoint(bones.footL, -14, 0);
	  setPoint(bones.footR, 4, 0);
	  return bones;
	}
	if (STATIC_LIMBS[pose]) setLimbs(bones, STATIC_LIMBS[pose]);
	switch (pose) {
	  case 'zombie_idle': {
		const bob = Math.sin(timer * 3) * 3;
		bones.head.y += bob;
		bones.neck.x += 8;
		bones.head.x += 12;
		setPoint(bones.elbowL, 12, -30 + bob);
		setPoint(bones.handL, 22, -32 + bob);
		setPoint(bones.elbowR, 8, -24 - bob);
		setPoint(bones.handR, 18, -26 - bob);
		break;
	  }
	  case 'zombie_walk': {
		const t = timer * 8;
		const legSwing = Math.sin(t);
		bones.neck.x += 10;
		bones.head.x += 14;
		bones.head.y += Math.abs(Math.sin(t)) * 2.5;
		setPoint(bones.kneeL, legSwing * 12, -10);
		setPoint(bones.footL, legSwing * 18, Math.max(-6, -legSwing * 6));
		setPoint(bones.kneeR, -legSwing * 12, -10);
		setPoint(bones.footR, -legSwing * 18, Math.max(-6, legSwing * 6));
		const armBob = Math.sin(timer * 4) * 3;
		setPoint(bones.elbowL, 16, -34 + armBob);
		setPoint(bones.handL, 28, -38 + armBob);
		setPoint(bones.elbowR, 12, -28 - armBob);
		setPoint(bones.handR, 24, -32 - armBob);
		if (this.officeTie && isGrounded) {
		  const dip = Math.max(0, legSwing) * 3;
		  bones.neck.y += dip;
		  bones.head.y += dip;
		  bones.handR.y += 5 + dip;
		  bones.footR.x *= 0.67;
		}
		break;
	  }
	  case 'idle': {
		bones.neck.y += 1.45 * breath(timer);
		bones.head.y += 1.3 * breath(timer - 0.07);
		const arms = breath(timer - 0.16);
		const width = 12 - 0.55 * arms;
		setPoint(bones.elbowL, -width, -32 + arms);
		setPoint(bones.handL, -10, -18 + 0.65 * arms);
		setPoint(bones.elbowR, width, -32 + arms);
		setPoint(bones.handR, 10, -18 + 0.65 * arms);
		break;
	  }
	  case 'run': {
		const t = stridePhase ?? timer * 14;
		const swing = Math.cos(t);
		const lift = Math.sin(t);
		bones.neck.x += 6;
		bones.head.x += 8;
		bones.head.y -= Math.abs(lift) * 3;
		setPoint(bones.kneeL, swing * 12 + 5, -12 - Math.max(0, -lift * 9));
		setPoint(bones.footL, swing * 23, Math.min(0, lift * 14));
		setPoint(bones.kneeR, -swing * 12 + 5, -12 - Math.max(0, lift * 9));
		setPoint(bones.footR, -swing * 23, Math.min(0, -lift * 14));
		setPoint(bones.elbowL, -swing * 16, -30);
		setPoint(bones.handL, -swing * 23 + 7, -25 - 9 * swing * swing);
		setPoint(bones.elbowR, swing * 13, -30);
		setPoint(bones.handR, swing * 16 + 5, -21 - 6 * swing * swing);
		break;
	  }
	  case 'jump_rise': {
		bones.head.y -= 4;
		setPoint(bones.kneeL, -10, -15);
		setPoint(bones.footL, -8, -6);
		setPoint(bones.kneeR, 8, -18);
		setPoint(bones.footR, 12, -8);
		setPoint(bones.elbowL, -16, -45);
		setPoint(bones.handL, -18, -58);
		setPoint(bones.elbowR, 16, -45);
		setPoint(bones.handR, 18, -58);
		break;
	  }
	  case 'jump_fall': {
		setPoint(bones.kneeL, -12, -6);
		setPoint(bones.footL, -10, 4);
		setPoint(bones.kneeR, 6, -4);
		setPoint(bones.footR, 8, 6);
		setPoint(bones.elbowL, -18, -35);
		setPoint(bones.handL, -22, -25);
		setPoint(bones.elbowR, 18, -35);
		setPoint(bones.handR, 22, -25);
		break;
	  }
	  case 'wall_slide': {
		bones.head.x -= 4;
		setPoint(bones.elbowL, 14, -38);
		setPoint(bones.handL, 20, -40);
		setPoint(bones.elbowR, -8, -28);
		setPoint(bones.handR, -12, -16);
		setPoint(bones.kneeL, 12, -14);
		setPoint(bones.footL, 18, -4);
		setPoint(bones.kneeR, -4, -8);
		setPoint(bones.footR, 0, 0);
		break;
	  }
	  case 'crouch': {
		bones.head.y += 18;
		bones.neck.y += 14;
		bones.hip.y += 10;
		setPoint(bones.kneeL, -14, -4);
		setPoint(bones.footL, -18, 0);
		setPoint(bones.kneeR, 14, -4);
		setPoint(bones.footR, 18, 0);
		setPoint(bones.elbowL, -14, -16);
		setPoint(bones.handL, -16, -2);
		setPoint(bones.elbowR, 14, -16);
		setPoint(bones.handR, 16, -2);
		break;
	  }
	  case 'roll': {
		const rot = (rollAngle ?? timer * Math.PI * 6) - 1.2;
		const cx = 0;
		const cy = -26;
		const r = 16;
		setPoint(bones.hip, cx + Math.cos(rot + Math.PI) * 8, cy + Math.sin(rot + Math.PI) * 8);
		setPoint(bones.neck, cx + Math.cos(rot) * 12, cy + Math.sin(rot) * 12);
		setPoint(bones.shoulder, bones.neck.x, bones.neck.y);
		setPoint(bones.head, cx + Math.cos(rot) * 18, cy + Math.sin(rot) * 12);
		setPoint(bones.kneeL, cx + Math.cos(rot + 2.2) * r, cy + Math.sin(rot + 2.2) * r);
		setPoint(bones.footL, cx + Math.cos(rot + 2.6) * (r + 4), cy + Math.sin(rot + 2.6) * (r + 4));
		setPoint(bones.kneeR, cx + Math.cos(rot + 3.4) * r, cy + Math.sin(rot + 3.4) * r);
		setPoint(bones.footR, cx + Math.cos(rot + 3.8) * (r + 4), cy + Math.sin(rot + 3.8) * (r + 4));
		setPoint(bones.elbowL, cx + Math.cos(rot + 0.8) * (r - 2), cy + Math.sin(rot + 0.8) * (r - 2));
		setPoint(bones.handL, cx + Math.cos(rot + 1.2) * r, cy + Math.sin(rot + 1.2) * r);
		setPoint(bones.elbowR, cx + Math.cos(rot + 5.2) * (r - 2), cy + Math.sin(rot + 5.2) * (r - 2));
		setPoint(bones.handR, cx + Math.cos(rot + 5.6) * r, cy + Math.sin(rot + 5.6) * r);
		break;
	  }
	  case 'attack_jab': {
		bones.head.x += 4;
		bones.shoulder.x += 4;
		break;
	  }
	  case 'attack_cross': {
		bones.head.x += 8;
		bones.neck.x += 10;
		break;
	  }
	  case 'attack_kick': {
		bones.head.x -= 10;
		bones.neck.x -= 6;
		break;
	  }
	  case 'attack_axe_kick':
	  case 'attack_spin':
	  case 'attack_uppercut':
	  case 'attack_air_flurry':
		return strikeBones(bones, STRIKES[pose], 2);
	  case 'attack_drill_thrust': {
		bones.head.x += 20;
		bones.neck.x += 18;
		bones.hip.x += 10;
		break;
	  }
	  case 'attack_vault_kick': {
		bones.head.x += 16;
		bones.head.y += 6;
		break;
	  }
	  case 'attack_slide': {
		setPoint(bones.head, -16, -26);
		setPoint(bones.neck, -8, -20);
		setPoint(bones.shoulder, bones.neck.x, bones.neck.y);
		setPoint(bones.hip, 0, -10);
		break;
	  }
	  case 'dive_kick': {
		setPoint(bones.head, 14, -36);
		setPoint(bones.neck, 8, -28);
		setPoint(bones.shoulder, bones.neck.x, bones.neck.y);
		setPoint(bones.hip, -6, -16);
		break;
	  }
	  case 'weapon_slash': {
		bones.head.x += 6;
		break;
	  }
	  case 'awakening_god': {
		const float = Math.sin(timer * 6) * 4;
		bones.head.y -= 12 + float;
		bones.neck.y -= 10 + float;
		bones.hip.y -= 8 + float;
		setPoint(bones.elbowL, -24, -44 + float);
		setPoint(bones.handL, -34, -58 + float);
		setPoint(bones.elbowR, 24, -44 + float);
		setPoint(bones.handR, 34, -58 + float);
		setPoint(bones.kneeL, -8, -4 + float);
		setPoint(bones.footL, -6, 8 + float);
		setPoint(bones.kneeR, 8, -4 + float);
		setPoint(bones.footR, 6, 8 + float);
		break;
	  }
	  default: {
		bones.head.y += Math.sin(timer * 4) * 2;
		break;
	  }
	}
	return bones;
  }
}
const LIMBS = ['kneeL','footL','kneeR','footR','elbowL','handL','elbowR','handR'];
const REST = [-6,-8,-8,0,6,-8,8,0,-10,-30,-12,-15,10,-30,12,-15];
const STATIC_LIMBS = {
  attack_jab: [-6,-8, 14,0, 6,-8, -12,0, 16,-42, 34,-42, -8,-34, 4,-38],
  attack_cross: [10,-10, 16,0, -10,-12, -18,0, 2,-38, 8,-42, 22,-40, 44,-38],
  attack_kick: [18,-36, 42,-48, -4,-10, -6,0, -14,-38, -8,-46, 10,-32, 14,-20],
  attack_drill_thrust: [16,-6, 24,0, -14,-8, -22,0, 14,-36, 26,-36, 30,-34, 48,-34],
  attack_vault_kick: [32,-14, 50,-10, 28,-22, 46,-18, 8,-20, 14,0, -12,-35, -18,-45],
  attack_slide: [22,-4, 40,0, -8,-6, -14,0, -18,-14, -24,-2, 4,-18, 12,-8],
  dive_kick: [18,-6, 34,0, 4,-14, -4,-20, -14,-24, -22,-18, -6,-26, -14,-20],
  weapon_slash: [-6,-8, 14,0, 6,-8, -12,0, 6,-36, 16,-38, 18,-32, 30,-24]
};
function setLimbs(bones, xy) {
  for (let i = 0; i < LIMBS.length; i++) setPoint(bones[LIMBS[i]], xy[i*2], xy[i*2+1]);
}
// Both rigs use guard, chamber, contact, follow-through and recovery.
export function strikeTime(phase, contact) {
  const t = phase < contact ? phase / contact : 1 + (phase - contact) / (1 - contact);
  return t < .45 ? smoothstep(t / .45)
	: t < 1 ? 1 + smoothstep((t - .45) / .55)
	: t < 1.36 ? 2 + smoothstep((t - 1) / .36)
	: 3 + smoothstep((t - 1.36) / .64);
}
// Hip, left knee/foot, right knee/foot, neck, left elbow/fist, right elbow/fist.
const STRIKE_KEYS = ['hip', ...LIMBS.slice(0,4), 'neck', ...LIMBS.slice(4)];
const guard = [0,-21, 13,-12,16,0, -7,-9,-16,0, 5,-45, 15,-34,24,-46, -9,-36,-16,-25];
const tuck = [2,-24, 17,-32,9,-18, -6,-14,-19,-19, -3,-47, 9,-37,19,-44, -16,-40,-23,-29];
const STRIKES = {
  attack_jab: [guard,
	[-2,-20, 13,-11,16,0, -7,-8,-16,0, 1,-44, 8,-32,20,-42, -12,-37,-19,-26],
	[5,-20, 18,-12,16,0, -5,-10,-16,0, 14,-43, 32,-43,50,-45, 0,-36,-10,-25],
	[7,-19, 19,-11,16,0, -4,-10,-16,0, 17,-42, 35,-40,52,-41, 3,-35,-7,-24], guard],
  attack_cross: [guard,
	[-3,-18, 13,-9,16,0, -7,-7,-16,0, -1,-42, 12,-34,23,-40, -9,-30,5,-25],
	[8,-18, 21,-10,16,0, -4,-10,-16,0, 21,-39, 10,-30,23,-27, 39,-40,58,-43],
	[9,-17, 22,-10,16,0, -3,-9,-16,0, 24,-36, 9,-31,20,-22, 42,-35,60,-36], guard],
  attack_kick: [guard,
	[2,-24, 18,-31,12,-16, 3,-11,-6,0, -3,-47, 9,-37,19,-44, -16,-40,-23,-29],
	[8,-24, 26,-34,45,-44, 6,-11,-6,0, -2,-46, 12,-37,24,-48, -16,-40,-24,-30],
	[9,-23, 25,-35,42,-49, 6,-10,-6,0, -4,-44, 11,-36,22,-46, -18,-40,-26,-29], guard],
  attack_axe_kick: [guard,
	[3,-25, 11,-44,18,-65, 4,-12,-6,0, -9,-46, 5,-36,17,-42, -22,-42,-31,-52],
	[8,-23, 26,-31,47,-37, 6,-10,-6,0, 3,-47, 17,-38,27,-46, -13,-45,-24,-55],
	[8,-20, 28,-18,46,-9, 5,-9,-6,0, 17,-42, 26,-31,35,-38, 1,-40,-13,-48], guard],
  attack_spin: [guard,
	[0,-28, -14,-32,-29,-26, 12,-18,3,-11, 7,-50, 21,-45,32,-50, -7,-40,-15,-49],
	[8,-36, 28,-42,49,-50, -9,-25,-25,-27, -9,-53, 7,-47,17,-56, -24,-49,-37,-56],
	[9,-31, 29,-31,48,-28, -4,-20,-19,-23, -8,-48, 7,-40,18,-46, -22,-41,-34,-47], guard],
  attack_uppercut: [guard,
	[-3,-15, 12,-11,16,0, -8,-6,-16,0, 6,-37, 16,-27,27,-38, -7,-27,6,-18],
	[6,-27, 18,-32,12,-15, -3,-13,-16,-7, 10,-51, -5,-43,-11,-30, 27,-56,35,-73],
	[7,-29, 24,-36,17,-19, -4,-15,-18,-11, 5,-53, -9,-45,-18,-33, 22,-63,30,-81], tuck],
  attack_slide: [guard,
	[1,-14, 13,-13,19,0, -7,-7,-17,0, -8,-34, 5,-29,16,-33, -19,-25,-24,-14],
	[5,-9, 24,-5,43,0, -5,-6,-17,0, -12,-23, 2,-20,14,-27, -26,-19,-37,-12],
	[6,-8, 26,-4,45,0, -5,-5,-17,0, -13,-21, 2,-19,14,-24, -28,-18,-41,-12], guard],
  attack_air_flurry: [tuck, tuck,
	[9,-25, 30,-22,49,-17, 1,-13,-14,-20, -6,-45, 8,-37,18,-48, -21,-43,-31,-54],
	[8,-22, 27,-16,46,-7, 3,-10,-12,-17, -4,-43, 10,-35,21,-44, -20,-40,-30,-49], tuck]
};
function strikeBones(b, clip, t) {
  const i = Math.min(3, Math.floor(t));
  const a = clip[i], z = clip[i+1];
  b.headRadius = 14;
  const blend = t - i;
  for (let j = 0; j < STRIKE_KEYS.length; j++) {
	const k = j * 2;
	setPoint(b[STRIKE_KEYS[j]], a[k] + (z[k] - a[k]) * blend, a[k+1] + (z[k+1] - a[k+1]) * blend);
  }
  setPoint(b.shoulder, b.neck.x, b.neck.y);
  setPoint(b.head, b.neck.x + (b.neck.x - b.hip.x) * .3, b.neck.y - 17);
  return b;
}
function createBoneScratch() {
  const b = {};
  for (const key of BOIL_BONE_KEYS) b[key] = { x: 0, y: 0 };
  resetBoneScratch(b);
  return b;
}
function setPoint(point, x, y) {
  point.x = x;
  point.y = y;
  return point;
}
function applyActionEnvelope(bones, phase) {
  const envelope = phase < 0.5
	? phase / 0.5
	: phase < 0.68
	  ? 1 + Math.sin((phase - 0.5) / 0.18 * Math.PI) * 0.12
	  : Math.max(0, 1 - (phase - 0.68) / 0.32);
  const reach = 0.72 + envelope * 0.36;
  const lift = 0.86 + envelope * 0.14;
  const hip = bones.hip;
  for (const key of LIMBS) {
	const p = bones[key];
	p.x = hip.x + (p.x - hip.x) * reach;
	p.y = hip.y + (p.y - hip.y) * lift;
  }
}
function resetBoneScratch(bones) {
  bones.headRadius = 14;
  setPoint(bones.head, 0, -62);
  setPoint(bones.neck, 0, -45);
  setPoint(bones.shoulder, 0, -45);
  setPoint(bones.hip, 0, -20);
  setLimbs(bones, REST);
}
function smoothstep(value) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}
// Four seconds per breath, with a shorter inhale and a longer release.
function breath(t) {
  const phase = t * Math.PI / 2;
  return -Math.sin(phase + 0.3 * Math.sin(phase));
}
const BOIL_BONE_KEYS = Object.freeze([
  'hip', 'kneeL', 'footL', 'kneeR', 'footR',
  'neck', 'shoulder', 'elbowL', 'handL', 'elbowR', 'handR', 'head'
]);
const BOIL_AMPLITUDE = 1.2;
function boilHash(seed) {
  let h = Math.imul(seed | 0, 0x9E3779B1);
  h ^= h >>> 15;
  h = Math.imul(h, 0x85EBCA6B);
  h ^= h >>> 13;
  return ((h >>> 0) / 4294967295) * 2 - 1;
}
function applyLineBoil(bones, animTimer, worldX) {
  const tick = Math.floor((Number(animTimer) || 0) * 11);
  const seed = tick * 31 + ((Number(worldX) || 0) >> 7);
  for (let i = 0; i < BOIL_BONE_KEYS.length; i++) {
	const bone = bones[BOIL_BONE_KEYS[i]];
	bone.x += boilHash(seed + i * 131) * BOIL_AMPLITUDE;
	bone.y += boilHash(seed + i * 131 + 57) * BOIL_AMPLITUDE;
  }
  bones.headRadius += boilHash(seed + 997) * 0.5;
}
