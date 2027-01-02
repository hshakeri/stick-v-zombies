// ============================================================================
// The props of the stage rules in the 3D arena: paper cut-outs that stand on
// the floor and are drawn again a few times a second, like everything here
// that somebody drew. stage_rules_art.js paints them.
// ============================================================================
import * as THREE from '../lib/three.module.min.js';
import { to3DX, to3DY, to3DZ, WORLD_TO_3D } from './arena3d_shared.js?v=3.4';
import { stageRules } from './stage_rules.js?v=2.3';
import { PROP_CARD, drawProp } from './stage_rules_art.js?v=2.3';

const DETAIL = 2;           // canvas px per arena px
const REDRAW = 1 / 14;      // s between two drawings of one prop
const BEHIND = -34;         // px: props stand a step behind the fighters' lane

export class StageRules3D {
  constructor(parent) {
    this.group = new THREE.Group();
    this.group.name = 'stageRuleProps';
    parent.add(this.group);
    this.cards = new Map(); // prop -> { mesh, texture, ctx, drawn }
  }

  card(p) {
    const [half, up, down] = PROP_CARD[p.kind];
    const canvas = document.createElement('canvas');
    canvas.width = half * 2 * DETAIL;
    canvas.height = (up + down) * DETAIL;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(half * 2 * WORLD_TO_3D, (up + down) * WORLD_TO_3D),
      new THREE.MeshBasicMaterial({ map: texture, transparent: true, alphaTest: 0.04, side: THREE.DoubleSide, toneMapped: false })
    );
    this.group.add(mesh);
    return { mesh, texture, ctx: canvas.getContext('2d'), half, up, down, drawn: -1 };
  }

  sync(time, reduced = false) {
    for (const [p, it] of this.cards) {
      if (stageRules.props.includes(p) || stageRules.extras.includes(p)) continue;
      this.group.remove(it.mesh);
      it.texture.dispose();
      it.mesh.geometry.dispose();
      it.mesh.material.dispose();
      this.cards.delete(p);
    }
    for (const p of stageRules.extras.length ? [...stageRules.extras, ...stageRules.props] : stageRules.props) {
      let it = this.cards.get(p);
      if (!it) this.cards.set(p, (it = this.card(p)));
      const lane = p.kind === 'paper' || p.kind === 'mound' ? 0 : BEHIND;
      it.mesh.position.set(to3DX(p.x), to3DY(p.y - (it.up - it.down) / 2), to3DZ((p.z || 0) + lane));
      if (Math.abs(time - it.drawn) < REDRAW) continue;
      it.drawn = time;
      const { ctx } = it;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      ctx.setTransform(DETAIL, 0, 0, DETAIL, it.half * DETAIL, it.up * DETAIL);
      drawProp(ctx, p, time, { reduced });
      it.texture.needsUpdate = true;
    }
  }
}
