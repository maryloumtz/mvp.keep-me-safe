export interface Point {
  x: number;
  y: number;
}
export interface TrailPoint extends Point {
  time: number;
}
export interface SceneSize {
  width: number;
  height: number;
  logo: { left: number; top: number; width: number; height: number };
}
export type OpeningPhase =
  'calm' | 'outbound' | 'reveal' | 'hold' | 'walk' | 'turn' | 'pull' | 'settle' | 'rest';
const calm = 250,
  outbound = 620,
  reveal = 700,
  hold = 1100,
  walkDuration = 700,
  turn = 340,
  pull = 740,
  settle = 650;
const logoAt = calm + outbound - 160;
const logoFullAt = logoAt + reveal;
const turnAt = logoFullAt + hold;
const walkAt = turnAt - walkDuration;
const pullAt = turnAt + turn;
const settleAt = pullAt + pull;
export const OPENING = {
  calm,
  outbound,
  reveal,
  hold,
  turn,
  pull,
  settle,
  logoAt,
  logoFullAt,
  turnAt,
  walkAt,
  pullAt,
  settleAt,
  restAt: settleAt + settle,
  trailLength: 80,
  trailLife: 140,
} as const;
export const clamp = (n: number): number => Math.max(0, Math.min(1, n));
export const smooth = (n: number): number => {
  const t = clamp(n);
  return t * t * (3 - 2 * t);
};
export function bezier(a: Point, b: Point, c: Point, d: Point, t: number): Point {
  const u = 1 - t;
  return {
    x: u * u * u * a.x + 3 * u * u * t * b.x + 3 * u * t * t * c.x + t * t * t * d.x,
    y: u * u * u * a.y + 3 * u * u * t * b.y + 3 * u * t * t * c.y + t * t * t * d.y,
  };
}
export function frameAt(time: number, v: SceneSize) {
  let phase: OpeningPhase = 'calm';
  let point: Point | null = null;
  if (time >= OPENING.calm && time < OPENING.calm + OPENING.outbound) {
    phase = 'outbound';
    const t = (time - OPENING.calm) / OPENING.outbound;
    if (t < 0.52)
      point = bezier(
        { x: -110, y: v.height * 0.72 },
        { x: v.width * 0.45, y: v.height * 0.88 },
        { x: v.width * 0.08, y: v.height * 0.12 },
        { x: v.width * 0.54, y: v.height * 0.4 },
        smooth(t / 0.52),
      );
    else
      point = bezier(
        { x: v.width * 0.54, y: v.height * 0.4 },
        { x: v.width * 0.9, y: v.height * 0.67 },
        { x: v.width * 0.58, y: v.height * 0.2 },
        { x: v.width + 130, y: v.height * 0.34 },
        smooth((t - 0.52) / 0.48),
      );
  } else if (time >= OPENING.logoAt && time < OPENING.logoFullAt) phase = 'reveal';
  else if (time >= OPENING.logoFullAt && time < OPENING.turnAt) phase = 'hold';
  if (time >= OPENING.walkAt) phase = 'walk';
  if (time >= OPENING.turnAt) phase = 'turn';
  if (time >= OPENING.pullAt) phase = 'pull';
  if (time >= OPENING.settleAt) phase = 'settle';
  if (time >= OPENING.restAt) phase = 'rest';
  const shift = -v.width * smooth((time - OPENING.pullAt) / OPENING.pull);
  return {
    phase,
    point,
    logoOpacity: smooth((time - OPENING.logoAt) / OPENING.reveal),
    erase: 0,
    shift,
    loginShift: 0,
  };
}
/** Le geste de la mascotte pilote la sortie du logo et l'arrivée des blocs, sur un fond fixe. */
export function blockProgress(time: number, index: number): number {
  return smooth((time - OPENING.pullAt - index * 45) / 400);
}
export function mascotAt(time: number, v: SceneSize, target: Point) {
  const entryX = Math.min(v.width - 64, v.width / 2 + 175);
  const footY = Math.min(v.height - 65, v.logo.top + v.logo.height / 2 + 105);
  const walk = smooth((time - OPENING.walkAt) / walkDuration);
  const swipe = smooth((time - OPENING.pullAt) / OPENING.pull);
  const settleProgress = clamp((time - OPENING.settleAt) / OPENING.settle);
  const perch = smooth(settleProgress / 0.76);
  const landing = Math.sin(Math.PI * clamp((settleProgress - 0.76) / 0.24)) ** 2;
  const blink = Math.sin(Math.PI * clamp((settleProgress - 0.81) / 0.16)) ** 2;
  const walkPhase = time >= OPENING.walkAt && time < OPENING.turnAt;
  const stride = Math.sin((time - OPENING.walkAt) / 85) * (1 - smooth((walk - 0.85) / 0.15));
  // Le corps reste en appui ; le bras accompagne seul la poussée du logo.
  const x = entryX - 6 * Math.sin(swipe * Math.PI);
  const rotation =
    180 * smooth((time - OPENING.turnAt) / OPENING.turn) + 180 * smooth(settleProgress / 0.72);
  const radians = (rotation * Math.PI) / 180;
  const front = smooth((Math.cos(radians) + 0.25) / 0.5);
  const preparation = smooth((time - OPENING.turnAt) / OPENING.turn);
  // Préparation, poussée franche puis relâchement avant le saut.
  const pushArm = -12 * preparation + 53 * smooth(swipe / 0.5) - 13 * smooth((swipe - 0.5) / 0.5);
  const arm = walkPhase ? stride * 7 : pushArm * (1 - smooth(settleProgress / 0.65));
  const landed = bezier(
    { x, y: footY },
    { x: x + 15, y: footY - 80 },
    { x: target.x - 20, y: target.y - 45 },
    target,
    perch,
  );
  return {
    visible: time >= OPENING.walkAt,
    x: time < OPENING.pullAt ? v.width + 70 + (entryX - v.width - 70) * walk : landed.x,
    y: (time < OPENING.settleAt ? footY : landed.y) - (walkPhase ? Math.abs(stride) * 3 : 0),
    turn: rotation,
    arm,
    front,
    eyes: smooth((Math.cos(radians) - 0.05) / 0.55),
    faceX: Math.sin(radians) * 13,
    faceScale: 0.65 + 0.35 * Math.abs(Math.cos(radians)),
    blink: 1 - 0.94 * blink,
    stretch: 1 - 0.075 * landing - 0.025 * Math.sin(swipe * Math.PI) * (1 - perch),
    bodyScale: (0.84 + 0.16 * Math.abs(Math.cos(radians))) * (1 + 0.04 * landing),
    shadow: time < OPENING.settleAt ? 0 : smooth((settleProgress - 0.4) / 0.4),
    volumeX: 50 + Math.sin(radians) * 28,
    depth: Math.abs(Math.sin(radians)),
    roll: walkPhase ? stride * 3 : -5 * Math.sin(swipe * Math.PI) * (1 - perch),
    size: 82 - 16 * perch,
  };
}
/** Positions réellement parcourues ; découpe interpolée pour ne jamais dépasser 80 px CSS. */
export function trimTrail(points: TrailPoint[], now: number): TrailPoint[] {
  const fresh = points.filter((point) => now - point.time <= OPENING.trailLife);
  let distance = 0;
  for (let i = fresh.length - 1; i > 0; i--) {
    const a = fresh[i - 1],
      b = fresh[i];
    const segment = Math.hypot(a.x - b.x, a.y - b.y);
    if (distance + segment > OPENING.trailLength) {
      const ratio = (OPENING.trailLength - distance) / segment;
      return [
        {
          x: b.x + (a.x - b.x) * ratio,
          y: b.y + (a.y - b.y) * ratio,
          time: b.time + (a.time - b.time) * ratio,
        },
        ...fresh.slice(i),
      ];
    }
    distance += segment;
  }
  return fresh;
}
