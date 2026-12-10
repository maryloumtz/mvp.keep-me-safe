import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
for (const name of ['.env', 'backend/.env']) {
  const destination = new URL(name, root);
  if (existsSync(destination)) {
    console.log(`${name} existe déjà ; conservé.`);
    continue;
  }
  let content = readFileSync(new URL(`${name}.example`, root), 'utf8');
  if (name === '.env') {
    for (const key of ['POSTGRES_PASSWORD', 'REDIS_PASSWORD']) {
      content = content.replace(`${key}=\n`, `${key}=${randomBytes(32).toString('hex')}\n`);
    }
  }
  writeFileSync(destination, content, { mode: 0o600, flag: 'wx' });
  console.log(`Créé : ${fileURLToPath(destination)} (exclu de Git).`);
}
