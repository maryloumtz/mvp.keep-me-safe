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
let cleanup;
let createdContactId;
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
  const check = (condition, message) => {
    if (!condition) throw Error(message);
    console.log('OK ' + message);
  };
  const until = async (expression) => {
    for (let i = 0; i < 100; i++) {
      if (await evaluate(expression)) return;
      await delay(100);
    }
    await shot('keepmesafe-mvp-failure');
    console.log(await evaluate('document.body.innerText'));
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

  const base = process.env.APP_URL ?? 'http://127.0.0.1:4200';
  const open = async (path) => {
    await command('Page.navigate', { url: new URL(path, base).href });
    await until("!!document.querySelector('app-support-shell h1')");
    await until(
      "!document.querySelector('app-support-shell [role=status]')?.textContent?.includes('Actualisation')",
    );
    await delay(250);
  };
  const api = async (method, path, body) =>
    await evaluate(
      `(async()=>{const r=await fetch('/api/mvp'+${JSON.stringify(path)},{method:${JSON.stringify(method)},headers:{'Content-Type':'application/json','X-Requested-With':'KeepMeSafe'},body:${body === undefined ? 'undefined' : JSON.stringify(JSON.stringify(body))}});const data=await r.json();if(!r.ok)throw Error(data.message);return data})()`,
    );
  cleanup = async () => {
    if (createdContactId) await api('DELETE', '/trusted-contacts/' + createdContactId);
  };
  await open('/account');
  await api('POST', '/auth/demo', { persona: 'camille' });
  const trips = await api('GET', '/journeys');
  const tripId =
    process.env.JOURNEY_ID ??
    (existsSync('/private/tmp/keepmesafe-completed-journey-id')
      ? readFileSync('/private/tmp/keepmesafe-completed-journey-id', 'utf8').trim()
      : trips.find(
          (j) =>
            j.participants.some((p) => p.profile.id === 'camille' && p.stage === 'arrived') &&
            j.startedAt,
        )?.id);
  const textClick = async (text) => {
    await evaluate(
      `(()=>{const e=[...document.querySelectorAll('button,a')].find(e=>e.textContent.trim().includes(${JSON.stringify(text)}));if(!e)throw Error('Missing action');e.click()})()`,
    );
    await delay(150);
  };
  await open('/reports/create?lat=48.84932&lng=2.337325&returnTo=/home');
  await evaluate(
    "(()=>{const e=document.querySelector('select[name=category]');e.value='Manque d’éclairage';e.dispatchEvent(new Event('change',{bubbles:true}));})()",
  );
  await fill('textarea[name=comment]', 'Contrôle du parcours MVP — démonstration.');
  await click('input[name=confirmed]');
  const reportCountBeforeSearch = (await api('GET', '/reports')).length;
  await click('app-report app-route-place-picker > button');
  await click('app-report app-route-place-picker dialog form button[type=submit]');
  await delay(350);
  check(
    (await api('GET', '/reports')).length === reportCountBeforeSearch,
    'Recherche de lieu ne soumet pas un signalement déjà confirmé',
  );
  await click('app-report .close-dialog');
  await click('app-report section.mvp-card > button.mvp-button');
  await until("document.body.textContent.includes('Ton signalement a bien été enregistré')");
  check(true, 'Signalement réellement enregistré et confirmation affichée');
  await shot('keepmesafe-mvp-report-confirmation');
  await open('/history/reports');
  check(
    await evaluate("document.body.textContent.includes('Manque d’éclairage')"),
    'Signalement présent dans mon historique',
  );
  await open('/trusted-contacts');
  const contactName = 'Contact démo du test ' + Date.now();
  await fill('input[name=name]', contactName);
  await fill('input[name=phone]', '+33612345678');
  await click('button[type=submit]');
  await until(
    "document.body.textContent.includes('Contact démo du test') && !!document.querySelector('.actions')",
  );
  const contacts = await api('GET', '/trusted-contacts');
  const createdContact = contacts.find((c) => c.name === contactName);
  createdContactId = createdContact?.id;
  check(!!createdContact, 'Contact privé enregistré');
  await open('/trusted-contacts/message');
  await until("!!document.querySelector('.contact-choice input')");
  await click('.contact-choice input');
  await fill('textarea[name=message]', 'Tout va bien, je suis arrivé.');
  check(
    await evaluate(
      "document.querySelector('textarea[readonly]').value.includes('Tout va bien, je suis arrivé.') && document.querySelector('textarea[readonly]').value.includes('Envoyé avec KeepMeSafe')",
    ),
    'Message personnalisable et signature prévisualisée',
  );
  await shot('keepmesafe-mvp-message');
  if (tripId) {
    await open('/reviews/' + tripId);
    if (await evaluate("!!document.querySelector('.stars')")) {
      await click('button[aria-label="5 étoiles"]');
      await fill('textarea[name=review-alice]', 'Merci pour ce parcours de démonstration.');
      await textClick('Enregistrer mon avis');
      await until("document.body.textContent.includes('Ton avis a été enregistré')");
    }
    check(
      (await api('GET', '/reviews')).some((r) => r.journeyId === tripId),
      'Évaluation persistée après arrivée',
    );
    await evaluate("document.querySelector('.contact-details').open=true");
    if (await evaluate("!!document.querySelector('textarea[name=contact-alice]')")) {
      await fill(
        'textarea[name=contact-alice]',
        'Merci Alice, à bientôt. Message de démonstration.',
      );
      await textClick('Envoyer une demande de contact');
      await until("document.body.textContent.includes('Une demande est en attente de réponse')");
    }
    check(
      (await api('GET', '/contact-requests')).some((r) => r.journeyId === tripId),
      'Demande de contact persistée',
    );
    await shot('keepmesafe-mvp-review');
    await api('POST', '/auth/demo', { persona: 'alice' });
    await open('/notifications');
    check(
      await evaluate("document.body.textContent.includes('Merci Alice')"),
      'Demande visible dans les notifications du bon destinataire',
    );
    await shot('keepmesafe-mvp-notifications');
    await api('POST', '/auth/demo', { persona: 'camille' });
  } else
    throw Error(
      'Aucun trajet terminé disponible pour valider avis/contact : lancer check-navigation-flow.mjs avant.',
    );
  for (const path of [
    '/account',
    '/settings',
    '/help',
    '/notifications',
    '/history/routes',
    '/history/reports',
    '/trusted-contacts',
    '/trusted-contacts/message',
  ]) {
    await open(path);
    for (const width of [390, 320]) {
      await command('Emulation.setDeviceMetricsOverride', {
        width,
        height: 844,
        deviceScaleFactor: 1,
        mobile: true,
      });
      await delay(150);
      check(
        await evaluate(
          `document.documentElement.scrollWidth<=${width} && document.querySelector('app-support-shell').scrollWidth<=${width}`,
        ),
        'Pas de débordement ' + path + ' ' + width + 'px',
      );
    }
    await shot('keepmesafe-mvp-' + path.replaceAll('/', '-'));
  }
  if (createdContactId) {
    await api('DELETE', '/trusted-contacts/' + createdContactId);
    createdContactId = undefined;
  }
  check(errors.length === 0, 'Aucune exception JavaScript sur les écrans de fin et de compte');
} finally {
  try {
    await cleanup?.();
  } catch (error) {
    console.error('Nettoyage du contact de test incomplet:', error.message);
  }
  ws?.close();
  chrome.kill('SIGTERM');
}
