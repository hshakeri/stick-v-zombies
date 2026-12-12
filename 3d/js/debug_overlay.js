// ============================================================================
// Optional debug overlay for both editions: frame rate, frame times, the
// automatic quality tier, what is on screen and what the device is, with a
// button that copies it all, so a phone or tablet can report how it runs.
//
// Off by default. Turn it on with ?debug (or #debug) in the address, F3 on a
// keyboard, or Settings > Device in the pause menu; the choice is remembered.
// While off it costs one ring-buffer write per frame; while on it rewrites a
// few lines of text four times a second.
// ============================================================================
export const DEBUG_OVERLAY_SETTING = 'debugOverlay';
const REFRESH_MS = 250;
const FRAME_WINDOW = 180; // frames kept for the averages (about 3 s at 60 fps)

/** Frame times (ms) in a ring buffer, with fps, average, 95th percentile and worst. */
export class FrameStats {
  constructor(size = FRAME_WINDOW) {
    this.times = new Float32Array(size);
    this.count = 0;
    this.next = 0;
    this.sorted = new Float32Array(size);
  }

  push(ms) {
    if (!Number.isFinite(ms) || ms <= 0 || ms > 1000) return;
    this.times[this.next] = ms;
    this.next = (this.next + 1) % this.times.length;
    if (this.count < this.times.length) this.count++;
  }

  reset() {
    this.count = 0;
    this.next = 0;
  }

  summary() {
    const n = this.count;
    if (!n) return { frames: 0, fps: 0, avgMs: 0, p95Ms: 0, worstMs: 0 };
    let sum = 0;
    for (let i = 0; i < n; i++) {
      this.sorted[i] = this.times[i];
      sum += this.times[i];
    }
    const view = this.sorted.subarray(0, n).sort();
    const avg = sum / n;
    return {
      frames: n,
      fps: 1000 / avg,
      avgMs: avg,
      p95Ms: view[Math.min(n - 1, Math.floor(n * 0.95))],
      worstMs: view[n - 1]
    };
  }
}

/** The device facts worth knowing when a game runs badly somewhere. */
export function describeDevice(win = globalThis.window, nav = globalThis.navigator) {
  const coarse = Boolean(win?.matchMedia?.('(pointer: coarse)')?.matches);
  const mem = win?.performance?.memory;
  const ua = String(nav?.userAgent || '');
  const platform = nav?.userAgentData?.platform
    || (/iPhone|iPad|iPod/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Mac/.test(ua) ? 'macOS' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : 'unknown');
  return {
    viewport: `${Math.round(win?.innerWidth || 0)}×${Math.round(win?.innerHeight || 0)}`,
    dpr: Number(win?.devicePixelRatio || 1),
    pointer: coarse ? 'touch' : 'mouse',
    touchPoints: Number(nav?.maxTouchPoints || 0),
    cores: Number(nav?.hardwareConcurrency || 0),
    memoryGB: nav?.deviceMemory ?? null,
    heapMB: mem ? Math.round(mem.usedJSHeapSize / 1048576) : null,
    platform,
    browser: /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'other'
  };
}

/** True when the address asks for the overlay (?debug, ?debug=1, #debug). */
export function addressWantsDebug(loc = globalThis.location) {
  if (!loc) return false;
  const search = String(loc.search || '');
  const hash = String(loc.hash || '');
  return /[?&]debug(?:=(?:1|true|on))?(?:&|$)/.test(search) || /^#debug\b/.test(hash);
}

export class DebugOverlay {
  /**
   * @param {object} opts { edition: '2d'|'3d', getInfo(): object, save, doc, win, nav }
   *   getInfo returns { state, stage, theme, quality: {tier, max}, enemies, projectiles,
   *   particles, allies, render?: {calls, triangles, textures, geometries}, canvas?: {w, h, ratio} }
   */
  constructor({ edition = '2d', getInfo = () => ({}), save = null, doc = globalThis.document, win = globalThis.window, nav = globalThis.navigator } = {}) {
    this.edition = edition;
    this.getInfo = getInfo;
    this.save = save;
    this.doc = doc;
    this.win = win;
    this.nav = nav;
    this.stats = new FrameStats();
    this.sinceRefresh = 0;
    this.enabled = false;
    this.root = null;
    this.text = null;
  }

  setEnabled(on) {
    this.enabled = Boolean(on);
    this.save?.setSetting?.(DEBUG_OVERLAY_SETTING, this.enabled);
    if (this.enabled) this.mount();
    if (this.root) this.root.style.display = this.enabled ? 'block' : 'none';
    if (this.enabled) this.refresh();
    return this.enabled;
  }

  toggle() {
    return this.setEnabled(!this.enabled);
  }

  /** Call once per rendered frame with the time since the last one (ms). */
  frame(ms) {
    this.stats.push(ms);
    if (!this.enabled) return;
    this.sinceRefresh += Number.isFinite(ms) ? ms : 0;
    if (this.sinceRefresh >= REFRESH_MS) {
      this.sinceRefresh = 0;
      this.refresh();
    }
  }

  /** Everything the overlay shows, read once per refresh. */
  snapshot() {
    // The overlay must never break the game: a failing info callback shows as one line.
    let info;
    let infoError = null;
    try {
      info = this.getInfo() || {};
    } catch (err) {
      info = {};
      infoError = err?.message || String(err);
    }
    return { s: this.stats.summary(), info, infoError, d: describeDevice(this.win, this.nav) };
  }

  /** The overlay's full lines (also what Copy report copies). */
  lines(snap = this.snapshot()) {
    const { s, info, infoError, d } = snap;
    const out = [
      `${this.edition.toUpperCase()} · ${info.state || '?'} · stage ${info.stage ?? '?'}${info.theme ? ` (${info.theme})` : ''}`,
      `fps ${s.fps.toFixed(0)} · frame ${s.avgMs.toFixed(1)} ms avg · ${s.p95Ms.toFixed(1)} p95 · ${s.worstMs.toFixed(1)} worst`,
      `quality tier ${info.quality?.tier ?? 0}/${info.quality?.max ?? 0}${info.quality?.pinned ? ' (Reduced Effects)' : ''}`,
      `enemies ${info.enemies ?? 0} · shots ${info.projectiles ?? 0} · particles ${info.particles ?? 0} · allies ${info.allies ?? 0}`
    ];
    if (info.render) out.push(`draw calls ${info.render.calls ?? 0} · triangles ${info.render.triangles ?? 0} · textures ${info.render.textures ?? 0} · geometries ${info.render.geometries ?? 0}`);
    if (info.canvas) out.push(`canvas ${info.canvas.w}×${info.canvas.h} · render scale ${Number(info.canvas.ratio || 1).toFixed(2)}`);
    out.push(`${d.platform} ${d.browser} · ${d.pointer} (${d.touchPoints} touch) · ${d.viewport} @${d.dpr}x · ${d.cores} cores${d.memoryGB ? ` · ${d.memoryGB} GB` : ''}${d.heapMB !== null ? ` · heap ${d.heapMB} MB` : ''}`);
    if (infoError) out.push(`(game info unavailable: ${infoError})`);
    return out;
  }

  /** Two short lines for phones, where the full block would cover the touch controls. */
  compactLines(snap = this.snapshot()) {
    const { s, info, infoError } = snap;
    return [
      `${this.edition.toUpperCase()} fps ${s.fps.toFixed(0)} · ${s.avgMs.toFixed(1)} ms · p95 ${s.p95Ms.toFixed(1)} · worst ${s.worstMs.toFixed(1)} · tier ${info.quality?.tier ?? 0}/${info.quality?.max ?? 0}`,
      infoError
        ? `(game info unavailable: ${infoError})`
        : `enemies ${info.enemies ?? 0} · shots ${info.projectiles ?? 0} · particles ${info.particles ?? 0}${info.render ? ` · ${info.render.calls ?? 0} draws` : ''}`
    ];
  }

  /** Small screens (phones) get the compact block, tucked under the HUD's top bar. */
  isCompact() {
    const w = Number(this.win?.innerWidth || 1024);
    const h = Number(this.win?.innerHeight || 768);
    return w < 640 || h < 560;
  }

  refresh() {
    if (!this.text) return;
    const snap = this.snapshot();
    const compact = this.isCompact();
    this.text.textContent = (compact ? this.compactLines(snap) : this.lines(snap)).join('\n');
    const style = this.root.style;
    if (compact) {
      const hud = this.doc?.querySelector?.('.hud-top')?.getBoundingClientRect?.();
      style.top = `${Math.round((hud && hud.bottom > 0 ? hud.bottom : 0) + 6)}px`;
      style.bottom = 'auto';
      style.fontSize = '10px';
    } else {
      style.top = 'auto';
      style.bottom = '8px';
      style.fontSize = '11px';
    }
  }

  report() {
    return [`Stick vs Zombies debug report (${new Date().toISOString()})`, ...this.lines(), `UA: ${this.nav?.userAgent || ''}`].join('\n');
  }

  mount() {
    const doc = this.doc;
    if (this.root || !doc?.createElement) return;
    const root = doc.createElement('div');
    root.id = 'debug-overlay';
    root.setAttribute('role', 'status');
    // Under the menus (modals are z-index 100) so it never covers Settings or the pause menu.
    root.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:90;max-width:min(560px,calc(100vw - 16px));'
      + 'padding:6px 8px;border-radius:8px;background:rgba(5,6,12,.78);color:#d7ffd9;'
      + 'font:11px/1.35 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;pointer-events:none;';
    const text = doc.createElement('pre');
    text.style.cssText = 'margin:0;white-space:pre-wrap;';
    const copy = doc.createElement('button');
    copy.type = 'button';
    copy.textContent = 'Copy report';
    copy.style.cssText = 'margin-top:4px;pointer-events:auto;font:inherit;padding:3px 8px;border-radius:6px;border:1px solid #4ade80;background:#0f2a17;color:#d7ffd9;cursor:pointer;';
    copy.addEventListener('click', async (e) => {
      e.stopPropagation?.();
      const report = this.report();
      try {
        await this.nav?.clipboard?.writeText?.(report);
        copy.textContent = 'Copied ✓';
      } catch {
        copy.textContent = 'Copy failed';
      }
      this.win?.setTimeout?.(() => { copy.textContent = 'Copy report'; }, 1500);
    });
    root.append(text, copy);
    (doc.body || doc.documentElement)?.append?.(root);
    this.root = root;
    this.text = text;
  }
}

/**
 * Creates the overlay, turns it on when the address or the save asks, and
 * makes F3 toggle it. Returns the overlay.
 */
export function installDebugOverlay(opts = {}) {
  const overlay = new DebugOverlay(opts);
  const want = addressWantsDebug(opts.win?.location ?? globalThis.location) || opts.save?.getSetting?.(DEBUG_OVERLAY_SETTING, false) === true;
  if (want) overlay.setEnabled(true);
  const win = opts.win ?? globalThis.window;
  win?.addEventListener?.('keydown', (e) => {
    if (e.code !== 'F3' || e.repeat) return;
    e.preventDefault?.();
    overlay.toggle();
  });
  return overlay;
}
