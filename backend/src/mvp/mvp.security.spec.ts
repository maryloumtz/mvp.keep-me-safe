import { ConfigService } from '@nestjs/config';
import { MvpRepository } from './mvp.repository.js';
import { allowedOrigin } from './mvp.security.js';
it('refuses demo access in production even when DEMO_MODE is true', async () => {
  const repository = new MvpRepository(
    new ConfigService({ NODE_ENV: 'production', DEMO_MODE: 'true' }),
  );
  expect(repository.enabled()).toBe(false);
  await expect(repository.createSession('camille')).rejects.toThrow('désactivé');
});
it('requires explicit demonstration activation', () => {
  expect(new MvpRepository(new ConfigService({ NODE_ENV: 'development' })).enabled()).toBe(false);
});
it('accepts configured or same-host origins and rejects another site', () => {
  const config = new ConfigService({ MVP_ALLOWED_ORIGINS: 'https://demo.example:8443' });
  expect(allowedOrigin('https://demo.example:8443', 'backend:3000', config)).toBe(true);
  expect(allowedOrigin('https://192.168.1.10:8443', '192.168.1.10:8443', config)).toBe(true);
  expect(allowedOrigin('https://evil.example', 'demo.example:8443', config)).toBe(false);
  expect(allowedOrigin('null', 'demo.example', config)).toBe(false);
});
