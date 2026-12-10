import assert from 'node:assert/strict';
import { build } from '../frontend/node_modules/esbuild/lib/main.js';
const disposals = [];
globalThis.__mvpDisposals = disposals;
globalThis.window = new EventTarget();
globalThis.document = Object.assign(new EventTarget(), { hidden: false });
const bundle = await build({
  entryPoints: ['frontend/src/app/core/mvp/mvp-api.service.ts'],
  bundle: true,
  platform: 'node',
  format: 'esm',
  write: false,
  plugins: [
    {
      name: 'browser-boundaries',
      setup(build) {
        build.onResolve({ filter: /^@angular\/core$/ }, () => ({
          path: 'core',
          namespace: 'test',
        }));
        build.onResolve({ filter: /^socket.io-client$/ }, () => ({
          path: 'socket',
          namespace: 'test',
        }));
        build.onLoad({ filter: /.*/, namespace: 'test' }, ({ path }) => ({
          contents:
            path === 'core'
              ? `
      export class NgZone {} export class DestroyRef {}
      export const Injectable = () => c => c;
      export const inject = token => token===NgZone ? {run:fn=>fn()} : {onDestroy:fn=>globalThis.__mvpDisposals.push(fn)};
      export const signal = initial => {let value=initial;const read=()=>value;read.set=v=>value=v;read.update=fn=>value=fn(value);return read;};
    `
              : `export const io = () => ({on(){},disconnect(){}});`,
        }));
      },
    },
  ],
});
const { MvpApiService } = await import(
  'data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64')
);
const defer = () => {
  let resolve;
  const promise = new Promise((r) => (resolve = r));
  return { promise, resolve };
};
const json = (value, status = 200) =>
  new Response(JSON.stringify(value), { status, headers: { 'content-type': 'application/json' } });
const pause = () => new Promise((r) => setTimeout(r, 0));
try {
  const oldMe = defer(),
    calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push(url);
    if (url.endsWith('/me')) return oldMe.promise;
    return json({ id: JSON.parse(options.body).persona });
  };
  const api = new MvpApiService();
  const original = api.ensureSession().catch((e) => e);
  await pause();
  const switched = api.switchPersona('alice');
  oldMe.resolve(json({ id: 'camille' }));
  assert.equal((await original).status, 409);
  assert.equal((await switched).id, 'alice');
  assert.equal(api.me().id, 'alice');
  assert.deepEqual(calls, ['/api/mvp/me', '/api/mvp/auth/demo']);
  console.log('OK lecture précédente invalidée pendant un changement de profil');

  const stale = defer();
  globalThis.fetch = async (url) => (url.endsWith('/old') ? stale.promise : json({ id: 'lou' }));
  const staleRead = api.get('/old').catch((e) => e);
  await api.switchPersona('lou');
  stale.resolve(json({ message: 'Session précédente expirée' }, 401));
  assert.equal((await staleRead).status, 401);
  assert.equal(api.me().id, 'lou');
  console.log('OK une ancienne réponse 401 ne déconnecte pas le nouveau profil');

  const login = defer(),
    order = [];
  globalThis.fetch = async (url) => {
    order.push(url);
    return url.endsWith('/auth/demo') ? login.promise : new Response(null, { status: 204 });
  };
  const slowLogin = api.switchPersona('alice').catch((e) => e);
  await pause();
  const logout = api.logout();
  login.resolve(json({ id: 'alice' }));
  assert.equal((await slowLogin).status, 409);
  await logout;
  assert.equal(api.me(), null);
  assert.deepEqual(order, ['/api/mvp/auth/demo', '/api/mvp/auth/logout']);
  console.log('OK déconnexion après connexion lente : cookie et identité dans le bon ordre');
} finally {
  for (const dispose of disposals) dispose();
}
