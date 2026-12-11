// Régression navigateur de l’accueil. Angular doit tourner en mode développement.
// Profil Chrome isolé ; favoris et erreurs simulés uniquement dans ce profil.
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
  await command('Page.enable');
  await command('Page.addScriptToEvaluateOnNewDocument', {
    source: `Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { getCurrentPosition: (success, error) => error({code: 1}) } });`,
  });
  await command('Runtime.enable');
  const errors = [];
  ws.addEventListener('message', ({ data }) => {
    const m = JSON.parse(data);
    if (m.method === 'Runtime.exceptionThrown')
      errors.push(
        m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text,
      );
  });
  const check = (condition, message) => {
    if (!condition) throw Error(message);
    console.log('OK ' + message);
  };
  const until = async (expression, message) => {
    for (let i = 0; i < 100; i++) {
      if (await evaluate(expression)) return;
      await delay(100);
    }
    throw Error(message);
  };
  const click = async (selector) => {
    await evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
    await delay(120);
  };
  const type = async (value) => {
    await evaluate(
      `(()=>{const e=document.querySelector('#place-query');e.value=${JSON.stringify(value)};e.dispatchEvent(new Event('input',{bubbles:true}));})()`,
    );
  };
  const screenshot = async (name) => {
    const s = await command('Page.captureScreenshot', { format: 'png' });
    writeFileSync(`/private/tmp/${name}.png`, Buffer.from(s.data, 'base64'));
  };
  await command('Emulation.setDeviceMetricsOverride', {
    width: 390,
    height: 844,
    deviceScaleFactor: 1,
    mobile: true,
  });
  await command('Page.navigate', {
    url: new URL('/home', process.env.APP_URL ?? 'http://127.0.0.1:4200').href,
  });
  await until("!!document.querySelector('.maplibregl-canvas')", 'Carte absente');
  await delay(4000);
  check(await evaluate("!document.querySelector('.kms-map__error')"), 'Carte chargée sans erreur');
  check(
    await evaluate('document.documentElement.scrollWidth===390'),
    'Pas de débordement à 390 px',
  );
  check(
    await evaluate(
      "document.querySelectorAll('.kms-map-marker:not(.kms-map-marker--report):not(.kms-map-marker--police):not(.kms-map-marker--angela)').length===0",
    ),
    'Aucun lieu inventé (signalements et lieux sûrs publics autorisés)',
  );
  await screenshot('keepmesafe-home-vector');
  await click('[aria-label="Informations et couches de la carte"]');
  check(
    await evaluate(
      "document.querySelector('dialog').open && document.querySelector('dialog').textContent.includes('Aucune donnée')",
    ),
    'État vide des couches explicite',
  );
  await click('[aria-label="Fermer"]');
  await evaluate(
    "Object.defineProperty(navigator,'geolocation',{configurable:true,value:{getCurrentPosition:(success,error)=>error({code:1})}})",
  );
  await click('[aria-label="Me localiser"]');
  check(
    await evaluate("document.querySelector('.toast').textContent.includes('refusé')"),
    'Refus de localisation affiché',
  );
  await click('.search-trigger');
  await type('Paris');
  await click('[aria-label="Rechercher"]');
  await until(
    "document.querySelectorAll('.search-results button').length>0",
    'Recherche réelle IGN échouée',
  );
  console.log('OK Recherche réelle IGN');
  await click('[aria-label="Fermer"]');
  // Les réponses distantes suivantes sont simulées uniquement dans le profil Chrome de test.
  await evaluate(
    `window.__fetchOriginal=window.fetch;window.__searchMode='ok';window.__searchCount=0;window.fetch=async(...args)=>{if(String(args[0]).includes('nominatim.openstreetmap.org')){if(window.__searchMode==='error')throw Error('offline');return new Response('[]',{status:200,headers:{'Content-Type':'application/json'}});}if(String(args[0]).includes('data.geopf.fr')){window.__searchCount++;if(window.__searchMode==='error')throw Error('offline');return new Response(JSON.stringify({features:window.__searchMode==='empty'?[]:[{geometry:{type:'Point',coordinates:[2.3522,48.8566]},properties:{name:'Lieu de test',city:'Paris',country:'France'}}]}),{status:200,headers:{'Content-Type':'application/json'}});}return window.__fetchOriginal(...args);};`,
  );
  await click('[aria-label="Ajouter Maison"]');
  await type('Lieu de test');
  await delay(400);
  check(await evaluate('window.__searchCount===0'), 'Pas de recherche distante pendant la saisie');
  await click('[aria-label="Rechercher"]');
  await until(
    "document.querySelectorAll('.search-results button').length===1",
    'Résultats absents',
  );
  await click('.search-results button');
  await until("!document.querySelector('dialog').open", 'Dialogue non fermé');
  check(
    await evaluate("document.querySelectorAll('.kms-map-marker--favorite').length===1"),
    'Favori ajouté à la carte',
  );
  check(
    await evaluate(
      "JSON.parse(localStorage.getItem('keepmesafe.favorite-places.v1')).home.label.includes('Lieu de test')",
    ),
    'Favori enregistré localement',
  );
  await evaluate("document.querySelectorAll('app-map-filters button')[2].click()");
  await delay(150);
  check(
    await evaluate(
      "document.querySelectorAll('.kms-map-marker--favorite').length===0 && document.querySelectorAll('.kms-map-marker--destination').length===0",
    ),
    'Filtre masque aussi la sélection du favori',
  );
  await evaluate("document.querySelectorAll('app-map-filters button')[2].click()");
  await delay(150);
  await click('[aria-label="Afficher Maison"]');
  await evaluate(
    "[...document.querySelectorAll('dialog button')].find(e=>e.textContent.includes('Supprimer ce favori')).click()",
  );
  await delay(150);
  check(
    await evaluate(
      "document.querySelectorAll('.kms-map-marker--favorite').length===0 && document.querySelectorAll('.kms-map-marker--destination').length===0",
    ),
    'Suppression du favori sans marqueur résiduel',
  );
  await click('.search-trigger');
  await type('Vide');
  await evaluate("window.__searchMode='empty'");
  await click('[aria-label="Rechercher"]');
  await until(
    "document.querySelector('.search-feedback').textContent.includes('Aucun lieu')",
    'État sans résultat absent',
  );
  await type('Erreur');
  await evaluate("window.__searchMode='error'");
  await click('[aria-label="Rechercher"]');
  await until(
    "document.querySelector('.search-feedback').textContent.includes('indisponible')",
    'Erreur réseau absente',
  );
  await screenshot('keepmesafe-home-search');
  await click('[aria-label="Fermer"]');
  // Retour Ionic : le composant reste en cache, la géolocalisation tardive doit être ignorée.
  await evaluate(
    "Object.defineProperty(navigator,'geolocation',{configurable:true,value:{getCurrentPosition:success=>{window.__lateLocation=success;}}})",
  );
  await click('[aria-label="Me localiser"]');
  await click('a[aria-label="Profil"]');
  await until("location.pathname==='/account'", 'Navigation profil échouée');
  await evaluate('window.__lateLocation({coords:{latitude:0,longitude:0,accuracy:30}})');
  await evaluate(
    `Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { getCurrentPosition: (success, error) => error({code: 1}) } });`,
  );
  await click('a[aria-label="Explorer"]');
  await until(
    "location.pathname==='/home' && !document.querySelector('app-home').classList.contains('ion-page-hidden')",
    'Retour accueil échoué',
  );
  check(
    await evaluate(
      "document.querySelectorAll('.kms-map-marker--position').length===0 && !document.querySelector('[aria-label=\"Me localiser\"]').disabled",
    ),
    'Callback géolocalisation ignoré après départ',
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
    await delay(500);
    check(
      await evaluate(`document.documentElement.scrollWidth===${width}`),
      'Pas de débordement à ' + width + ' px',
    );
    check(
      await evaluate(
        `(()=>{const r=document.querySelector('.bottom-nav').getBoundingClientRect();return r.left>=0 && r.right<=${width} && r.bottom<=${height}})()`,
      ),
      'Navigation visible à ' + width + ' px',
    );
  }
  await screenshot('keepmesafe-home-desktop');
  await evaluate(
    "(()=>{const c=ng.getComponent(document.querySelector('app-map'));c.map.fire('error',{error:new Error('Simulated tile failure')});c.map.fire('idle');})()",
  );
  await delay(200);
  check(
    await evaluate("!!document.querySelector('.kms-map__error')"),
    'Erreur de tuile conservée après idle',
  );
  check(errors.length === 0, 'Aucune exception JavaScript');
  console.log('Vérifications accueil terminées.');
} finally {
  ws?.close();
  chrome.kill('SIGTERM');
}
