declare module '@svg-maps/india' {
  export interface SvgMapLocation {
    id: string;
    name: string;
    path: string;
  }

  export interface SvgMapData {
    label: string;
    viewBox: string;
    locations: SvgMapLocation[];
  }

  const indiaMap: SvgMapData;
  export default indiaMap;
}

declare module 'world-atlas/countries-50m.json' {
  const topology: any;
  export default topology;
}

declare module 'world-countries' {
  export interface WorldCountryEntry {
    name: {
      common: string;
      official: string;
    };
    cca2: string;
    cca3: string;
    ccn3: string;
    capital?: string[];
    region: string;
    subregion?: string;
    latlng: [number, number];
  }

  const countries: WorldCountryEntry[];
  export default countries;
}
