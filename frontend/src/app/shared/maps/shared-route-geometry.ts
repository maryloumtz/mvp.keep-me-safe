/** Preview coordinates in MapLibre order: [longitude, latitude]. */
export interface SharedRouteGeometry {
  soloBefore: [number, number][];
  shared: [number, number][];
  soloAfter: [number, number][];
}
