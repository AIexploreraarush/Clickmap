import { feature } from 'topojson-client';
import { geoNaturalEarth1, geoPath, geoGraticule10, geoCentroid, geoArea, geoDistance } from 'd3-geo';
import worldTopology from 'world-atlas/countries-50m.json';
import worldCountriesData from 'world-countries';

export interface WorldCountryItem {
  id: string;
  ccn3?: string;
  cca2?: string;
  name: string;
  officialName: string;
  capital: string;
  hasCapital: boolean;
  region: string;
  subregion: string;
  worldPath: string;
  feature: any;
}

const FALLBACK_DETAILS: Record<string, { capital: string; region: string; subregion: string }> = {
  kosovo: { capital: 'Pristina', region: 'Europe', subregion: 'Southeast Europe' },
  somaliland: { capital: 'Hargeisa', region: 'Africa', subregion: 'Eastern Africa' },
  'n-cyprus': { capital: 'North Nicosia', region: 'Asia', subregion: 'Western Asia' },
};

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

const countriesByCcn3 = new Map(
  worldCountriesData
    .filter((c) => Boolean(c.ccn3))
    .map((c) => [c.ccn3.padStart(3, '0'), c])
);

const worldFeatureCollection = feature(
  worldTopology,
  worldTopology.objects.countries
) as any;

export const WORLD_BASE_VIEWBOX = { x: 0, y: 0, width: 960, height: 500 };

const worldProjection = geoNaturalEarth1().fitExtent(
  [
    [16, 16],
    [WORLD_BASE_VIEWBOX.width - 16, WORLD_BASE_VIEWBOX.height - 16],
  ],
  worldFeatureCollection
);

const worldPathGenerator = geoPath(worldProjection);

export const WORLD_SPHERE_PATH = worldPathGenerator({ type: 'Sphere' }) || '';
export const WORLD_GRATICULE_PATH = worldPathGenerator(geoGraticule10()) || '';

const seenIds = new Set<string>();

export const WORLD_COUNTRIES: WorldCountryItem[] = (worldFeatureCollection.features as any[])
  .map((feat: any): WorldCountryItem | null => {
    const rawId = feat.id ? String(feat.id).padStart(3, '0') : undefined;
    const rawName = String(feat.properties?.name || 'Unknown Territory');
    const slugId = slugify(rawName);
    const isDuplicateCcn3 = Boolean(rawId && seenIds.has(rawId));
    if (rawId) {
      seenIds.add(rawId);
    }

    const meta = rawId && !isDuplicateCcn3 ? countriesByCcn3.get(rawId) : undefined;
    const fallback = FALLBACK_DETAILS[slugId];

    const name = meta?.name?.common || rawName;
    const officialName = meta?.name?.official || name;
    const capitalList = meta?.capital?.filter(Boolean) || [];
    const capital =
      capitalList.length > 0
        ? capitalList.join(', ')
        : fallback?.capital || '';

    const worldPath = worldPathGenerator(feat) || '';
    if (!worldPath) return null;

    let id = rawId && !isDuplicateCcn3 ? rawId : rawId ? `${rawId}-${slugId}` : slugId;
    while (seenIds.has(id) && id !== rawId) {
      id = `${id}-territory`;
    }
    seenIds.add(id);

    return {
      id,
      ccn3: isDuplicateCcn3 ? undefined : rawId,
      cca2: meta?.cca2,
      name,
      officialName,
      capital,
      hasCapital: Boolean(capital),
      region: meta?.region || fallback?.region || (isDuplicateCcn3 ? 'Oceania' : 'World'),
      subregion: meta?.subregion || fallback?.subregion || '',
      worldPath,
      feature: feat,
    };
  })
  .filter((item): item is WorldCountryItem => item !== null)
  .sort((a, b) => a.name.localeCompare(b.name));

export const COUNTRY_VIEWBOX = { x: 0, y: 0, width: 612, height: 612 };

function getMainlandFitTarget(feat: any) {
  if (feat.geometry?.type !== 'MultiPolygon') return feat;
  const polygons = feat.geometry.coordinates.map((coords: any) => ({
    type: 'Feature',
    geometry: { type: 'Polygon', coordinates: coords },
  }));
  if (polygons.length === 0) return feat;

  polygons.sort((a: any, b: any) => geoArea(b) - geoArea(a));
  const primaryCentroid = geoCentroid(polygons[0]);
  const nearbyPolygons = polygons.filter(
    (p: any) => geoDistance(geoCentroid(p), primaryCentroid) < 0.45
  );

  return {
    type: 'FeatureCollection',
    features: nearbyPolygons.length > 0 ? nearbyPolygons : [polygons[0]],
  };
}

export interface ProjectedCountryScene {
  targetCountry: WorldCountryItem;
  items: Array<{
    country: WorldCountryItem;
    path: string;
    isTarget: boolean;
  }>;
  graticulePath: string;
}

export function buildCountryScene(countryId: string): ProjectedCountryScene | null {
  const target = WORLD_COUNTRIES.find((c) => c.id === countryId);
  if (!target) return null;

  const fitTarget = getMainlandFitTarget(target.feature);
  const centroid = geoCentroid(fitTarget);

  const projection = geoNaturalEarth1()
    .rotate([-centroid[0], 0])
    .fitExtent(
      [
        [36, 36],
        [COUNTRY_VIEWBOX.width - 36, COUNTRY_VIEWBOX.height - 36],
      ],
      fitTarget
    );

  const pathGen = geoPath(projection);
  const graticulePath = pathGen(geoGraticule10()) || '';

  const items = WORLD_COUNTRIES.map((country) => {
    const path = pathGen(country.feature) || '';
    if (!path) return null;
    return {
      country,
      path,
      isTarget: country.id === target.id,
    };
  }).filter((item): item is { country: WorldCountryItem; path: string; isTarget: boolean } =>
    Boolean(item)
  );

  return {
    targetCountry: target,
    items,
    graticulePath,
  };
}
