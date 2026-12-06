/** Shared by the SVG generator and the dot overlay, so the coastline and the
    city dots can never drift apart. Equirectangular, which at this latitude
    costs little and keeps the projection a pair of divisions. */
export const MAP = {
  lon0: 104,
  lon1: 126,
  lat0: 2,
  lat1: -10,
  w: 660,
  h: 360,
} as const;

export const px = (lon: number) => ((lon - MAP.lon0) / (MAP.lon1 - MAP.lon0)) * MAP.w;
export const py = (lat: number) => ((MAP.lat0 - lat) / (MAP.lat0 - MAP.lat1)) * MAP.h;

/** Percent of the figure box, for HTML labels positioned over the image. */
export const pctX = (lon: number) => (px(lon) / MAP.w) * 100;
export const pctY = (lat: number) => (py(lat) / MAP.h) * 100;
