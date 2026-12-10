// Géolocalisation simulée dans un profil Chrome isolé. Angular en mode développement requis.
import { spawn } from 'node:child_process';
import { mkdtempSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
const profile = mkdtempSync('/private/tmp/keepmesafe-navigation-');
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

  const exceptions = [];
  ws.addEventListener('message', ({ data }) => {
    const m = JSON.parse(data);
    if (m.method === 'Runtime.exceptionThrown') exceptions.push(m.params.exceptionDetails.text);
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
    source: `window.activeWatches=0;Object.defineProperty(navigator,'geolocation',{configurable:true,value:{getCurrentPosition:(success,error)=>error({code:1}),watchPosition:(success,error)=>{window.activeWatches++;if(!window.allowGeo)setTimeout(()=>error({code:1}),50);return 123},clearWatch:()=>{window.activeWatches=Math.max(0,window.activeWatches-1)}}});`,
  });
  const app = process.env.APP_URL ?? 'http://localhost:4200';
  await command('Page.navigate', { url: app + '/home' });
  await until(`!!document.querySelector('app-home')`, 'Accueil absent');
  const journey = await evaluate(`(async()=>{
    const request=async(path,body)=>{const response=await fetch('/api/mvp'+path,{method:'POST',headers:{'Content-Type':'application/json','X-Requested-With':'KeepMeSafe'},body:JSON.stringify(body)});if(!response.ok)throw Error(await response.text());return response.json();};
    await request('/auth/demo',{persona:'camille'});
    const path=(a,b,d)=>({coordinates:[a,b],distance:d,duration:d,destination:{lng:b[0],lat:b[1]}});
    return request('/journeys',{participantIds:['alice'],before:path([2.3373,48.8493],[2.338,48.8498],75),shared:path([2.338,48.8498],[2.344,48.8518],500),after:path([2.344,48.8518],[2.3478,48.8529],300),departureAt:new Date().toISOString(),requestId:crypto.randomUUID()});
  })()`);
  await command('Page.navigate', { url: app + '/routes/confirmation/' + journey.id });
  await until(
    `document.querySelector('app-route-confirmation')?.innerText.includes('Demande envoyée')`,
    'Demande non restaurée',
  );
  const clickText = async (text) => {
    await evaluate(
      `(()=>{const root=document.querySelector('app-route-navigation') ?? document.querySelector('app-route-completed') ?? document.querySelector('app-route-confirmation');const button=[...root.querySelectorAll('button,a')].find(el=>el.textContent.includes(${JSON.stringify(text)}));if(!button)throw Error('Action absente: '+${JSON.stringify(text)});button.click()})()`,
    );
    await delay(200);
  };
  // Réponses des autres participants : point d'entrée de test du backend (aucun bouton dans l'app).
  const othersAct = async (action) => {
    await evaluate(
      `(async()=>{const r=await fetch('/api/mvp/journeys/${journey.id}/demo',{method:'POST',headers:{'Content-Type':'application/json','X-Requested-With':'KeepMeSafe'},body:JSON.stringify({action:${JSON.stringify(action)},requestId:crypto.randomUUID()})});if(!r.ok)throw Error(await r.text());const root=document.querySelector('app-route-navigation')??document.querySelector('app-route-confirmation');await ng.getComponent(root)?.session?.refresh?.()})()`,
    );
    await delay(300);
  };
  await othersAct('accept');
  await until(
    `document.querySelector('app-route-confirmation')?.innerText.includes('Votre trajet est confirmé')`,
    'Acceptation non propagée',
  );
  await clickText('Rejoindre le trajet confirmé');
  await until(
    `!!document.querySelector('app-route-navigation') && !!ng.getComponent(document.querySelector('app-route-navigation')).session.journey()`,
    'Navigation absente',
  );
  await clickText('Lancer le trajet vers la rencontre');
  await until(
    `ng.getComponent(document.querySelector('app-route-navigation')).stage()==='to_meeting'`,
    'Étape rencontre non lancée',
  );
  check(
    await evaluate(
      `ng.getComponent(document.querySelector('app-route-navigation')).session.self().arrived===false`,
    ),
    'Le lancement ne prouve pas une arrivée',
  );
  await delay(400);
  check(
    await evaluate(
      `document.querySelector('app-route-navigation').innerText.includes('Permission GPS refusée')`,
    ),
    'Refus GPS expliqué et navigation manuelle disponible',
  );
  await evaluate(
    `ng.getComponent(document.querySelector('app-route-navigation')).fraction.set(0.25)`,
  );
  await until(
    `ng.getComponent(document.querySelector('app-route-navigation')).fraction()===0.25`,
    'Simulation progression absente',
  );
  check(
    await evaluate(
      `ng.getComponent(document.querySelector('app-route-navigation')).session.self().arrived===false`,
    ),
    'La progression simulée ne valide pas la présence',
  );
  await clickText('Je suis au point de rencontre');
  await until(
    `ng.getComponent(document.querySelector('app-route-navigation')).stage()==='waiting'`,
    'Arrivée non enregistrée',
  );
  check(
    await evaluate(
      `[...document.querySelectorAll('button')].find(b=>b.textContent.includes('Lancer le trajet ensemble')).disabled`,
    ),
    'Départ partagé bloqué avant présences',
  );
  await othersAct('arrive');
  await clickText('Confirmer la présence');
  await othersAct('confirm');
  await until(
    `ng.getComponent(document.querySelector('app-route-navigation')).session.ready()`,
    'Présences non confirmées',
  );
  await clickText('Lancer le trajet ensemble');
  await until(
    `ng.getComponent(document.querySelector('app-route-navigation')).stage()==='shared'`,
    'Départ commun absent',
  );
  await command('Page.reload');
  await until(
    `document.querySelector('app-route-navigation') && ng.getComponent(document.querySelector('app-route-navigation')).stage()==='shared'`,
    'Refresh ne restaure pas le trajet',
  );
  check(true, 'Rafraîchissement restaure le trajet collectif serveur');
  await until(
    `!!ng.getComponent(document.querySelector('app-route-navigation app-map')).map?.getLayer('walking-route-halo')`,
    'Halo néon absent',
  );
  check(
    await evaluate(
      `['walking-route-halo','walking-route-glow','walking-route-line','travelled-route-line'].every(id=>ng.getComponent(document.querySelector('app-route-navigation app-map')).map.getLayer(id))`,
    ),
    'Halo, glow, tracé actif et parcours déjà effectué dans MapLibre',
  );
  await evaluate(
    `window.allowGeo=true;ng.getComponent(document.querySelector('app-route-navigation')).startGps()`,
  );
  check(await evaluate(`window.activeWatches===1`), 'GPS de test actif avant sortie Ionic');
  await evaluate(
    `ng.getComponent(document.querySelector('app-route-navigation')).ionViewWillLeave()`,
  );
  check(
    await evaluate(
      `window.activeWatches===0 && !ng.getComponent(document.querySelector('app-route-navigation')).session.active`,
    ),
    'Sortie Ionic arrête GPS et rafraîchissement du trajet conservé',
  );
  await evaluate(
    `ng.getComponent(document.querySelector('app-route-navigation')).ionViewDidEnter()`,
  );
  check(
    await evaluate(
      `window.activeWatches===1 && ng.getComponent(document.querySelector('app-route-navigation')).session.active`,
    ),
    'Réentrée Ionic reprend GPS et synchronisation',
  );
  await evaluate(
    `ng.getComponent(document.querySelector('app-route-navigation')).stopGps();window.allowGeo=false`,
  );
  for (const [width, height] of [
    [320, 640],
    [390, 844],
    [844, 390],
  ]) {
    await command('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: true,
    });
    await delay(200);
    check(
      await evaluate(`document.documentElement.scrollWidth<=innerWidth`),
      'Navigation sans débordement à ' + width + '×' + height,
    );
  }
  await command('Emulation.setDeviceMetricsOverride', {
    width: 390,
    height: 844,
    deviceScaleFactor: 1,
    mobile: true,
  });
  check(
    await evaluate(
      `document.querySelector('.navigation-sheet').getBoundingClientRect().height <= innerHeight * 0.32`,
    ),
    'Carte dégagée : panneau actif inférieur à 32 % de l’écran',
  );
  const shot = await command('Page.captureScreenshot', { format: 'png' });
  writeFileSync('/private/tmp/keepmesafe-navigation-shared.png', Buffer.from(shot.data, 'base64'));
  await clickText('Je suis au point de séparation');
  await until(
    `document.querySelector('app-route-navigation').innerText.includes('Ton trajet accompagné est terminé')`,
    'Transition séparation absente',
  );
  await clickText('Lancer la suite de mon itinéraire');
  await until(
    `ng.getComponent(document.querySelector('app-route-navigation')).stage()==='solo'`,
    'Portion finale absente',
  );
  await clickText('Je suis bien arrivé à destination');
  await until(
    `document.querySelector('app-route-completed')?.innerText.includes('Tu es bien arrivé à destination')`,
    'Récapitulatif final absent',
  );
  check(
    await evaluate(`!!document.querySelector('a[href="/reviews/${journey.id}"]')`),
    'Avis facultatif relié au bon trajet',
  );
  check(
    await evaluate(
      `document.querySelector('a[href*="/trusted-contacts/message"]')?.href.includes('journey=${journey.id}')`,
    ),
    'Message proches relié au bon trajet',
  );
  const finalShot = await command('Page.captureScreenshot', { format: 'png' });
  writeFileSync(
    '/private/tmp/keepmesafe-navigation-completed.png',
    Buffer.from(finalShot.data, 'base64'),
  );
  const revision = await evaluate(
    `ng.getComponent(document.querySelector('app-route-completed')).session.journey().revision`,
  );
  await evaluate(
    `ng.getComponent(document.querySelector('app-route-completed')).session.api.switchPersona('alice')`,
  );
  await until(
    `!!ng.getComponent(document.querySelector('app-route-completed')).session.journey() && ng.getComponent(document.querySelector('app-route-completed')).session.api.me()?.id==='alice'`,
    'Vue Alice non rechargée',
  );
  check(
    await evaluate(
      `(()=>{const j=ng.getComponent(document.querySelector('app-route-completed')).session.journey();return j.myBefore===null && j.myAfter===null && j.revision===${revision};})()`,
    ),
    'Changement de compte à même révision ne conserve aucune portion privée de Camille',
  );
  await clickText('Reprendre mon trajet');
  await until(
    `!!document.querySelector('app-route-navigation') && ng.getComponent(document.querySelector('app-route-navigation')).stage()==='shared'`,
    'Trajet Alice non repris',
  );
  await clickText('Je suis au point de séparation');
  await until(
    `!!document.querySelector('app-route-place-picker')`,
    'Sélecteur privé de destination absent',
  );
  await evaluate(`{
    const originalFetch=window.fetch.bind(window);
    window.fetch=async (url,options)=>{
      if(String(url).includes('/geocodage/search')) return new Response(JSON.stringify({features:[{geometry:{coordinates:[2.351,48.854]},properties:{label:'Destination personnelle Alice'}}]}));
      if(String(url).includes('/navigation/itineraire')) {const parsed=new URL(url);const start=parsed.searchParams.get('start').split(',').map(Number);const end=parsed.searchParams.get('end').split(',').map(Number);return new Response(JSON.stringify({profile:'pedestrian',distanceUnit:'meter',timeUnit:'second',distance:700,duration:600,geometry:{type:'LineString',coordinates:[start,end]}}));}
      return originalFetch(url,options);
    };
    document.querySelector('app-route-place-picker .place-pill').click();
  }`);
  await until(`!!document.querySelector('dialog[open] input')`, 'Recherche finale absente');
  await evaluate(
    `{const input=document.querySelector('dialog[open] input');input.value='Alice destination';input.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('dialog[open] .search-button').click();}`,
  );
  await until(
    `!!document.querySelector('dialog[open] li button')`,
    'Destination finale non trouvée',
  );
  await evaluate(`document.querySelector('dialog[open] li button').click()`);
  await clickText('Calculer et lancer ma dernière portion');
  await until(
    `ng.getComponent(document.querySelector('app-route-navigation')).stage()==='solo'`,
    'Dernière portion privée non enregistrée',
  );
  check(
    await evaluate(
      `ng.getComponent(document.querySelector('app-route-navigation')).session.journey().myAfter.destination.lng===2.351`,
    ),
    'Alice choisit, calcule et conserve sa propre portion finale',
  );
  const aliceFinal = await command('Page.captureScreenshot', { format: 'png' });
  writeFileSync(
    '/private/tmp/keepmesafe-navigation-alice-solo.png',
    Buffer.from(aliceFinal.data, 'base64'),
  );
  await clickText('Je suis bien arrivé à destination');
  await until(
    `!!document.querySelector('app-route-completed') && ng.getComponent(document.querySelector('app-route-completed')).session.self()?.stage==='arrived'`,
    'Arrivée Alice non enregistrée',
  );
  await evaluate(
    `ng.getComponent(document.querySelector('app-route-completed')).session.api.switchPersona('camille')`,
  );
  await until(
    `!!ng.getComponent(document.querySelector('app-route-completed')).session.journey() && ng.getComponent(document.querySelector('app-route-completed')).session.api.me()?.id==='camille'`,
    'Vue Camille non rechargée',
  );
  check(
    await evaluate(
      `ng.getComponent(document.querySelector('app-route-completed')).session.journey().myAfter.destination.lng===2.3478`,
    ),
    'La destination privée Alice ne remplace pas celle de Camille',
  );

  const interruptedJourney = await evaluate(`(async()=>{
    const api=ng.getComponent(document.querySelector('app-route-completed')).session.api;
    const path=(a,b,d)=>({coordinates:[a,b],distance:d,duration:d,destination:{lng:b[0],lat:b[1]}});
    const j=await api.post('/journeys',{participantIds:['alice'],before:null,shared:path([2.338,48.8498],[2.344,48.8518],500),after:null,departureAt:new Date().toISOString(),requestId:crypto.randomUUID()});
    await api.post('/journeys/'+j.id+'/actions',{action:'cancel',requestId:crypto.randomUUID()});
    await api.switchPersona('alice');return j;
  })()`);
  await command('Page.navigate', { url: app + '/navigation/' + interruptedJourney.id });
  await until(
    `!!document.querySelector('app-route-navigation') && ng.getComponent(document.querySelector('app-route-navigation')).session.journey()?.status==='cancelled'`,
    'Annulation non récupérée',
  );
  await clickText('Continuer seul');
  await until(
    `ng.getComponent(document.querySelector('app-route-navigation')).stage()==='solo' && !!document.querySelector('app-route-place-picker')`,
    'Solo sans portion privée ne propose pas de destination',
  );
  await command('Page.reload');
  await until(
    `!!document.querySelector('app-route-navigation') && ng.getComponent(document.querySelector('app-route-navigation')).stage()==='solo' && !!document.querySelector('app-route-place-picker')`,
    'Reprise solo sans destination perdue après refresh',
  );
  check(
    true,
    'Après annulation, Alice poursuit immédiatement seule et retrouve le sélecteur privé après refresh',
  );
  await evaluate(`{
    navigator.geolocation.getCurrentPosition=(success)=>success({coords:{longitude:2.330,latitude:48.846,accuracy:10}});
    const originalFetch=window.fetch.bind(window);
    window.fetch=async (url,options)=>{
      if(String(url).includes('/navigation/itineraire')) {const parsed=new URL(url);const start=parsed.searchParams.get('start').split(',').map(Number);const end=parsed.searchParams.get('end').split(',').map(Number);return new Response(JSON.stringify({profile:'pedestrian',distanceUnit:'meter',timeUnit:'second',distance:900,duration:800,geometry:{type:'LineString',coordinates:[start,end]}}));}
      return originalFetch(url,options);
    };
    ng.getComponent(document.querySelector('app-route-navigation')).finalDestination.set({lng:2.351,lat:48.854,label:'Destination privée après interruption'});
  }`);
  await clickText('Calculer et lancer ma dernière portion');
  await until(
    `!!ng.getComponent(document.querySelector('app-route-navigation')).session.journey()?.myAfter`,
    'Portion privée non attachée au solo existant',
  );
  check(
    await evaluate(
      `(()=>{const p=ng.getComponent(document.querySelector('app-route-navigation')).session.journey().myAfter;return p.coordinates[0][0]===2.330 && p.coordinates[0][1]===48.846 && p.destination.lng===2.351})()`,
    ),
    'Le recalcul après interruption part du GPS actuel, pas du point de séparation',
  );
  await command('Page.reload');
  await until(
    `!!document.querySelector('app-route-navigation') && !!ng.getComponent(document.querySelector('app-route-navigation')).session.journey()?.myAfter`,
    'Portion privée après interruption non restaurée',
  );
  check(
    await evaluate(
      `ng.getComponent(document.querySelector('app-route-navigation')).stage()==='solo' && !document.querySelector('app-route-place-picker')`,
    ),
    'La portion solo récupérée remplace le sélecteur après rafraîchissement',
  );
  check(exceptions.length === 0, 'Aucune exception JavaScript');
  writeFileSync('/private/tmp/keepmesafe-completed-journey-id', journey.id);
  console.log('Navigation MVP complète validée, session ' + journey.id);
} finally {
  ws?.close();
  chrome.kill('SIGTERM');
}
