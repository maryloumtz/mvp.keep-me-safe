import type { StyleSpecification } from 'maplibre-gl';
import { MAP_CONFIG } from './map.config';
export interface MapPalette {
  background: string;
  park: string;
  water: string;
  road: string;
  mainRoad: string;
  text: string;
}

// Style volontairement sobre : aucune empreinte de bâtiment, aucun POI commercial.
// La palette provient des variables SCSS exposées par le composant de carte.
export function createMapStyle(p: MapPalette): StyleSpecification {
  return {
    version: 8,
    glyphs: MAP_CONFIG.glyphsUrl,
    sources: { basemap: { type: 'vector', url: MAP_CONFIG.vectorUrl } },
    layers: [
      { id: 'background', type: 'background', paint: { 'background-color': p.background } },
      {
        id: 'parks',
        type: 'fill',
        source: 'basemap',
        'source-layer': 'park',
        paint: { 'fill-color': p.park, 'fill-opacity': 0.7 },
      },
      {
        id: 'water',
        type: 'fill',
        source: 'basemap',
        'source-layer': 'water',
        paint: { 'fill-color': p.water },
      },
      {
        id: 'waterways',
        type: 'line',
        source: 'basemap',
        'source-layer': 'waterway',
        minzoom: 12,
        paint: { 'line-color': p.water, 'line-width': 2 },
      },
      {
        id: 'minor-roads',
        type: 'line',
        source: 'basemap',
        'source-layer': 'transportation',
        minzoom: 12,
        filter: ['match', ['get', 'class'], ['minor', 'service'], true, false],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': p.road,
          'line-width': [
            'interpolate',
            ['exponential', 1.4],
            ['zoom'],
            12,
            0.6,
            14,
            1.8,
            16,
            5,
            19,
            20,
          ],
        },
      },
      {
        id: 'main-roads',
        type: 'line',
        source: 'basemap',
        'source-layer': 'transportation',
        filter: [
          'match',
          ['get', 'class'],
          ['primary', 'secondary', 'tertiary', 'motorway', 'trunk'],
          true,
          false,
        ],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': p.mainRoad,
          'line-width': [
            'interpolate',
            ['exponential', 1.4],
            ['zoom'],
            6,
            0.5,
            12,
            1.5,
            14,
            3.5,
            16,
            8,
            19,
            26,
          ],
        },
      },
      {
        id: 'paths',
        type: 'line',
        source: 'basemap',
        'source-layer': 'transportation',
        minzoom: 16,
        filter: ['match', ['get', 'class'], ['path', 'pedestrian'], true, false],
        paint: { 'line-color': p.road, 'line-width': 1, 'line-dasharray': [2, 3] },
      },
      {
        id: 'street-names',
        type: 'symbol',
        source: 'basemap',
        'source-layer': 'transportation_name',
        minzoom: 15,
        filter: [
          'match',
          ['get', 'class'],
          ['primary', 'secondary', 'tertiary', 'minor'],
          true,
          false,
        ],
        layout: {
          'symbol-placement': 'line',
          'symbol-spacing': 350,
          'text-field': ['coalesce', ['get', 'name:fr'], ['get', 'name']],
          'text-font': ['Noto Sans Regular'],
          'text-size': 11,
          'text-padding': 10,
        },
        paint: { 'text-color': p.text, 'text-halo-color': p.background, 'text-halo-width': 1.5 },
      },
      {
        id: 'neighborhoods',
        type: 'symbol',
        source: 'basemap',
        'source-layer': 'place',
        minzoom: 12,
        maxzoom: 16,
        filter: ['match', ['get', 'class'], ['suburb', 'quarter', 'neighbourhood'], true, false],
        layout: {
          'text-field': ['coalesce', ['get', 'name:fr'], ['get', 'name']],
          'text-font': ['Noto Sans Regular'],
          'text-size': 11,
          'text-letter-spacing': 0.08,
          'text-transform': 'uppercase',
          'text-padding': 40,
          'text-max-width': 10,
        },
        paint: {
          'text-color': p.text,
          'text-opacity': 0.8,
          'text-halo-color': p.background,
          'text-halo-width': 2,
        },
      },
      {
        id: 'cities',
        type: 'symbol',
        source: 'basemap',
        'source-layer': 'place',
        maxzoom: 12,
        filter: ['match', ['get', 'class'], ['city', 'town', 'country'], true, false],
        layout: {
          'text-field': ['coalesce', ['get', 'name:fr'], ['get', 'name']],
          'text-font': ['Noto Sans Regular'],
          'text-size': 13,
          'text-padding': 20,
        },
        paint: { 'text-color': p.text, 'text-halo-color': p.background, 'text-halo-width': 2 },
      },
    ],
  };
}
