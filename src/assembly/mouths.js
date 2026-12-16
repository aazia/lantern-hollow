// Painted mouths for people (assets §18.5). The mouth is not sculpted or pushed around by bones:
// it is one of a dozen painted shapes, drawn once on a canvas, and the body shader shows the
// current one through the kit's "mouth" UV set (a front projection of the mouth box, so it rides
// the face morphs and the jaw). An expression picks a shape; talking alternates open ones.
import * as THREE from 'three';

export const MOUTH_CELLS = ['rest', 'smile', 'grin', 'oh', 'frown', 'smirk', 'soft', 'sleep', 'angry', 'ah', 'ee', 'wobble'];
const COLS = 4, ROWS = 3, CELL = 128;

/** Which painted shape each expression wears. Unknown expressions keep the rest shape. */
export const EXPRESSION_MOUTH = {
  neutral: 'rest', interested: 'ah', surprised: 'oh', sceptical: 'smirk', pleased: 'smile', delighted: 'grin',
  hurt: 'wobble', tender: 'soft', angry: 'angry', asleep: 'sleep',
};

/** UV offset (0..1) of a shape's cell in the atlas. Not flipped: glTF UVs run top-down, like the canvas. */
export function mouthCell(name) {
  const i = Math.max(0, MOUTH_CELLS.indexOf(name));
  return [(i % COLS) / COLS, Math.floor(i / COLS) / ROWS];
}

const INK = '#3b1820', INSIDE = '#5c1e2c', TONGUE = '#e07a86', TEETH = '#f6eee8';

/** Each shape in a 128×128 cell, mouth centred at (64, 64), about 90 px wide at most. */
const DRAW = {
  rest: (c) => line(c, [[30, 62], [64, 68], [98, 62]], 6),
  smile: (c) => line(c, [[24, 54], [64, 80], [104, 54]], 7),
  grin: (c) => open(c, [[22, 50], [64, 50], [106, 50]], [[106, 50], [64, 98], [22, 50]], { tongue: true, teeth: true }),
  oh: (c) => { const p = new Path2D(); p.ellipse(64, 66, 17, 23, 0, 0, Math.PI * 2); fillInside(c, p, { tongue: true }); },
  frown: (c) => line(c, [[28, 76], [64, 54], [100, 76]], 7),
  smirk: (c) => line(c, [[32, 70], [70, 68], [100, 52]], 7),
  soft: (c) => line(c, [[38, 60], [64, 72], [90, 60]], 6),
  sleep: (c) => { const p = new Path2D(); p.ellipse(64, 66, 9, 7, 0, 0, Math.PI * 2); fillInside(c, p, {}); },
  angry: (c) => open(c, [[26, 62], [64, 56], [102, 62]], [[102, 62], [64, 78], [26, 62]], { teeth: true, gritted: true }),
  ah: (c) => open(c, [[34, 56], [64, 52], [94, 56]], [[94, 56], [64, 88], [34, 56]], { tongue: true }),
  ee: (c) => open(c, [[24, 58], [64, 60], [104, 58]], [[104, 58], [64, 76], [24, 58]], { teeth: true }),
  wobble: (c) => line(c, [[28, 74], [46, 64], [64, 70], [82, 62], [100, 74]], 6),
};

/** A smooth curve through the points (quadratic midpoints) added to path p. */
function curve(p, pts, cont = false) {
  if (cont) p.lineTo(pts[0][0], pts[0][1]); else p.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y] = pts[i], [nx, ny] = pts[i + 1], last = i === pts.length - 2;
    p.quadraticCurveTo(x, y, last ? nx : (x + nx) / 2, last ? ny : (y + ny) / 2);
  }
  if (pts.length === 2) p.lineTo(pts[1][0], pts[1][1]);
}
function line(c, pts, w) {
  const p = new Path2D(); curve(p, pts);
  c.save(); c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = INK; c.lineWidth = w; c.stroke(p); c.restore();
}
/** An open mouth: dark inside, teeth and tongue clipped to it, then its outline. Every shape is
 *  its own Path2D, so the outline is always the mouth's (never the tongue's). */
function fillInside(c, mouth, { tongue, teeth, gritted }) {
  c.save();
  c.fillStyle = INSIDE; c.fill(mouth);
  c.clip(mouth);
  if (teeth) {
    c.fillStyle = TEETH; c.fillRect(0, 0, 128, gritted ? 128 : 60);
    if (gritted) { const g = new Path2D(); g.moveTo(20, 67); g.lineTo(108, 67); c.strokeStyle = INK; c.lineWidth = 2; c.stroke(g); }
  }
  if (tongue) { const t = new Path2D(); t.ellipse(64, 100, 26, 20, 0, 0, Math.PI * 2); c.fillStyle = TONGUE; c.fill(t); }
  c.restore();
  c.save(); c.strokeStyle = INK; c.lineWidth = 5; c.lineJoin = 'round'; c.stroke(mouth); c.restore();
}
function open(c, top, bottom, opts) {
  const p = new Path2D(); curve(p, top); curve(p, bottom, true); p.closePath(); fillInside(c, p, opts);
}

let atlas = null;
/** The atlas texture (made once, shared by every person). Browser only. */
export function mouthAtlas() {
  if (atlas) return atlas;
  const cv = document.createElement('canvas'); cv.width = COLS * CELL; cv.height = ROWS * CELL;
  const c = cv.getContext('2d');
  MOUTH_CELLS.forEach((name, i) => {
    c.save(); c.translate((i % COLS) * CELL, Math.floor(i / COLS) * CELL);
    c.beginPath(); c.rect(2, 2, CELL - 4, CELL - 4); c.clip();  // no bleed into the next cell
    DRAW[name](c); c.restore();
  });
  atlas = new THREE.CanvasTexture(cv);
  atlas.flipY = false;  // the kit's mouth UVs come through glTF, which runs V top-down
  atlas.colorSpace = THREE.SRGBColorSpace; atlas.anisotropy = 4;
  atlas.minFilter = THREE.LinearMipmapLinearFilter; atlas.generateMipmaps = true;
  return atlas;
}
