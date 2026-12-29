// Dropdown options for adding a course. To add a university, add a line here.
export const OTHER = 'Other';
export const SCHOOLS = [
  { group: 'Swiss federal institutes', items: ['ETH Zürich', 'EPFL'] },
  { group: 'Swiss universities', items: ['Universität Zürich', 'Universität Basel', 'Universität Bern', 'Université de Fribourg', 'Université de Genève', 'Université de Lausanne', 'Universität Luzern', 'Université de Neuchâtel', 'Universität St. Gallen', 'USI Università della Svizzera italiana'] },
  { group: 'Universities of applied sciences', items: ['ZHAW', 'ZHdK', 'FHNW', 'BFH', 'HSLU', 'OST', 'HES-SO', 'SUPSI', 'FHGR'] },
];
// Semesters follow today's date: August to January is autumn, February to July is spring
// Sorts semesters and merges different spellings: "Autumn 2026", "2026fall", "HS26" are the same one
export function termOf(s) {
  const t = String(s).toLowerCase(), y = t.match(/20\d\d/)?.[0] || t.match(/(?:hs|fs|ws|ss)\s*(\d\d)(?!\d)/)?.[1], fall = /autumn|fall|herbst|winter|hs|ws|\u79cb/.test(t), spring = /spring|fr\u00fchling|summer|sommer|fs|ss|\u6625/.test(t);
  if (!y || fall === spring) return { name: String(s).trim(), order: 1e6 }; const year = +y < 100 ? 2000 + +y : +y; return { name: `${fall ? 'Autumn' : 'Spring'} ${year}`, order: year * 2 + (fall ? 1 : 0) };
}
export function terms(d = new Date()) {
  const m = d.getMonth() + 1; let y = m === 1 ? d.getFullYear() - 1 : d.getFullYear(), fall = m >= 8 || m === 1; const out = [];
  for (let i = 0; i < 4; i++) { out.push(fall ? `Autumn ${y}` : `Spring ${y}`); if (fall) y++; fall = !fall; }
  return out;
}
