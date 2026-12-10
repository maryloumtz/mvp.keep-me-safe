import { BadRequestException } from '@nestjs/common';
import type { Coordinate, Path } from './mvp.types.js';
export function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new BadRequestException('Objet attendu.');
  return value as Record<string, unknown>;
}
export function text(value: unknown, label: string, max = 200, empty = false): string {
  if (
    typeof value !== 'string' ||
    value.length > max ||
    (!empty && !value.trim()) ||
    [...value].some((char) => {
      const code = char.charCodeAt(0);
      return code < 32 && ![9, 10, 13].includes(code);
    })
  )
    throw new BadRequestException(`${label} invalide.`);
  return value.trim();
}
export function number(value: unknown, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max)
    throw new BadRequestException('Valeur numérique invalide.');
  return value;
}
export function coordinate(value: unknown): Coordinate {
  const p = object(value);
  return { lng: number(p.lng, -180, 180), lat: number(p.lat, -90, 90) };
}
export function path(value: unknown, nullable = false): Path | null {
  if (value === null && nullable) return null;
  const p = object(value);
  if (!Array.isArray(p.coordinates) || p.coordinates.length < 2 || p.coordinates.length > 10000)
    throw new BadRequestException('Tracé invalide.');
  const coordinates = p.coordinates.map((item: unknown): [number, number] => {
    if (!Array.isArray(item) || item.length !== 2)
      throw new BadRequestException('Coordonnées invalides.');
    return [number(item[0], -180, 180), number(item[1], -90, 90)];
  });
  return {
    coordinates,
    distance: number(p.distance, 0, 500000),
    duration: number(p.duration, 0, 604800),
    destination: coordinate(p.destination),
  };
}
export function requestId(value: unknown): string {
  const id = text(value, 'Identifiant de requête', 100);
  if (!/^[\w:-]+$/u.test(id)) throw new BadRequestException('Identifiant de requête invalide.');
  return id;
}
