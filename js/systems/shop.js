import { looks } from './looks.js?v=12.4';
import { combat } from './combat.js?v=12.4';
import { audio } from '../engine/audio.js?v=12.4';
import { allies } from '../entities/allies.js?v=12.4';
import { weapons } from '../entities/weapons.js?v=12.4';
import { particles } from '../engine/particles.js?v=12.4';
export class ShopSystem {
  constructor() {
	this.upgrades = [
	  {
		id: 'max_hp',
		name: 'Max Health',
		icon: 'heart',
		desc: '+25 maximum HP and a full heal.',
		level: 0,
		maxLevel: 5,
		baseCost: 25,
		costMultiplier: 1.6,
		apply: (player) => {
		  player.maxHp += 25;
		  player.hp = player.maxHp;
		}
	  },
	  {
		id: 'damage',
		name: 'Martial Power',
		icon: 'swords',
		desc: '+20% attack damage.',
		level: 0,
		maxLevel: 5,
		baseCost: 35,
		costMultiplier: 1.7,
		apply: (player) => {
		  player.damageMultiplier += 0.20;
		}
	  },
	  {
		id: 'speed',
		name: 'Agility & Speed',
		icon: 'shoe',
		desc: '+40 sprint speed and +35 jump force.',
		level: 0,
		maxLevel: 4,
		baseCost: 20,
		costMultiplier: 1.5,
		apply: (player) => {
		  player.speed += 40;
		  player.jumpForce += 35;
		}
	  },
	  {
		id: 'super_charge',
		name: 'Awakening Affinity',
		icon: 'bolt',
		desc: 'Gain 25% more charge per hit.',
		level: 0,
		maxLevel: 4,
		baseCost: 40,
		costMultiplier: 1.8,
		apply: (player) => {
		  player.superGainRate += 0.25;
		}
	  },
	  {
		id: 'lifesteal',
		name: 'Ink Recharge',
		icon: 'ink',
		desc: 'Heal for 6% of strike damage.',
		level: 0,
		maxLevel: 3,
		baseCost: 60,
		costMultiplier: 2.0,
		apply: (player) => {
		  player.lifesteal += 0.06;
		}
	  },
	  {
		id: 'anvil_power',
		name: 'Heavy Iron Anvil',
		icon: 'anvil',
		desc: '+75 damage per anvil.',
		level: 0,
		maxLevel: 3,
		baseCost: 45,
		costMultiplier: 1.7,
		apply: (player) => {
		  weapons.anvilDamage += 75;
		}
	  },
	  {
		id: 'grab_mastery',
		name: "Executioner's Rhythm",
		icon: 'hand',
		desc: 'Grab again 0.75 seconds sooner.',
		level: 0,
		maxLevel: 3,
		baseCost: 90,
		costMultiplier: 1.8,
		apply: (player) => {
		  player.grabCooldownMax = Math.max(2.75, (player.grabCooldownMax ?? 5.0) - 0.75);
		}
	  },
	  {
		id: 'ink_battery',
		name: 'Ink Battery',
		icon: 'battery',
		desc: 'Gain 35% Awakening charge now.',
		level: 0,
		maxLevel: 99,
		baseCost: 150,
		costMultiplier: 1.0,
		apply: (player) => {
		  player.addSuper?.(35);
		}
	  },
	  {
		id: 'ally_synergy',
		name: 'Stick Squad Synergy',
		icon: 'team',
		desc: 'Shorten the stick squad’s cooldowns by 25%.',
		level: 0,
		maxLevel: 3,
		baseCost: 50,
		costMultiplier: 1.8,
		apply: () => {
		  allies.maxCooldowns.red = Math.max(4, allies.maxCooldowns.red * 0.75);
		  allies.maxCooldowns.blue = Math.max(5, allies.maxCooldowns.blue * 0.75);
		  allies.maxCooldowns.yellow = Math.max(8, allies.maxCooldowns.yellow * 0.75);
		  allies.maxCooldowns.green = Math.max(5, allies.maxCooldowns.green * 0.75);
		}
	  }
	];
  }
  reset() {
	for (const upgrade of this.upgrades) upgrade.level = 0;
	weapons.reset();
  }
  getCost(upgrade) {
	return Math.round(upgrade.baseCost * Math.pow(upgrade.costMultiplier, upgrade.level));
  }
  buyUpgrade(id, player) {
	const up = this.upgrades.find(u => u.id === id);
	if (!up || up.level >= up.maxLevel) return false;
	const cost = this.getCost(up);
	if (combat.spendInk(cost)) {
	  up.level++;
	  up.apply(player);
	  audio.playUpgradeBuy();
	  particles.addDamageText(player.x, player.y - 50, `${up.name} UPGRADED!`, true, '#ffea00');
	  this.onPurchase?.();
	  this.renderShopUI(player);
	  return true;
	}
	return false;
  }
  renderShopUI(player) {
	const container = document.getElementById('upgrades-container');
	const inkDisplay = document.getElementById('shop-ink-display');
	if (inkDisplay) inkDisplay.innerText = combat.ink;
	if (!container) return;
	container.innerHTML = '';
	for (const up of this.upgrades) {
	  const isMaxed = up.level >= up.maxLevel;
	  const cost = this.getCost(up);
	  const canAfford = combat.ink >= cost;
	  const card = document.createElement('div');
	  card.className = 'upgrade-card';
	  card.innerHTML = `
		<div>
		  <div class="upgrade-card-header">
			<div class="upgrade-icon">${looks.icon(up.icon)}</div>
			<div class="upgrade-name" id="name-${up.id}">${up.name}</div>
		  </div>
		  <div class="upgrade-desc">${up.desc}</div>
		</div>
		<div>
		  <div class="upgrade-level">
			${up.status || `Level: ${up.level} / ${up.maxLevel}`}
		  </div>
		  <button class="upgrade-btn" id="btn-buy-${up.id}" aria-labelledby="name-${up.id} btn-buy-${up.id}" ${isMaxed || !canAfford ? 'disabled' : ''}>
			${isMaxed ? 'Max ✓' : `${cost} ink`}
		  </button>
		</div>
	  `;
	  container.appendChild(card);
	  const btn = card.querySelector(`#btn-buy-${up.id}`);
	  if (btn && !isMaxed) {
		btn.addEventListener('click', () => {
		  this.buyUpgrade(up.id, player);
		});
	  }
	}
  }
}
export const shop = new ShopSystem();
