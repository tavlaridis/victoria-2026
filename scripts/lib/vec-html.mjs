// Parsers for VEC Legislative Assembly results pages (HTML).
// Pure functions: html string in, plain objects out.

const decode = (s) =>
  s
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#39;|&rsquo;|&#8217;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&ndash;|&#8211;/g, '–')
    .replace(/\s+/g, ' ')
    .trim();

const num = (s) => {
  const t = decode(s).replace(/,/g, '');
  if (t === '') return null;
  const n = Number(t.replace('%', ''));
  return Number.isFinite(n) ? n : NaN;
};

/** Returns every <table> in the page as {head: [[cellHtml]], body: [[cellHtml]]}. */
export function tables(html) {
  return [...html.matchAll(/<table[\s\S]*?<\/table>/gi)].map((m) => {
    const t = m[0];
    const rows = (part) =>
      [...(part || '').matchAll(/<tr[\s\S]*?<\/tr>/gi)].map((r) =>
        [...r[0].matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/gi)].map((c) => c[1])
      );
    const head = t.match(/<thead[\s\S]*?<\/thead>/i)?.[0];
    const body = t.match(/<tbody[\s\S]*?<\/tbody>/i)?.[0] ?? t;
    return { head: rows(head), body: rows(body) };
  });
}

/**
 * Parses a "results by voting centre" table (primary or 2CP).
 * Column header cells look like: <a>SURNAME, Given</a><hr/><div><div>Party</div></div>
 * Trailing non-candidate columns: Mis-sorts / Informal votes / Total votes polled.
 */
export function parseByVotingCentre(html) {
  const t = tables(html).find((x) => x.head.length && x.body.length > 3);
  if (!t) return null;
  let columns;
  if (t.head.length >= 2) {
    // 2022 layout: row 0 = candidate names, row 1 = parties / trailing labels.
    const [names, parties] = t.head.slice(-2).map((r) => r.slice(1).map(decode));
    columns = parties.map((p, i) => (names[i] ? { name: names[i], party: p } : { name: p, party: '' }));
  } else {
    // 2026 layout: <a>SURNAME, Given</a><hr/><div>Party</div>
    columns = t.head[0].slice(1).map((cell) => {
      const name = decode(cell.match(/<a[^>]*>([\s\S]*?)<\/a>/i)?.[1] ?? cell.split(/<hr/i)[0]);
      const after = cell.split(/<hr[^>]*>/i)[1];
      return { name, party: after ? decode(after) : '' };
    });
  }
  for (const c of columns) {
    c.kind = /^informal/i.test(c.name)
      ? 'informal'
      : /^total/i.test(c.name)
        ? 'total'
        : /^miss?-?sorts?/i.test(c.name)
          ? 'missort'
          : 'candidate';
  }

  const rows = [];
  let section = null;
  for (const r of t.body) {
    const label = decode(r[0] ?? '');
    const vals = r.slice(1).map(num);
    if (!label) continue;
    if (vals.every((v) => v === null)) {
      section = label; // 2026 only: "Ordinary votes", "Early voting centres", "Declaration votes"
      continue;
    }
    if (/^percentage/i.test(label)) continue;
    const isTotal = /total/i.test(label) || /^total$/i.test(label);
    rows.push({ label, section: isTotal ? null : section, isTotal, type: isTotal ? 'total' : rowType(label, section), values: vals });
  }
  return { columns, rows };
}

/**
 * Classifies a row label into a vote type.
 *  booth      – election-day voting centre (ordinary votes)
 *  evc        – a named early voting centre
 *  early_other– "Other early votes" or an un-itemised "Early votes" lump
 *  absent | postal | provisional | marked | other
 */
export function rowType(label, section) {
  const l = label.toLowerCase();
  if (/\bevc\b|mevc|early voting centre/.test(l)) return 'evc';
  if (/^other early votes|^early votes$/.test(l)) return 'early_other';
  if (/^absent/.test(l)) return 'absent';
  if (/^postal/.test(l)) return 'postal';
  if (/^provisional/.test(l)) return 'provisional';
  if (/^marked as voted/.test(l)) return 'marked';
  // "All Votes votes" is a 2022 declaration category (always small); treat as non-booth.
  if (/^(all votes|declaration|special|interstate|mobile|nursing|prison)/.test(l)) return 'other';
  if (section && /early/i.test(section)) return 'evc';
  if (section && /declaration/i.test(section)) return 'other';
  return 'booth';
}

/** Header facts on a district summary page. */
export function parseSummary(html) {
  const text = decode(html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, ''));
  const grab = (re) => {
    const m = text.match(re);
    return m ? Number(m[1].replace(/,/g, '')) : null;
  };
  // <h3>Elected member|Successful candidate</h3><p><b>NAME</b><br/><em>PARTY</em></p>
  const em = html.match(/(?:Elected member|Successful candidate)\s*<\/h\d>\s*<p[^>]*>\s*<b>([\s\S]*?)<\/b>(?:\s*<br\s*\/?>\s*<em>([\s\S]*?)<\/em>)?/i);
  const updated = text.match(/Last updated:\s*([A-Za-z]+, \d+ [A-Za-z]+ \d{4} [\d:]+)/)?.[1] ?? null;
  return {
    last_updated: updated,
    provisional: /Provisional results/i.test(text),
    enrolment: grab(/Total enrolled voters:\s*([\d,]+)/i) ?? grab(/Total enrolment as at close of rolls:\s*([\d,]+)/i),
    formal: grab(/Formal votes:\s*([\d,]+)/i),
    informal: grab(/Informal votes:\s*([\d,]+)/i),
    total: grab(/Total votes:\s*([\d,]+)/i),
    elected: em ? decode(em[1]) : null,
    elected_party: em && em[2] ? decode(em[2]) : null,
    text
  };
}

export { decode, num };

/** Statewide LA totals page (2026 "District results" index). */
export function parseStateIndex(html) {
  const text = decode(html.replace(/<script[\s\S]*?<\/script>/gi, ''));
  const g = (re) => { const m = text.match(re); return m ? Number(m[1].replace(/,/g, '')) : null; };
  const t = tables(html).find((x) => x.body.some((r) => /^Total$/i.test(decode(r[0] ?? ''))));
  const parties = t ? t.body.map((r) => ({ party: decode(r[0]), votes: num(r[1]) })).filter((r) => r.party && !/^Total$/i.test(r.party)) : [];
  return {
    last_updated: text.match(/Last updated:\s*([A-Za-z]+, \d+ [A-Za-z]+ \d{4} [\d:]+)/)?.[1] ?? null,
    enrolment: g(/Total voters enrolled as at close of roll\s*([\d,]+)/i),
    formal: g(/Total formal votes\s*([\d,]+)/i),
    informal: g(/Total informal votes\s*([\d,]+)/i),
    total: g(/Total votes counted\s*([\d,]+)/i),
    recheck_note: /reflect the recheck count progress/i.test(text),
    declared: g(/Declared \/ Final\s*(\d+)/i),
    parties
  };
}

/** VEC by-election timeline: [{year, date, district, kind, url}] */
export function parseByElections(html) {
  const out = [];
  const re = /<a[^>]*href="([^"]+)"[^>]*>\s*([A-Za-z' -]+?) District (by-election|supplementary election)\s*<\/a>/gi;
  for (const m of html.matchAll(re)) {
    const before = html.slice(Math.max(0, m.index - 1500), m.index);
    const date = [...before.matchAll(/<td[^>]*>\s*([^<]*\d[^<]*)<\/td>/gi)].pop()?.[1].trim() ?? null;
    const yearHdr = [...html.slice(0, m.index).matchAll(/>\s*(20\d\d)\s*</g)].pop()?.[1] ?? null;
    out.push({ district: m[2].trim(), kind: m[3].toLowerCase(), date, year: yearHdr ? +yearHdr : null, url: m[1].startsWith('http') ? m[1] : 'https://www.vec.vic.gov.au' + m[1] });
  }
  return out;
}
