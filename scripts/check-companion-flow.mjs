// Géolocalisation simulée dans un profil Chrome isolé. Angular en mode développement requis.
import { spawn } from 'node:child_process';
import { mkdtempSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
const profile = mkdtempSync('/private/tmp/takemesafe-glass-');
const chrome = spawn(
  process.env.CHROME_BIN ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  [
    '--headless=new',
    ...(process.env.CERT_SPKI
      ? ['--ignore-certificate-errors-spki-list=' + process.env.CERT_SPKI]
      : []),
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
  const evaluate = async (expression) => {
    const result = await command('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (result.exceptionDetails)
      throw Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
    return result.result.value;
  };
  const until = async (expression, message) => {
    for (let i = 0; i < 80; i++) {
      if (await evaluate(expression)) return;
      await delay(100);
    }
    console.log(
      await evaluate(
        `({path:location.pathname,body:document.body.innerText,results:Array.from(document.querySelectorAll('app-route-search-results')).map(el=>({classes:el.className,prefs:JSON.stringify(ng.getComponent(el).store.preferences()),inputs:Array.from(el.querySelectorAll('input')).map(i=>({value:i.value,disabled:i.disabled})),component:JSON.stringify(ng.getComponent(el.querySelector('app-route-preferences')).value())})),details:Array.from(document.querySelectorAll('app-route-details')).map(el=>el.className)})`,
      ),
    );
    throw Error(message);
  };
  const check = (condition, message) => {
    if (!condition) throw Error(message);
    console.log('OK ' + message);
  };
  const fixture = JSON.parse(
    readFileSync(new URL('./fixtures/walking-paris.json', import.meta.url), 'utf8'),
  );
  const exceptions = [];
  ws.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data);
    if (message.method === 'Runtime.exceptionThrown')
      exceptions.push(message.params.exceptionDetails.text);
  });
  await command('Runtime.enable');
  await command('Page.enable');
  await command('Emulation.setDeviceMetricsOverride', {
    width: 390,
    height: 844,
    deviceScaleFactor: 1,
    mobile: true,
  });
  await command('Page.addScriptToEvaluateOnNewDocument', {
    source: `
    window.routeFixture=${JSON.stringify(fixture)};window.routeCalls=[];window.geoCalls=0;
    Object.defineProperty(navigator,'geolocation',{configurable:true,value:{getCurrentPosition:(success,error)=>{window.geoCalls++;setTimeout(()=>window.denyGeo?error({code:1}):success({coords:{longitude:2.337306,latitude:48.849319,accuracy:10}}),20);}}});
    const originalFetch=window.fetch.bind(window);
    window.fetch=async (url,options)=>{
      if(String(url).includes('/geocodage/search'))return new Response(JSON.stringify({features:[{geometry:{coordinates:[2.347776,48.852891]},properties:{label:'Quai de Montebello, Paris'}}]}));
      if(String(url).includes('/navigation/itineraire')){window.routeCalls.push(String(url));if(window.failRoute)return new Response('',{status:503});if(window.deferRoute)await new Promise(resolve=>window.releaseRoute=resolve);return new Response(JSON.stringify(window.routeFixture));}
      return originalFetch(url,options);
    };`,
  });
  await command('Page.navigate', {
    url: new URL('/routes/search', process.env.APP_URL ?? 'http://127.0.0.1:4200').href,
  });
  await until(`!!document.querySelector('app-route-search .primary-action')`, 'Recherche absente');
  const click = async (selector) =>
    evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
  await click('app-route-search .primary-action');
  await until(
    `document.querySelector('app-route-search').innerText.includes('Choisissez votre point')`,
    'Arrivée obligatoire non vérifiée',
  );
  check(await evaluate('window.routeCalls.length===0'), 'Pas de calcul sans arrivée');
  const screenshot = async (name) => {
    const shot = await command('Page.captureScreenshot', { format: 'png' });
    writeFileSync('/private/tmp/keepmesafe-' + name + '.png', Buffer.from(shot.data, 'base64'));
  };
  await screenshot('companion-search');
  await evaluate(
    `document.querySelector('app-route-search').scrollTop=document.querySelector('.preferences-card').offsetTop-18`,
  );
  await delay(200);
  await screenshot('companion-preferences');
  await evaluate(`document.querySelector('app-route-search').scrollTop=0`);
  await click('app-route-place-picker:nth-child(2) .place-pill');
  await until(
    `!!document.querySelector('dialog[open] input[type=search]')`,
    'Sélecteur de destination absent',
  );
  check(
    await evaluate(`!document.querySelector('dialog[open]').innerText.includes('Maison')`),
    'Aucun favori inventé',
  );
  await evaluate(
    `{const input=document.querySelector('dialog[open] input');input.value='Montebello';input.dispatchEvent(new Event('input',{bubbles:true}));}`,
  );
  await click('dialog[open] .search-button');
  await until(
    `!!document.querySelector('dialog[open] li button')`,
    'Recherche de destination absente',
  );
  await click('dialog[open] li button');
  await until(`!document.querySelector('dialog[open]')`, 'Sélecteur non fermé');
  await evaluate('window.denyGeo=true');
  await click('app-route-search .primary-action');
  await until(
    `document.querySelector('app-route-search').innerText.includes('refusé')`,
    'Refus GPS non expliqué',
  );
  await evaluate('window.denyGeo=false;window.failRoute=true');
  await click('app-route-search .primary-action');
  await until(
    `document.querySelector('app-route-search').innerText.includes('indisponible')`,
    'Erreur API absente',
  );
  await evaluate('window.failRoute=false');
  await click('app-route-search .primary-action');
  await until(
    `location.pathname==='/routes/results' && document.querySelectorAll('app-route-search-results app-route-result-card').length===2`,
    'Résultats absents',
  );
  check(
    await evaluate(
      `!/démo|fictif/i.test(document.querySelector('app-route-search-results').innerText)`,
    ),
    'Aucune mention démo ou fictif dans les résultats',
  );
  await screenshot('companion-results');
  await click('app-route-search-results .results-controls button');
  await until(`!!document.querySelector('dialog.filter-dialog[open]')`, 'Filtres absents');
  await screenshot('companion-filters');
  for (const width of [320, 390, 1280]) {
    await command('Emulation.setDeviceMetricsOverride', {
      width,
      height: 844,
      deviceScaleFactor: 1,
      mobile: width < 700,
    });
    check(
      await evaluate(
        `(()=>{const dialog=document.querySelector('dialog.filter-dialog[open]');const content=dialog.querySelector('.filter-content');const footer=dialog.querySelector('.filter-footer').getBoundingClientRect();return content.scrollWidth<=content.clientWidth && footer.bottom<=innerHeight && footer.top>=0;})()`,
      ),
      'Filtres sans débordement et actions visibles à ' + width + ' px',
    );
  }
  await command('Emulation.setDeviceMetricsOverride', {
    width: 390,
    height: 844,
    deviceScaleFactor: 1,
    mobile: true,
  });
  await click('dialog[open] .close-filters');
  check(
    await evaluate(`!document.querySelector('dialog.filter-dialog[open]')`),
    'Fermeture des filtres',
  );
  await click('app-route-search-results .results-controls button');
  await evaluate(
    `{const select=document.querySelector('dialog[open] select');select.value='verified';select.dispatchEvent(new Event('change',{bubbles:true}));}`,
  );
  await click('dialog[open] .reset-filters');
  check(
    await evaluate(
      `ng.getComponent(document.querySelector('app-route-search-results')).store.preferences().identity==='any'`,
    ),
    'Réinitialisation des préférences',
  );
  await evaluate(`document.querySelector('dialog[open] .filter-content').scrollTop=10000`);
  await delay(100);
  await screenshot('companion-filters-bottom');
  await evaluate(
    `{const inputs=document.querySelectorAll('dialog[open] input');inputs[2].value='100';inputs[2].dispatchEvent(new Event('input',{bubbles:true}));inputs[3].value='100';inputs[3].dispatchEvent(new Event('input',{bubbles:true}));}`,
  );
  check(
    await evaluate(
      `ng.getComponent(document.querySelector('app-route-search-results')).store.preferences().maxBefore===100 && ng.getComponent(document.querySelector('app-route-search-results')).store.preferences().maxAfter===100`,
    ),
    'Les deux préférences saisies ensemble sont conservées',
  );
  await click('dialog[open] .primary-action');
  await until(
    `document.querySelectorAll('app-route-search-results app-route-result-card').length===1`,
    'Limites solo 100 m non appliquées',
  );
  check(
    await evaluate(`document.querySelector('app-route-result-card').innerText.includes('Alice')`),
    'Alice respecte les deux limites de 100 mètres',
  );
  await click('app-route-search-results [aria-label="Voir le trajet avec Alice"]');
  await until(
    `location.pathname==='/routes/details/alice' && !!document.querySelector('app-route-details .kms-map-marker--route-meeting')`,
    'Carte partagée absente',
  );
  await until(
    `ng.getComponent(document.querySelector('app-route-details app-map')).map.queryRenderedFeatures({layers:['shared-route-solo','shared-route-together']}).length>0`,
    'Segments non rendus',
  );
  check(
    await evaluate(
      `document.querySelectorAll('app-route-details .kms-map-marker--route').length===4`,
    ),
    'Départ, rencontre, séparation et arrivée visibles',
  );
  check(
    await evaluate(
      `ng.getComponent(document.querySelector('app-route-details app-map')).map.getPaintProperty('shared-route-solo','line-dasharray').length===2`,
    ),
    'Portions solo pointillées',
  );
  await delay(700);
  await screenshot('companion-details');
  await click('app-route-details .choose-route');
  await until(
    `location.pathname.startsWith('/routes/confirmation/') && document.querySelector('app-route-confirmation')?.innerText.includes('Demande envoyée')`,
    'Demande persistée et confirmation absentes',
  );
  check(
    await evaluate('localStorage.length===0 && sessionStorage.length===0'),
    'Aucune position ou sélection enregistrée dans le stockage',
  );
  await evaluate('history.back()');
  await until(`location.pathname==='/routes/details/alice'`, 'Retour au détail absent');
  for (const size of [
    { width: 320, height: 640 },
    { width: 1280, height: 800 },
  ]) {
    await command('Emulation.setDeviceMetricsOverride', {
      ...size,
      deviceScaleFactor: 1,
      mobile: size.width < 700,
    });
    await delay(200);
    check(
      await evaluate('document.documentElement.scrollWidth<=innerWidth'),
      'Pas de débordement à ' + size.width + ' px',
    );
  }
  await click('app-route-details [aria-label="Retour aux résultats"]');
  await until(
    `location.pathname==='/routes/results' && !document.querySelector('app-route-search-results').classList.contains('ion-page-hidden') && (!document.querySelector('app-route-details') || document.querySelector('app-route-details').classList.contains('ion-page-hidden'))`,
    'Retour résultats absent',
  );
  await click('app-route-search-results .results-controls button');
  await until(
    `!!document.querySelector('app-route-search-results dialog[open]')`,
    'Filtres de retour absents',
  );
  await evaluate(
    `{const input=document.querySelectorAll('app-route-search-results dialog[open] input')[2];input.value='0';input.dispatchEvent(new Event('input',{bubbles:true}));}`,
  );
  await until(
    `ng.getComponent(document.querySelector('app-route-search-results')).store.preferences().maxBefore===0`,
    'Valeur limite zéro non prise en compte',
  );
  await click('dialog[open] .primary-action');
  await until(
    `document.querySelector('app-route-search-results').innerText.includes('Aucune proposition')`,
    'Filtre vide absent',
  );
  await click('app-route-search-results .empty-state button');
  await until(
    `document.querySelectorAll('app-route-search-results app-route-result-card').length===2`,
    'Réinitialisation filtres absente',
  );
  await evaluate(
    `{const select=document.querySelector('.results-controls select');select.value='departure';select.dispatchEvent(new Event('change',{bubbles:true}));}`,
  );
  await until(
    `document.querySelector('app-route-result-card h3').innerText.includes('Groupe')`,
    'Tri des départs inopérant',
  );
  check(exceptions.length === 0, 'Aucune exception JavaScript');
  await command('Page.navigate', {
    url: new URL('/routes/details/alice', process.env.APP_URL ?? 'http://127.0.0.1:4200').href,
  });
  await until(`!!document.querySelector('.missing-route')`, 'Actualisation sans état non gérée');
  check(
    await evaluate(`!!document.querySelector('.missing-route a')`),
    'Retour vers recherche proposé après actualisation',
  );

  for (const [width, height] of [
    [320, 480],
    [844, 390],
  ]) {
    await command('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: true,
    });
    await evaluate(`document.querySelector('.missing-route a').scrollIntoView({block:'center'})`);
    await delay(100);
    check(
      await evaluate(
        `(()=>{const link=document.querySelector('.missing-route a');const r=link.getBoundingClientRect();const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return r.top>=0 && r.bottom<=innerHeight && (hit===link || link.contains(hit));})()`,
      ),
      'Retour recherche accessible sur écran court ' + width + '×' + height,
    );
  }
  await screenshot('companion-missing-route');
  await command('Emulation.setDeviceMetricsOverride', {
    width: 390,
    height: 844,
    deviceScaleFactor: 1,
    mobile: true,
  });

  await click('.missing-route a');
  await until(
    `location.pathname==='/routes/search' && !!document.querySelector('app-route-search .primary-action')`,
    'Retour recherche absent',
  );
  await evaluate(
    `ng.getComponent(document.querySelector('app-route-search')).store.patch({destination:{lng:2.347776,lat:48.852891,label:'Quai de Montebello, Paris'}});window.deferRoute=true;`,
  );
  await click('app-route-search .primary-action');
  await until('!!window.releaseRoute', 'Calcul différé absent');
  await click('a[aria-label="Explorer"]');
  await until(
    `location.pathname==='/home' && document.querySelector('app-route-search').classList.contains('ion-page-hidden')`,
    'Sortie recherche absente',
  );
  await evaluate('window.releaseRoute()');
  await delay(200);
  check(
    await evaluate(
      `location.pathname==='/home' && ng.getComponent(document.querySelector('app-route-search')).store.session()===null`,
    ),
    'Calcul tardif ignoré après sortie de la recherche',
  );
  console.log('OK parcours recherche → filtres → Alice → carte partagée');
} finally {
  ws?.close();
  chrome.kill('SIGTERM');
}
