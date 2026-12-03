// Boundaries: simplify with mapshaper (topology-aware, so shared borders stay shared),
// compute label points (pole of inaccessibility), and a point-in-polygon lookup.
import fs from 'node:fs';
import mapshaper from 'mapshaper';
import polylabel from 'polylabel';
import { slugify, regionSlug } from '../lib/normalise.mjs';

const RAW = 'data/raw/boundaries';

async function simplifyDistricts(pct) {
  const input = { 'in.json': fs.readFileSync(`${RAW}/state_assembly_2022.geojson`, 'utf8') };
  const cmd =
    `-i in.json -filter-fields district_label,region_label -simplify ${pct} weighted keep-shapes -clean ` +
    `-o districts.json precision=0.0002 format=geojson ` +
    // Regions dissolved from the simplified districts so the two layers share exact borders.
    `-dissolve region_label -o regions.json precision=0.0002 format=geojson`;
  const out = await mapshaper.applyCommands(cmd, input);
  return { d: JSON.parse(out['districts.json'].toString()), r: JSON.parse(out['regions.json'].toString()) };
}

const ringArea = (r) => {
  let a = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] + r[i][0]) * (r[j][1] - r[i][1]);
  return Math.abs(a / 2);
};
const polys = (g) => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates);

/** Pole of inaccessibility of the largest polygon part. */
export function labelPoint(geom) {
  const biggest = polys(geom).reduce((b, p) => (ringArea(p[0]) > ringArea(b[0]) ? p : b));
  const p = polylabel(biggest, 0.0005);
  return [+p[0].toFixed(5), +p[1].toFixed(5)];
}

function inRing([x, y], ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
export const pointInGeom = (pt, geom) => polys(geom).some((p) => inRing(pt, p[0]) && !p.slice(1).some((h) => inRing(pt, h)));

export async function buildBoundaries() {
  // Full-resolution districts for point-in-polygon checks.
  const full = JSON.parse(fs.readFileSync(`${RAW}/state_assembly_2022.geojson`, 'utf8'));
  const districtsFull = new Map(full.features.map((f) => [slugify(f.properties.district_label), f.geometry]));
  const regionOf = new Map(full.features.map((f) => [slugify(f.properties.district_label), regionSlug(f.properties.region_label)]));
  const regionName = new Map(full.features.map((f) => [regionSlug(f.properties.region_label), f.properties.region_label]));
  const districtName = new Map(full.features.map((f) => [slugify(f.properties.district_label), f.properties.district_label.replace(/ District$/, '')]));

  const { d, r } = await simplifyDistricts('1.2%');
  const districts = {
    type: 'FeatureCollection',
    features: d.features.map((f) => {
      const slug = slugify(f.properties.district_label);
      return { type: 'Feature', properties: { slug, name: districtName.get(slug), region: regionOf.get(slug) }, geometry: f.geometry };
    })
  };
  const regions = {
    type: 'FeatureCollection',
    features: r.features.map((f) => ({ type: 'Feature', properties: { slug: regionSlug(f.properties.region_label), name: f.properties.region_label }, geometry: f.geometry }))
  };
  const labels = new Map(districts.features.map((f) => [f.properties.slug, labelPoint(districtsFull.get(f.properties.slug))]));
  return { districts, regions, districtsFull, regionOf, regionName, districtName, labels };
}
