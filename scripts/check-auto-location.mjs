// Géolocalisation simulée dans un profil Chrome isolé. Angular en mode développement requis.
import { spawn } from 'node:child_process';
import { mkdtempSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
const profile = mkdtempSync('/private/tmp/keepmesafe-glass-');
const chrome = spawn(
  process.env.CHROME_BIN ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  [
    '--headless=new',
    '--enable-unsafe-swiftshader',
    '--use-gl=angle',
    '--use-angle=swiftshader',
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
  const until = async (expression, message) => {
    for (let i = 0; i < 80; i++) {
      if (await evaluate(expression)) return;
      await delay(100);
    }
    console.log(
      await evaluate(
        `({requests:window.geoRequests?.length,secure:isSecureContext,body:document.body.innerText,mapReady:!!window.ng?.getComponent(document.querySelector('app-map'))?.map})`,
      ),
    );
    throw Error(message);
  };
  const check = (condition, message) => {
    if (!condition) throw Error(message);
    console.log('OK ' + message);
  };
  await command('Page.enable');
  await command('Page.addScriptToEvaluateOnNewDocument', {
    source: `window.geoRequests=[];Object.defineProperty(navigator,'geolocation',{configurable:true,value:{getCurrentPosition:(success,error,options)=>window.geoRequests.push({success,error,options})}});`,
  });
  await command('Page.navigate', {
    url: new URL('/home', process.env.APP_URL ?? 'http://127.0.0.1:4200').href,
  });
  await until(
    'window.geoRequests?.length===1',
    'Pas de demande automatique de localisation en arrivant',
  );
  await until("!!document.querySelector('.maplibregl-canvas')", 'Carte absente');
  check(
    await evaluate('document.querySelector(\'[aria-label="Me localiser"]\').disabled'),
    'Localisation en cours affichée',
  );
  await evaluate(
    'window.geoRequests[0].success({coords:{longitude:4.8357,latitude:45.764,accuracy:15}})',
  );
  await until(
    "document.querySelectorAll('.kms-map-marker--position').length===1",
    'Marqueur absent',
  );
  const center = await evaluate(
    "ng.getComponent(document.querySelector('app-map')).map.getCenter()",
  );
  check(
    Math.abs(center.lng - 4.8357) < 0.00001 && Math.abs(center.lat - 45.764) < 0.00001,
    'Carte centrée sur la position reçue',
  );
  await evaluate('document.querySelector(\'a[aria-label="Profil"]\').click()');
  await until(
    "location.pathname==='/account' && document.querySelector('app-home').classList.contains('ion-page-hidden')",
    'Profil absent',
  );
  await evaluate('document.querySelector(\'a[aria-label="Explorer"]\').click()');
  await until('window.geoRequests.length===2', 'Pas de recentrage au retour');
  await evaluate('document.querySelector(\'a[aria-label="Profil"]\').click()');
  await until(
    "location.pathname==='/account' && document.querySelector('app-home').classList.contains('ion-page-hidden')",
    'Départ absent',
  );
  await evaluate('window.geoRequests[1].success({coords:{longitude:0,latitude:0,accuracy:15}})');
  const stale = await evaluate(
    "ng.getComponent(document.querySelector('app-map')).map.getCenter()",
  );
  check(Math.abs(stale.lng - 4.8357) < 0.00001, 'Position tardive ignorée après départ');
  await evaluate('document.querySelector(\'a[aria-label="Explorer"]\').click()');
  await until('window.geoRequests.length===3', 'Nouvelle arrivée absente');
  await evaluate('window.geoRequests[2].error({code:1})');
  await delay(150);
  check(
    await evaluate(
      "document.querySelector('.toast').textContent.includes('refusé') && !document.querySelector('[aria-label=\"Me localiser\"]').disabled",
    ),
    'Refus expliqué, carte toujours utilisable',
  );
  await delay(400);
  check(await evaluate('window.geoRequests.length===3'), 'Aucune boucle de demandes');
  await evaluate('document.querySelector(\'[aria-label="Me localiser"]\').click()');
  await until('window.geoRequests.length===4', 'Bouton de localisation sans effet');
  await evaluate('window.geoRequests[3].error({code:3})');
  await delay(150);
  check(
    await evaluate("document.querySelector('.toast').textContent.includes('introuvable')"),
    'Expiration gérée',
  );
  check(
    await evaluate('localStorage.length===0 && sessionStorage.length===0'),
    'Position non enregistrée',
  );
} finally {
  ws?.close();
  chrome.kill('SIGTERM');
}
