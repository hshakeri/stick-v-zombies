// =============================================================================
// Stick vs Zombies (3D Voxel Edition) - 3D Physics Coordinator (physics3d.js)
// Accurate 3D Floor, Wall & Multi-Level Platform Physical Contact & CCD
// =============================================================================

export const WORLD_TO_3D = 1 / 34;
export const ARENA_HALF_X = 980;
export const ARENA_HALF_Z = 380;

export const PLAYER_CLAMP_X = 966;
export const PLAYER_CLAMP_Z = 360;
export const ENEMY_CLAMP_X = 960;
export const ENEMY_CLAMP_Z = 350;

export const CREATIVE_BLOCK_SIZE_2D = 68;
export const DEFAULT_PLATFORM_DEPTH_2D = 170;

export const ISLAND_FLOOR_BOUNDS = Object.freeze({
  halfX: ARENA_HALF_X,
  halfZ: ARENA_HALF_Z
});
export const VOID_FALL_THRESHOLD = 180;

/**
 * Returns true if the stage theme is an open floating island with no perimeter walls/rails.
 */
export function isFloatingIslandTheme(theme) {
  return theme === 'the_end' || theme === 'aether' || theme === 'cloud_cache' || theme === 'lucky_orb';
}

/**
 * Returns true if the stage theme has open edges (floating islands or Stage 7 Lava Core).
 */
export function isOpenEdgeTheme(theme) {
  return isFloatingIslandTheme(theme) || theme === 'lava_core';
}

/**
 * Returns true if the stage theme has a lava sea below the arena.
 */
export function isLavaSeaTheme(theme) {
  return theme === 'lava_core';
}

/**
 * Evaluates whether an entity's horizontal position is inside the floating island floor footprint.
 * @param {Object} entity
 * @returns {boolean}
 */
export function isEntityOverIsland(entity) {
  if (!entity || typeof entity !== 'object') return false;
  const x = entity.x || 0;
  const z = entity.z !== undefined ? entity.z : (entity.z3d || 0);
  return Math.abs(x) <= ISLAND_FLOOR_BOUNDS.halfX && Math.abs(z) <= ISLAND_FLOOR_BOUNDS.halfZ;
}

export function isPlayerEntity(entity) {
  return Boolean(
    entity && (
      entity.isPlayer ||
      entity.canDoubleJump !== undefined ||
      entity.inventory !== undefined ||
      entity.coyoteTimer !== undefined ||
      entity.superMeter !== undefined
    )
  );
}

export function isEnemyEntity(entity) {
  return Boolean(
    entity && (
      entity.isZombie ||
      entity.renderer?.isZombie ||
      entity.isBoss ||
      entity.isMercenary ||
      entity.type
    ) && !isPlayerEntity(entity)
  );
}

/**
 * Resolves void falling physics for an entity on a given stage theme.
 * Supports player void respawn and enemy void elimination.
 * @param {Object} entity
 * @param {string} theme
 * @param {number} dt
 * @returns {Object} { effectiveGroundY, fellIntoVoid, respawned, eliminated }
 */
export function updateVoidPhysics(entity, theme, dt = 0.016, groundHoles = null) {
  const isOpen = isOpenEdgeTheme(theme);
  const ez = entity.z !== undefined ? entity.z : (entity.z3d || 0);
  const isOffIsland = isOpen && (Math.abs(entity.x || 0) > ISLAND_FLOOR_BOUNDS.halfX || Math.abs(ez) > ISLAND_FLOOR_BOUNDS.halfZ);
  const inHole = Array.isArray(groundHoles) && groundHoles.length > 0 && isPointInGroundHole(entity.x || 0, ez, groundHoles, 12, false);
  const effectiveGroundY = (isOffIsland || inHole) ? 99999 : 0;

  if (entity.isCreativeFlight) {
    if (entity.vy) entity.y += entity.vy * dt;
    return { effectiveGroundY, fellIntoVoid: false, respawned: false, eliminated: false };
  }

  entity.vy = (entity.vy || 0) + 1200 * dt;
  entity.y += entity.vy * dt;

  if (entity.y >= effectiveGroundY) {
    entity.y = effectiveGroundY;
    entity.vy = 0;
    entity.isGrounded = true;
  } else {
    entity.isGrounded = false;
  }

  if (entity.y >= VOID_FALL_THRESHOLD) {
    if (isEnemyEntity(entity)) {
      if (entity.isFlying || entity.type === 'ender_dragon') {
        entity.y = -200;
        entity.vy = 0;
        return { effectiveGroundY, fellIntoVoid: false, respawned: false, eliminated: false };
      }
      entity.isDead = true;
      entity.pendingRemoval = true;
      return { effectiveGroundY, fellIntoVoid: true, respawned: false, eliminated: true };
    }

    if (entity.isGodMode) {
      return { effectiveGroundY, fellIntoVoid: true, respawned: false, eliminated: false };
    }

    entity.hp = Math.max(0, (entity.hp || 100) - 40);
    if (entity.hp <= 0) {
      entity.isDead = true;
      return { effectiveGroundY, fellIntoVoid: true, respawned: false, eliminated: true };
    }

    entity.x = 0;
    entity.y = 0;
    entity.z = 0;
    entity.vx = 0;
    entity.vy = 0;
    entity.vz = 0;
    entity.isGrounded = true;
    entity.iFrames = 1.6; // seconds, matches Game3D void respawn
    return { effectiveGroundY, fellIntoVoid: true, respawned: true, eliminated: false };
  }

  return { effectiveGroundY, fellIntoVoid: false, respawned: false, eliminated: false };
}

/**
 * Returns exact 3D AABB for platforms and Creative blocks in 2D coordinate space.
 * @param {Object} platform - Static/moving platform or placed Creative block.
 * @returns {Object} { minX, maxX, minY, maxY, minZ, maxZ, topY, halfW, halfD, x, y, z, width, height, depth }
 */
export function getPlatformBoundingBox3D(platform) {
  if (!platform || typeof platform !== 'object') return null;
  const width = platform.width || 60;
  const height = platform.height || 60;
  const depth = platform.depth3d !== undefined
    ? platform.depth3d
    : (platform.texKey ? CREATIVE_BLOCK_SIZE_2D : DEFAULT_PLATFORM_DEPTH_2D);

  const halfW = width * 0.5;
  const halfH = height * 0.5;
  const halfD = depth * 0.5;

  const x = platform.x || 0;
  const y = platform.y || 0;
  const z = platform.z3d !== undefined ? platform.z3d : (platform.z || 0);

  const topY = y - height;
  const bottomY = y;

  const minX = x - halfW;
  const maxX = x + halfW;
  const minY = topY;
  const maxY = bottomY;
  const minZ = z - halfD;
  const maxZ = z + halfD;

  return {
    minX,
    maxX,
    minY,
    maxY,
    minZ,
    maxZ,
    topY,
    halfW,
    halfD,
    x,
    y,
    z,
    width,
    height,
    depth
  };
}

/**
 * Evaluates whether an entity's horizontal footprint overlaps a platform or Creative block.
 * Uses exact half-depths ((p.depth3d || 170) * 0.5 for platforms; 34 for Creative blocks).
 * Supports both signatures:
 *   isEntityInsidePlatformXZ(entityX, entityZ, radiusX, radiusZ, platform)
 *   isEntityInsidePlatformXZ(entity, platform)
 */
export function isEntityInsidePlatformXZ(entityX, entityZ, radiusX, radiusZ, platform) {
  let p = platform;
  let ex = entityX;
  let ez = entityZ;
  let rx = radiusX;
  let rz = radiusZ;

  if (typeof entityX === 'object' && entityX !== null) {
    p = entityZ;
    ex = entityX.x || 0;
    ez = entityX.z !== undefined ? entityX.z : (entityX.z3d || 0);
    rx = entityX.radius !== undefined ? entityX.radius : 14;
    rz = entityX.radiusZ !== undefined ? entityX.radiusZ : 0;
  }

  if (!p || typeof p !== 'object') return false;
  if (rx === undefined) rx = 14;
  if (rz === undefined) rz = 0;

  const halfW = (p.width || 60) * 0.5;
  const px = p.x || 0;
  const posX = typeof ex === 'number' ? ex : (ex || 0);
  if (posX + rx < px - halfW || posX - rx > px + halfW) {
    return false;
  }

  const depth = p.depth3d !== undefined
    ? p.depth3d
    : (p.texKey ? CREATIVE_BLOCK_SIZE_2D : DEFAULT_PLATFORM_DEPTH_2D);
  const halfD = depth * 0.5;
  const pz = p.z3d !== undefined ? p.z3d : (p.z || 0);
  const posZ = typeof ez === 'number' ? ez : (ez || 0);

  if (Math.abs(posZ - pz) > halfD + rz) {
    return false;
  }

  return true;
}

/**
 * Filters platforms to those matching Math.abs((entity.z || 0) - (p.z3d || 0)) <= (p.depth3d || 170) * 0.5 + 15.
 */
export function filterPlatformsForEntity(entity, allPlatforms, tolerance, out = []) {
  out.length = 0;
  if (!allPlatforms || !Array.isArray(allPlatforms)) return out;
  const ez = entity?.z !== undefined ? entity.z : (entity?.z3d || 0);
  const tol = typeof tolerance === 'number'
    ? tolerance
    : (entity?.radiusZ !== undefined ? entity.radiusZ : 0);
  for (let i = 0; i < allPlatforms.length; i++) {
    const p = allPlatforms[i];
    if (!p || typeof p !== 'object') continue;
    const pz = p.z3d !== undefined ? p.z3d : (p.z || 0);
    const depth = p.depth3d !== undefined
      ? p.depth3d
      : (p.texKey ? CREATIVE_BLOCK_SIZE_2D : DEFAULT_PLATFORM_DEPTH_2D);
    const halfD = depth * 0.5;
    if (Math.abs(ez - pz) <= halfD + tol) {
      out.push(p);
    }
  }
  return out;
}

/**
 * Continuous Collision Detection (CCD) swept vertical landing:
 * Sweeps from prevY to entity.y. If prevY <= bTop + 6 && entity.y >= bTop while entity's
 * horizontal footprint overlaps the platform, cleanly snaps entity.y = bTop, entity.vy = 0,
 * and entity.isGrounded = true, preventing vertical tunneling.
 */
export function resolveSweptVerticalCollision(entity, platforms, prevY, dt = 0.016) {
  if (!entity || typeof entity !== 'object' || !platforms || !Array.isArray(platforms) || platforms.length === 0) return false;
  if (entity.vy < 0) return false; // Moving upward (jumping)
  if (entity.dropTimer > 0) return false; // down + jump drops through a platform (js/entities/player.js)
  if (entity.dropThroughPlatforms) return false; // e.g. the Dark Lord's meteor crashing to the floor

  const startY = Number.isFinite(prevY) ? prevY : entity.y;
  const currentY = entity.y;

  let bestLandingTop = Infinity;
  let bestPlatform = null;

  const rx = entity.radius !== undefined ? entity.radius : 14;
  const rz = entity.radiusZ !== undefined ? entity.radiusZ : 0;
  const ez = entity.z !== undefined ? entity.z : (entity.z3d || 0);

  for (let i = 0; i < platforms.length; i++) {
    const p = platforms[i];
    if (!p || typeof p !== 'object') continue;
    const bH = p.height || 60;
    const bTop = p.y - bH;

    // Swept crossing check: start was at or above top threshold, current is at or below top
    if (startY <= bTop + 6 && currentY >= bTop) {
      if (isEntityInsidePlatformXZ(entity.x, ez, rx, rz, p)) {
        // Pick highest surface in altitude (minimum Y in 2D screen space)
        if (bTop < bestLandingTop) {
          bestLandingTop = bTop;
          bestPlatform = p;
        }
      }
    }
  }

  if (bestPlatform !== null) {
    if (entity.diveKick) {
      entity.diveKick = false;
      entity.pose = 'idle';
      if (typeof entity.applyGroundSlamDamage === 'function') {
        entity.applyGroundSlamDamage(entity.currentZombies, 125, 42);
      }
    }
    entity.y = bestLandingTop;
    entity.vy = 0;
    entity.isGrounded = true;
    // Coyote time works off platform edges too, not just off the floor.
    if (entity.coyoteTimer !== undefined) entity.coyoteTimer = 0.12;
    if (entity.canDoubleJump !== undefined) entity.canDoubleJump = true;
    if (entity.isWallSliding !== undefined) entity.isWallSliding = false;
    entity.standingPlatform = bestPlatform;
    entity.standingPlatformX = bestPlatform.x;
    entity.standingPlatformY = bestPlatform.y;
    return true;
  }

  return false;
}

/**
 * Checks if an entity currently marked as grounded on a standingPlatform has stepped beyond
 * its X or Z boundaries, dropping them cleanly into free fall.
 */
export function checkPlatformStepOff(entity) {
  if (!entity || typeof entity !== 'object' || !entity.standingPlatform || typeof entity.standingPlatform !== 'object') return false;
  const p = entity.standingPlatform;
  const ez = entity.z !== undefined ? entity.z : (entity.z3d || 0);
  const rx = entity.radius !== undefined ? entity.radius : 14;
  const rz = entity.radiusZ !== undefined ? entity.radiusZ : 0;
  if (!isEntityInsidePlatformXZ(entity.x, ez, rx, rz, p)) {
    entity.standingPlatform = null;
    entity.isGrounded = false;
    return true;
  }
  return false;
}

/**
 * On enclosed stages (!isOpenEdgeTheme(theme)), clamps entity positions inside visible 3D walls:
 *   - Player: |x| <= 966, |z| <= 360
 *   - Enemies: |x| <= 960, |z| <= 350
 * Prevents walking through perimeter walls at X = +-980.
 * On open edge stages (floating islands / Lava Core), allows free passage past edges into the void.
 */
export function clampEnclosedWalls(entity, isEnclosedStage = true) {
  if (!entity || typeof entity !== 'object') return;

  let enclosed = isEnclosedStage;
  if (typeof isEnclosedStage === 'string') {
    enclosed = !isOpenEdgeTheme(isEnclosedStage);
  }
  if (!enclosed) return;

  const isEnemy = isEnemyEntity(entity);

  const maxX = isEnemy ? ENEMY_CLAMP_X : PLAYER_CLAMP_X;
  const maxZ = isEnemy ? ENEMY_CLAMP_Z : PLAYER_CLAMP_Z;

  if (entity.x < -maxX) {
    entity.x = -maxX;
    if (entity.vx && entity.vx < 0) entity.vx = 0;
  } else if (entity.x > maxX) {
    entity.x = maxX;
    if (entity.vx && entity.vx > 0) entity.vx = 0;
  }

  if (entity.z !== undefined) {
    if (entity.z < -maxZ) {
      entity.z = -maxZ;
      if (entity.vz && entity.vz < 0) entity.vz = 0;
    } else if (entity.z > maxZ) {
      entity.z = maxZ;
      if (entity.vz && entity.vz > 0) entity.vz = 0;
    }
  }
}

// =============================================================================
// Floor hazard footprint (lava / ichor pools and creative lava blocks).
// One source of truth for both editions: checkLavaHazard, the 3D inline checks,
// enemy avoidance (hazard_ai.js) and the edge cues all read these helpers.
// All of them are allocation-free.
// =============================================================================

/** Feet may float this far above a hazard's top surface and still burn. */
export const HAZARD_BURN_TOP_PAD = 6;
/** Feet may sink this far below a hazard's base (y) and still burn. */
export const HAZARD_BURN_BELOW = 30;

/** Half the X extent: stage pools default to 160 wide, creative blocks (texKey) to 68. */
export function getHazardHalfWidth(hazard) {
  return (hazard.width || (hazard.texKey ? 68 : 160)) * 0.5;
}

/** Half the Z extent: stage pools default to 220 deep, creative blocks (texKey) to 68. */
export function getHazardHalfDepth(hazard) {
  return (hazard.depth3d || (hazard.texKey ? 68 : 220)) * 0.5;
}

/** Depth centre of a hazard (z, falling back to z3d, then 0). */
export function getHazardCenterZ(hazard) {
  return hazard.z !== undefined ? hazard.z : (hazard.z3d || 0);
}

/**
 * The most negative (highest) feet y that still burns: the hazard's top surface
 * ((y || 0) - (height || 0)) plus a 6-unit pad. A height-10 pool on the floor burns
 * from y = -16 down; a creative lava block (y = its bottom, height 68) from y = -74,
 * so a fighter standing on top of the block (y = -68) still burns.
 */
export function getHazardBurnTopY(hazard) {
  return (hazard.y || 0) - (hazard.height || 0) - HAZARD_BURN_TOP_PAD;
}

/** The most positive (lowest) feet y that still burns: (y || 0) + 30. */
export function getHazardBurnBottomY(hazard) {
  return (hazard.y || 0) + HAZARD_BURN_BELOW;
}

/**
 * True when an entity's feet are inside a hazard's burn volume:
 *   X: |x - hazard.x| <= width / 2
 *   Z: |z - hazardZ| <= depth3d / 2 (2D entities have no z and count as z = 0,
 *      which every stage pool and 2D block contains)
 *   Y: getHazardBurnTopY(hazard) <= y <= (hazard.y || 0) + 30
 * @param {Object} entity - Player, P2 or enemy (feet at entity.y).
 * @param {Object} hazard - Stage pool or creative lava block.
 * @param {number} [entityZ] - Depth to test; defaults to entity.z, then entity.z3d, then 0.
 * @returns {boolean}
 */
export function isInHazardFootprint(entity, hazard, entityZ) {
  if (!entity || !hazard) return false;
  const halfW = getHazardHalfWidth(hazard);
  const ex = entity.x;
  if (!(ex >= hazard.x - halfW && ex <= hazard.x + halfW)) return false;
  const ez = entityZ !== undefined
    ? entityZ
    : (entity.z !== undefined ? entity.z : (entity.z3d || 0));
  const hz = getHazardCenterZ(hazard);
  const halfD = getHazardHalfDepth(hazard);
  if (!(ez >= hz - halfD && ez <= hz + halfD)) return false;
  const ey = entity.y;
  return ey >= getHazardBurnTopY(hazard) && ey <= getHazardBurnBottomY(hazard);
}

/**
 * Evaluates 3D bounding box overlap and applies contact burn damage & recoil
 * to a player or enemy entity according to the Lava Hazard Contract.
 * The burn volume is isInHazardFootprint (shared with the 3D inline checks).
 * @param {Object} entity - Player or zombie entity.
 * @param {Object} hazard - Floor lava hazard slab or placed creative lava block.
 * @param {number} dt - Frame delta time in seconds.
 * @returns {boolean} True if burn damage and recoil were applied on this tick.
 */
export function checkLavaHazard(entity, hazard, dt = 0.016) {
  if (!entity || typeof entity !== 'object' || !hazard || typeof hazard !== 'object') {
    return false;
  }

  if (!isInHazardFootprint(entity, hazard)) {
    if (entity.lavaTickCooldown > 0) {
      entity.lavaTickCooldown = Math.max(0, entity.lavaTickCooldown - dt);
    }
    if (entity.lavaBurnCooldown > 0) {
      entity.lavaBurnCooldown = Math.max(0, entity.lavaBurnCooldown - dt);
    }
    return false;
  }

  if (entity.isGodMode) return false;
  if (entity.isRolling) return false;
  if ((entity.iFrames || 0) > 0) return false;
  if (entity.lavaTickCooldown > 0) {
    entity.lavaTickCooldown = Math.max(0, entity.lavaTickCooldown - dt);
    if (entity.lavaBurnCooldown > 0) {
      entity.lavaBurnCooldown = Math.max(0, entity.lavaBurnCooldown - dt);
    }
    return false;
  }
  if (entity.lavaBurnCooldown > 0) {
    entity.lavaBurnCooldown = Math.max(0, entity.lavaBurnCooldown - dt);
    return false;
  }

  const dmg = hazard.damage !== undefined ? hazard.damage : 20;
  entity.hp = Math.max(0, (entity.hp !== undefined ? entity.hp : 100) - dmg);
  entity.isGrounded = false;
  entity.standingPlatform = null;

  const isEnemy = isEnemyEntity(entity);

  if (isEnemy) {
    entity.vy = -260;
    entity.lavaTickCooldown = 0.45;
    entity.lavaBurnCooldown = 0.45;
  } else {
    entity.vy = -340;
    entity.iFrames = 0.75; // seconds
  }
  return true;
}

// =============================================================================
// Destructible TNT Ground Crater Helpers (Shared 2D & 3D)
// =============================================================================
export const GROUND_CRATER_HALF_X = 102;
export const GROUND_CRATER_HALF_Z = 102;
export const GROUND_CRATER_MAX_Y_DIST = 155;

function trimForbiddenSpan(minV, maxV, fMin, fMax) {
  if (maxV <= fMin || minV >= fMax) return [minV, maxV];
  if (minV >= fMin && maxV <= fMax) return null;
  if (minV < fMin && maxV > fMax) {
    return (fMin - minV) >= (maxV - fMax) ? [minV, fMin] : [fMax, maxV];
  }
  if (minV < fMin) return [minV, fMin];
  return [fMax, maxV];
}

/**
 * Computes safe X/Z bounds for a TNT ground crater while protecting entrance/exit portals
 * and perimeter walls/riverbanks so stages can never soft-lock.
 */
export function computeSafeGroundCraterBounds(cx, cz = 0, options = {}) {
  const halfX = Number.isFinite(options.halfX) ? options.halfX : GROUND_CRATER_HALF_X;
  const halfZ = Number.isFinite(options.halfZ) ? options.halfZ : GROUND_CRATER_HALF_Z;
  const arenaMaxX = Number.isFinite(options.arenaMaxX) ? options.arenaMaxX : 830;
  const arenaMinZ = Number.isFinite(options.arenaMinZ) ? options.arenaMinZ : -230;
  const arenaMaxZ = Number.isFinite(options.arenaMaxZ) ? options.arenaMaxZ : 306;
  const entranceX = Number.isFinite(options.entranceX) ? options.entranceX : -900;
  const exitX = Number.isFinite(options.exitX) ? options.exitX : 900;
  const portalSafe = Number.isFinite(options.portalSafeRadius) ? options.portalSafeRadius : 105;

  let minX = Math.max(-arenaMaxX, (cx || 0) - halfX);
  let maxX = Math.min(arenaMaxX, (cx || 0) + halfX);

  const afterEntrance = trimForbiddenSpan(minX, maxX, entranceX - portalSafe, entranceX + portalSafe);
  if (!afterEntrance) return null;
  const afterExit = trimForbiddenSpan(afterEntrance[0], afterEntrance[1], exitX - portalSafe, exitX + portalSafe);
  if (!afterExit) return null;

  minX = Math.round(afterExit[0] / 4) * 4;
  maxX = Math.round(afterExit[1] / 4) * 4;
  if (maxX - minX < 56) return null;

  const minZ = Math.round(Math.max(arenaMinZ, (cz || 0) - halfZ) / 4) * 4;
  const maxZ = Math.round(Math.min(arenaMaxZ, (cz || 0) + halfZ) / 4) * 4;
  if (maxZ - minZ < 56) return null;

  return {
    cx: (minX + maxX) * 0.5,
    cz: (minZ + maxZ) * 0.5,
    minX,
    maxX,
    minZ,
    maxZ
  };
}

/**
 * Merges overlapping craters (up to 480px width) or appends to groundHoles (max 16).
 */
export function mergeOrAppendGroundCrater(groundHoles, crater, ignoreZ = false) {
  if (!Array.isArray(groundHoles) || !crater) return null;
  for (let i = 0; i < groundHoles.length; i++) {
    const existing = groundHoles[i];
    if (!existing) continue;
    const overlapX = crater.minX <= existing.maxX + 8 && crater.maxX >= existing.minX - 8;
    const overlapZ = ignoreZ || (Math.abs(crater.minZ - existing.minZ) <= 28 && Math.abs(crater.maxZ - existing.maxZ) <= 28);
    if (overlapX && overlapZ) {
      const mergedMinX = Math.min(existing.minX, crater.minX);
      const mergedMaxX = Math.max(existing.maxX, crater.maxX);
      if (mergedMaxX - mergedMinX <= 480) {
        existing.minX = mergedMinX;
        existing.maxX = mergedMaxX;
        existing.minZ = Math.min(existing.minZ, crater.minZ);
        existing.maxZ = Math.max(existing.maxZ, crater.maxZ);
        existing.cx = (existing.minX + existing.maxX) * 0.5;
        existing.cz = (existing.minZ + existing.maxZ) * 0.5;
        return existing;
      }
    }
  }
  if (groundHoles.length >= 16) {
    groundHoles.shift();
  }
  groundHoles.push(crater);
  return crater;
}

/**
 * Returns the ground hole containing (x, z), or null if over solid floor.
 */
export function findContainingGroundHole(x, z = 0, groundHoles = null, margin = 12, ignoreZ = false) {
  if (!Array.isArray(groundHoles) || groundHoles.length === 0) return null;
  const px = Number(x) || 0;
  const pz = Number(z) || 0;
  for (let i = 0; i < groundHoles.length; i++) {
    const h = groundHoles[i];
    if (!h) continue;
    if (px > h.minX + margin && px < h.maxX - margin) {
      if (ignoreZ || (pz > h.minZ + margin && pz < h.maxZ - margin)) {
        return h;
      }
    }
  }
  return null;
}

export function isPointInGroundHole(x, z = 0, groundHoles = null, margin = 12, ignoreZ = false) {
  return findContainingGroundHole(x, z, groundHoles, margin, ignoreZ) !== null;
}

/**
 * Finds a guaranteed hole-free respawn coordinate on the arena floor.
 */
export function findSafeGroundPoint(preferredX, preferredZ = 0, groundHoles = null, options = {}) {
  const ignoreZ = Boolean(options.ignoreZ);
  const entranceX = Number.isFinite(options.entranceX) ? options.entranceX : -900;
  const exitX = Number.isFinite(options.exitX) ? options.exitX : 900;
  const safeMaxX = ISLAND_FLOOR_BOUNDS.halfX - 90;
  const safeMaxZ = ISLAND_FLOOR_BOUNDS.halfZ - 80;
  const clampX = (v) => Math.max(-safeMaxX, Math.min(safeMaxX, v));
  const clampZ = (v) => Math.max(-safeMaxZ, Math.min(safeMaxZ, v));

  const candidates = [
    [clampX(Number.isFinite(preferredX) ? preferredX : 0), clampZ(Number.isFinite(preferredZ) ? preferredZ : 0)],
    [clampX(entranceX + 42), 0],
    [0, 0],
    [-440, 0],
    [440, 0],
    [-680, 0],
    [680, 0],
    [clampX(exitX - 48), 0]
  ];
  for (let i = 0; i < candidates.length; i++) {
    const [cx, cz] = candidates[i];
    if (!isPointInGroundHole(cx, cz, groundHoles, -18, ignoreZ)) {
      return { x: cx, z: cz };
    }
  }
  return { x: clampX(entranceX + 42), z: 0 };
}

