// Road signs for rules. One picture per kind of rule.
const disc = (rim, inner) => `<circle cx="28" cy="28" r="25" fill="#fff" stroke="${rim}" stroke-width="6"/>${inner}`;
const S = {
  noentry: `<circle cx="28" cy="28" r="27" fill="#C8102E"/><rect x="11" y="23" width="34" height="10" fill="#fff"/>`,
  oneway: `<rect x="1" y="9" width="54" height="38" rx="3" fill="#1E5CA5"/><path d="M28 14v24M18 29l10 10 10-10" fill="none" stroke="#fff" stroke-width="6"/>`,
  skip: disc('#1E5CA5', '<path d="M12 36c5-22 27-22 32 0M44 36l1-10M44 36l-9-4" fill="none" stroke="#1E5CA5" stroke-width="5"/><rect x="23" y="33" width="10" height="8" fill="#1E5CA5"/>'),
  nostop: `<circle cx="28" cy="28" r="24.5" fill="#1E5CA5" stroke="#C8102E" stroke-width="6"/><path d="M12 12l32 32M44 12L12 44" stroke="#C8102E" stroke-width="6"/>`,
  detour: `<path d="M28 2l26 26-26 26L2 28z" fill="#F6C433" stroke="#2A1230" stroke-width="3"/><path d="M21 42V30q0-6 6-6h10M31 17l7 7-7 7" fill="none" stroke="#2A1230" stroke-width="5"/>`,
  king: `<path d="M5 44V18l12 11L28 9l11 20 12-11v26z" fill="#F6C433" stroke="#2A1230" stroke-width="3"/>`,
  swing: `<path d="M28 2l26 26-26 26L2 28z" fill="#F6C433" stroke="#2A1230" stroke-width="3"/><path d="M29 43c-12-7 10-10 0-17s8-8 0-13" fill="none" stroke="#2A1230" stroke-width="5"/>`,
  colour: `<rect x="1" y="1" width="54" height="54" rx="4" fill="#17685A"/><path d="M11 44h9V33h9V22h9V11h8" fill="none" stroke="#fff" stroke-width="5"/>`,
  zone: `<rect x="1" y="1" width="54" height="54" rx="4" fill="#17685A"/><path d="M12 14h32M12 23h32" stroke="#fff" stroke-width="6"/><path d="M12 34h32M12 43h32" stroke="#fff" stroke-width="3" opacity=".5"/>`,
  sign: `<rect x="1" y="7" width="54" height="42" rx="4" fill="#17685A"/><path d="M8 34c8-18 12 10 20-6s12 2 20-10" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/>`,
};
export const sign = k => `<svg viewBox="0 0 56 56" aria-hidden="true">${S[k] || S.detour}</svg>`;
