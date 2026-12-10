import type { Journey, Path, Participant } from '../../../core/mvp/mvp.models';

/** All three legs run through the same IGN route/progress engine. Waiting is never GPS proof. */
export function navigationLeg(journey: Journey, stage: Participant['stage']): Path | null {
  if (stage === 'to_meeting') return journey.myBefore;
  if (stage === 'shared') return journey.shared;
  if (stage === 'solo') return journey.myAfter;
  return null;
}
export interface Guidance {
  id: string;
  text: string;
  symbol: string;
  distance: number;
}
const length = (a: [number, number], b: [number, number]): number =>
  Math.hypot((b[0] - a[0]) * Math.cos((a[1] * Math.PI) / 180), b[1] - a[1]) * 111195;
export function sliceTravelled(points: [number, number][], fraction: number): [number, number][] {
  if (fraction <= 0) return [];
  if (fraction >= 1) return points;
  const lengths = points.slice(1).map((point, index) => length(points[index], point));
  let left = lengths.reduce((sum, value) => sum + value, 0) * fraction;
  const result: [number, number][] = [points[0]];
  for (let i = 0; i < lengths.length; i++) {
    if (left < lengths[i]) {
      const ratio = left / lengths[i];
      result.push([
        points[i][0] + (points[i + 1][0] - points[i][0]) * ratio,
        points[i][1] + (points[i + 1][1] - points[i][1]) * ratio,
      ]);
      break;
    }
    left -= lengths[i];
    result.push(points[i + 1]);
  }
  return result;
}
/** Geometry-derived indications, not street-level turn instructions from the provider. */
export function guidanceAt(path: Path, fraction: number, leg: string): Guidance {
  const remaining = path.distance * (1 - fraction);
  if (remaining <= 30)
    return {
      id: `${leg}:arrival`,
      text: 'Tu arrives à la fin de cette étape. Confirme ton arrivée sur place.',
      symbol: 'flag',
      distance: remaining,
    };
  const points = path.coordinates;
  const lengths = points.slice(1).map((point, index) => length(points[index], point));
  const total = lengths.reduce((sum, value) => sum + value, 0);
  const progress = total * fraction;
  let traversed = 0;
  for (let i = 1; i < points.length - 1; i++) {
    traversed += lengths[i - 1];
    if (traversed < progress + 12 || traversed > progress + 220) continue;
    const scale = Math.cos((points[i][1] * Math.PI) / 180);
    const before = Math.atan2(
      points[i][1] - points[i - 1][1],
      (points[i][0] - points[i - 1][0]) * scale,
    );
    const after = Math.atan2(
      points[i + 1][1] - points[i][1],
      (points[i + 1][0] - points[i][0]) * scale,
    );
    const delta = Math.atan2(Math.sin(after - before), Math.cos(after - before));
    if (Math.abs(delta) < Math.PI / 5) continue;
    const distance = Math.max(10, Math.round((traversed - progress) / 10) * 10);
    const direction = delta > 0 ? 'gauche' : 'droite';
    return {
      id: `${leg}:turn:${i}:${distance <= 35 ? 'near' : 'ahead'}`,
      text: `Dans ${distance} mètres, suis le tracé vers la ${direction}.`,
      symbol: delta > 0 ? 'turn_left' : 'turn_right',
      distance,
    };
  }
  return {
    id: `${leg}:continue`,
    text: 'Continue en suivant le tracé piéton.',
    symbol: 'straight',
    distance: remaining,
  };
}
export const PARTICIPANT_LABELS: Record<Participant['stage'], string> = {
  preparing: 'En préparation',
  to_meeting: 'En route vers la rencontre',
  waiting: 'Au point de rencontre',
  shared: 'Ensemble',
  separated: 'À la séparation',
  solo: 'Termine en autonomie',
  arrived: 'Arrivé à destination',
  left: 'A quitté l’accompagnement',
};
