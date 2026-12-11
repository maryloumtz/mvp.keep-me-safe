import { BadRequestException } from '@nestjs/common';
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { number, object, text } from './mvp.validation.js';

export const PERSONAS = ['camille', 'alice', 'noah', 'lou'] as const;
const KEY_LENGTH = 64;

function derive(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scrypt(password, salt, KEY_LENGTH, { N: 16384, r: 8, p: 1 }, (error, key) =>
      error ? reject(error) : resolve(key),
    ),
  );
}
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(password, salt);
  return `scrypt$${salt.toString('hex')}$${key.toString('hex')}`;
}
// Hash factice : une adresse inconnue coûte le même temps qu'un mauvais mot de passe.
const DUMMY_HASH = `scrypt$${'0'.repeat(32)}$${'0'.repeat(KEY_LENGTH * 2)}`;
export async function verifyPassword(password: string, stored: string | null): Promise<boolean> {
  const [scheme, saltHex, keyHex] = (stored ?? DUMMY_HASH).split('$');
  if (scheme !== 'scrypt' || !saltHex || !keyHex) return false;
  const expected = Buffer.from(keyHex, 'hex');
  const actual = await derive(password, Buffer.from(saltHex, 'hex'));
  return stored !== null && expected.length === actual.length && timingSafeEqual(expected, actual);
}

export function email(value: unknown): string {
  const address = text(value, 'Adresse e-mail', 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(address))
    throw new BadRequestException('Adresse e-mail invalide.');
  return address;
}
export function password(value: unknown, checkStrength: boolean): string {
  if (typeof value !== 'string' || value.length > 128 || !value)
    throw new BadRequestException('Mot de passe invalide.');
  if (checkStrength && !strongPassword(value)) throw new BadRequestException(PASSWORD_RULE);
  return value;
}
export const PASSWORD_RULE =
  'Le mot de passe doit contenir au moins 8 caractères, dont une majuscule, une minuscule, un chiffre et un caractère spécial.';
export function strongPassword(value: string): boolean {
  return (
    value.length >= 8 &&
    /\p{Lu}/u.test(value) &&
    /\p{Ll}/u.test(value) &&
    /\d/u.test(value) &&
    /[^\p{L}\d]/u.test(value)
  );
}
export function loginBody(value: unknown) {
  const body = object(value);
  return { email: email(body.email), password: password(body.password, false) };
}
export function registerBody(value: unknown) {
  const body = object(value);
  if (!Number.isInteger(body.age)) throw new BadRequestException('Âge invalide.');
  return {
    name: text(body.name, 'Prénom', 40),
    age: number(body.age, 1, 120),
    email: email(body.email),
    password: password(body.password, true),
  };
}
