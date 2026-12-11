import { hashPassword, loginBody, registerBody, verifyPassword } from './mvp.auth.js';

it('hashes passwords with a salt and verifies them', async () => {
  const hash = await hashPassword('motdepasse123');
  expect(hash).not.toContain('motdepasse123');
  expect(await hashPassword('motdepasse123')).not.toBe(hash);
  expect(await verifyPassword('motdepasse123', hash)).toBe(true);
  expect(await verifyPassword('mauvais', hash)).toBe(false);
  expect(await verifyPassword('motdepasse123', null)).toBe(false);
});
it('normalises e-mail and validates registration input', () => {
  expect(loginBody({ email: ' Jo@Example.FR ', password: 'x' }).email).toBe('jo@example.fr');
  const valid = { name: 'Jo', age: 30, email: 'jo@example.fr', password: 'Secret#2026' };
  expect(registerBody(valid).name).toBe('Jo');
  expect(registerBody({ ...valid, age: 12 }).age).toBe(12);
  for (const weak of ['Ab1#', 'secret#2026', 'SECRET#2026', 'Secret#abcd', 'Secret2026'])
    expect(() => registerBody({ ...valid, password: weak })).toThrow('8 caractères');
  expect(() => registerBody({ ...valid, age: 2.5 })).toThrow('Âge');
  expect(() => registerBody({ ...valid, email: 'pas-un-email' })).toThrow('e-mail');
});
