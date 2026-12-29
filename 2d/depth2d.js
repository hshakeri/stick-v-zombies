// ============================================================================
// Stick vs Zombies — 2D Depth-of-Field, Multi-Plane Parallax, Aerial Haze,
// Contact Shadows & Foreground Bokeh Module (2d/depth2d.js)
//
// Performance Architecture (60fps Zero-Lag Guarantee):
//   - Far Horizon Plane (0.28x parallax, 3.2px blur) and Mid-Distance Plane
//     (0.56x parallax, 1.4px blur) are rasterized & blurred ONCE per stage
//     into downsampled offscreen <canvas> buffers (0.5x / 0.65x scale).
//   - Per-frame cost is just 2 ctx.drawImage() blits + cached linear haze
//     gradient + lightweight contact ellipses + pre-blurred 64x64 bokeh sprites
//     (ZERO per-frame ctx.filter calls and ZERO per-frame allocations!).
// ============================================================================

import { isOpenEdgeTheme } from '../3d/js/physics3d.js?v=11.1';
import { APPS } from '../3d/js/our_apps.js?v=1.2';

const AJAR_TABS = APPS[29].accents;

export const DEPTH_PARALLAX = Object.freeze({
  FAR: 0.28,
  MID: 0.56,
  ICONS: 0.76,
  ACTION: 1.0,
  FOREGROUND: 1.28
});

const THEME_DEPTH_PROFILES = Object.freeze({
  desktop: {
    farTint: '#7dd3fc',
    midTint: '#38bdf8',
    hazeTop: 'rgba(5, 43, 95, 0)',
    hazeMid: 'rgba(14, 68, 138, 0.16)',
    hazeBottom: 'rgba(8, 47, 98, 0.34)',
    bokehTint: '#bae6fd',
    motif: 'windows'
  },
  animate: {
    farTint: '#94a3b8',
    midTint: '#cbd5e1',
    hazeTop: 'rgba(45, 47, 58, 0)',
    hazeMid: 'rgba(30, 32, 42, 0.18)',
    hazeBottom: 'rgba(20, 22, 30, 0.34)',
    bokehTint: '#fde68a',
    motif: 'film'
  },
  downloads: {
    farTint: '#4ade80',
    midTint: '#2dd4bf',
    hazeTop: 'rgba(13, 26, 36, 0)',
    hazeMid: 'rgba(20, 83, 45, 0.16)',
    hazeBottom: 'rgba(6, 46, 40, 0.34)',
    bokehTint: '#86efac',
    motif: 'transfers'
  },
  recycle: {
    farTint: '#cbd5d8',
    midTint: '#8fb8bd',
    hazeTop: 'rgba(23, 43, 53, 0)',
    hazeMid: 'rgba(51, 82, 92, 0.18)',
    hazeBottom: 'rgba(18, 40, 48, 0.36)',
    bokehTint: '#d8eef0',
    motif: 'drafts'
  },
  virabot: {
    farTint: '#ff2368',
    midTint: '#a21caf',
    hazeTop: 'rgba(24, 10, 36, 0)',
    hazeMid: 'rgba(112, 14, 68, 0.2)',
    hazeBottom: 'rgba(62, 8, 52, 0.36)',
    bokehTint: '#ff8ab5',
    motif: 'hive'
  },
  command_realm: {
    farTint: '#ffc042',
    midTint: '#c2702a',
    hazeTop: 'rgba(36, 19, 6, 0)',
    hazeMid: 'rgba(146, 78, 20, 0.2)',
    hazeBottom: 'rgba(92, 44, 8, 0.36)',
    bokehTint: '#ffe0a3',
    motif: 'blocks'
  },
  browser_glitch: {
    farTint: '#6ee7ff',
    midTint: '#ff3d81',
    hazeTop: 'rgba(16, 25, 45, 0)',
    hazeMid: 'rgba(46, 58, 110, 0.18)',
    hazeBottom: 'rgba(24, 30, 66, 0.34)',
    bokehTint: '#b7f3ff',
    motif: 'torn_pages'
  },
  bsod: {
    farTint: '#93c5fd',
    midTint: '#dbeafe',
    hazeTop: 'rgba(0, 71, 179, 0)',
    hazeMid: 'rgba(30, 64, 175, 0.18)',
    hazeBottom: 'rgba(10, 36, 114, 0.36)',
    bokehTint: '#bfdbfe',
    motif: 'monoliths'
  },
  firewall: {
    farTint: '#fb7185',
    midTint: '#f43f5e',
    hazeTop: 'rgba(17, 24, 39, 0)',
    hazeMid: 'rgba(127, 29, 29, 0.16)',
    hazeBottom: 'rgba(69, 10, 10, 0.34)',
    bokehTint: '#fda4af',
    motif: 'towers'
  },
  terminal: {
    farTint: '#4ade80',
    midTint: '#22c55e',
    hazeTop: 'rgba(5, 17, 8, 0)',
    hazeMid: 'rgba(6, 78, 59, 0.16)',
    hazeBottom: 'rgba(2, 44, 34, 0.34)',
    bokehTint: '#86efac',
    motif: 'towers'
  },
  root_gateway: {
    farTint: '#34d399',
    midTint: '#10b981',
    hazeTop: 'rgba(2, 13, 8, 0)',
    hazeMid: 'rgba(6, 95, 70, 0.16)',
    hazeBottom: 'rgba(4, 47, 46, 0.35)',
    bokehTint: '#6ee7b7',
    motif: 'towers'
  },
  lava_core: {
    farTint: '#f97316',
    midTint: '#b91c1c',
    hazeTop: 'rgba(41, 21, 29, 0)',
    hazeMid: 'rgba(124, 45, 18, 0.22)',
    hazeBottom: 'rgba(234, 88, 12, 0.32)',
    bokehTint: '#fdba74',
    motif: 'basalt'
  },
  dark_core: {
    farTint: '#7dd3fc',
    midTint: '#38bdf8',
    hazeTop: 'rgba(12, 74, 110, 0)',
    hazeMid: 'rgba(56, 189, 248, 0.16)',
    hazeBottom: 'rgba(186, 230, 253, 0.28)',
    bokehTint: '#e0f2fe',
    motif: 'ava8_lake'
  },
  cloud_cache: {
    farTint: '#e0f2fe',
    midTint: '#7dd3fc',
    hazeTop: 'rgba(16, 41, 66, 0)',
    hazeMid: 'rgba(56, 189, 248, 0.16)',
    hazeBottom: 'rgba(186, 230, 253, 0.28)',
    bokehTint: '#e0f2fe',
    motif: 'sky_isles'
  },
  film_set: {
    farTint: '#ffb58a',
    midTint: '#ffd23e',
    hazeTop: 'rgba(28, 18, 36, 0)',
    hazeMid: 'rgba(120, 50, 60, 0.16)',
    hazeBottom: 'rgba(60, 24, 44, 0.34)',
    bokehTint: '#ffe28c',
    motif: 'film_lights'
  },
  lucky_orb: {
    farTint: '#fde047',
    midTint: '#c084fc',
    hazeTop: 'rgba(33, 17, 45, 0)',
    hazeMid: 'rgba(88, 28, 135, 0.18)',
    hazeBottom: 'rgba(234, 179, 8, 0.22)',
    bokehTint: '#fef08a',
    motif: 'monoliths'
  },
  the_end: {
    farTint: '#c084fc',
    midTint: '#7e22ce',
    hazeTop: 'rgba(7, 3, 18, 0)',
    hazeMid: 'rgba(88, 28, 135, 0.2)',
    hazeBottom: 'rgba(168, 85, 247, 0.28)',
    bokehTint: '#e879f9',
    motif: 'end_isles'
  },
  aether: {
    farTint: '#ffffff',
    midTint: '#fde047',
    hazeTop: 'rgba(2, 132, 199, 0)',
    hazeMid: 'rgba(254, 243, 199, 0.2)',
    hazeBottom: 'rgba(255, 255, 255, 0.34)',
    bokehTint: '#fef08a',
    motif: 'sky_isles'
  },
  ancient_city: {
    farTint: '#22d3ee',
    midTint: '#155e75',
    hazeTop: 'rgba(3, 9, 16, 0)',
    hazeMid: 'rgba(8, 51, 68, 0.26)',
    hazeBottom: 'rgba(6, 182, 212, 0.22)',
    bokehTint: '#67e8f9',
    motif: 'cavern'
  },
  pale_garden: {
    farTint: '#cbd5e1',
    midTint: '#94a3b8',
    hazeTop: 'rgba(18, 22, 28, 0)',
    hazeMid: 'rgba(100, 116, 139, 0.22)',
    hazeBottom: 'rgba(203, 213, 225, 0.28)',
    bokehTint: '#fdba74',
    motif: 'pale_forest'
  },
  stronghold: {
    farTint: '#2dd4bf',
    midTint: '#64748b',
    hazeTop: 'rgba(9, 13, 20, 0)',
    hazeMid: 'rgba(15, 38, 42, 0.22)',
    hazeBottom: 'rgba(20, 28, 36, 0.34)',
    bokehTint: '#5eead4',
    motif: 'stronghold_vault'
  },
  ice_caves: {
    farTint: '#7dd3fc',
    midTint: '#38bdf8',
    hazeTop: 'rgba(4, 18, 36, 0)',
    hazeMid: 'rgba(14, 116, 144, 0.20)',
    hazeBottom: 'rgba(56, 189, 248, 0.24)',
    bokehTint: '#e0f2fe',
    motif: 'ice_cavern'
  },
  desert_pyramid: {
    farTint: '#fbbf24',
    midTint: '#c25925',
    hazeTop: 'rgba(28, 16, 6, 0)',
    hazeMid: 'rgba(120, 62, 18, 0.22)',
    hazeBottom: 'rgba(180, 108, 38, 0.26)',
    bokehTint: '#fde68a',
    motif: 'pyramid_chambers'
  },
  overworld: {
    farTint: '#86efac',
    midTint: '#22c55e',
    hazeTop: 'rgba(56, 189, 248, 0)',
    hazeMid: 'rgba(186, 230, 253, 0.14)',
    hazeBottom: 'rgba(220, 252, 231, 0.24)',
    bokehTint: '#fef08a',
    motif: 'overworld_hills'
  },
  far_lands: {
    farTint: '#e879f9',
    midTint: '#22d3ee',
    hazeTop: 'rgba(26, 16, 51, 0)',
    hazeMid: 'rgba(107, 33, 168, 0.22)',
    hazeBottom: 'rgba(34, 211, 238, 0.20)',
    bokehTint: '#f0abfc',
    motif: 'far_lands_wall'
  },
  the_sift: {
    farTint: '#2dd4bf',
    midTint: '#f472b6',
    hazeTop: 'rgba(6, 38, 45, 0)',
    hazeMid: 'rgba(13, 79, 92, 0.20)',
    hazeBottom: 'rgba(244, 114, 182, 0.16)',
    bokehTint: '#5eead4',
    motif: 'sift_meadow'
  },
  video_studio: {
    farTint: '#6f58b8',
    midTint: '#b9a5ff',
    hazeTop: 'rgba(23, 18, 42, 0)',
    hazeMid: 'rgba(74, 61, 120, 0.18)',
    hazeBottom: 'rgba(36, 28, 64, 0.30)',
    bokehTint: '#ffb3c4',
    motif: 'video_cards'
  },
  browser_cache: {
    farTint: '#4a86ff',
    midTint: '#ffc24a',
    hazeTop: 'rgba(21, 32, 56, 0)',
    hazeMid: 'rgba(30, 58, 138, 0.14)',
    hazeBottom: 'rgba(23, 37, 84, 0.24)',
    bokehTint: '#ffe28c',
    motif: 'browser_tabs'
  },
  music_player: {
    farTint: '#5b3bb0',
    midTint: '#8f63ff',
    hazeTop: 'rgba(18, 10, 34, 0)',
    hazeMid: 'rgba(67, 48, 122, 0.20)',
    hazeBottom: 'rgba(31, 20, 56, 0.32)',
    bokehTint: '#ffd166',
    motif: 'equalizer'
  },
  slides: {
    farTint: '#ffc24a',
    midTint: '#c98a4a',
    hazeTop: 'rgba(236, 228, 210, 0)',
    hazeMid: 'rgba(254, 243, 199, 0.14)',
    hazeBottom: 'rgba(226, 232, 240, 0.22)',
    bokehTint: '#fde08a',
    motif: 'slides_deck'
  },
  rocket_corp_exterior: {
    farTint: '#ff6b00',
    midTint: '#38bdf8',
    hazeTop: 'rgba(15, 23, 42, 0)',
    hazeMid: 'rgba(51, 35, 68, 0.22)',
    hazeBottom: 'rgba(30, 41, 59, 0.32)',
    bokehTint: '#fb923c',
    motif: 'rocket_skyline'
  },
  rocket_corp: {
    farTint: '#64748b',
    midTint: '#38bdf8',
    hazeTop: 'rgba(15, 23, 42, 0)',
    hazeMid: 'rgba(30, 41, 59, 0.24)',
    hazeBottom: 'rgba(15, 23, 42, 0.38)',
    bokehTint: '#38bdf8',
    motif: 'facility'
  },
  zero_day: {
    farTint: '#67e8f9',
    midTint: '#22d3ee',
    hazeTop: 'rgba(7, 10, 18, 0)',
    hazeMid: 'rgba(8, 145, 178, 0.14)',
    hazeBottom: 'rgba(6, 78, 99, 0.28)',
    bokehTint: '#a5f3fc',
    motif: 'towers'
  },
  trophy: {
    farTint: '#fde047',
    midTint: '#60a5fa',
    hazeTop: 'rgba(3, 26, 59, 0)',
    hazeMid: 'rgba(30, 58, 138, 0.16)',
    hazeBottom: 'rgba(250, 204, 21, 0.16)',
    bokehTint: '#fef08a',
    motif: 'monoliths'
  }
});

// World-space span covered by cached depth buffers
const WORLD_SPAN_W = 2800;
const WORLD_SPAN_H = 820;

// Deterministic foreground bokeh descriptors (12 motes, zero runtime allocs)
const FOREGROUND_MOTES = Object.freeze(
  Array.from({ length: 12 }, (_, i) => Object.freeze({
    baseX: -1180 + i * 212 + ((i * 73) % 65),
    baseY: -440 + ((i * 139) % 410),
    size: 28 + (i % 4) * 14,
    speedX: 11 + (i % 3) * 6,
    bobAmp: 8 + (i % 3) * 5,
    phase: i * 1.37,
    alpha: 0.075 + (i % 3) * 0.028
  }))
);

export function getDepthProfile2D(theme) {
  return THEME_DEPTH_PROFILES[theme] || THEME_DEPTH_PROFILES.desktop;
}

function defaultBufferFactory(width, height) {
  if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
    const c = document.createElement('canvas');
    c.width = width;
    c.height = height;
    return c;
  }
  if (typeof globalThis.OffscreenCanvas === 'function') {
    return new globalThis.OffscreenCanvas(width, height);
  }
  return null;
}

function paintDepthMotifSilhouettes(ctx, motif, profile, stageSeed, isMidLayer) {
  const tint = isMidLayer ? profile.midTint : profile.farTint;
  const count = isMidLayer ? 9 : 13;
  const stepX = WORLD_SPAN_W / count;
  const groundLocalY = WORLD_SPAN_H - 150;

  ctx.save();
  ctx.globalAlpha = isMidLayer ? 0.24 : 0.18;

  for (let i = 0; i < count; i++) {
    const hash = ((stageSeed * 37 + i * 97) & 0xffff);
    const cx = 90 + i * stepX + ((hash % 54) - 27);
    const w = (isMidLayer ? 130 : 175) + (hash % 85);
    const h = (isMidLayer ? 190 : 285) + ((hash >> 3) % 165);

    if (motif === 'pale_forest') {
      // Distant blurred Pale Oak trunks & misty canopies
      ctx.fillStyle = isMidLayer ? '#64748b' : '#475569';
      const trunkW = isMidLayer ? 28 : 38;
      ctx.fillRect(cx - trunkW * 0.5, groundLocalY - h, trunkW, h + 40);
      ctx.fillStyle = tint;
      ctx.beginPath();
      ctx.ellipse(cx, groundLocalY - h, w * 0.62, 48, 0, 0, Math.PI * 2);
      ctx.fill();
      if (i % 3 === 0) {
        // Distant soft-blurred Eyeblossom orange glimmer
        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        ctx.arc(cx + 18, groundLocalY - 14, isMidLayer ? 6 : 8, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (motif === 'overworld_hills') {
      // Distant blurred Overworld stepped voxel hills & Oak/Birch tree crowns
      const hillH = Math.round(h * 0.65);
      ctx.fillStyle = isMidLayer ? '#784c2a' : '#64748b';
      ctx.fillRect(cx - w * 0.52, groundLocalY - hillH, w * 1.04, hillH + 40);
      ctx.fillStyle = isMidLayer ? '#22c55e' : '#4ade80';
      ctx.fillRect(cx - w * 0.52, groundLocalY - hillH, w * 1.04, 18);
      if (i % 2 === 0) {
        const treeX = cx + ((hash % 30) - 15);
        const trunkH = isMidLayer ? 56 : 74;
        ctx.fillStyle = i % 4 === 0 ? '#e2e8f0' : '#78350f';
        ctx.fillRect(treeX - 10, groundLocalY - hillH - trunkH, 20, trunkH);
        ctx.fillStyle = tint;
        ctx.fillRect(treeX - 44, groundLocalY - hillH - trunkH - 36, 88, 44);
        ctx.fillRect(treeX - 28, groundLocalY - hillH - trunkH - 56, 56, 24);
      }
    } else if (motif === 'far_lands_wall') {
      // Distant blurred Corner Far Lands towering Swiss-cheese terrain monoliths & glitched tunnels
      const cliffH = Math.round(h * 1.15);
      const cliffTop = Math.max(24, groundLocalY - cliffH);
      ctx.fillStyle = isMidLayer ? '#475569' : '#312e81';
      ctx.fillRect(cx - w * 0.56, cliffTop, w * 1.12, groundLocalY - cliffTop + 40);
      // Grass crust on top of the sheer cliff
      ctx.fillStyle = isMidLayer ? '#22c55e' : '#15803d';
      ctx.fillRect(cx - w * 0.56, cliffTop, w * 1.12, 16);
      // Signature horizontal Swiss-cheese tunnel cutouts punched into the monolith wall
      ctx.fillStyle = '#09061a';
      for (let t = 0; t < 3; t++) {
        const ty = cliffTop + 44 + t * 76 + ((hash + t * 29) % 24);
        if (ty < groundLocalY - 30) {
          const tw = Math.round(w * (0.48 + (t % 2) * 0.2));
          ctx.fillRect(cx - tw * 0.5, ty, tw, 24 + (t % 2) * 10);
        }
      }
      // Magenta & cyan floating-point overflow seam highlights
      ctx.fillStyle = i % 2 === 0 ? tint : '#22d3ee';
      ctx.fillRect(cx - w * 0.56, cliffTop + 26 + (hash % 60), w * 1.12, 6);
      if (i % 3 === 0) {
        // Detached drifting glitch chunk sliver
        ctx.fillStyle = '#e879f9';
        ctx.fillRect(cx - 20, Math.max(12, cliffTop - 44), 40, 22);
      }
    } else if (motif === 'sift_meadow') {
      // Distant blurred Singer's Meadow pink/coral hills, tall white-barked Sift trees & Charoite spires
      const hillW = Math.round(w * 1.15);
      const hillH = Math.round(h * 0.52);
      ctx.fillStyle = isMidLayer ? '#2e2438' : '#1b2838';
      ctx.fillRect(cx - hillW * 0.5, groundLocalY - hillH, hillW, hillH + 40);
      // Pink & coral infrared meadow turf crest
      ctx.fillStyle = i % 2 === 0 ? '#ec4899' : '#fb923c';
      ctx.fillRect(cx - hillW * 0.5, groundLocalY - hillH, hillW, 18);
      if (i % 2 === 0) {
        // Distant pale white-barked Sift tree with blossom canopy
        const trunkH = 68 + (hash % 42);
        const treeX = cx + ((hash % 40) - 20);
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(treeX - 10, groundLocalY - hillH - trunkH, 20, trunkH);
        ctx.fillStyle = isMidLayer ? '#f472b6' : '#fb923c';
        ctx.fillRect(treeX - 46, groundLocalY - hillH - trunkH - 36, 92, 42);
        ctx.fillStyle = '#f9a8d4';
        ctx.fillRect(treeX - 28, groundLocalY - hillH - trunkH - 58, 56, 26);
      } else {
        // Distant glowing Siftite / Charoite crystal spire
        const spireH = 54 + (hash % 50);
        ctx.fillStyle = tint;
        ctx.fillRect(cx - 12, groundLocalY - hillH - spireH, 24, spireH);
      }
    } else if (motif === 'cavern') {
      // Distant Deep Dark hanging stalactites & ruined Deepslate arches
      ctx.fillStyle = isMidLayer ? '#0f172a' : '#082f49';
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.38, 0);
      ctx.lineTo(cx, 120 + (hash % 150));
      ctx.lineTo(cx + w * 0.38, 0);
      ctx.closePath();
      ctx.fill();

      ctx.fillRect(cx - w * 0.34, groundLocalY - h * 0.72, w * 0.68, h * 0.72 + 40);
      ctx.fillStyle = tint;
      ctx.fillRect(cx - 12, groundLocalY - h * 0.52, 24, 10);
    } else if (motif === 'sky_isles' || motif === 'end_isles') {
      // Distant floating sky islands & outer End monoliths
      const isleY = 170 + ((hash >> 2) % 270);
      ctx.fillStyle = motif === 'end_isles' ? '#3b0764' : tint;
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.55, isleY);
      ctx.lineTo(cx + w * 0.55, isleY);
      ctx.lineTo(cx + w * 0.22, isleY + 58 + (hash % 36));
      ctx.lineTo(cx - w * 0.2, isleY + 48 + (hash % 28));
      ctx.closePath();
      ctx.fill();
      if (motif === 'end_isles' && i % 2 === 0) {
        ctx.fillStyle = '#c084fc';
        ctx.fillRect(cx - 14, isleY - 95, 28, 95);
      }
    } else if (motif === 'film_lights') {
      // Lamps on stands, each with a cone of light across the set
      const top = groundLocalY - h * 0.92;
      ctx.fillStyle = isMidLayer ? '#3a2840' : '#2a1d32';
      ctx.fillRect(cx - 4, top, 8, h * 0.92 + 20);
      ctx.fillRect(cx - 26, top - 20, 52, 30);
      ctx.fillStyle = tint;
      ctx.beginPath();
      ctx.moveTo(cx + (i % 2 ? 24 : -24), top - 16);
      ctx.lineTo(cx + (i % 2 ? 190 : -190), groundLocalY);
      ctx.lineTo(cx + (i % 2 ? 60 : -60), groundLocalY);
      ctx.lineTo(cx + (i % 2 ? 24 : -24), top + 6);
      ctx.closePath();
      ctx.globalAlpha *= 0.3;
      ctx.fill();
      ctx.globalAlpha /= 0.3;
    } else if (motif === 'basalt') {
      // Distant basalt bridge bridge arches & basalt columns
      ctx.fillStyle = isMidLayer ? '#450a0a' : '#7c2d12';
      ctx.fillRect(cx - w * 0.42, groundLocalY - h * 0.85, w * 0.84, 34);
      ctx.fillRect(cx - 24, groundLocalY - h * 0.85, 48, h + 120);
      if (i % 3 === 1) {
        // Distant glowing lavafall ribbon
        ctx.fillStyle = '#fb923c';
        ctx.fillRect(cx + w * 0.25, 40, 14, WORLD_SPAN_H - 80);
      }
    } else if (motif === 'ava8_lake') {
      // Distant blurred Outernet mountain peaks, bay bluffs & secondary misty waterfalls
      ctx.fillStyle = isMidLayer ? '#334155' : '#475569';
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.72, groundLocalY + 25);
      ctx.lineTo(cx - w * 0.18, groundLocalY - h * 0.85);
      ctx.lineTo(cx + w * 0.24, groundLocalY - h * 0.78);
      ctx.lineTo(cx + w * 0.72, groundLocalY + 25);
      ctx.closePath();
      ctx.fill();
      // Emerald bluff turf crown
      ctx.fillStyle = isMidLayer ? '#15803d' : '#16a34a';
      ctx.fillRect(cx - w * 0.2, groundLocalY - h * 0.84, w * 0.44, 14);
      if (i % 3 === 1) {
        // Distant misty cascade ribbon plunging into the bay
        ctx.fillStyle = tint;
        ctx.fillRect(cx - 7, groundLocalY - h * 0.8, 14, h * 0.82);
      }
    } else if (motif === 'video_cards') {
      // Distant blurred video cards, each with one pair of eyes on it
      const cardY = 125 + ((hash >> 2) % 290);
      const cardW = w * 0.92;
      const cardH = Math.round(cardW * 0.56);
      ctx.fillStyle = isMidLayer ? '#3b3066' : '#241c40';
      ctx.fillRect(cx - cardW * 0.5, cardY, cardW, cardH);
      ctx.fillStyle = '#b9a5ff';
      ctx.fillRect(cx - cardW * 0.5, cardY + cardH - 5, cardW * 0.65, 5);
      ctx.fillStyle = '#fff6dc';
      ctx.beginPath();
      ctx.arc(cx, cardY + cardH * 0.45, 13, 0, Math.PI * 2);
      ctx.fill();
    } else if (motif === 'browser_tabs') {
      // Distant blurred browser windows, their tabs in Ajar's colours
      const accent = AJAR_TABS[i % 4];
      const winY = 115 + ((hash >> 2) % 295);
      const winH = 95 + (hash % 75);
      ctx.fillStyle = isMidLayer ? '#3d5490' : '#213157';
      ctx.fillRect(cx - w * 0.48, winY, w * 0.96, winH);
      ctx.fillStyle = accent;
      ctx.fillRect(cx - w * 0.48, winY, w * 0.52, 14);
    } else if (motif === 'equalizer') {
      // Distant blurred equalizer columns & floating vinyl halos
      const bars = 4;
      const barW = Math.max(12, Math.floor((w * 0.68) / bars) - 5);
      for (let b = 0; b < bars; b++) {
        const bh = 70 + (((hash + b * 43) % 190));
        ctx.fillStyle = b % 2 === 0 ? '#5b3bb0' : tint;
        ctx.fillRect(cx - w * 0.34 + b * (barW + 6), groundLocalY - bh, barW, bh + 20);
      }
      if (i % 3 === 0) {
        ctx.beginPath();
        ctx.arc(cx, 185 + (hash % 110), isMidLayer ? 34 : 46, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (motif === 'slides_deck') {
      // Distant blurred 16:9 presentation slide cards & gold header ribbons
      const slideY = 120 + ((hash >> 2) % 280);
      const slideW = w * 0.94;
      const slideH = Math.round(slideW * 0.56);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(cx - slideW * 0.5, slideY, slideW, slideH);
      ctx.fillStyle = '#ffc24a';
      ctx.fillRect(cx - slideW * 0.5, slideY, slideW, 13);
      ctx.fillStyle = '#4a86ff';
      ctx.fillRect(cx - slideW * 0.3, slideY + slideH - 36, 16, 26);
      ctx.fillStyle = '#ff5d8f';
      ctx.fillRect(cx - slideW * 0.08, slideY + slideH - 46, 16, 36);
      ctx.fillStyle = '#9b7bff';
      ctx.fillRect(cx + slideW * 0.14, slideY + slideH - 30, 16, 20);
    } else if (motif === 'stronghold_vault') {
      // Distant blurred stone-brick dungeon arches, iron grates & flickering torch/Eye-of-Ender glimmers
      ctx.fillStyle = isMidLayer ? '#334155' : '#1e293b';
      ctx.fillRect(cx - w * 0.42, groundLocalY - h * 0.86, w * 0.84, h * 0.86 + 35);
      ctx.fillStyle = '#090d14';
      ctx.fillRect(cx - w * 0.22, groundLocalY - h * 0.54, w * 0.44, h * 0.54 + 20);
      if (i % 2 === 0) {
        ctx.fillStyle = i % 4 === 0 ? '#2dd4bf' : '#fb923c';
        ctx.beginPath();
        ctx.arc(cx, groundLocalY - h * 0.62, isMidLayer ? 7 : 9, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (motif === 'ice_cavern') {
      // Distant blurred crystalline hanging stalactites & rising glacial stalagmites
      ctx.fillStyle = isMidLayer ? '#0284c7' : '#0c4a6e';
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.36, 0);
      ctx.lineTo(cx, 130 + (hash % 165));
      ctx.lineTo(cx + w * 0.36, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = tint;
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.32, groundLocalY + 35);
      ctx.lineTo(cx, groundLocalY - h * 0.72);
      ctx.lineTo(cx + w * 0.32, groundLocalY + 35);
      ctx.closePath();
      ctx.fill();
      if (i % 2 === 0) {
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath();
        ctx.arc(cx, groundLocalY - h * 0.46, isMidLayer ? 6 : 8, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (motif === 'pyramid_chambers') {
      // Distant blurred stepped inner pyramid sandstone walls & recessed temple colonnades
      ctx.fillStyle = isMidLayer ? '#78481d' : '#523012';
      ctx.fillRect(cx - w * 0.44, groundLocalY - h * 0.84, w * 0.88, h * 0.84 + 35);
      ctx.fillStyle = '#241407';
      ctx.fillRect(cx - w * 0.22, groundLocalY - h * 0.52, w * 0.44, h * 0.52 + 20);
      ctx.fillStyle = tint;
      ctx.fillRect(cx - w * 0.44, groundLocalY - h * 0.66, w * 0.88, 12);
      if (i % 2 === 1) {
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(cx, groundLocalY - h * 0.58, isMidLayer ? 6 : 8, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (motif === 'rocket_skyline') {
      // Distant Outernet industrial city skyscrapers & Rocket Corp glowing orange/cyan beacons
      const towerH = Math.round(h * 0.92);
      ctx.fillStyle = isMidLayer ? '#1e293b' : '#0f172a';
      ctx.fillRect(cx - w * 0.36, groundLocalY - towerH, w * 0.72, towerH + 35);
      ctx.fillStyle = i % 2 === 0 ? '#ff6b00' : '#38bdf8';
      ctx.fillRect(cx - w * 0.26, groundLocalY - towerH + 14, w * 0.52, 8);
      for (let wy = groundLocalY - towerH + 38; wy < groundLocalY - 30; wy += 32) {
        ctx.fillRect(cx - w * 0.2, wy, 14, 10);
        ctx.fillRect(cx + w * 0.08, wy, 14, 10);
      }
    } else if (motif === 'facility') {
      // Distant Rocket Corp industrial testing bays & glowing cyan conduits
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(cx - w * 0.4, groundLocalY - h * 0.88, w * 0.8, h * 0.88 + 30);
      ctx.strokeStyle = tint;
      ctx.lineWidth = 4;
      ctx.strokeRect(cx - w * 0.32, groundLocalY - h * 0.72, w * 0.64, h * 0.45);
    } else if (motif === 'film') {
      // Distant animation cels, each with a pose a little further along than the last
      const celY = 130 + ((hash >> 2) % 260);
      const celW = w * 0.86;
      ctx.fillStyle = tint;
      ctx.fillRect(cx - celW * 0.5, celY, celW, celW * 0.66);
      ctx.fillStyle = '#20222c';
      for (let k = 0; k < 6; k++) {
        ctx.fillRect(cx - celW * 0.45 + k * celW * 0.16, celY + 5, celW * 0.07, 9);
        ctx.fillRect(cx - celW * 0.45 + k * celW * 0.16, celY + celW * 0.66 - 14, celW * 0.07, 9);
      }
      ctx.strokeStyle = '#ff8a00';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(cx, celY + celW * 0.24, celW * 0.07, 0, Math.PI * 2);
      ctx.moveTo(cx, celY + celW * 0.31);
      ctx.lineTo(cx + ((i % 3) - 1) * 14, celY + celW * 0.5);
      ctx.stroke();
    } else if (motif === 'transfers') {
      // Stacks of half-finished transfers climbing out of sight
      const bars = isMidLayer ? 5 : 7;
      for (let k = 0; k < bars; k++) {
        const barY = groundLocalY - 40 - k * 52 - (hash % 30);
        const done = 0.25 + (((hash >> k) % 60) / 100);
        ctx.fillStyle = '#123642';
        ctx.fillRect(cx - w * 0.5, barY, w, 26);
        ctx.fillStyle = (hash + k) % 5 === 0 ? '#fb7185' : tint;
        ctx.fillRect(cx - w * 0.5, barY, w * done, 26);
      }
    } else if (motif === 'drafts') {
      // Drifts of thrown-away pages
      const heap = h * 0.5;
      for (let k = 0; k < 9; k++) {
        const px = cx + ((((hash >> 2) + k * 61) % 100) / 100 - 0.5) * w * 1.3;
        const py = groundLocalY - ((k * 41 + hash) % Math.max(1, Math.round(heap)));
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(((hash + k * 53) % 628) / 100);
        ctx.fillStyle = k % 3 === 0 ? '#ffffff' : tint;
        ctx.fillRect(-24, -32, 48, 64);
        ctx.restore();
      }
    } else if (motif === 'hive') {
      // Pods strung across the nest
      const podY = 150 + ((hash >> 2) % 300);
      ctx.strokeStyle = tint;
      ctx.lineWidth = isMidLayer ? 7 : 10;
      ctx.beginPath();
      ctx.moveTo(cx - stepX * 0.6, podY - 60 + (hash % 70));
      ctx.quadraticCurveTo(cx, podY + 70, cx + stepX * 0.6, podY - 60 + ((hash >> 4) % 70));
      ctx.stroke();
      ctx.fillStyle = tint;
      ctx.beginPath();
      ctx.ellipse(cx, podY + 24, w * 0.24, w * 0.32, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd0e2';
      ctx.beginPath();
      ctx.arc(cx, podY + 24, w * 0.08, 0, Math.PI * 2);
      ctx.fill();
    } else if (motif === 'blocks') {
      // Command blocks stacked into stairs and columns
      const size = isMidLayer ? 54 : 70;
      const tall = 2 + (hash % 5);
      for (let k = 0; k < tall; k++) {
        const by = groundLocalY - (k + 1) * size;
        ctx.fillStyle = (i + k) % 2 ? tint : '#8c5021';
        ctx.fillRect(cx - size, by, size * (k < tall - 2 ? 2 : 1), size - 3);
        ctx.fillStyle = '#ffe7b8';
        ctx.fillRect(cx - size * 0.68, by + size * 0.3, size * 0.36, size * 0.36);
      }
    } else if (motif === 'torn_pages') {
      // Web pages split into slices that no longer line up
      const pageY = 110 + ((hash >> 2) % 230);
      for (let k = 0; k < 5; k++) {
        const slip = ((hash >> k) % 3 - 1) * 26;
        ctx.fillStyle = k === 0 ? '#ffffff' : ((hash + k) % 4 === 0 ? '#ff3d81' : tint);
        ctx.fillRect(cx - w * 0.5 + slip, pageY + k * 40, w, k === 0 ? 20 : 34);
      }
    } else if (motif === 'windows') {
      // Out-of-focus distant OS application windows receding into desktop depth
      const winY = 120 + ((hash >> 2) % 310);
      const winH = 95 + (hash % 75);
      ctx.fillStyle = tint;
      ctx.fillRect(cx - w * 0.48, winY, w * 0.96, winH);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - w * 0.48, winY, w * 0.96, 14);
    } else {
      // Distant towers / spires / monoliths
      ctx.fillStyle = tint;
      ctx.fillRect(cx - w * 0.34, groundLocalY - h * 0.82, w * 0.68, h * 0.82 + 40);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - w * 0.2, groundLocalY - h * 0.72, w * 0.4, 8);
    }
  }

  ctx.restore();
}

export class Depth2DRenderer {
  constructor(options = {}) {
    this.createCanvas = options.createCanvas || defaultBufferFactory;
    // Baked-plane identity, compared field by field (no per-frame key string)
    this.hasCachedStage = false;
    this.cachedStage = 0;
    this.cachedTheme = '';
    this.cachedTrophy = false;
    this.farCanvas = null;
    this.midCanvas = null;
    this.bokehCache = new Map();
    this.hazeGradCache = { ctx: null, theme: '', groundY: NaN, minY: NaN, grad: null };
  }

  invalidate() {
    this.hasCachedStage = false;
  }

  ensureStageBuffers(stageManager) {
    const stage = stageManager.currentStage;
    const theme = stageManager.theme;
    const trophy = Boolean(stageManager.isTrophyRoom);
    if (
      this.hasCachedStage &&
      Object.is(this.cachedStage, stage) &&
      this.cachedTheme === theme &&
      this.cachedTrophy === trophy &&
      this.farCanvas &&
      this.midCanvas
    ) {
      return true;
    }

    const farScale = 0.45;
    const midScale = 0.6;
    const farW = Math.round(WORLD_SPAN_W * farScale);
    const farH = Math.round(WORLD_SPAN_H * farScale);
    const midW = Math.round(WORLD_SPAN_W * midScale);
    const midH = Math.round(WORLD_SPAN_H * midScale);

    if (!this.farCanvas) this.farCanvas = this.createCanvas(farW, farH);
    if (!this.midCanvas) this.midCanvas = this.createCanvas(midW, midH);
    if (!this.farCanvas || !this.midCanvas) {
      return false;
    }

    const profile = getDepthProfile2D(stageManager.theme);
    const seed = (stageManager.currentStage || 1) * 13 + (stageManager.isTrophyRoom ? 99 : 0);

    this._bakeBlurredPlane(this.farCanvas, farScale, 3.4, profile, seed, false);
    this._bakeBlurredPlane(this.midCanvas, midScale, 1.5, profile, seed + 7, true);
    this.cachedStage = stage;
    this.cachedTheme = theme;
    this.cachedTrophy = trophy;
    this.hasCachedStage = true;
    return true;
  }

  _bakeBlurredPlane(canvas, scale, blurPx, profile, seed, isMidLayer) {
    const bctx = canvas.getContext?.('2d');
    if (!bctx) return;

    bctx.save();
    bctx.setTransform?.(1, 0, 0, 1, 0, 0);
    bctx.clearRect(0, 0, canvas.width, canvas.height);
    bctx.scale(scale, scale);

    if ('filter' in bctx) {
      bctx.filter = `blur(${blurPx}px)`;
      paintDepthMotifSilhouettes(bctx, profile.motif, profile, seed, isMidLayer);
      bctx.filter = 'none';
    } else {
      // Multi-tap soft kernel fallback for environments without Canvas2D filter
      const offsets = [
        [-blurPx, 0],
        [blurPx, 0],
        [0, -blurPx],
        [0, blurPx],
        [0, 0]
      ];
      for (let i = 0; i < offsets.length; i++) {
        bctx.save();
        bctx.globalAlpha = 0.26;
        bctx.translate(offsets[i][0], offsets[i][1]);
        paintDepthMotifSilhouettes(bctx, profile.motif, profile, seed, isMidLayer);
        bctx.restore();
      }
    }

    bctx.restore();
  }

  _getBokehSprite(tint) {
    let sprite = this.bokehCache.get(tint);
    if (sprite !== undefined) return sprite;

    const canvas = this.createCanvas(64, 64);
    if (!canvas) {
      this.bokehCache.set(tint, null);
      return null;
    }
    const sctx = canvas.getContext?.('2d');
    if (!sctx) {
      this.bokehCache.set(tint, null);
      return null;
    }

    sctx.clearRect(0, 0, 64, 64);
    const grad = sctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, tint);
    grad.addColorStop(0.45, tint);
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    sctx.globalAlpha = 0.85;
    sctx.fillStyle = grad;
    sctx.beginPath();
    sctx.arc(32, 32, 30, 0, Math.PI * 2);
    sctx.fill();

    this.bokehCache.set(tint, canvas);
    return canvas;
  }

  drawBackgroundDepthPlanes(ctx, stageManager, camera, groundY, reducedEffects = false) {
    const theme = stageManager.theme;
    const profile = getDepthProfile2D(theme);
    const camX = Number.isFinite(camera?.x) ? camera.x : 0;
    const camY = Number.isFinite(camera?.y) ? camera.y : -140;
    const openEdge = isOpenEdgeTheme(theme);
    const minX = stageManager.bounds?.minX ?? -1000;
    const maxX = stageManager.bounds?.maxX ?? 1000;
    const minY = stageManager.bounds?.minY ?? -620;

    const hasBuffers = this.ensureStageBuffers(stageManager);

    ctx.save();
    // Clip enclosed rooms cleanly above groundY so blurred far buildings never bleed onto the floor line
    if (!openEdge && typeof ctx.beginPath === 'function' && typeof ctx.clip === 'function') {
      ctx.beginPath();
      ctx.rect(minX + 2, minY - 300, (maxX - minX) - 4, (groundY - 3) - (minY - 300));
      ctx.clip();
    }

    const farShiftX = camX * (1 - DEPTH_PARALLAX.FAR);
    const farShiftY = (camY + 180) * 0.42;
    const destY = groundY - (WORLD_SPAN_H - 150);

    if (hasBuffers) {
      // Plane 1: Deep-blurred Far Horizon (0.28x camera speed)
      ctx.drawImage(
        this.farCanvas,
        -WORLD_SPAN_W * 0.5 + farShiftX,
        destY + farShiftY,
        WORLD_SPAN_W,
        WORLD_SPAN_H
      );

      // Plane 2: Soft-blurred Mid-Distance (0.56x camera speed)
      if (!reducedEffects) {
        const midShiftX = camX * (1 - DEPTH_PARALLAX.MID);
        const midShiftY = (camY + 180) * 0.22;
        ctx.drawImage(
          this.midCanvas,
          -WORLD_SPAN_W * 0.5 + midShiftX,
          destY + midShiftY,
          WORLD_SPAN_W,
          WORLD_SPAN_H
        );
      }
    } else {
      // Headless / no-DOM lightweight fallback
      ctx.save();
      ctx.translate(-WORLD_SPAN_W * 0.5 + farShiftX, destY + farShiftY);
      paintDepthMotifSilhouettes(ctx, profile.motif, profile, stageManager.currentStage || 1, false);
      ctx.restore();
    }

    // Plane 3: Atmospheric Aerial Perspective Haze Veil near the horizon
    let hazeGrad = this.hazeGradCache.grad;
    if (
      this.hazeGradCache.ctx !== ctx ||
      this.hazeGradCache.theme !== theme ||
      this.hazeGradCache.groundY !== groundY ||
      this.hazeGradCache.minY !== minY
    ) {
      hazeGrad = ctx.createLinearGradient(0, minY, 0, groundY + (openEdge ? 220 : 0));
      hazeGrad.addColorStop(0, profile.hazeTop);
      hazeGrad.addColorStop(0.58, profile.hazeMid);
      hazeGrad.addColorStop(1, profile.hazeBottom);
      this.hazeGradCache.ctx = ctx;
      this.hazeGradCache.theme = theme;
      this.hazeGradCache.groundY = groundY;
      this.hazeGradCache.minY = minY;
      this.hazeGradCache.grad = hazeGrad;
    }
    ctx.fillStyle = hazeGrad;
    ctx.fillRect(minX - 1200, minY - 200, (maxX - minX) + 2400, (groundY - minY) + (openEdge ? 460 : 200));

    ctx.restore();
  }

  drawPlatformDepthShadows(ctx, platforms) {
    if (!Array.isArray(platforms) || platforms.length === 0) return;
    ctx.save();
    ctx.fillStyle = 'rgba(2, 6, 23, 0.30)';
    for (let i = 0; i < platforms.length; i++) {
      const p = platforms[i];
      if (!p || p.broken) continue;
      const halfW = (p.width || 68) * 0.5;
      const topY = p.y - (p.height || 20);
      ctx.fillRect(p.x - halfW + 7, topY + 7, p.width || 68, p.height || 20);
    }
    ctx.restore();
  }

  // One contact shadow (a method, so drawing shadows creates no closure per frame).
  _castContactShadow(ctx, ent, baseRadius, platforms, groundY, openEdge) {
    if (!ent || ent.isDead) return;
    if (openEdge && Math.abs(ent.x) > 980 && ent.y > groundY + 4) return;

    // Nearest supporting surface directly beneath the entity (smallest topY >= ent.y - 4)
    let bestSurfaceY = openEdge && Math.abs(ent.x) > 980 ? Infinity : groundY;
    if (Array.isArray(platforms)) {
      for (let i = 0; i < platforms.length; i++) {
        const p = platforms[i];
        if (!p || p.broken) continue;
        const halfW = (p.width || 68) * 0.5;
        const topY = p.y - (p.height || 20);
        if (ent.x >= p.x - halfW && ent.x <= p.x + halfW && topY >= ent.y - 4 && topY < bestSurfaceY) {
          bestSurfaceY = topY;
        }
      }
    }
    if (!Number.isFinite(bestSurfaceY)) return;

    const elevation = Math.max(0, bestSurfaceY - ent.y);
    if (elevation > 420) return;

    const shrink = Math.max(0.32, 1 - elevation / 440);
    const rx = baseRadius * shrink;
    const ry = Math.max(2.5, rx * 0.24);
    ctx.globalAlpha = 0.36 * shrink;
    ctx.beginPath();
    ctx.ellipse(ent.x, bestSurfaceY + 1.5, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  drawEntityContactShadows(ctx, player, allyList, enemyList, platforms, groundY, openEdge = false) {
    ctx.save();
    ctx.fillStyle = 'rgba(2, 6, 23, 0.34)';

    if (Array.isArray(enemyList)) {
      for (let i = 0; i < enemyList.length; i++) {
        const z = enemyList[i];
        this._castContactShadow(ctx, z, z?.isBoss ? 42 : 20, platforms, groundY, openEdge);
      }
    }
    if (Array.isArray(allyList)) {
      for (let i = 0; i < allyList.length; i++) {
        this._castContactShadow(ctx, allyList[i], 18, platforms, groundY, openEdge);
      }
    }
    if (player) {
      this._castContactShadow(ctx, player, 22, platforms, groundY, openEdge);
    }

    ctx.restore();
  }

  drawForegroundBokeh(ctx, stageManager, camera, groundY, reducedEffects = false) {
    if (reducedEffects || stageManager.crowdedRender) return;
    if ((stageManager.whiteVoidProgress || 0) > 0.55) return;

    const profile = getDepthProfile2D(stageManager.theme);
    const sprite = this._getBokehSprite(profile.bokehTint);
    const camX = Number.isFinite(camera?.x) ? camera.x : 0;
    const camY = Number.isFinite(camera?.y) ? camera.y : -140;
    const t = stageManager.stageTime || 0;

    // Foreground moves FASTER than camera (1.28x parallax -> -0.28 * camX world offset)
    const foreShiftX = camX * (1 - DEPTH_PARALLAX.FOREGROUND);
    const foreShiftY = (camY + 160) * -0.16;

    ctx.save();
    for (let i = 0; i < FOREGROUND_MOTES.length; i++) {
      const m = FOREGROUND_MOTES[i];
      const wrappedX = -1300 + ((((m.baseX + t * m.speedX) + 1300) % 2600) + 2600) % 2600;
      const wx = wrappedX + foreShiftX;
      const wy = groundY + m.baseY + Math.sin(t * 1.4 + m.phase) * m.bobAmp + foreShiftY;

      ctx.globalAlpha = m.alpha;
      if (sprite) {
        ctx.drawImage(sprite, wx - m.size, wy - m.size, m.size * 2, m.size * 2);
      } else {
        ctx.fillStyle = profile.bokehTint;
        ctx.beginPath();
        ctx.arc(wx, wy, m.size * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
}

export const depth2d = new Depth2DRenderer();
