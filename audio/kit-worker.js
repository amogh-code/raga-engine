import { drone, chik, tabla } from './kit.js';
onmessage = e => { const { fs, sa, first, all, id } = e.data, k = { ...drone(fs, sa, first), ...(all ? { ...chik(fs, sa), ...tabla(fs, sa) } : {}) }; postMessage({ id, k }); };
