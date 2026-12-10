// Géolocalisation simulée dans un profil Chrome isolé. Angular en mode développement requis.
import { spawn } from 'node:child_process';
import { mkdtempSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
const profile = mkdtempSync('/private/tmp/takemesafe-glass-');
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
  await command('Emulation.setDeviceMetricsOverride', {
    width: 390,
    height: 844,
    deviceScaleFactor: 1,
    mobile: true,
  });
  await command('Page.addScriptToEvaluateOnNewDocument', {
    source: `
      window.geoRequests=[]; window.geoWatches=[]; window.clearedWatches=[]; window.routeCalls=[];
      Object.defineProperty(navigator,'geolocation',{configurable:true,value:{
        getCurrentPosition:(success,error)=>window.geoRequests.push({success,error}),
        watchPosition:(success,error)=>{window.geoWatches.push({success,error});return window.geoWatches.length;},
        clearWatch:(id)=>window.clearedWatches.push(id)
      }});
      window.routeReply={profile:'pedestrian',distanceUnit:'meter',timeUnit:'second',distance:150,duration:120,geometry:{type:'LineString',coordinates:[[2,48],[2.001,48],[2.002,48]]}};
      const originalFetch=window.fetch.bind(window);
      window.fetch=async (url,options)=>{
        if(String(url).includes('data.geopf.fr/navigation/itineraire')){
          window.routeCalls.push(String(url));
          if(window.failRoute)return new Response('',{status:503});
          if(window.deferRoute)await new Promise(r=>window.resolveRoute=r);
          return new Response(JSON.stringify(window.routeReply));
        }
        return originalFetch(url,options);
      };
      window.gps=(lng=2,lat=48,accuracy=10)=>({coords:{longitude:lng,latitude:lat,accuracy},timestamp:Date.now()});
    `,
  });
  await command('Page.navigate', {
    url: new URL('/home', process.env.APP_URL ?? 'http://127.0.0.1:4200').href,
  });
  await until('window.geoRequests?.length===1', 'Localisation initiale absente');
  await evaluate('window.geoRequests[0].success(window.gps())');
  check(
    await evaluate(`getComputedStyle(document.querySelector('.zoom-controls')).display==='none'`),
    'Boutons de zoom masqués sur mobile',
  );
  const choose = async () =>
    evaluate(
      `ng.getComponent(document.querySelector('app-home')).choosePlace({lng:2.002,lat:48,label:'Destination de test'});`,
    );
  const click = async (label) =>
    evaluate(
      `Array.from(document.querySelectorAll('app-walking-journey button')).find(b=>b.textContent.includes(${JSON.stringify(label)}))?.click()`,
    );
  const text = () => evaluate(`document.querySelector('app-walking-journey')?.innerText`);
  const calculate = async () => {
    const count = await evaluate('window.geoRequests.length');
    await click('Calculer');
    await until(`window.geoRequests.length===${count + 1}`, 'GPS de départ absent');
    await evaluate('window.geoRequests.at(-1).success(window.gps())');
  };
  await choose();
  await until(
    `!!document.querySelector('app-walking-journey')`,
    'Choisir une destination doit ouvrir le lancement de trajet',
  );
  check((await text()).includes('IGN'), 'Fournisseur affiché avant transmission du départ');
  await calculate();
  await until(
    `document.querySelector('app-walking-journey')?.innerText.includes('Démarrer')`,
    'Aperçu absent',
  );
  check((await text()).includes('150 m'), 'Distance réelle affichée');
  await until(
    `!!ng.getComponent(document.querySelector('app-map')).map.getSource('walking-route')`,
    'Source du trajet absente',
  );
  await until(
    `ng.getComponent(document.querySelector('app-map')).map.queryRenderedFeatures({layers:['walking-route-line']}).length>0`,
    'Tracé non rendu sur la carte',
  );
  const shot = await command('Page.captureScreenshot', { format: 'png' });
  writeFileSync('/private/tmp/keepmesafe-route-preview.png', Buffer.from(shot.data, 'base64'));
  await click('Démarrer');
  await until('window.geoWatches.length===1', 'GPS continu absent');
  await evaluate('window.geoWatches[0].success(window.gps(2.001,48))');
  await until(
    `document.querySelector('app-walking-journey')?.innerText.includes('75 m')`,
    'Progression absente',
  );
  check(
    await evaluate(
      `ng.getComponent(document.querySelector('app-map')).map.getCenter().lng===2.001`,
    ),
    'Caméra suit la position',
  );
  check(
    await evaluate(
      `!document.querySelector('app-bottom-navigation') && !document.querySelector('.top-controls')`,
    ),
    'Navigation plein écran sans menu ni onglets',
  );
  check(
    await evaluate(
      `document.querySelector('app-walking-journey').getBoundingClientRect().height<120`,
    ),
    'Résumé du trajet compact',
  );
  check(
    await evaluate(
      `!!document.querySelector('[aria-label="Me recentrer"]') && !!document.querySelector('[aria-label="Signaler un problème"]')`,
    ),
    'Signalement et recentrage présents',
  );
  const zoomBefore = await evaluate(
    `ng.getComponent(document.querySelector('app-map')).map.getZoom()`,
  );
  await command('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [
      { x: 140, y: 300, id: 1 },
      { x: 240, y: 300, id: 2 },
    ],
  });
  await command('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [
      { x: 90, y: 300, id: 1 },
      { x: 290, y: 300, id: 2 },
    ],
  });
  await command('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await until(
    `ng.getComponent(document.querySelector('app-map')).map.getZoom()>${zoomBefore}`,
    'Zoom au pincement inopérant',
  );
  console.log('OK zoom au pincement sur la carte');
  await evaluate('window.geoWatches[0].success(window.gps(2.001,48.002))');
  await until(
    `document.querySelector('app-walking-journey')?.innerText.includes('Recalculer')`,
    'Écart du tracé non signalé',
  );
  check(
    await evaluate(
      `ng.getComponent(document.querySelector('app-map')).map.getZoom()>${zoomBefore}`,
    ),
    'Une position GPS ne réinitialise pas le zoom manuel',
  );
  await evaluate(`document.querySelector('[aria-label="Me recentrer"]').click()`);
  check(
    await evaluate(`ng.getComponent(document.querySelector('app-map')).map.getZoom()===17`),
    'Recentrage réactive le suivi de la caméra',
  );
  await evaluate('window.geoWatches[0].success(window.gps(2.002,48,120))');
  check(!(await text()).includes('Vous êtes arrivé'), 'GPS imprécis ne confirme pas une arrivée');
  await evaluate('window.geoWatches[0].success(window.gps(2.002,48,10))');
  await until(
    `document.querySelector('app-walking-journey')?.innerText.includes('Vous êtes arrivé')`,
    'Arrivée absente',
  );
  check(await evaluate('window.clearedWatches.includes(1)'), 'GPS arrêté à l’arrivée');
  await click('Terminer');
  await until(`!document.querySelector('app-walking-journey')`, 'Trajet non fermé');
  await choose();
  await calculate();
  await until(
    `document.querySelector('app-walking-journey')?.innerText.includes('Démarrer')`,
    'Nouvel aperçu absent',
  );
  await click('Démarrer');
  await until('window.geoWatches.length===2', 'Deuxième suivi absent');
  await evaluate(
    `history.pushState(null,'','/account');dispatchEvent(new PopStateEvent('popstate',{state:null}));`,
  );
  await until(
    `location.pathname==='/account' && document.querySelector('app-home').classList.contains('ion-page-hidden')`,
    'Départ de page absent',
  );
  check(await evaluate('window.clearedWatches.includes(2)'), 'Départ de page libère le GPS');
  await evaluate(`document.querySelector('a[aria-label="Explorer"]').click()`);
  await until(
    `location.pathname==='/home' && !document.querySelector('app-home').classList.contains('ion-page-hidden')`,
    'Retour accueil absent',
  );
  await choose();
  const count = await evaluate('window.geoRequests.length');
  await click('Calculer');
  await until(`window.geoRequests.length===${count + 1}`, 'Demande GPS absente');
  await evaluate('window.geoRequests.at(-1).error({code:1})');
  await until(
    `document.querySelector('app-walking-journey')?.innerText.includes('refusé')`,
    'Refus GPS non expliqué',
  );
  await evaluate('window.failRoute=true');
  await calculate();
  await until(
    `document.querySelector('app-walking-journey')?.innerText.includes('indisponible')`,
    'Erreur API absente',
  );
  await evaluate('window.failRoute=false;window.deferRoute=true');
  await calculate();
  await until('!!window.resolveRoute', 'Calcul différé absent');
  await click('Annuler');
  await evaluate('window.resolveRoute()');
  await delay(200);
  check(
    await evaluate(`!document.querySelector('app-walking-journey')`),
    'Réponse tardive ignorée après annulation',
  );
  check(
    await evaluate('localStorage.length===0 && sessionStorage.length===0'),
    'Pas de stockage des positions ni du trajet',
  );

  await evaluate('window.deferRoute=false');
  await choose();
  await calculate();
  await until(
    `document.querySelector('app-walking-journey')?.innerText.includes('Démarrer')`,
    'Aperçu absent',
  );
  await click('Démarrer');
  await until('window.geoWatches.length===3', 'Suivi absent');
  await evaluate(
    `Object.defineProperty(document,'visibilityState',{configurable:true,value:'hidden'});document.dispatchEvent(new Event('visibilitychange'));`,
  );
  await until(
    `document.querySelector('app-walking-journey')?.innerText.includes('Reprendre')`,
    'Pause arrière-plan absente',
  );
  check(await evaluate('window.clearedWatches.includes(3)'), 'Arrière-plan libère le GPS');
  await evaluate(
    `Object.defineProperty(document,'visibilityState',{configurable:true,value:'visible'});document.dispatchEvent(new Event('visibilitychange'));`,
  );
  await click('Reprendre');
  await until('window.geoWatches.length===4', 'Reprise absente');
  await evaluate('window.geoWatches[3].error({code:1})');
  await until(
    `document.querySelector('app-walking-journey')?.innerText.includes('Reprendre')`,
    'Refus en cours de trajet non récupérable',
  );
  check(
    await evaluate('window.clearedWatches.includes(4)'),
    'Refus en cours de trajet libère le GPS',
  );
  await click('Reprendre');
  await until('window.geoWatches.length===5', 'Deuxième reprise absente');
  await choose();
  await until('window.clearedWatches.includes(5)', 'Changement de destination doit libérer le GPS');
  check(
    await evaluate(`ng.getComponent(document.querySelector('app-home')).walkingRoute()===null`),
    'Changement de destination efface l’ancien trajet',
  );
  await calculate();
  await until(
    `document.querySelector('app-walking-journey')?.innerText.includes('Démarrer')`,
    'Aperçu remplacé absent',
  );
  await click('Démarrer');
  await until('window.geoWatches.length===6', 'Nouveau suivi absent');
  await click('Arrêter');
  await until(`!document.querySelector('app-walking-journey')`, 'Arrêt explicite absent');
  check(await evaluate('window.clearedWatches.includes(6)'), 'Arrêter libère le GPS');
  await evaluate('window.geoWatches[5].success(window.gps(2.002,48))');
  check(
    await evaluate(`!document.querySelector('app-walking-journey')`),
    'Position tardive ignorée après arrêt',
  );
  console.log('OK parcours piéton navigateur');
} finally {
  ws?.close();
  chrome.kill('SIGTERM');
}
