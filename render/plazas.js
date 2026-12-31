// Where the toll plazas stand (OpenStreetMap barrier=toll_booth): name, highway, x, z. Drawn by game/tolls.js, which also replaces the mapped plain roofs.
export const PLAZAS = [['LOKE YEW', 'BESRAYA', 1458, 4114], ['LOKE YEW', 'BESRAYA', 1436, 4071], ["DATO' KERAMAT", 'AKLEH', 1091, -866], ["DATO' KERAMAT", 'AKLEH', 1075, -823], ['PANTAI', 'NPE', -5597, 2934], ['PANTAI', 'NPE', -5540, 3172], ['CHAN SOW LIN', 'SPE', 592, 3245], ['CHAN SOW LIN', 'SPE', 584, 3241]];
export const atPlaza = (x, z, r = 32) => PLAZAS.some(p => Math.hypot(p[2] - x, p[3] - z) < r);
