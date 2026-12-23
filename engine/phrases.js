// Reads the phrase notation used in the rule books.
// "-" holds the previous note, "," takes a breath, (x)y touches x before y, >y slides into y, y~ lets it swing.
import { parseNote } from './notes.js';

export function parsePhrase(src) {
  const m = /^(\w+):\s*(.*)$/.exec(src), role = m ? m[1] : 'sig', body = m ? m[2] : src;
  const notes = [];
  for (const tok of body.split(/\s+/).filter(Boolean)) {
    const last = notes[notes.length - 1];
    if (tok === '-') { last.hold += 1; continue; }
    if (tok === ',') { last.breath = true; continue; }
    const t = /^(?:\(([^)]+)\))?(>)?(\.*[SrRgGmMPdDnN]'*)(~)?$/.exec(tok);
    if (!t) throw new Error('bad phrase token: ' + tok + ' in ' + src);
    notes.push({ p: parseNote(t[3]), kan: t[1] ? parseNote(t[1]) : null, slide: !!t[2], swing: !!t[4], hold: 0, breath: false });
  }
  return { role, notes };
}
