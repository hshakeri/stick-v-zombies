// ============================================================================
// The giant monitor's canvas backdrops, one per stage theme
// (redrawMonitorScreen in arena3d.js picks one when the stage or beat changes).
//
// Split out of arena3d.js: these are Arena3DBuilder methods (they use `this`),
// written as an object that arena3d.js mixes onto the class prototype.
// ============================================================================
import { SIFT_TIDES } from './stage_toy_fx.js?v=1.7';

export const MONITOR_BACKDROPS = {
  drawAncientCityCavernBackdrop(ctx, w, h, sm) {
    // 1. Abyssal Deep Dark Cavern Sky & Sculk Mist
    const grad = typeof ctx.createLinearGradient === 'function' ? ctx.createLinearGradient(0, 0, 0, h) : null;
    if (grad && typeof grad.addColorStop === 'function') {
      grad.addColorStop(0, '#02070c');
      grad.addColorStop(0.6, '#051520');
      grad.addColorStop(1, '#082433');
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = '#04121c';
    }
    ctx.fillRect(0, 0, w, h);

    // 2. Jagged Deepslate Cavern Stalactites along ceiling
    ctx.fillStyle = '#0e1722';
    for (let sx = 0; sx < w; sx += 58) {
      const dropH = 42 + ((sx * 37) % 75);
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx + 29, dropH);
      ctx.lineTo(sx + 58, 0);
      ctx.closePath();
      ctx.fill();
    }

    // 3. Bioluminescent Sculk Stars & Veins across Cavern Wall
    const starCols = ['#06b6d4', '#22d3ee', '#67e8f9', '#0e7490'];
    for (let i = 0; i < 68; i++) {
      ctx.fillStyle = starCols[i % starCols.length];
      const px = (i * 157 + 23) % (w - 20) + 10;
      const py = 55 + ((i * 97 + 19) % (h - 140));
      ctx.fillRect(px, py, i % 3 === 0 ? 4 : 2, i % 3 === 0 ? 4 : 2);
    }

    // 4. Distant Ruined Deepslate City Silhouettes & Soul Fire Beacons
    const towers = [90, 220, 760, 890];
    towers.forEach((tx, idx) => {
      const tw = 68;
      const th = idx % 2 === 0 ? 195 : 155;
      ctx.fillStyle = '#111824';
      ctx.fillRect(tx, h - 68 - th, tw, th);
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 2;
      ctx.strokeRect(tx + 14, h - 68 - th + 24, tw - 28, 36);
      ctx.fillStyle = 'rgba(34, 211, 238, 0.35)';
      ctx.fillRect(tx + 16, h - 68 - th + 26, tw - 32, 32);
    });

    // 5. Center Deep Dark Vibration & Warden Heartbeat Telemetry Header
    ctx.textAlign = 'center';
    ctx.fillStyle = '#67e8f9';
    ctx.font = 'bold 22px monospace';
    ctx.fillText('CHAPTER 05 // MINECRAFT DEEP DARK — ANCIENT CITY SANCTUM', w / 2, 74);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px monospace';
    ctx.fillText(
      sm.isObjectiveComplete ? '✓ THE WARDEN SILENCED — PORTAL OPEN' : '⚠ SCULK SHRIEKER TRIGGERED: THE WARDEN',
      w / 2,
      122
    );

    ctx.fillStyle = '#22d3ee';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('VIBRATION RESONANCE: CRITICAL  •  BEWARE SONIC BOOM & SEISMIC SLAM', w / 2, 162);

    // 6. Reinforced Deepslate Footer Bar
    ctx.fillStyle = '#07131d';
    ctx.fillRect(0, h - 62, w, 62);
    ctx.fillStyle = '#d6d3c4';
    ctx.fillRect(0, h - 62, w, 5);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#67e8f9';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('🔊 DEEP DARK // Y = -51  •  SCULK CATALYST ACTIVE', 32, h - 22);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#22d3ee';
    ctx.fillText(sm.isObjectiveComplete ? 'HEARTBEAT: SILENT' : 'HEARTBEAT: 180 BPM', w - 32, h - 22);
  },

  drawPaleGardenBackdrop(ctx, w, h, sm) {
    // 1. Haunted Monochrome Grey-Ash Forest Mist Gradient
    const grad = typeof ctx.createLinearGradient === 'function' ? ctx.createLinearGradient(0, 0, 0, h) : null;
    if (grad && typeof grad.addColorStop === 'function') {
      grad.addColorStop(0, '#14171c');
      grad.addColorStop(0.55, '#1f242c');
      grad.addColorStop(1, '#2a303a');
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = '#1d2229';
    }
    ctx.fillRect(0, 0, w, h);

    // 2. Pale Hanging Moss Curtains draping from canopy ceiling
    ctx.fillStyle = '#8b949b';
    for (let mx = 18; mx < w; mx += 44) {
      const mossLen = 58 + ((mx * 31) % 95);
      ctx.fillRect(mx, 0, 8, mossLen);
      ctx.fillStyle = '#b4bcc2';
      ctx.fillRect(mx + 2, 0, 3, Math.max(18, mossLen - 22));
      ctx.fillStyle = '#8b949b';
    }

    // 3. Silhouette Pale Oak Trunks in the Fog
    const trunks = [74, 198, 336, 684, 816, 932];
    trunks.forEach((tx, idx) => {
      const tw = idx % 2 === 0 ? 48 : 38;
      ctx.fillStyle = '#363b42';
      ctx.fillRect(tx, 34, tw, h - 96);
      ctx.fillStyle = '#535962';
      ctx.fillRect(tx + 8, 34, 8, h - 96);
      // Glowing Resin Heart scars on inner trunks
      if (idx === 2 || idx === 3) {
        ctx.fillStyle = '#f97316';
        ctx.fillRect(tx + 14, 195, 16, 26);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(tx + 18, 202, 8, 12);
      }
    });

    // 4. Glowing Orange Open Eyeblossoms & Unblinking Eyes in the Undergrowth
    for (let i = 0; i < 28; i++) {
      const ex = 36 + ((i * 139) % (w - 72));
      const ey = h - 135 + ((i * 47) % 58);
      ctx.fillStyle = i % 2 === 0 ? '#f97316' : '#fb923c';
      ctx.fillRect(ex, ey, 6, 6);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(ex + 2, ey + 2, 2, 2);
    }

    // 5. Pale Garden Header & Gaze-Freeze Telemetry
    ctx.textAlign = 'center';
    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 22px monospace';
    ctx.fillText('CHAPTER 05 // MINECRAFT PALE GARDEN — CREAKING HEART GROVE', w / 2, 74);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px monospace';
    ctx.fillText(
      sm.isObjectiveComplete ? '✓ CREAKING HEART SHATTERED — PORTAL OPEN' : '⚠ DON\'T BLINK — THE CREAKING STALKS WHEN UNSEEN',
      w / 2,
      122
    );

    ctx.fillStyle = '#fb923c';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('GAZE-FREEZE ACTIVE: FACE IT TO LOCK  •  WATCH FOR ROOT SNARE & RESIN SURGE', w / 2, 162);

    // 6. Pale Moss & Resin Footer Bar
    ctx.fillStyle = '#16191f';
    ctx.fillRect(0, h - 62, w, 62);
    ctx.fillStyle = '#f97316';
    ctx.fillRect(0, h - 62, w, 5);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('🪵 PALE GARDEN // EYEBLOSSOMS OPEN  •  RESIN HEART ACTIVE', 32, h - 22);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fb923c';
    ctx.fillText(sm.isObjectiveComplete ? 'HEART TETHER: SEVERED' : 'HEART TETHER: LINKED', w - 32, h - 22);
  },

  drawAvA8LakeBackdrop(ctx, w, h, sm) {
    // 1. Outernet Daylight-to-Mist Sky Gradient
    const grad = typeof ctx.createLinearGradient === 'function' ? ctx.createLinearGradient(0, 0, 0, h) : null;
    if (grad && typeof grad.addColorStop === 'function') {
      grad.addColorStop(0, '#082f49');
      grad.addColorStop(0.45, '#0284c7');
      grad.addColorStop(0.76, '#7dd3fc');
      grad.addColorStop(1, '#0369a1');
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = '#0284c7';
    }
    ctx.fillRect(0, 0, w, h);

    // 2. Crimson ViraBot Launch Spire piercing the Outernet clouds on the right
    ctx.fillStyle = 'rgba(255, 23, 68, 0.25)';
    ctx.fillRect(w * 0.7 - 36, 0, 72, h);
    ctx.fillStyle = 'rgba(255, 59, 92, 0.52)';
    ctx.fillRect(w * 0.7 - 10, 0, 20, h);

    // 3. Distant Outernet Canyon Peaks & Waterfall Cove Silhouette
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.moveTo(0, h - 120);
    ctx.lineTo(0, h - 320);
    ctx.lineTo(w * 0.34, h - 340);
    ctx.lineTo(w * 0.44, h - 120);
    ctx.moveTo(w * 0.56, h - 120);
    ctx.lineTo(w * 0.64, h - 310);
    ctx.lineTo(w, h - 330);
    ctx.lineTo(w, h - 120);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#16a34a';
    ctx.fillRect(0, h - 332, w * 0.34, 12);
    ctx.fillRect(w * 0.64, h - 320, w * 0.36, 12);

    // Distant Plunging Waterfall + Shimmering Lake Band
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(w * 0.28 - 22, h - 328, 44, 212);
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(0, h - 122, w, 64);

    // 4. Showdown Header
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e0f2fe';
    ctx.font = 'bold 22px monospace';
    ctx.fillText('ACT II // OUTERNET COVE — THE SHOWDOWN LAKE (AVA 8)', w / 2, 70);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px monospace';
    ctx.fillText(
      sm.isObjectiveComplete ? '✓ THE DARK LORD DEFEATED — PORTAL OPEN' : '⚠ THE DARK LORD // VIRABOT LAUNCH DETECTED',
      w / 2,
      118
    );

    // 5. Lakeshore Status Footer
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, h - 58, w, 58);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(0, h - 58, w, 4);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#bae6fd';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('🌊 OUTERNET LAKE // WATERFALL CLIFF & WRECKED SHACK', 32, h - 21);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ff4d6d';
    ctx.fillText(sm.isObjectiveComplete ? 'VIRABOTS: NEUTRALIZED' : 'VIRABOT CANISTERS: ARMED', w - 32, h - 21);
  },

  drawYouTubeMonitorBackdrop(ctx, w, h, sm) {
    // 1. Dark Mode YouTube Chrome
    ctx.fillStyle = '#0f0f0f';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#181818';
    ctx.fillRect(0, 0, w, 58);

    // YouTube Red Logo Pill + Title + Search Bar
    ctx.fillStyle = '#ff0033';
    ctx.fillRect(28, 13, 52, 32);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(48, 20);
    ctx.lineTo(48, 38);
    ctx.lineTo(66, 29);
    ctx.closePath();
    ctx.fill();
    ctx.textAlign = 'left';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('YouTube Studio', 90, 37);

    ctx.fillStyle = '#121212';
    ctx.fillRect(320, 12, 420, 34);
    ctx.strokeStyle = '#303030';
    ctx.lineWidth = 2;
    ctx.strokeRect(320, 12, 420, 34);
    ctx.fillStyle = '#aaaaaa';
    ctx.font = '16px monospace';
    ctx.fillText('🔍 stickman vs zombies — live stream', 336, 35);

    // 2. Central 16:9 Video Frame + Up Next Sidebar
    ctx.fillStyle = '#050505';
    ctx.fillRect(28, 72, 668, 292);
    ctx.strokeStyle = '#272727';
    ctx.strokeRect(28, 72, 668, 292);

    // Red Progress Bar & Playhead
    ctx.fillStyle = '#3f3f3f';
    ctx.fillRect(42, 344, 640, 6);
    ctx.fillStyle = '#ff0033';
    ctx.fillRect(42, 344, sm.isObjectiveComplete ? 640 : 410, 6);
    ctx.beginPath();
    ctx.arc(42 + (sm.isObjectiveComplete ? 640 : 410), 347, 8, 0, Math.PI * 2);
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff0033';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('● LIVE PREMIERE // 1080p60 HD', 362, 138);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px monospace';
    ctx.fillText(
      sm.isObjectiveComplete ? '✓ STREAM STABILIZED — PORTAL OPEN' : '▶ STICKMAN VS VIRAL UPLOAD HORDE',
      362,
      192
    );
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('WATCH OUT FOR SKIP-AD LASER & BUFFERING SCRUBBER!', 362, 236);

    // Up Next Sidebar Cards
    const cards = [
      { title: 'Animation vs. YouTube', views: '48M views', col: '#ff0033' },
      { title: 'Orange Combo Guide', views: '12M views', col: '#f97316' },
      { title: 'Next App: Chrome ➔', views: 'Autoplay ON', col: '#38bdf8' }
    ];
    cards.forEach((c, idx) => {
      const cy = 72 + idx * 98;
      ctx.fillStyle = '#1f1f1f';
      ctx.fillRect(714, cy, 282, 86);
      ctx.fillStyle = c.col;
      ctx.fillRect(722, cy + 10, 88, 66);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'left';
      ctx.font = 'bold 15px sans-serif';
      ctx.fillText(c.title, 820, cy + 36);
      ctx.fillStyle = '#aaaaaa';
      ctx.font = '13px monospace';
      ctx.fillText(c.views, 820, cy + 58);
    });

    // 3. Subscribe & Like Bar Footer
    ctx.fillStyle = '#181818';
    ctx.fillRect(0, h - 60, w, 60);
    ctx.fillStyle = '#ff0033';
    ctx.fillRect(28, h - 46, 178, 34);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = 'bold 17px sans-serif';
    ctx.fillText('🔔 SUBSCRIBED 10M', 117, h - 23);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#34d399';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('👍 998K  •  AUTOPLAY: CHROME.EXE', w - 28, h - 23);
  },

  drawChromeMonitorBackdrop(ctx, w, h, sm) {
    // 1. Chrome Tab Strip + Omnibox Toolbar
    ctx.fillStyle = '#202124';
    ctx.fillRect(0, 0, w, 46);
    const tabs = [
      { label: '🔵 New Tab', col: '#4285f4', active: true },
      { label: '🔴 YouTube', col: '#ea4335', active: false },
      { label: '🟡 Extensions', col: '#fbbc05', active: false },
      { label: '🟢 Downloads', col: '#34a853', active: false }
    ];
    tabs.forEach((t, idx) => {
      const tx = 18 + idx * 212;
      ctx.fillStyle = t.active ? '#35363a' : '#292a2d';
      ctx.fillRect(tx, 8, 202, 38);
      ctx.fillStyle = t.col;
      ctx.fillRect(tx, 8, 202, 4);
      ctx.fillStyle = '#e8eaed';
      ctx.textAlign = 'left';
      ctx.font = 'bold 15px sans-serif';
      ctx.fillText(t.label, tx + 14, 33);
    });

    ctx.fillStyle = '#35363a';
    ctx.fillRect(0, 46, w, 48);
    ctx.fillStyle = '#202124';
    ctx.fillRect(126, 54, w - 210, 32);
    ctx.fillStyle = '#9aa0a6';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('←  →  ↻', 24, 77);
    ctx.fillStyle = '#8ab4f8';
    ctx.font = '16px monospace';
    ctx.fillText('🔒 https://chrome.google.com/stick-vs-zombies/arena', 144, 76);

    // 2. Browser Viewport + 4-Color Google Emblem + Offline Dino Horizon
    ctx.fillStyle = '#f8f9fa';
    ctx.fillRect(0, 94, w, h - 144);

    const gColors = ['#4285f4', '#ea4335', '#fbbc05', '#34a853'];
    gColors.forEach((col, i) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.arc(w / 2, 178, 44, (i * Math.PI) / 2, ((i + 1) * Math.PI) / 2);
      ctx.stroke();
    });
    ctx.fillStyle = '#4285f4';
    ctx.beginPath();
    ctx.arc(w / 2, 178, 19, 0, Math.PI * 2);
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#202124';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(
      sm.isObjectiveComplete ? '✓ ALL ROGUE TABS CLOSED — PORTAL OPEN' : '🌐 GOOGLE CHROME // MULTI-TAB SANDBOX',
      w / 2,
      264
    );
    ctx.fillStyle = '#5f6368';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('ERR_ZOMBIE_OVERFLOW  •  DINO RUNNER ACTIVE  •  RIDE THE DOWNLOAD BAR', w / 2, 298);

    // Pixel Desert Ground Line + T-Rex Silhouette
    ctx.fillStyle = '#535353';
    ctx.fillRect(60, h - 78, w - 120, 3);
    ctx.fillRect(140, h - 110, 22, 32);
    ctx.fillRect(148, h - 122, 24, 16);
    ctx.fillRect(830, h - 106, 12, 28);
    ctx.fillRect(862, h - 114, 14, 36);

    // 3. Chrome Downloads Shelf Footer
    ctx.fillStyle = '#202124';
    ctx.fillRect(0, h - 50, w, 50);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#8ab4f8';
    ctx.font = 'bold 17px monospace';
    ctx.fillText('⬇ spotify_setup.exe — Complete', 28, h - 19);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#34a853';
    ctx.fillText('SANDBOX: PROTECTED', w - 28, h - 19);
  },

  drawSpotifyMonitorBackdrop(ctx, w, h, sm) {
    // 1. Matte Black & Electric Green Spotify Desktop App
    ctx.fillStyle = '#121212';
    ctx.fillRect(0, 0, w, h);

    // Left Library Sidebar
    ctx.fillStyle = '#090909';
    ctx.fillRect(0, 0, 236, h - 68);
    ctx.fillStyle = '#1db954';
    ctx.beginPath();
    ctx.arc(42, 38, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('Spotify', 70, 46);

    const playlists = ['🏠 Home', '🔍 Search', '📚 Your Library', '🔥 Stickman Beats', '⚡ Boss Fight Mix', '🎧 AvM Lo-Fi'];
    playlists.forEach((pl, idx) => {
      ctx.fillStyle = idx === 3 ? '#1db954' : '#b3b3b3';
      ctx.font = idx === 3 ? 'bold 16px sans-serif' : '15px sans-serif';
      ctx.fillText(pl, 24, 96 + idx * 38);
    });

    // 2. Main Playlist Header + 20-Bar Green Spectrum Equalizer
    const grad = typeof ctx.createLinearGradient === 'function' ? ctx.createLinearGradient(236, 0, 236, 220) : null;
    if (grad && typeof grad.addColorStop === 'function') {
      grad.addColorStop(0, '#1db954');
      grad.addColorStop(1, '#121212');
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = '#15803d';
    }
    ctx.fillRect(236, 0, w - 236, 178);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px monospace';
    ctx.fillText('VERIFIED PLAYLIST • STAGE 30', 268, 46);
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText(
      sm.isObjectiveComplete ? '✓ TRACK CLEARED — PORTAL OPEN' : '🎧 STICKMAN BASS DROP MIX',
      268,
      94
    );
    ctx.fillStyle = '#dcfce7';
    ctx.font = 'bold 17px monospace';
    ctx.fillText('RIDE THE GREEN EQUALIZER LIFTS  •  DROP THE BEAT ON ZOMBIES', 268, 132);

    // Spectrum Visualizer Bars
    for (let i = 0; i < 20; i++) {
      const bx = 268 + i * 36;
      const bh = 36 + ((i * 43 + 19) % 130);
      ctx.fillStyle = i % 3 === 0 ? '#4ade80' : '#1db954';
      ctx.fillRect(bx, h - 84 - bh, 24, bh);
    }

    // 3. Bottom Now-Playing Transport Bar
    ctx.fillStyle = '#181818';
    ctx.fillRect(0, h - 68, w, 68);
    ctx.fillStyle = '#1db954';
    ctx.fillRect(0, h - 68, w, 3);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('♫ DJ Second Coming — Bassline Brawl', 28, h - 34);
    ctx.fillStyle = '#1db954';
    ctx.font = 'bold 15px monospace';
    ctx.fillText('⏮   ⏸   ⏭   🔀   🔁', 28, h - 12);
    ctx.textAlign = 'right';
    ctx.fillText('🔊 100%  •  NEXT: GOOGLE SLIDES', w - 28, h - 24);
  },

  drawSlidesMonitorBackdrop(ctx, w, h, sm) {
    // 1. Google Slides Gold Header & Workspace Toolbar
    ctx.fillStyle = '#f8f9fa';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#fbbc04';
    ctx.fillRect(0, 0, w, 52);

    ctx.fillStyle = '#202124';
    ctx.textAlign = 'left';
    ctx.font = 'bold 23px sans-serif';
    ctx.fillText('📊 Stickman_vs_Zombies_Q4_Deck.slides', 24, 34);

    // Slideshow Button Pill
    ctx.fillStyle = '#202124';
    ctx.fillRect(w - 208, 10, 182, 32);
    ctx.fillStyle = '#fbbc04';
    ctx.textAlign = 'center';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('▶ SLIDESHOW', w - 117, 32);

    // Secondary Editor Ribbon
    ctx.fillStyle = '#edf2fa';
    ctx.fillRect(0, 52, w, 34);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#444746';
    ctx.font = 'bold 15px monospace';
    ctx.fillText('File  Edit  View  Insert  Slide  Arrange  Tools   |   B  I  U  ⊞  🎨  Transition: Slide', 24, 74);

    // 2. Left Filmstrip Thumbnails
    ctx.fillStyle = '#e8eaed';
    ctx.fillRect(0, 86, 178, h - 86);
    for (let i = 0; i < 4; i++) {
      const ty = 100 + i * 82;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(26, ty, 132, 68);
      ctx.strokeStyle = i === 1 ? '#fbbc04' : '#bdc1c6';
      ctx.lineWidth = i === 1 ? 4 : 2;
      ctx.strokeRect(26, ty, 132, 68);
      ctx.fillStyle = '#3c4043';
      ctx.font = 'bold 13px monospace';
      ctx.fillText(`${i + 1}`, 10, ty + 38);
    }

    // 3. Central 16:9 Presentation Canvas with Selection Handles & 4-Color Chart
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(212, 104, 774, 314);
    ctx.strokeStyle = '#dadce0';
    ctx.lineWidth = 3;
    ctx.strokeRect(212, 104, 774, 314);

    // Blue Free-Transform Title Box
    ctx.strokeStyle = '#1a73e8';
    ctx.lineWidth = 2;
    ctx.strokeRect(244, 124, 710, 74);
    [244, 599, 954].forEach((hx) => {
      [124, 198].forEach((hy) => {
        ctx.fillStyle = '#1a73e8';
        ctx.fillRect(hx - 4, hy - 4, 8, 8);
      });
    });

    ctx.textAlign = 'left';
    ctx.fillStyle = '#202124';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText(
      sm.isObjectiveComplete ? '✓ PRESENTATION COMPLETE — PORTAL OPEN' : 'SLIDE 02: HOW TO ERASE ZOMBIES',
      264,
      170
    );

    const bullets = [
      '• Grab the Giant Pink Eraser pickup!',
      '• Jump across Text Boxes & Chart Bars',
      '• Next Stop: Outside Rocket Corp HQ'
    ];
    bullets.forEach((b, idx) => {
      ctx.fillStyle = '#3c4043';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText(b, 256, 242 + idx * 42);
    });

    // 4-Color Bar Chart on Right Side of Slide
    const chartCols = ['#4285f4', '#ea4335', '#fbbc04', '#34a853'];
    const chartHeights = [88, 128, 104, 162];
    chartCols.forEach((col, idx) => {
      const bx = 742 + idx * 52;
      const bh = chartHeights[idx];
      ctx.fillStyle = col;
      ctx.fillRect(bx, 392 - bh, 36, bh);
    });
  },

  drawRocketCorpControlRoom(ctx, w, h, sm) {
    // 1. Control Room Interior Wall (Gridded "The Box" Slate Acoustic Panels)
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    for (let x = 0; x < w; x += 64) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 0; y < h; y += 64) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    // 2. Left Panel: Rocket Corp Corporate Identity & Security Alert
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(26, 22, 300, 325);
    ctx.strokeStyle = '#ff6b00';
    ctx.lineWidth = 3;
    ctx.strokeRect(26, 22, 300, 325);

    // Rocket Corp Circle + Rocket Emblem
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(176, 108, 52, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(176, 62);
    ctx.lineTo(192, 95);
    ctx.lineTo(188, 132);
    ctx.lineTo(206, 146);
    ctx.lineTo(186, 142);
    ctx.lineTo(176, 154);
    ctx.lineTo(166, 142);
    ctx.lineTo(146, 146);
    ctx.lineTo(164, 132);
    ctx.lineTo(160, 95);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ff6b00';
    ctx.beginPath();
    ctx.arc(176, 98, 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px monospace';
    ctx.fillText('ROCKET CORP', 176, 192);
    ctx.fillStyle = '#ff6b00';
    ctx.font = 'bold 15px monospace';
    ctx.fillText('SECTOR 01 // THE BOX', 176, 214);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 15px monospace';
    ctx.fillText('▸ CEO: VICTIM [ONLINE]', 44, 250);
    ctx.fillText('▸ SQUAD: MERCENARIES', 44, 274);
    ctx.fillStyle = '#facc15';
    ctx.fillText('▸ AGENT  · BALLISTA', 44, 300);
    ctx.fillText('▸ PRIMAL · HAZARD', 44, 322);

    // 3. Center Observation Window: Victim (Gray Hollow-Head CEO in Suit & Tie) Watching!
    ctx.fillStyle = '#0b1322';
    ctx.fillRect(346, 22, 332, 325);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 4;
    ctx.strokeRect(346, 22, 332, 325);

    // Subtle cyan observation glass reflection
    ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
    ctx.beginPath();
    ctx.moveTo(350, 26);
    ctx.lineTo(440, 26);
    ctx.lineTo(380, 342);
    ctx.lineTo(350, 342);
    ctx.closePath();
    ctx.fill();

    // Two Gray Rocket Corp Clone Technicians on left/right of Victim
    [412, 612].forEach((cx) => {
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(cx, 178, 16, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx, 194);
      ctx.lineTo(cx, 268);
      ctx.moveTo(cx, 206);
      ctx.lineTo(cx - 22, 242);
      ctx.moveTo(cx, 206);
      ctx.lineTo(cx + 22, 242);
      ctx.stroke();
    });

    // Victim (Center — Gray Hollow-Head Stick Figure `#94a3b8` + White Collar + Red/Black Tie)
    const vx = 512;
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(vx, 146, 24, 0, Math.PI * 2);
    ctx.stroke();
    // Victim's torso & clasped-behind-back executive stance
    ctx.beginPath();
    ctx.moveTo(vx, 170);
    ctx.lineTo(vx, 272);
    ctx.moveTo(vx, 182);
    ctx.lineTo(vx - 26, 228);
    ctx.lineTo(vx - 10, 252);
    ctx.moveTo(vx, 182);
    ctx.lineTo(vx + 26, 228);
    ctx.lineTo(vx + 10, 252);
    ctx.stroke();
    // Executive Tie
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(vx, 174);
    ctx.lineTo(vx + 6, 218);
    ctx.lineTo(vx, 228);
    ctx.lineTo(vx - 6, 218);
    ctx.closePath();
    ctx.fill();

    // Control Room Desk in front of Victim
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(350, 268, 324, 75);
    ctx.fillStyle = '#ff6b00';
    ctx.fillRect(350, 268, 324, 5);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 16px monospace';
    ctx.fillText('OBSERVATION DECK // DIRECTOR: VICTIM', vx, 302);
    ctx.fillStyle = '#ffea00';
    ctx.font = 'bold 15px monospace';
    ctx.fillText(`STATUS: ${sm.isObjectiveComplete ? 'CONTAINMENT BREACHED!' : 'OBSERVING SUBJECTS'}`, vx, 326);

    // 4. Right Panel: "THE BOX" Live Parameter Sliders & Toolbar Controls
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(698, 22, 300, 325);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.strokeRect(698, 22, 300, 325);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 19px monospace';
    ctx.fillText('⚙ THE BOX // CONTROLS', 718, 54);

    const sliders = [
      { label: 'STRENGTH', pct: 0.85, col: '#ff6b00' },
      { label: 'SPEED   ', pct: 0.92, col: '#38bdf8' },
      { label: 'DEFENSE ', pct: 0.78, col: '#22c55e' },
      { label: 'SUPPRESS', pct: 0.68, col: '#facc15' }
    ];
    sliders.forEach((s, idx) => {
      const sy = 88 + idx * 44;
      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'bold 14px monospace';
      ctx.fillText(s.label, 718, sy);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(802, sy - 13, 168, 16);
      ctx.fillStyle = s.col;
      ctx.fillRect(802, sy - 13, Math.round(168 * s.pct), 16);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(802 + Math.round(168 * s.pct) - 5, sy - 16, 10, 22);
    });

    // Iconic AvA Toolbar Buttons (Pause, Slow-Mo, Box Seal, Memory Scanner)
    const tools = ['|| PAUSE', '⏪ 0.25x', '⛶ BOX', '🔍 MEM'];
    tools.forEach((t, idx) => {
      const bx = 716 + (idx % 2) * 136;
      const by = 258 + Math.floor(idx / 2) * 38;
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(bx, by, 124, 30);
      ctx.strokeStyle = idx === 0 ? '#ff6b00' : '#38bdf8';
      ctx.lineWidth = 2;
      ctx.strokeRect(bx, by, 124, 30);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 14px monospace';
      ctx.fillText(t, bx + 16, by + 20);
    });

    // 5. Bottom Facility Caution Footer Bar (No Windows Taskbar!)
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, h - 68, w, 68);
    ctx.fillStyle = '#facc15';
    for (let sx = 0; sx < w; sx += 48) {
      ctx.fillRect(sx, h - 68, 24, 8);
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('ROCKET CORP HQ // CONTAINMENT CHAMBER 01 ("THE BOX")', 28, h - 24);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ff6b00';
    ctx.fillText('SECURITY LEVEL: MAXIMUM', w - 28, h - 24);
  },

  drawOverworldMonitorBackdrop(ctx, w, h, sm) {
    // 1. Bright Minecraft Overworld Daylight Sky Gradient
    const grad = typeof ctx.createLinearGradient === 'function' ? ctx.createLinearGradient(0, 0, 0, h) : null;
    if (grad && typeof grad.addColorStop === 'function') {
      grad.addColorStop(0, '#1d4ed8');
      grad.addColorStop(0.42, '#38bdf8');
      grad.addColorStop(0.78, '#bae6fd');
      grad.addColorStop(1, '#dcfce7');
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = '#38bdf8';
    }
    ctx.fillRect(0, 0, w, h);

    // 2. Classic Square Pixel Minecraft Sun & Glow Halo
    const sunX = w - 165;
    const sunY = 48;
    ctx.fillStyle = 'rgba(254, 240, 138, 0.35)';
    ctx.fillRect(sunX - 18, sunY - 18, 108, 108);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(sunX, sunY, 72, 72);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(sunX + 12, sunY + 12, 48, 48);

    // 3. Pixel-Art Voxel Clouds Drifting Across Sky
    const t = Number(sm?.stageTime) || 0;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    [
      { x: 60, y: 62, cw: 148, ch: 26 },
      { x: 350, y: 88, cw: 192, ch: 30 },
      { x: 660, y: 54, cw: 136, ch: 24 }
    ].forEach((c, idx) => {
      const cx = ((c.x + t * (16 + idx * 4)) % (w + 220)) - 110;
      ctx.fillRect(cx, c.y, c.cw, c.ch);
      ctx.fillRect(cx + 28, c.y - 16, c.cw * 0.56, 18);
    });

    // 4. Distant Voxel Extreme Hills & Snow-Capped Mountain Ridge
    const hills = [
      { x: 0, w: 220, top: 228 },
      { x: 190, w: 240, top: 184 },
      { x: 400, w: 260, top: 214 },
      { x: 630, w: 230, top: 174 },
      { x: 830, w: 220, top: 220 }
    ];
    hills.forEach((m) => {
      ctx.fillStyle = '#64748b';
      ctx.fillRect(m.x, m.top, m.w, h - m.top);
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(m.x, m.top, m.w, 18);
      if (m.top < 195) {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(m.x + 28, m.top - 14, m.w - 56, 18);
      }
      ctx.fillStyle = '#784c2a';
      ctx.fillRect(m.x, m.top + 18, m.w, 26);
    });

    // 5. Rolling Foreground Grass Meadow & Sparkling River Band
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(0, h - 148, w, 86);
    ctx.fillStyle = '#8b5a2b';
    ctx.fillRect(0, h - 122, w, 60);
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(260, h - 136, 504, 34);
    ctx.fillStyle = '#7dd3fc';
    ctx.fillRect(284, h - 130, 120, 6);
    ctx.fillRect(540, h - 122, 160, 6);

    // 6. Overworld Campaign Banner & TNT / Outpost Telemetry
    ctx.textAlign = 'center';
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(w / 2 - 430, 18, 860, 134);
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 4;
    ctx.strokeRect(w / 2 - 430, 18, 860, 134);

    ctx.fillStyle = '#86efac';
    ctx.font = 'bold 21px monospace';
    ctx.fillText('CHAPTER 06 // STAGE 25: MINECRAFT OVERWORLD — SUNLIT PLAINS & VILLAGE', w / 2, 52);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 31px monospace';
    ctx.fillText(
      sm.isObjectiveComplete ? '✓ OVERWORLD SECURED — PORTAL OPEN' : '⛏ DEFEND THE VILLAGE & IGNITE TNT TO BLAST BLOCKS!',
      w / 2,
      96
    );

    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('STRIKE TNT OR PRESS [B] TO PLACE GRASS, COBBLESTONE, OAK PLANKS, CRAFTING TABLE & TNT', w / 2, 132);

    // 7. Overworld Hotbar-Style Footer Bar
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, h - 62, w, 62);
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(0, h - 62, w, 5);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('⛏ MINECRAFT OVERWORLD // DAYLIGHT BIOME  •  TNT BLOCK BLASTING ACTIVE', 28, h - 22);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#86efac';
    ctx.fillText(sm.isObjectiveComplete ? 'VILLAGE STATUS: SAFE' : 'HOSTILE RAID: ACTIVE', w - 28, h - 22);
  },

  drawIceCavesMonitorBackdrop(ctx, w, h, sm) {
    // 1. Subterranean Glacial Cavern Gradient
    const grad = typeof ctx.createLinearGradient === 'function' ? ctx.createLinearGradient(0, 0, 0, h) : null;
    if (grad && typeof grad.addColorStop === 'function') {
      grad.addColorStop(0, '#041224');
      grad.addColorStop(0.5, '#0b2b4a');
      grad.addColorStop(1, '#164e63');
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = '#0b2b4a';
    }
    ctx.fillRect(0, 0, w, h);

    // 2. Hanging Crystalline Ice Stalactites & Glacial Ceiling Fissures
    const icicles = [
      { x: 64, w: 72, len: 168 },
      { x: 186, w: 54, len: 130 },
      { x: 312, w: 86, len: 185 },
      { x: 632, w: 84, len: 180 },
      { x: 778, w: 58, len: 138 },
      { x: 900, w: 76, len: 172 }
    ];
    icicles.forEach((ic, idx) => {
      ctx.fillStyle = idx % 2 === 0 ? '#38bdf8' : '#7dd3fc';
      ctx.beginPath();
      ctx.moveTo(ic.x - ic.w * 0.5, 0);
      ctx.lineTo(ic.x + ic.w * 0.5, 0);
      ctx.lineTo(ic.x, ic.len);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(224, 242, 254, 0.55)';
      ctx.beginPath();
      ctx.moveTo(ic.x - ic.w * 0.2, 0);
      ctx.lineTo(ic.x + ic.w * 0.08, 0);
      ctx.lineTo(ic.x, ic.len * 0.85);
      ctx.closePath();
      ctx.fill();
    });

    // 3. Distant Glowing Blue Ice Crystal Clusters & Snowdrifts
    ctx.fillStyle = '#1e3a8a';
    ctx.fillRect(0, h - 142, w, 82);
    ctx.fillStyle = '#7dd3fc';
    ctx.fillRect(0, h - 142, w, 16);
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(0, h - 142, w, 6);
    for (let c = 0; c < 6; c++) {
      const cx = 100 + c * 165;
      const ch = 78 + (c % 3) * 38;
      ctx.fillStyle = c % 2 === 0 ? '#2563eb' : '#0284c7';
      ctx.beginPath();
      ctx.moveTo(cx - 28, h - 142);
      ctx.lineTo(cx, h - 142 - ch);
      ctx.lineTo(cx + 28, h - 142);
      ctx.closePath();
      ctx.fill();
    }

    // 4. Ice Caves Telemetry Banner
    ctx.textAlign = 'center';
    ctx.fillStyle = '#082038';
    ctx.fillRect(w / 2 - 440, 18, 880, 130);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4;
    ctx.strokeRect(w / 2 - 440, 18, 880, 130);

    ctx.fillStyle = '#7dd3fc';
    ctx.font = 'bold 21px monospace';
    ctx.fillText('CHAPTER 05 // STAGE 23: ICE CAVES — SUBTERRANEAN GLACIAL CAVERN', w / 2, 52);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 31px monospace';
    ctx.fillText(
      sm.isObjectiveComplete ? '✓ ICE CAVES CLEARED — PYRAMID TUNNEL OPEN!' : '🧊 SURVIVE THE FROZEN ICE CAVES!',
      w / 2,
      94
    );

    ctx.fillStyle = '#bae6fd';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('PACKED ICE & BLUE ICE CRYSTALS  •  RIDE DRIFTING ICE FLOE  •  NEXT: DESERT PYRAMID', w / 2, 128);

    // 5. Glacial Footer Bar
    ctx.fillStyle = '#0c1f35';
    ctx.fillRect(0, h - 60, w, 60);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(0, h - 60, w, 5);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#e0f2fe';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('🧊 ICE CAVES // SUB-ZERO BIOME  •  PACKED & BLUE ICE VAULT', 28, h - 22);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#7dd3fc';
    ctx.fillText(sm.isObjectiveComplete ? 'CAVERN EXIT: OPEN' : 'FROST AMBUSH: ACTIVE', w - 28, h - 22);
  },

  drawDesertPyramidMonitorBackdrop(ctx, w, h, sm) {
    // 1. Warm Torchlit Sandstone Interior Backdrop
    const grad = typeof ctx.createLinearGradient === 'function' ? ctx.createLinearGradient(0, 0, 0, h) : null;
    if (grad && typeof grad.addColorStop === 'function') {
      grad.addColorStop(0, '#1c1006');
      grad.addColorStop(0.55, '#42260f');
      grad.addColorStop(1, '#78481d');
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = '#42260f';
    }
    ctx.fillRect(0, 0, w, h);

    // 2. Sloped Stepped Inner Pyramid Sandstone Masonry Silhouette
    for (let step = 0; step < 5; step++) {
      const sy = h - 120 - step * 68;
      const bw = 210 - step * 28;
      ctx.fillStyle = step % 2 === 0 ? '#a1743d' : '#8a5f2d';
      ctx.fillRect(0, sy, bw, 68);
      ctx.fillRect(w - bw, sy, bw, 68);
      ctx.fillStyle = '#c25925';
      ctx.fillRect(0, sy, bw, 8);
      ctx.fillRect(w - bw, sy, bw, 8);
    }

    // 3. Golden Desert Sunbeams Streaming Down from the Pyramid Apex Skylight
    ctx.fillStyle = 'rgba(253, 224, 71, 0.14)';
    ctx.beginPath();
    ctx.moveTo(w / 2 - 58, 0);
    ctx.lineTo(w / 2 + 58, 0);
    ctx.lineTo(w / 2 + 210, h - 60);
    ctx.lineTo(w / 2 - 210, h - 60);
    ctx.closePath();
    ctx.fill();

    // 4. Iconic Orange & Blue Terracotta Temple Mosaic Emblem in Center
    ctx.fillStyle = '#c25925';
    ctx.fillRect(w / 2 - 86, h - 208, 172, 128);
    ctx.strokeStyle = '#f5e6bf';
    ctx.lineWidth = 4;
    ctx.strokeRect(w / 2 - 86, h - 208, 172, 128);
    ctx.fillStyle = '#3b528c';
    ctx.fillRect(w / 2 - 28, h - 172, 56, 56);

    // 5. Desert Pyramid Telemetry Banner
    ctx.textAlign = 'center';
    ctx.fillStyle = '#241407';
    ctx.fillRect(w / 2 - 446, 18, 892, 130);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 4;
    ctx.strokeRect(w / 2 - 446, 18, 892, 130);

    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 21px monospace';
    ctx.fillText('CHAPTER 06 // STAGE 24: DESERT PYRAMID INTERIOR — ANCIENT TEMPLE VAULT', w / 2, 52);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 31px monospace';
    ctx.fillText(
      sm.isObjectiveComplete ? '✓ PYRAMID VAULT CLEARED — VILLAGE AHEAD!' : '🏜️ RAID THE DESERT PYRAMID & WATCH THE TNT TRAP!',
      w / 2,
      94
    );

    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('CHISELED SANDSTONE & TERRACOTTA SEAL  •  STRIKE VAULT TNT  •  NEXT: OVERWORLD VILLAGE', w / 2, 128);

    // 6. Sandstone & Terracotta Footer Bar
    ctx.fillStyle = '#2a1709';
    ctx.fillRect(0, h - 60, w, 60);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(0, h - 60, w, 5);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fef3c7';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('🏜️ DESERT PYRAMID // INNER SANCTUM  •  TNT TREASURE TRAP ACTIVE', 28, h - 22);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fbbf24';
    ctx.fillText(sm.isObjectiveComplete ? 'TOMB SEAL: BROKEN' : 'TEMPLE GUARDIANS: ACTIVE', w - 28, h - 22);
  },

  drawFarLandsMonitorBackdrop(ctx, w, h, sm) {
    // 1. Surreal World-Edge Glitch Twilight Sky
    const grad = typeof ctx.createLinearGradient === 'function' ? ctx.createLinearGradient(0, 0, 0, h) : null;
    if (grad && typeof grad.addColorStop === 'function') {
      grad.addColorStop(0, '#0f172a');
      grad.addColorStop(0.45, '#2e1065');
      grad.addColorStop(0.75, '#0c4a6e');
      grad.addColorStop(1, '#1e293b');
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = '#2e1065';
    }
    ctx.fillRect(0, 0, w, h);

    // 2. Iconic Towering Swiss-Cheese Far Lands Cliff Wall Silhouette with Hollow Cave Cavities
    ctx.fillStyle = '#475569';
    ctx.fillRect(0, 152, w, h - 212);
    ctx.fillStyle = '#22c55e';
    for (let gx = 0; gx < w; gx += 64) {
      const gh = 14 + ((gx / 64) % 3) * 6;
      ctx.fillRect(gx, 148 - (gh - 14), 56, gh);
    }
    // Dark horizontal Swiss-cheese tunnel cutouts
    ctx.fillStyle = '#090d16';
    for (let row = 0; row < 4; row++) {
      const cy = 184 + row * 68;
      for (let col = 0; col < 7; col++) {
        if ((row + col) % 2 === 0) {
          const cx = 36 + col * 144 + ((row * 37) % 42);
          ctx.fillRect(cx, cy, 88, 36);
        }
      }
    }
    // Cascading Waterfall & Lavafall strips
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(190, 184, 24, h - 244);
    ctx.fillStyle = '#f97316';
    ctx.fillRect(w - 226, 200, 24, h - 260);
    // Floating-point coordinate glitch scanlines
    ctx.fillStyle = 'rgba(232, 121, 249, 0.22)';
    for (let gy = 166; gy < h - 80; gy += 54) {
      ctx.fillRect(0, gy, w, 3);
    }

    // 3. Far Lands Coordinate Overflow Telemetry Banner
    ctx.textAlign = 'center';
    ctx.fillStyle = '#120824';
    ctx.fillRect(w / 2 - 446, 18, 892, 130);
    ctx.strokeStyle = '#e879f9';
    ctx.lineWidth = 4;
    ctx.strokeRect(w / 2 - 446, 18, 892, 130);

    ctx.fillStyle = '#67e8f9';
    ctx.font = 'bold 21px monospace';
    ctx.fillText('CHAPTER 06 // STAGE 26: THE FAR LANDS — X: 12,550,821 OVERFLOW', w / 2, 52);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 31px monospace';
    ctx.fillText(
      sm.isObjectiveComplete ? '✓ WORLD EDGE BREACHED — SIFT PORTAL OPEN!' : '🌀 SURVIVE THE GLITCHED FAR LANDS MONOLITHS!',
      w / 2,
      94
    );

    ctx.fillStyle = '#f0abfc';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('NOISE GENERATOR OVERFLOW  •  JITTERING CHUNKS & SWISS-CHEESE CLIFFS  •  NEXT: THE SIFT', w / 2, 128);

    // 4. Corrupted Bedrock Footer Bar
    ctx.fillStyle = '#090b10';
    ctx.fillRect(0, h - 60, w, 60);
    ctx.fillStyle = '#e879f9';
    ctx.fillRect(0, h - 60, w, 5);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f5d0fe';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('🌀 THE FAR LANDS // X = 12,550,821  •  CHUNK PRECISION LOSS', 28, h - 22);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#67e8f9';
    ctx.fillText(sm.isObjectiveComplete ? 'WORLD BOUNDARY: BROKEN' : 'GLITCH SWARM: ACTIVE', w - 28, h - 22);
  },

  drawTheSiftMonitorBackdrop(ctx, w, h, sm) {
    // 1. Surreal Teal-Turquoise Tides Sky Gradient
    const grad = typeof ctx.createLinearGradient === 'function' ? ctx.createLinearGradient(0, 0, 0, h) : null;
    if (grad && typeof grad.addColorStop === 'function') {
      grad.addColorStop(0, '#041f27');
      grad.addColorStop(0.45, '#0d4f5c');
      grad.addColorStop(0.78, '#136f75');
      grad.addColorStop(1, '#2a1d35');
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = '#0d4f5c';
    }
    ctx.fillRect(0, 0, w, h);

    // 2. Singer's Meadow Pink/Coral Hills & White-Barked Sift Tree Silhouettes
    ctx.fillStyle = '#2e2438';
    ctx.fillRect(0, h - 190, w, 130);
    ctx.fillStyle = '#ec4899';
    ctx.fillRect(0, h - 200, w, 18);
    ctx.fillStyle = '#fb923c';
    for (let hx = 0; hx < w; hx += 120) {
      ctx.fillRect(hx + 18, h - 200, 56, 12);
    }
    // White Sift Trees with Pink/Coral Canopies
    for (const tx of [120, 290, w - 290, w - 120]) {
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(tx - 10, h - 320, 20, 125);
      ctx.fillStyle = tx % 20 === 0 ? '#f472b6' : '#fb923c';
      ctx.fillRect(tx - 54, h - 365, 108, 48);
      ctx.fillStyle = '#f9a8d4';
      ctx.fillRect(tx - 34, h - 392, 68, 30);
    }

    // 3. The Sift Telemetry Banner
    ctx.textAlign = 'center';
    ctx.fillStyle = '#06262d';
    ctx.fillRect(w / 2 - 446, 18, 892, 130);
    ctx.strokeStyle = '#2dd4bf';
    ctx.lineWidth = 4;
    ctx.strokeRect(w / 2 - 446, 18, 892, 130);

    ctx.fillStyle = '#5eead4';
    ctx.font = 'bold 21px monospace';
    ctx.fillText('CHAPTER 06 // STAGE 27: THE SIFT — FOURTH DIMENSION', w / 2, 52);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 31px monospace';
    ctx.fillText(
      sm.isObjectiveComplete ? '✓ THE SIFT CONQUERED — APP RIFT OPEN!' : '✨ TRAVERSE SINGER\'S MEADOW & GLOWING ICHOR!',
      w / 2,
      94
    );

    ctx.fillStyle = '#f9a8d4';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('SONOROUS NOTE BLOCK PORTAL  •  WHITE SIFT TREES & ICHOR POOLS  •  NEXT: YOUTUBE', w / 2, 128);

    // 4. Siftslate Footer Bar
    ctx.fillStyle = '#1b1326';
    ctx.fillRect(0, h - 60, w, 60);
    ctx.fillStyle = '#f472b6';
    ctx.fillRect(0, h - 60, w, 5);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#5eead4';
    ctx.font = 'bold 20px monospace';
    // Repainted only when the tide index changes (it is part of the monitor state).
    const tideName = SIFT_TIDES[this._monTideIndex]?.name || SIFT_TIDES[0].name;
    ctx.fillText('✨ THE SIFT // TIDES CYCLE: ' + tideName + '  •  SIFTITE & CHAROITE VEINS', 28, h - 22);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#f9a8d4';
    ctx.fillText(sm.isObjectiveComplete ? 'TIDES HARMONIZED' : 'FOURTH DIMENSION: ACTIVE', w - 28, h - 22);
  },

  drawStrongholdMonitorBackdrop(ctx, w, h, sm) {
    // 1. Subterranean Cracked & Mossy Stone-Brick Vault Wall
    ctx.fillStyle = '#1e2229';
    ctx.fillRect(0, 0, w, h);

    for (let row = 0; row < 8; row++) {
      const by = row * 56;
      const offset = (row % 2) * 48;
      for (let bx = -offset; bx < w; bx += 96) {
        const idx = Math.abs(Math.floor(bx / 48) + row * 7);
        ctx.fillStyle = idx % 7 === 0 ? '#2b3a26' : (idx % 3 === 0 ? '#2d333c' : '#252a32');
        ctx.fillRect(bx + 2, by + 2, 92, 52);
        ctx.fillStyle = 'rgba(148, 163, 184, 0.12)';
        ctx.fillRect(bx + 2, by + 2, 92, 5);
      }
    }

    // 2. Arched Subterranean Corridors (Library Left, End Sanctum Center, Prison Right)
    [160, w / 2, w - 160].forEach((ax, idx) => {
      const aw = idx === 1 ? 320 : 210;
      ctx.fillStyle = '#090d14';
      ctx.fillRect(ax - aw / 2, 168, aw, h - 228);
      ctx.strokeStyle = idx === 1 ? '#2dd4bf' : '#64748b';
      ctx.lineWidth = 4;
      ctx.strokeRect(ax - aw / 2, 168, aw, h - 228);
    });

    // Iron bars across right corridor + bookshelf rows in left corridor
    for (let bx = w - 248; bx <= w - 72; bx += 22) {
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(bx, 172, 4, h - 236);
    }
    for (let sy = 188; sy < h - 84; sy += 38) {
      ctx.fillStyle = '#78350f';
      ctx.fillRect(68, sy, 184, 8);
      for (let tx = 76; tx < 242; tx += 18) {
        ctx.fillStyle = tx % 36 === 0 ? '#ef4444' : (tx % 24 === 0 ? '#3b82f6' : '#22c55e');
        ctx.fillRect(tx, sy - 20, 12, 20);
      }
    }

    // Center End Portal Starry Rift & 12 Lit Eyes of Ender Indicator
    ctx.fillStyle = '#040711';
    ctx.fillRect(w / 2 - 128, 196, 256, 148);
    for (let s = 0; s < 28; s++) {
      ctx.fillStyle = s % 2 === 0 ? '#5eead4' : '#c084fc';
      ctx.fillRect(w / 2 - 116 + ((s * 43) % 228), 206 + ((s * 29) % 126), 4, 4);
    }
    for (let e = 0; e < 12; e++) {
      const ex = w / 2 - 132 + e * 24;
      ctx.fillStyle = '#14b8a6';
      ctx.fillRect(ex, 354, 16, 12);
      ctx.fillStyle = '#ecfdf5';
      ctx.fillRect(ex + 6, 356, 4, 8);
    }

    // 3. Stronghold Sanctum Telemetry Banner
    ctx.textAlign = 'center';
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(w / 2 - 440, 18, 880, 132);
    ctx.strokeStyle = '#2dd4bf';
    ctx.lineWidth = 4;
    ctx.strokeRect(w / 2 - 440, 18, 880, 132);

    ctx.fillStyle = '#5eead4';
    ctx.font = 'bold 21px monospace';
    ctx.fillText('CHAPTER 04 // STAGE 18: THE STRONGHOLD — END PORTAL SANCTUM', w / 2, 52);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 31px monospace';
    ctx.fillText(
      sm.isObjectiveComplete ? '✓ END PORTAL IGNITED — ENTER THE END!' : '🏰 CLEAR THE STRONGHOLD GUARDIANS TO REACH THE END!',
      w / 2,
      96
    );

    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('12/12 EYES OF ENDER SOCKETED  •  LEAP CENTRAL LAVA POOL  •  NEXT: THE END', w / 2, 132);

    // 4. Mossy Stone-Brick Footer Bar
    ctx.fillStyle = '#111827';
    ctx.fillRect(0, h - 60, w, 60);
    ctx.fillStyle = '#2dd4bf';
    ctx.fillRect(0, h - 60, w, 5);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ccfbf1';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('🏰 STRONGHOLD // Y = -34  •  LIBRARY & PORTAL VAULT', 28, h - 22);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#5eead4';
    ctx.fillText(sm.isObjectiveComplete ? 'END RIFT: OPEN' : 'PORTAL LOCK: GUARDED', w - 28, h - 22);
  },

  drawRocketCorpExteriorBackdrop(ctx, w, h, sm) {
    // 1. Outernet Industrial Dusk / Twilight Sky Gradient (Outside Rocket Corp HQ)
    const grad = typeof ctx.createLinearGradient === 'function' ? ctx.createLinearGradient(0, 0, 0, h) : null;
    if (grad && typeof grad.addColorStop === 'function') {
      grad.addColorStop(0, '#090d1a');
      grad.addColorStop(0.45, '#172542');
      grad.addColorStop(0.76, '#334155');
      grad.addColorStop(1, '#7c2d12');
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = '#172542';
    }
    ctx.fillRect(0, 0, w, h);

    // 2. Sweeping Perimeter Security Searchlight Beams in the Dusk Sky
    ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.beginPath();
    ctx.moveTo(140, h - 68);
    ctx.lineTo(310, 0);
    ctx.lineTo(430, 0);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 107, 0, 0.14)';
    ctx.beginPath();
    ctx.moveTo(w - 140, h - 68);
    ctx.lineTo(w - 430, 0);
    ctx.lineTo(w - 310, 0);
    ctx.closePath();
    ctx.fill();

    // 3. Distant Outernet Industrial Cityscape & Monolithic Rocket Corp HQ Silhouette
    const skyline = [
      { x: 24, bw: 92, bh: 156 },
      { x: 132, bw: 112, bh: 198 },
      { x: 262, bw: 96, bh: 148 },
      { x: w - 358, bw: 96, bh: 154 },
      { x: w - 244, bw: 114, bh: 204 },
      { x: w - 116, bw: 92, bh: 162 }
    ];
    skyline.forEach((b, idx) => {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(b.x, h - 64 - b.bh, b.bw, b.bh);
      ctx.fillStyle = idx % 2 === 0 ? '#38bdf8' : '#ff6b00';
      for (let wy = h - 48 - b.bh; wy < h - 82; wy += 24) {
        ctx.fillRect(b.x + 14, wy, b.bw - 28, 6);
      }
    });

    // Center Rocket Corp HQ Monolith Silhouette
    ctx.fillStyle = '#0b1324';
    ctx.fillRect(w / 2 - 134, 138, 268, h - 202);
    ctx.strokeStyle = '#ff6b00';
    ctx.lineWidth = 4;
    ctx.strokeRect(w / 2 - 134, 138, 268, h - 202);
    ctx.strokeStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(w / 2, 224, 42, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(w / 2, 190);
    ctx.lineTo(w / 2 + 16, 224);
    ctx.lineTo(w / 2 + 12, 252);
    ctx.lineTo(w / 2 - 12, 252);
    ctx.lineTo(w / 2 - 16, 224);
    ctx.closePath();
    ctx.fill();

    // 4. Exterior Perimeter Alert Banner
    ctx.textAlign = 'center';
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(w / 2 - 448, 16, 896, 118);
    ctx.strokeStyle = '#ff6b00';
    ctx.lineWidth = 4;
    ctx.strokeRect(w / 2 - 448, 16, 896, 118);

    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 21px monospace';
    ctx.fillText('CHAPTER 07 // STAGE 32: OUTSIDE ROCKET CORP — PERIMETER PLAZA', w / 2, 50);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px monospace';
    ctx.fillText(
      sm.isObjectiveComplete ? '✓ MAIN LOBBY BREACHED — ENTER ROCKET CORP HQ!' : '🏢 BREACH THE ROCKET CORP EXTERIOR SECURITY GATE!',
      w / 2,
      90
    );

    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('LEAP PERIMETER LASER GATE  •  RIDE PATROL DRONE  •  NEXT: ROCKET CORP HQ', w / 2, 120);

    // 5. Security Asphalt & Caution Curb Footer
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, h - 64, w, 64);
    ctx.fillStyle = '#facc15';
    for (let sx = 0; sx < w; sx += 48) {
      ctx.fillRect(sx, h - 64, 24, 7);
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('🏢 ROCKET CORP // EXTERIOR SECURITY CHECKPOINT & HOVER-VAN BAY', 28, h - 22);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ff6b00';
    ctx.fillText(sm.isObjectiveComplete ? 'BLAST DOORS: UNLOCKED' : 'PERIMETER LOCKDOWN: ACTIVE', w - 28, h - 22);
  },

  // The End and the Aether: stars over drifting islands.
  drawSkyMonitorBackdrop(ctx, w, h, sm, keyPieces) {
    const end = sm.theme === 'the_end';
    ctx.fillStyle = end ? '#120624' : '#0c3b5e';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = end ? '#d9b8ff' : '#d8f3ff';
    for (let i = 0; i < 90; i++) {
      const size = i % 7 === 0 ? 5 : 3;
      ctx.fillRect((i * 197 + 41) % w, 130 + ((i * 83) % 200), size, size);
    }
    for (const [x, y, wide] of [[70, 330, 190], [360, 290, 120], [600, 344, 240], [900, 300, 100]]) {
      ctx.fillStyle = end ? '#d9d29a' : '#6fd3a2';
      ctx.fillRect(x, y, wide, 16);
      ctx.fillStyle = end ? '#8f8a5c' : '#8fa3ad';
      for (let step = 0; step < 4; step++) ctx.fillRect(x + step * wide * 0.12, y + 16 + step * 13, wide * (1 - step * 0.24), 13);
    }

    const beat = sm.campaignBeat || {};
    ctx.fillStyle = 'rgba(4, 8, 16, 0.6)';
    ctx.fillRect(0, 0, w, 122);
    ctx.textAlign = 'left';
    ctx.fillStyle = end ? '#e9b8ff' : '#9ff0d8';
    ctx.font = 'bold 21px monospace';
    ctx.fillText(`${beat.act || 'ACT I'} // STAGE ${sm.currentStage}: ${String(sm.stageName || '').toUpperCase()}`, 28, 32);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 32px monospace';
    ctx.fillText(beat.mission || sm.stageName || '', 28, 72);
    ctx.font = 'bold 22px monospace';
    if (beat.bossLabel) {
      ctx.fillStyle = '#ffea00';
      ctx.fillText(`⚠ BOSS: ${beat.bossLabel}`, 28, 106);
    }
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffea00';
    ctx.fillText(`RESTORE.KEY ${keyPieces}/3`, w - 28, 32);
  },
};
