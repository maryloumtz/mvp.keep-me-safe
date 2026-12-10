export interface MapLocation {
  lat: number;
  lng: number;
  label: string;
}
export interface MapPoint extends MapLocation {
  id: string;
  kind: 'favorite' | 'partner' | 'police' | 'angela';
}
/** Zone visible de la carte, émise après chaque déplacement. */
export interface MapView {
  west: number;
  south: number;
  east: number;
  north: number;
  zoom: number;
}
export interface MapArea {
  id: string;
  label: string;
  // Coordonnées applicatives [latitude, longitude] ; données fournies par notre application.
  coordinates: [number, number][];
  level: 'attention' | 'warning';
}
export interface MapLayers {
  partners: boolean;
  areas: boolean;
  favorites: boolean;
}
