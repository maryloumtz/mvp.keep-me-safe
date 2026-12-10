// Parcours de démonstration : Angular sur 4200 et Chrome requis. Profil de test isolé.
import { spawn } from 'node:child_process';
import { mkdtempSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
const profile = mkdtempSync('/private/tmp/takemesafe-glass-');
const chrome = spawn(
  process.env.CHROME_BIN ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  [
    '--headless=new',
    '--disable-gpu',
    ...(process.env.CERT_SPKI
      ? ['--ignore-certificate-errors-spki-list=' + process.env.CERT_SPKI]
      : []),
    '--no-first-run',
    '--no-default-browser-check',
    '--remote-debugging-port=0',
    `--user-data-dir=${profile}`,
    'about:blank',
  ],
  { stdio: 'ignore' },
);
const delay = (ms) => new Promise((r) => setTimeout(r, ms));
let ws;
try {
  for (let i = 0; i < 100 && !existsSync(`${profile}/DevToolsActivePort`); i++) await delay(100);
  const port = readFileSync(`${profile}/DevToolsActivePort`, 'utf8').split('\n')[0];
  const target = await (
    await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })
  ).json();
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve) => ws.addEventListener('open', resolve, { once: true }));
  let id = 0;
  const calls = new Map();
  ws.addEventListener('message', ({ data }) => {
    const m = JSON.parse(data);
    if (m.id) {
      const p = calls.get(m.id);
      calls.delete(m.id);
      m.error ? p.reject(Error(JSON.stringify(m.error))) : p.resolve(m.result);
    }
  });
  const command = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const key = ++id;
      calls.set(key, { resolve, reject });
      ws.send(JSON.stringify({ id: key, method, params }));
    });
  const evaluate = async (expression) =>
    (await command('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }))
      .result.value;
  const check = (condition, message) => {
    if (!condition) throw Error(message);
    console.log('OK ' + message);
  };
  const until = async (expression) => {
    for (let i = 0; i < 100; i++) {
      if (await evaluate(expression)) return;
      await delay(100);
    }
    throw Error('Absent : ' + expression);
  };
  const fill = async (selector, value) => {
    await evaluate(
      `(()=>{const e=document.querySelector(${JSON.stringify(selector)});e.value=${JSON.stringify(value)};e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('blur'));})()`,
    );
  };
  const click = async (selector) => {
    await evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
    await delay(80);
  };
  const shot = async (name) => {
    const r = await command('Page.captureScreenshot', { format: 'png' });
    writeFileSync('/private/tmp/' + name + '.png', Buffer.from(r.data, 'base64'));
  };
  const errors = [],
    posts = [];
  await command('Page.enable');
  await command('Page.addScriptToEvaluateOnNewDocument', {
    source: `Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { getCurrentPosition: (success, error) => error({code: 1}) } });`,
  });
  await command('Runtime.enable');
  await command('Network.enable');
  ws.addEventListener('message', ({ data }) => {
    const m = JSON.parse(data);
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.text);
    if (m.method === 'Network.requestWillBeSent' && m.params.request.method === 'POST')
      posts.push({ url: m.params.request.url, body: m.params.request.postData ?? '' });
  });
  await command('Emulation.setDeviceMetricsOverride', {
    width: 390,
    height: 844,
    deviceScaleFactor: 1,
    mobile: true,
  });
  await command('Page.navigate', {
    url: new URL('/splash', process.env.APP_URL ?? 'http://127.0.0.1:4200').href,
  });
  const phase = `ng.getComponent(document.querySelector('app-opening-scene')).state.phase()`;
  await until(
    "!!document.querySelector('app-opening-scene canvas') && ng.getComponent(document.querySelector('app-opening-scene')).state.covered()",
  );
  await evaluate(
    `window.energyCanvas=document.querySelector('app-opening-scene canvas');window.brandBackdrop=document.querySelector('.auth-backdrop')`,
  );
  check(
    await evaluate(
      `getComputedStyle(document.querySelector('.logo-ink')).opacity==='0' && !document.querySelector('.splash-stage button') && !!document.querySelector('.auth-surface[inert]')`,
    ),
    'Calme initial sans logo ni bouton, formulaire protégé',
  );
  await shot('keepmesafe-cinema-calm');
  await until(`${phase}==='outbound'`);
  await delay(120);
  check(
    await evaluate(
      `(()=>{const scene=ng.getComponent(document.querySelector('app-opening-scene'));let length=0;for(let i=1;i<scene.history.length;i++)length+=Math.hypot(scene.history[i].x-scene.history[i-1].x,scene.history[i].y-scene.history[i-1].y);return scene.history.length>2 && length>10 && length<=80.01;})()`,
    ),
    'Traînée courbe issue des positions et limitée à 80 px',
  );
  const beforeRotation = await evaluate(
    `ng.getComponent(document.querySelector('app-opening-scene')).elapsed`,
  );
  await command('Emulation.setDeviceMetricsOverride', {
    width: 320,
    height: 568,
    deviceScaleFactor: 2,
    mobile: true,
  });
  await delay(80);
  check(
    await evaluate(
      `ng.getComponent(document.querySelector('app-opening-scene')).elapsed>${beforeRotation} && document.querySelector('app-opening-scene canvas').width===640 && document.documentElement.scrollWidth===320`,
    ),
    'Rotation et écran Retina sans redémarrage de la chronologie',
  );
  await command('Emulation.setDeviceMetricsOverride', {
    width: 390,
    height: 844,
    deviceScaleFactor: 1,
    mobile: true,
  });
  await until("!!document.querySelector('#demo-email')");
  await evaluate(`document.querySelector('#demo-email').focus()`);
  check(
    await evaluate(`document.activeElement.id!=='demo-email'`),
    'Formulaire non focusable derrière le splash',
  );
  await until(`${phase}==='hold'`);
  const holdStarted = Date.now();
  await shot('keepmesafe-cinema-logo');
  await delay(Math.max(0, 550 - (Date.now() - holdStarted)));
  check(
    await evaluate(
      `['hold','walk'].includes(${phase}) && getComputedStyle(document.querySelector('.logo-ink')).opacity==='1'`,
    ),
    'Temps de lecture du logo préservé',
  );
  await until(`${phase}==='walk'`);
  await shot('keepmesafe-mascot-walk');
  await until(`${phase}==='turn'`);
  await delay(160);
  await shot('keepmesafe-mascot-turn');
  await until(`${phase}==='pull'`);
  check(
    await evaluate(`document.querySelector('app-mascot-actor').dataset.facing==='back'`),
    'Mascotte de dos pendant le geste',
  );
  await delay(180);
  check(
    await evaluate(
      `(()=>{const bg=document.querySelector('.auth-backdrop').getBoundingClientRect();const blocks=[...document.querySelectorAll('.login-reveal-block')];return bg.left===0 && bg.width===innerWidth && window.brandBackdrop===document.querySelector('.auth-backdrop') && getComputedStyle(blocks[0]).opacity>getComputedStyle(blocks[3]).opacity && document.querySelector('.auth-surface').getBoundingClientRect().left===0;})()`,
    ),
    'Fond fixe unique et arrivée progressive des blocs',
  );
  await shot('keepmesafe-mascot-swipe');
  await delay(250);
  await shot('keepmesafe-mascot-push');
  await until(`${phase}==='rest' && !document.querySelector('.auth-surface[inert]')`);
  check(
    await evaluate(
      `window.energyCanvas===document.querySelector('app-opening-scene canvas') && document.querySelectorAll('app-login form').length===1`,
    ),
    'Même scène persistante et un seul vrai formulaire',
  );
  check(
    await evaluate(
      `(()=>{const c=document.querySelector('app-opening-scene canvas'),r=document.querySelector('.brand-presence').getBoundingClientRect(),d=c.width/innerWidth;return c.getContext('2d').getImageData(Math.round(r.left*d),Math.round(r.top*d),1,1).data[3]>0;})()`,
    ),
    'Point lumineux présent sur la connexion',
  );
  await evaluate('document.fonts.ready.then(()=>true)');
  await shot('keepmesafe-login-mobile');
  check(
    await evaluate(
      `document.querySelector('app-mascot-actor img').complete && document.querySelector('app-mascot-actor img').naturalWidth>0`,
    ),
    'Mascotte SVG chargée',
  );
  check(
    await evaluate(
      `getComputedStyle(document.querySelector('.auth-backdrop')).pointerEvents==='none'`,
    ),
    'Décor sans interception des interactions',
  );
  check(
    await evaluate(
      `(()=>{const actor=document.querySelector('app-mascot-actor');const r=actor.getBoundingClientRect(),field=document.querySelector('.input-surface').getBoundingClientRect();return actor.dataset.facing==='front' && r.bottom<=field.top+8 && r.right<=field.right;})()`,
    ),
    'Mascotte posée au-dessus du champ sans masquer la saisie',
  );
  await evaluate(`document.querySelector('#demo-email').focus()`);
  await delay(70);
  check(
    await evaluate(
      `document.querySelector('app-mascot-actor').style.transform.includes('rotate(-4deg)')`,
    ),
    'Réaction discrète au focus du champ',
  );
  await click('.login-submit');
  check(
    await evaluate(
      "location.pathname==='/login' && document.querySelectorAll('.field-error').length===2 && document.activeElement.id==='demo-email'",
    ),
    'Formulaire vide bloqué avec erreurs et focus',
  );
  await fill('#demo-email', 'incorrect');
  await fill('#demo-password', 'Mot fictif');
  await click('.login-submit');
  check(
    await evaluate("location.pathname==='/login' && !!document.querySelector('#email-error')"),
    'E-mail invalide bloqué',
  );
  await click('.password-toggle');
  check(
    await evaluate("document.querySelector('#demo-password').type==='text'"),
    'Afficher le mot de passe',
  );
  await click('.password-toggle');
  check(
    await evaluate("document.querySelector('#demo-password').type==='password'"),
    'Masquer le mot de passe',
  );
  await fill('#demo-email', 'demo@example.test');
  await click('.login-submit');
  await until("location.pathname==='/home'");
  check(
    await evaluate(
      "!document.querySelector('#demo-password') || document.querySelector('#demo-password').value===''",
    ),
    'Mot de passe effacé après navigation',
  );
  check(
    await evaluate('localStorage.length===0 && sessionStorage.length===0'),
    'Aucun identifiant enregistré',
  );
  check(
    posts.every(
      ({ url, body }) =>
        (url.endsWith('/api/mvp/auth/demo') || new URL(url).pathname === '/socket.io/') &&
        !body.includes('demo@example.test') &&
        !body.includes('Mot fictif'),
    ),
    'Seul le profil fictif est transmis, aucun identifiant saisi',
  );
  // Sortir pendant l’ouverture doit arrêter la scène et ne jamais ramener sur login.
  await command('Page.navigate', {
    url: new URL('/splash', process.env.APP_URL ?? 'http://127.0.0.1:4200').href,
  });
  await until(`${phase}==='outbound' && !!document.querySelector('app-login')`);
  await evaluate(
    `window.previousScene=ng.getComponent(document.querySelector('app-opening-scene'));ng.getComponent(document.querySelector('app-login')).router.navigateByUrl('/home')`,
  );
  await until("location.pathname==='/home' && !document.querySelector('app-opening-scene')");
  const stoppedAt = await evaluate('window.previousScene.elapsed');
  await delay(700);
  check(
    (await evaluate('window.previousScene.elapsed')) === stoppedAt,
    'Animation nettoyée après sortie anticipée',
  );
  await command('Page.navigate', {
    url: new URL('/login', process.env.APP_URL ?? 'http://127.0.0.1:4200').href,
  });
  await until("!!document.querySelector('#demo-email')");
  check(
    await evaluate(`!ng.getComponent(document.querySelector('app-opening-scene')).state.covered()`),
    'Accès direct à la connexion sans rejouer la transition',
  );
  for (const [width, height] of [
    [320, 568],
    [1280, 800],
  ]) {
    await command('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: width < 700,
    });
    await delay(150);
    check(
      await evaluate(
        `document.documentElement.scrollWidth===${width} && document.querySelector('app-login').scrollWidth<=${width}`,
      ),
      'Pas de débordement à ' + width + ' px',
    );
    if (width === 320) {
      await evaluate("document.querySelector('.login-submit').scrollIntoView({block:'center'})");
      check(
        await evaluate(
          "(()=>{const r=document.querySelector('.login-submit').getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight})()",
        ),
        'Connexion accessible sur petit écran',
      );
    }
    await shot('keepmesafe-login-' + width);
  }
  await command('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
  });
  await command('Emulation.setDeviceMetricsOverride', {
    width: 390,
    height: 844,
    deviceScaleFactor: 1,
    mobile: true,
  });
  await command('Page.navigate', {
    url: new URL('/splash', process.env.APP_URL ?? 'http://127.0.0.1:4200').href,
  });
  await until(
    `!!document.querySelector('app-opening-scene') && ng.getComponent(document.querySelector('app-opening-scene')).state.covered()`,
  );
  check(
    await evaluate(
      `ng.getComponent(document.querySelector('app-opening-scene')).history.length===0`,
    ),
    'Aucune traînée en mouvement réduit',
  );
  await until("location.pathname==='/login' && !!document.querySelector('#demo-email')");
  await until(`${phase}==='rest' && !document.querySelector('.auth-surface[inert]')`);
  check(true, 'Parcours compatible avec la réduction des animations');
  await evaluate("document.querySelector('#demo-email').focus()");
  await delay(100);
  await click('.login-submit');
  await delay(150);
  check(
    await evaluate(
      "document.querySelector('app-mascot-actor').getBoundingClientRect().bottom <= document.querySelector('#demo-email').closest('.input-surface').getBoundingClientRect().top + 8",
    ),
    'Mouvement réduit : la mascotte suit le champ après validation sans changement de focus',
  );
  await command('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }],
  });
  await delay(150);
  check(
    await evaluate(
      `${phase}==='rest' && Math.abs(document.querySelector('.auth-surface').getBoundingClientRect().left)<1 && !document.querySelector('.auth-surface[inert]')`,
    ),
    'Désactiver le mouvement réduit après ouverture conserve la connexion visible',
  );

  check(errors.length === 0, 'Aucune exception JavaScript');
} finally {
  ws?.close();
  chrome.kill('SIGTERM');
}
