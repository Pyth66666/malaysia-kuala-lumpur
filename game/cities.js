// The cities the site can show. Pick one with ?city=banting; Kuala Lumpur is the default. Everything that differs between
// cities lives here and in landmarks/<id>.js. `hidden` cities are left out of the picker (their address still works). Positions are metres from that city's origin, x east, z south.
// No DOM and no three.js in here: the route test also runs in Node.
const spot = (name, x, z, tx, tz, y = 1.7) => ({ name, x, y, z, tx, tz, walk: y < 10 });

export const CITIES = {
  kl: {
    id: 'kl', name: 'Kuala Lumpur', streets: true, group: 'KualaLumpur', file: 'kuala_lumpur_center', bytes: 4.08e6, packed: 1460578, note: 'KLCC, KL Tower, Merdeka 118, ISTAC, Istana Negara',
    start: { x: -160, z: 210 }, buses: [0xd7263d, 0x2e86de, 0xf0c419, 0xd7263d],                 // RapidKL red/blue/yellow
    spots: [
      { ...spot('KLCC Park', 200, 120, 10, -13), up: .34 }, { ...spot('Petronas Towers', -122, -121, 10, -13), up: .5 }, spot('Sky (view city)', -620, 760, 10, -13, 420),
      { ...spot('KL Tower', -883, 720, -883, 546), up: .42 }, { ...spot('Merdeka 118', -1269, 1967, -1219, 1780), up: .42 }, spot('Sultan Abdul Samad', -1995, 1005, -1926, 1011),
      spot('Dataran Merdeka', -2005, 935, -2031, 1113), spot('KL Sentral', -2833, 2492, -2829.7, 2517), spot('Bukit Bintang', -251, 1207, -344, 1182),
      spot('Chinatown (Petaling St)', -1470, 1610, -1448, 1571), spot('Masjid Jamek', -1735, 1035, -1780, 989), { ...spot('Exchange 106 (TRX)', 700, 1900, 775, 1775), up: .3 },
      spot('KL Tower Sky Deck', -883 + 11.4, 546.5, -1219, 1780, 301.7), spot('Highway overpass', 300, 900, 10, -13),
      spot('ISTAC', -4170, -780, -4185, -850), spot('Masjid Negara', -2275, 1885, -2270, 1800), spot('Masjid Wilayah', -4440, -1475, -4575, -1583), spot('Islamic Arts Museum', -2350, 1800, -2440, 1800),
      spot('KL Railway Station', -2145, 2070, -2070, 2045), spot('KTM headquarters', -2150, 2065, -2115, 1950, 24), spot('Dayabumi', -2080, 1500, -1961, 1419, 30), spot('Tugu Negara', -3101, 1038, -3103, 987),
      spot('Muzium Negara', -2703, 2275, -2703, 2221), spot('Central Market', -1790, 1425, -1806, 1360), spot('Sri Mahamariamman Temple', -1676, 1604, -1698, 1591), spot('Parliament', -3530, 1010, -3595, 900, 25),
      spot('Istana Budaya', -1000, -1720, -870, -1830, 28), spot('Menara Maybank', -1300, 1235, -1366, 1158), spot('Planetarium Negara', -2430, 2075, -2462, 2028), spot('Thean Hou Temple', -2662, 3910, -2668, 3985), spot('Istana Negara gate', -4870, -195, -4925, -225), spot('Istana Negara', -5130, -290, -5339, -407, 45),
    ],
    blips: [
      { name: 'KLCC', x: 10, z: -13, c: '#ffd25e' }, { name: 'M118', x: -1219, z: 1780, c: '#e0a0ff' }, { name: 'KLTw', x: -883, z: 546, c: '#7fe0ff' },
      { name: 'X106', x: 775, z: 1775, c: '#9fd0ff' }, { name: 'Jamek', x: -1780, z: 989, c: '#ffd27f' }, { name: 'SAS', x: -1926, z: 1011, c: '#7fe08f' },
      { name: 'ISTAC', x: -4185, z: -850, c: '#e8a07a' }, { name: 'Negara', x: -2265, z: 1750, c: '#7fc4ff' }, { name: 'Wilayah', x: -4575, z: -1583, c: '#7fc4ff' }, { name: 'Istana', x: -5339, z: -407, c: '#ffd25e' },
      { name: 'Parlimen', x: -3600, z: 890, c: '#e6e6e0' }, { name: 'Tugu', x: -3103, z: 987, c: '#d0a060' }, { name: 'Muzium', x: -2703, z: 2221, c: '#d0a060' }, { name: 'Station', x: -2080, z: 2030, c: '#e6e6e0' }, { name: 'Budaya', x: -854, z: -1840, c: '#7fe0ff' }, { name: 'Thean Hou', x: -2670, z: 3980, c: '#ff8f6b' },
    ],
    labels: [
      { n: 'Petronas Towers', x: 0, z: 0 }, { n: 'Merdeka 118', x: -1225, z: 1800 }, { n: 'Masjid Jamek', x: -1780, z: 1000 },
      { n: 'Dataran Merdeka', x: -1850, z: 1250 }, { n: 'Bukit Bintang', x: -78, z: 1200 }, { n: 'KL Sentral', x: -2830, z: 2517 }, { n: 'Jalan Alor', x: -330, z: 1334 },
      { n: 'ISTAC', x: -4185, z: -850 }, { n: 'Menara Maybank', x: -1366, z: 1158 }, { n: 'Planetarium Negara', x: -2462, z: 2028 }, { n: 'Berjaya Times Square', x: -147, z: 1700 }, { n: 'Masjid Negara', x: -2265, z: 1750 }, { n: 'Masjid Wilayah', x: -4575, z: -1583 }, { n: 'Istana Negara', x: -5339, z: -407 }, { n: 'Parlimen', x: -3600, z: 890 }, { n: 'Tugu Negara', x: -3103, z: 987 },
      { n: 'Muzium Negara', x: -2703, z: 2221 }, { n: 'KL Railway Station', x: -2080, z: 2030 }, { n: 'Istana Budaya', x: -854, z: -1840 }, { n: 'Thean Hou Temple', x: -2670, z: 3980 },
    ],
    // where pedestrians gather: radius, weight, and how much busier at night
    crowds: [{ x: -78, z: 1214, r: 260, w: 3.0 }, { x: -330, z: 1334, r: 220, w: 3.5, night: 1.8 }, { x: -2830, z: 2517, r: 260, w: 2.4 }, { x: -1735, z: 1035, r: 220, w: 2.2 }, { x: -1700, z: 1500, r: 260, w: 2.5 }, { x: -120, z: 120, r: 260, w: 2.0 }],
    // entrances with their own canopy (game/sites.js)
    fronts: { taxi: { x: -2829.7, z: 2517.0, osmId: 'n902314937' }, hospital: { x: -854.9, z: 1286.5, osmId: 'w24581947' } },
  },
  banting: {
    id: 'banting', name: 'Banting', hidden: true, group: 'Banting', file: 'banting', bytes: 1.74e6, packed: 470203, note: 'Old town, Istana Bandar, Bukit Jugra',
    flat: true, water: 0x7d6a49, start: { x: 208, z: 3, yaw: 1.4 }, buses: [0xc8202b, 0xc8202b, 0xb81d28, 0xf2f0ea],        // the red buses of the bus station
    spots: [
      spot('Town centre', 208, 3, 60, 44), { ...spot('Klinik Zahara & Rosly', -17, 291, -30, 293), group: 'Health', words: 'klinik clinic doktor doctor' }, { ...spot('Balai Polis Banting (IPD Kuala Langat)', -826, 954, -893, 930), group: 'Police & fire', words: 'police station balai polis ipd' }, { ...spot('Econsave Banting', 452, 241, 480, 234), group: 'Shops', words: 'supermarket pasaraya' }, spot('Jambatan Banting', 960, -92, 1160, -168), spot('Sky (view town)', 620, 900, -60, 60, 330),
      spot('Masjid At-Taqwa', -1072, 292, -1107, 354), spot('Bazar Banting', 150, 200, 117, 232), spot('Uptown Banting tents', 172, 196, 138, 166),
      spot('Hentian Banting', 58, 238, 44, 276), spot('Dataran Banting', -838, 1192, -754, 1168), { ...spot('Hospital Banting', -866, 1140, -910, 1128), group: 'Health', words: 'hospital kecemasan emergency' },
      spot('Stadium Jugra', 2005, -663, 1955, -650), spot('Banting Waterfront', 826, 62, 900, -30), spot('River (view bridge)', 1120, 60, 1160, -190, 38),
      { ...spot('Istana Bandar, Jugra', -6826, -5193, -6805, -5150), group: 'Jugra', words: 'istana palace bandar sultan jugra' },
      { ...spot('Bukit Jugra: Puncak Tinjau & Rumah Api', -9376, -2404, -9374, -2450), group: 'Jugra', words: 'lighthouse rumah api viewpoint bukit jugra hill paragliding' },
      { ...spot('Bukit Jugra: Denai (hiking trail)', -8716, -2799, -8703, -2818), group: 'Jugra', words: 'hiking hike trail mendaki denai bukit jugra hill' },
      { ...spot('Bukit Jugra: Puncak (summit)', -8560, -3143, -8567, -3159), group: 'Jugra', words: 'summit puncak hiking hike mendaki bukit jugra hill' },
      { ...spot('Bukit Jugra: trail through the forest', -8255, -2999, -8280, -2990), group: 'Jugra', words: 'hiking hike trail mendaki hutan bukit jugra hill' },
      { ...spot('Masjid Diraja Sultan Alaeddin', -6871, -5484, -6901, -5493), group: 'Jugra', words: 'mosque masjid diraja royal jugra' },
      { ...spot('SMK Banting', 3006, -934, 3014, -918), group: 'Schools', words: 'sekolah school menengah' },
      { ...spot('SK Sri Langat', -808, 409, -840, 402), group: 'Schools', words: 'sekolah school kebangsaan rendah' },
      { ...spot('Rumah Keluarga Sidek & Monumen Badminton', -1119.5, 1671.5, -1125, 1666), group: 'Badminton', words: 'rumah misbun misbon razif jailani sidek badminton house monument' },
    ],
    blips: [
      { name: 'Bridge', x: 1160, z: -190, c: '#7fe0ff' }, { name: 'At-Taqwa', x: -1107, z: 354, c: '#ffd27f' }, { name: 'Bazar', x: 117, z: 232, c: '#ffd25e' },
      { name: 'Klinik', x: -30, z: 293, c: '#ffffff' }, { name: 'Polis', x: -893, z: 930, c: '#6f9bff' }, { name: 'Hospital', x: -925, z: 1140, c: '#ff8f8f' }, { name: 'Econsave', x: 538, z: 220, c: '#ff6b5e' }, { name: 'Dataran', x: -780, z: 1165, c: '#7fe08f' }, { name: 'Stadium', x: 2005, z: -663, c: '#e0a0ff' },
      { name: 'Istana Bandar', x: -6799, z: -5124, c: '#ffe08a' }, { name: 'Bukit Jugra', x: -8567, z: -3159, c: '#7fe08f' }, { name: 'Rumah Api', x: -9370, z: -2451, c: '#ffffff' }, { name: 'SMK Banting', x: 3015, z: -800, c: '#ffb04f' }, { name: 'SK Sri Langat', x: -862, z: 415, c: '#ffb04f' }, { name: 'Sidek', x: -1125, z: 1666, c: '#7fffd0' },
    ],
    labels: [
      { n: 'Jambatan Banting', x: 1160, z: -190 }, { n: 'Masjid At-Taqwa', x: -1107, z: 354 }, { n: 'Bazar Banting', x: 117, z: 232 }, { n: 'Hentian Banting', x: 44, z: 276 },
      { n: 'Dataran Banting', x: -780, z: 1165 }, { n: 'Hospital Banting', x: -925, z: 1140, y: 17 }, { n: 'Klinik Zahara & Rosly', x: -30, z: 293, y: 10, me: true }, { n: 'Balai Polis Banting', x: -893, z: 930, y: 24 }, { n: 'Econsave', x: 538, z: 220 }, { n: 'The Store', x: 115, z: -85, y: 26 }, { n: 'Balai Bomba', x: 417, z: -236 }, { n: 'Majlis Perbandaran (MPKL)', x: -667, z: 1192 }, { n: 'Stadium Jugra', x: 2005, z: -663 }, { n: 'Banting Waterfront', x: 870, z: 0 },
      { n: 'Istana Bandar', x: -6799, z: -5124, y: 20 }, { n: 'Masjid Diraja Sultan Alaeddin', x: -6901, z: -5493, y: 28 }, { n: 'Rumah Api Jugra', x: -9370, z: -2451, y: 32 }, { n: 'Bukit Jugra (224 m)', x: -8567, z: -3159, y: 26 }, { n: 'SMK Banting', x: 3040, z: -800, y: 20 }, { n: 'SK Sri Langat', x: -855, z: 420, y: 14 }, { n: 'Rumah Sidek', x: -1184, z: 1642, y: 10 }, { n: 'Monumen Badminton', x: -1125, z: 1666, y: 7 },
    ],
    crowds: [{ x: 60, z: 60, r: 280, w: 2.4 }, { x: 130, z: 190, r: 160, w: 3.0, night: 1.6 }, { x: 44, z: 262, r: 120, w: 2.6 }, { x: -1100, z: 330, r: 130, w: 1.8 }, { x: -785, z: 1165, r: 130, w: 2.0, night: 1.4 }],
    // outline: the wall the canopy goes on, here the front of the hospital's main block
    fronts: { taxi: { x: 80, z: 258 }, hospital: { x: -886, z: 1114, outline: [[-896.1, 1123.5], [-907.5, 1119.1], [-901.3, 1103.3], [-917.6, 1097]] } },
  },
  penang: {
    id: 'penang', name: 'Penang Bridge', hidden: true, group: 'Penang', file: 'penang_bridge', bytes: 7.2e5, packed: 176538, note: 'Jambatan Pulau Pinang, Gelugor, Perai',
    flat: true, water: 0x4f6b66, shore: 0x8d8576, start: { x: -140, z: -27, yaw: -1.35, deck: true }, buses: [0x1f4fa3, 0x1f4fa3, 0xf2f0ea, 0xd7263d],      // Rapid Penang blue
    spots: [
      { ...spot('On the bridge (main span)', -140, -27, 113, 13), deck: true }, spot('Bridge from the sea, north', 330, -300, 0, 0, 22), spot('Bridge from the sea, south', -420, 330, 0, 0, 14), spot('Under the main span', -60, 62, 40, -40, 10),
      spot('Tower top', -190, -95, 60, 10, 112), { ...spot('On the bridge (viaduct)', -1700, -262, 0, 0), deck: true }, spot('Sky (whole bridge)', -900, 620, 150, 0, 260), spot('Sky (from Perai)', 5300, 500, 3000, 350, 170), spot('Sky (from Gelugor)', -3900, -900, -1500, -260, 190),
    ],
    blips: [{ name: 'Main span', x: 0, z: 0, c: '#ffd25e' }],
    labels: [{ n: 'Jambatan Pulau Pinang', x: 0, z: 0, y: 112 }],
    crowds: [], fronts: {},
  },
};

const wanted = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('city');
export const CITY = Object.hasOwn(CITIES, wanted ?? '') ? CITIES[wanted] : CITIES.kl;
// address of the same page showing another city, keeping switches such as ?lite=1
export function cityUrl(id, href = location.href){ const u = new URL(href); id === 'kl' ? u.searchParams.delete('city') : u.searchParams.set('city', id); return u.href; }
