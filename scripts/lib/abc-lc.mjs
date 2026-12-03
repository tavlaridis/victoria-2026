// Parser for ABC News "Legislative Council results" region pages (abc.net.au/news/elections/vic/2026/guide/results-*).
// Extracts facts only (votes, quotas, seats, named members and the ABC's won/likely status); commentary is not kept.
import { decode, num } from './vec-html.mjs';

export const ABC_REGIONS = [
  { slug: 'western-metropolitan', code: 'wmet' },
  { slug: 'northern-metropolitan', code: 'nmet' },
  { slug: 'north-eastern-metropolitan', code: 'neme' },
  { slug: 'southern-metropolitan', code: 'smet' },
  { slug: 'south-eastern-metropolitan', code: 'seme' },
  { slug: 'western-victoria', code: 'wvic' },
  { slug: 'northern-victoria', code: 'nvic' },
  { slug: 'eastern-victoria', code: 'evic' }
];
export const abcUrl = (code) => `https://www.abc.net.au/news/elections/vic/2026/guide/results-${code}`;

export function parseAbcRegion(html) {
  const text = decode(html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, ''));
  const grab = (re) => {
    const m = text.match(re);
    return m ? m[1] : null;
  };

  // Group table: Group | Votes | Vote % | Swing | Quotas | Seats won
  const table = [...html.matchAll(/<table[\s\S]*?<\/table>/gi)].map((m) => m[0]).find((t) => /Seats won/i.test(t));
  if (!table) throw new Error('ABC page: no group table');
  const groups = [];
  for (const tr of table.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const cells = [...tr[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((c) => c[1]);
    if (cells.length < 6) continue;
    const m = cells[0].match(/<small>([^<]*)<\/small>([\s\S]*)/);
    groups.push({
      letter: m ? decode(m[1]) : 'UG',
      name: decode(m ? m[2] : cells[0]),
      votes: num(cells[1]),
      swing: decode(cells[3]) === '' ? null : num(cells[3]),
      quotas: num(cells[4]),
      seats_won: num(cells[5])
    });
  }

  // Members: <li><i class="lcr-sq [likely]"></i><div><b>Party</b><span>Name</span></div><em class="won|likely">Label</em></li>
  const members = [...html.matchAll(/<li[^>]*>\s*<i class="lcr-sq[^"]*"[^>]*><\/i>\s*<div><b>([^<]*)<\/b><span>([^<]*)<\/span><\/div>\s*<em class="([^"]*)">([^<]*)<\/em>/gi)].map((m) => ({
    party: decode(m[1]),
    name: decode(m[2]),
    status: /likely/.test(m[3]) ? 'likely' : 'won',
    label: decode(m[4])
  }));

  return {
    abc_updated: grab(/Updated\s+([0-9:apm]+,\s*\d+\s+[A-Za-z]+)/i),
    counted_pct: grab(/([\d.]+)%\s+counted/i) ? +grab(/([\d.]+)%\s+counted/i) : null,
    seats: grab(/(\d+)\s+members will be elected/i) ? +grab(/(\d+)\s+members will be elected/i) : 5,
    formal: num(grab(/Formal votes\s+([\d,]+)/i)),
    informal: num(grab(/Informal\s+([\d,]+)/i)),
    enrolment: num(grab(/Enrolment\s+([\d,]+)/i)),
    quota: num(grab(/Quota\s+([\d,]+)\s+Definitions/i)),
    groups,
    members
  };
}
