// Configuration publique du prototype ; aucun secret.
export const MAP_CONFIG = {
  vectorUrl: 'https://tiles.openfreemap.org/planet',
  glyphsUrl: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  searchUrl: 'https://data.geopf.fr/geocodage/search',
  // Lieux nommés (commerces, salles, restaurants…) issus d'OpenStreetMap. Instance publique :
  // 1 requête/s, recherche à la validation uniquement ; prévoir une instance dédiée en production.
  placesUrl: 'https://nominatim.openstreetmap.org/search',
  initialCenter: [2.3522, 48.8566] as [number, number], // longitude, latitude
  initialZoom: 14.5,
};
