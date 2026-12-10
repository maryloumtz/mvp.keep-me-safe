#!/usr/bin/env node
/**
 * Génère frontend/public/data/safe-places.json à partir de données publiques ouvertes :
 *  - commissariats et unités de gendarmerie accueillant du public (ministère de l'Intérieur, data.gouv.fr) ;
 *  - lieux « Demandez Angela » publiés par des collectivités (Toulouse, Bordeaux, Bayonne, Poitiers).
 *
 * Le fichier est servi avec l'application : la recherche « autour de moi » est faite sur l'appareil,
 * la position n'est transmise à aucun service. Relancer ce script pour actualiser les données :
 *   node scripts/update-safe-places.mjs
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUTPUT = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../frontend/public/data/safe-places.json',
);
const DATASETS = {
  police:
    'https://www.data.gouv.fr/api/1/datasets/liste-des-services-de-police-accueillant-du-public-avec-geolocalisation/',
  gendarmerie:
    'https://www.data.gouv.fr/api/1/datasets/liste-des-unites-de-gendarmerie-accueillant-du-public-comprenant-leur-geolocalisation-et-leurs-horaires-douverture/',
};
const ANGELA = {
  toulouse:
    'https://data.toulouse-metropole.fr/api/explore/v2.1/catalog/datasets/reseau-angela/exports/json',
  bordeaux:
    'https://datahub.bordeaux-metropole.fr/api/explore/v2.1/catalog/datasets/sv_angela_p/exports/json',
  bayonne: 'https://www.bayonne.fr/fileadmin/open-data/geojson/angela.geojson',
  poitiers: 'https://data.grandpoitiers.fr/data-fair/api/v1/datasets/plan-angela-2/lines?size=1000',
};
const DAYS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];

async function get(url, as = 'json') {
  const response = await fetch(url, { signal: AbortSignal.timeout(60000) });
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  return as === 'json' ? response.json() : response.text();
}

/** CSV « ; » avec champs entre guillemets (format des exports du ministère). */
function parseCsv(text) {
  const rows = [];
  let row = [],
    field = '',
    quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') ((field += '"'), i++);
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ';') (row.push(field), (field = ''));
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      (row.push(field), rows.push(row), (row = []), (field = ''));
    } else field += c;
  }
  if (field || row.length) (row.push(field), rows.push(row));
  const [header, ...lines] = rows.filter((line) => line.length > 1);
  return lines.map((line) => Object.fromEntries(header.map((key, i) => [key, line[i] ?? ''])));
}

const clean = (value) =>
  String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim();
const round = (value) => Math.round(value * 1e5) / 1e5;
const time = (value) => value.replace('h', ':').replace('23:59', '24:00');
const phone = (value) => clean(value).replace(/[^\d+]/g, '') || undefined;

/**
 * Horaires hebdomadaires : « 24/7 » ou 7 chaînes du lundi au dimanche (« 08:00-12:00,14:00-18:00 »,
 * vide = fermé). Dans le fichier, les 7 jours sont joints par « | » dans la table `schedules`.
 */
function hours(row) {
  const week = DAYS.map((day) =>
    [1, 2, 3]
      .map((n) => [row[`${day}_plage${n}_debut`], row[`${day}_plage${n}_fin`]])
      .filter(([start, end]) => start && end)
      .map(([start, end]) => `${time(start)}-${time(end)}`)
      .join(','),
  );
  if (week.every((day) => day === '00:00-24:00')) return '24/7';
  return week.some(Boolean) ? week : undefined;
}

function place(kind, lat, lng, name, address, extra = {}) {
  lat = Number(lat);
  lng = Number(lng);
  name = clean(name);
  if (!name || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  // France métropolitaine et outre-mer : on écarte les coordonnées manifestement invalides.
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180 || (lat === 0 && lng === 0)) return null;
  return { k: kind, y: round(lat), x: round(lng), n: name, a: clean(address), ...extra };
}

async function ministry(kind) {
  const dataset = await get(DATASETS[kind]);
  // La ressource « 2 » contient les horaires d'ouverture.
  const resource =
    dataset.resources.find((item) => /export-(pn|gn)2\.csv$/.test(item.url)) ??
    dataset.resources.find((item) => item.format === 'csv');
  const rows = parseCsv(await get(resource.url, 'text'));
  return (
    rows
      // Unités routières et centres de recrutement : pas des lieux d'accueil où se réfugier.
      .filter((row) => !/recrutement|motoris|peloton/i.test(row.service))
      .map((row) =>
        place(
          kind,
          row.geocodage_y_GPS,
          row.geocodage_x_GPS,
          row.service.replace(/^Gendarmerie - /, 'Gendarmerie · '),
          row.adresse_geographique.replace('$', ' '),
          { p: phone(row.telephone), h: hours(row) },
        ),
      )
  );
}

async function angela() {
  const [toulouse, bordeaux, bayonne, poitiers] = await Promise.all(
    Object.values(ANGELA).map((url) => get(url).catch((error) => (console.warn(error), null))),
  );
  return [
    ...(toulouse ?? []).map((row) =>
      place(
        'angela',
        row.geo_point_2d?.lat,
        row.geo_point_2d?.lon,
        row.nom,
        `${clean(`${row.num_voies ?? ''} ${row.nom_voies ?? ''}`)}, ${clean(row.commune)}`,
        { c: clean(row.categorie) || undefined },
      ),
    ),
    ...(bordeaux ?? []).map((row) =>
      place('angela', row.geo_point_2d?.lat, row.geo_point_2d?.lon, row.libelle, row.adresse, {
        c: row.ouverture?.includes('NUIT') ? 'Ouvert en soirée' : undefined,
      }),
    ),
    ...(bayonne?.features ?? []).map(({ geometry, properties: row }) =>
      place(
        'angela',
        geometry?.coordinates?.[1],
        geometry?.coordinates?.[0],
        row.enseigne,
        `${clean(`${row.adr_num ?? ''} ${row.adr_rue ?? ''}`)}, Bayonne`,
      ),
    ),
    ...(poitiers?.results ?? [])
      // Quelques lignes ont des coordonnées hors de l'agglomération : on ne garde que les cohérentes.
      .filter((row) => Math.abs(row.latitude - 46.58) < 0.3 && Math.abs(row.longitude - 0.34) < 0.4)
      .map((row) =>
        place('angela', row.latitude, row.longitude, row.nom_etablissement, row.adresse_complete, {
          c: clean(row.periode_ouverture) || undefined,
        }),
      ),
  ];
}

const [police, gendarmerie, angelaPlaces] = await Promise.all([
  ministry('police'),
  ministry('gendarmerie'),
  angela(),
]);
const places = [...police, ...gendarmerie, ...angelaPlaces].filter(Boolean);
// Les horaires se répètent beaucoup : table partagée, chaque lieu garde l'indice de la sienne.
const schedules = [];
for (const item of places) {
  if (!item.h) continue;
  const key = item.h === '24/7' ? '24/7' : item.h.join('|');
  let index = schedules.indexOf(key);
  if (index < 0) index = schedules.push(key) - 1;
  item.h = index;
}
await mkdir(dirname(OUTPUT), { recursive: true });
await writeFile(
  OUTPUT,
  JSON.stringify({
    updatedAt: new Date().toISOString().slice(0, 10),
    sources: [
      'Ministère de l’Intérieur (data.gouv.fr)',
      'Toulouse Métropole',
      'Bordeaux Métropole',
      'Ville de Bayonne',
      'Grand Poitiers',
    ],
    schedules,
    places,
  }),
);
const count = (kind) => places.filter((item) => item.k === kind).length;
console.log(
  `${places.length} lieux écrits dans ${OUTPUT} : ${count('police')} police, ${count('gendarmerie')} gendarmerie, ${count('angela')} Angela.`,
);
