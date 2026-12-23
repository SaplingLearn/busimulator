// What is painted where, from the map and the city's plans. Read by tools/bake_roadnet.mjs.
// Sources: docs/streets/kenmore.md 10, central.md A5, south.md, baystate.md 11, west.md 7.6, 7.11 and 7.14, markings_covers.md.

/** Mapped crossings with their markings: [lng, lat (the middle), style]. ladder: two rails and bars; lines: two
 *  plain lines; bars: bars without rails; surface: another paving, no paint; none: no paint. */
export const CROSSING_STYLES = [
  [-71.097920, 42.348779, 'lines'], [-71.097740, 42.350196, 'ladder'], [-71.097681, 42.348756, 'lines'],
  [-71.097668, 42.348840, 'lines'], [-71.097618, 42.350040, 'ladder'], [-71.097556, 42.348679, 'lines'],
  [-71.097516, 42.350099, 'ladder'], [-71.097400, 42.349023, 'lines'], [-71.097333, 42.348233, 'ladder'],
  [-71.097171, 42.349089, 'lines'], [-71.097172, 42.348623, 'lines'], [-71.096954, 42.348954, 'lines'],
  [-71.096955, 42.348757, 'lines'], [-71.096854, 42.348088, 'none'], [-71.096337, 42.348858, 'none'],
  [-71.095349, 42.349955, 'ladder'], [-71.095311, 42.350024, 'ladder'], [-71.095213, 42.349854, 'ladder'],
  [-71.095135, 42.349941, 'ladder'], [-71.095112, 42.349327, 'lines'], [-71.095095, 42.349134, 'lines'],
  [-71.095091, 42.348806, 'lines'], [-71.095013, 42.349445, 'lines'], [-71.095004, 42.349069, 'lines'],
  [-71.094966, 42.348698, 'lines'], [-71.094945, 42.348103, 'ladder'], [-71.094894, 42.349392, 'lines'],
  [-71.094887, 42.349150, 'lines'], [-71.094876, 42.348804, 'lines'], [-71.094567, 42.346990, 'ladder'],
  [-71.094539, 42.347158, 'ladder'], [-71.094323, 42.347211, 'ladder'], [-71.093208, 42.349964, 'ladder'],
  [-71.092994, 42.349908, 'ladder'], [-71.092949, 42.349178, 'lines'], [-71.092944, 42.348843, 'lines'],
  [-71.092881, 42.350043, 'ladder'], [-71.092869, 42.349824, 'ladder'], [-71.092849, 42.349260, 'ladder'],
  [-71.092842, 42.348480, 'ladder'], [-71.092724, 42.349981, 'ladder'], [-71.092517, 42.346999, 'ladder'],
  [-71.092060, 42.350248, 'none'], [-71.091814, 42.350132, 'ladder'], [-71.091678, 42.348741, 'none'],
  [-71.091644, 42.350370, 'ladder'], [-71.091644, 42.350173, 'ladder'], [-71.091615, 42.348758, 'ladder'],
  [-71.091595, 42.349287, 'lines'], [-71.091554, 42.348734, 'none'], [-71.091563, 42.348100, 'none'],
  [-71.091527, 42.350302, 'ladder'], [-71.091516, 42.349722, 'ladder'], [-71.091476, 42.348842, 'lines'],
  [-71.091456, 42.349263, 'lines'], [-71.091464, 42.349203, 'lines'], [-71.100445, 42.349174, 'ladder'],
  [-71.100441, 42.349369, 'ladder'], [-71.100549, 42.349486, 'ladder'], [-71.100625, 42.349116, 'ladder'],
  [-71.100741, 42.349203, 'ladder'], [-71.100716, 42.349401, 'ladder'], [-71.102882, 42.349389, 'ladder'],
  [-71.103468, 42.349736, 'ladder'], [-71.103529, 42.349540, 'ladder'], [-71.103554, 42.349857, 'ladder'],
  [-71.103612, 42.349866, 'ladder'], [-71.103753, 42.349771, 'ladder'], [-71.103807, 42.349577, 'ladder'],
  [-71.104917, 42.349708, 'ladder'], [-71.104893, 42.349913, 'ladder'], [-71.105064, 42.349649, 'ladder'],
  [-71.106455, 42.349892, 'surface'], [-71.106441, 42.350104, 'lines'], [-71.106611, 42.349840, 'ladder'],
  [-71.106676, 42.350134, 'lines'], [-71.106739, 42.349930, 'lines'], [-71.108762, 42.350081, 'none'],
  [-71.108837, 42.350091, 'none'], [-71.108954, 42.350484, 'bars'], [-71.109181, 42.350223, 'ladder'],
  [-71.109396, 42.350140, 'ladder'], [-71.109365, 42.350437, 'ladder'], [-71.109663, 42.350612, 'ladder'],
  [-71.109713, 42.350690, 'none'], [-71.110796, 42.350440, 'ladder'], [-71.110761, 42.350619, 'ladder'],
  [-71.110881, 42.350799, 'ladder'], [-71.111018, 42.350333, 'ladder'], [-71.111191, 42.350490, 'ladder'],
  [-71.111156, 42.350674, 'ladder'], [-71.111215, 42.350400, 'ladder'], [-71.111149, 42.350717, 'ladder'],
  [-71.113461, 42.350643, 'none'], [-71.113795, 42.350685, 'ladder'], [-71.113800, 42.350987, 'ladder'],
  [-71.113785, 42.351061, 'bars'], [-71.113860, 42.350790, 'ladder'], [-71.114927, 42.350820, 'none'],
  [-71.114919, 42.350855, 'none'], [-71.115657, 42.350932, 'bars'], [-71.115651, 42.351010, 'ladder'],
  [-71.115615, 42.351206, 'ladder'], [-71.115599, 42.351290, 'bars'], [-71.115826, 42.350927, 'ladder'],
  [-71.115742, 42.351336, 'ladder'], [-71.115952, 42.350967, 'bars'], [-71.115893, 42.351236, 'ladder'],
  [-71.115936, 42.351043, 'ladder'], [-71.115875, 42.351323, 'bars'], [-71.116052, 42.351338, 'bars'],
  [-71.117263, 42.351107, 'none'], [-71.118143, 42.351226, 'bars'], [-71.118151, 42.351311, 'ladder'],
  [-71.118143, 42.351486, 'ladder'], [-71.118128, 42.351558, 'bars'], [-71.118307, 42.351223, 'ladder'],
  [-71.118517, 42.351650, 'ladder'], [-71.118710, 42.351295, 'bars'], [-71.118699, 42.351349, 'ladder'],
  [-71.118685, 42.351629, 'bars'], [-71.118874, 42.351295, 'none'], [-71.119213, 42.351343, 'none'],
  [-71.119792, 42.351413, 'none'], [-71.119929, 42.351818, 'none'], [-71.120295, 42.351473, 'ladder'],
  [-71.120634, 42.351515, 'none'], [-71.121096, 42.351950, 'bars'], [-71.121116, 42.351866, 'ladder'],
  [-71.121176, 42.351620, 'ladder'], [-71.121235, 42.351994, 'ladder'], [-71.121325, 42.351599, 'ladder'],
  [-71.121427, 42.351705, 'ladder'], [-71.121393, 42.351895, 'ladder'], [-71.121454, 42.351664, 'ladder'],
  [-71.121397, 42.351982, 'bars'], [-71.122401, 42.351727, 'ladder'], [-71.122798, 42.352105, 'none'],
  [-71.122787, 42.352164, 'none'], [-71.123180, 42.352204, 'ladder'], [-71.123443, 42.351863, 'ladder'],
  [-71.124511, 42.351904, 'ladder'], [-71.124523, 42.351909, 'ladder'], [-71.125115, 42.352233, 'ladder'],
  [-71.124733, 42.351959, 'ladder'], [-71.124745, 42.351962, 'ladder'], [-71.124845, 42.351985, 'ladder'],
  [-71.125122, 42.352122, 'ladder'], [-71.125078, 42.352034, 'ladder'], [-71.125215, 42.352047, 'ladder'],
  // the streets south of the avenue (south.md)
  [-71.10086, 42.34837, 'none'], [-71.10078, 42.34873, 'none'], [-71.10074, 42.34858, 'ladder'], [-71.10664, 42.34943, 'none'],
  [-71.10687, 42.34869, 'lines'], [-71.10691, 42.34846, 'lines'], [-71.10705, 42.34754, 'none'], [-71.10697, 42.34668, 'none'],
  [-71.10686, 42.34635, 'ladder'], [-71.10634, 42.34528, 'ladder'], [-71.10629, 42.34518, 'lines'], [-71.10940, 42.35014, 'ladder'],
  [-71.10906, 42.34904, 'lines'], [-71.10911, 42.34902, 'lines'], [-71.10919, 42.34819, 'ladder'], [-71.10936, 42.34739, 'ladder'],
  [-71.10938, 42.34726, 'none'], [-71.10946, 42.34637, 'none'], [-71.10927, 42.34601, 'none'], [-71.10943, 42.34600, 'none'],
  [-71.10922, 42.34569, 'lines'], [-71.10901, 42.34531, 'lines'], [-71.10868, 42.34465, 'lines'], [-71.10876, 42.34456, 'lines'],
  [-71.10858, 42.34460, 'lines'], [-71.10862, 42.34453, 'lines'], [-71.11103, 42.34992, 'none'], [-71.10934, 42.34894, 'none'],
  [-71.10917, 42.34895, 'lines'], [-71.10805, 42.34868, 'none'], [-71.10698, 42.34861, 'lines'], [-71.10679, 42.34857, 'lines'],
  [-71.10487, 42.34815, 'none'], [-71.10280, 42.34778, 'none'], [-71.10200, 42.34764, 'ladder'], [-71.11031, 42.34823, 'none'],
  [-71.10930, 42.34811, 'none'], [-71.10908, 42.34808, 'none'], [-71.10711, 42.34786, 'none'], [-71.11170, 42.34757, 'none'],
  [-71.11163, 42.34762, 'none'], [-71.11165, 42.34753, 'none'], [-71.11159, 42.34756, 'none'], [-71.11053, 42.34750, 'none'],
  [-71.11015, 42.34734, 'none'], [-71.10948, 42.34733, 'none'], [-71.10926, 42.34730, 'none'], [-71.10727, 42.34707, 'none'],
  [-71.10567, 42.34750, 'ladder'], [-71.10539, 42.34758, 'ladder'], [-71.10398, 42.34797, 'none'], [-71.10372, 42.34793, 'none'],
  [-71.10364, 42.34760, 'none'], [-71.10338, 42.34724, 'ladder'], [-71.10580, 42.34788, 'none'], [-71.10566, 42.34792, 'none'],
  [-71.10561, 42.34766, 'ladder'], [-71.10551, 42.34747, 'ladder'], [-71.10551, 42.34711, 'none'], [-71.10520, 42.34717, 'none'],
  [-71.10512, 42.34682, 'ladder'], [-71.10524, 42.34678, 'ladder'], [-71.10530, 42.34664, 'ladder'], [-71.10523, 42.34651, 'ladder'],
  [-71.10508, 42.34645, 'ladder'], [-71.10495, 42.34648, 'ladder'], [-71.10475, 42.34629, 'none'], [-71.10444, 42.34546, 'ladder'],
  [-71.10456, 42.34543, 'ladder'], [-71.10172, 42.34754, 'ladder'], [-71.10176, 42.34760, 'ladder'], [-71.10174, 42.34744, 'ladder'],
  [-71.10201, 42.34749, 'ladder'], [-71.10343, 42.34707, 'ladder'], [-71.10346, 42.34713, 'ladder'], [-71.10495, 42.34674, 'ladder'],
  [-71.10490, 42.34663, 'ladder'], [-71.10750, 42.34606, 'lines'], [-71.10891, 42.34543, 'lines'], [-71.10904, 42.34564, 'lines'],
  [-71.10929, 42.34558, 'lines'], [-71.11083, 42.34515, 'lines'], [-71.11096, 42.34502, 'lines'], [-71.11086, 42.34481, 'lines'],
  [-71.11102, 42.34482, 'lines'], [-71.10561, 42.34547, 'none'], [-71.10478, 42.34565, 'ladder'], [-71.10518, 42.34559, 'none'],
  [-71.10520, 42.34548, 'none'], [-71.10404, 42.34680, 'ladder'], [-71.10396, 42.34651, 'none'], [-71.10383, 42.34650, 'none'],
  [-71.10327, 42.34702, 'ladder'], [-71.10296, 42.34624, 'none'], [-71.10270, 42.34610, 'ladder'], [-71.10201, 42.34568, 'lines'],
  [-71.10250, 42.34722, 'ladder'],
];

/** Green paint on the avenue's bike lanes and tracks: [side, s0, s1], s the chainage of src/transit-data.js.
 *  The first is dark sea green (central.md: the lane's start past Blandford St), the others bright green. */
export const GREEN = [
  ['S', 197, 215],
  ['S', 1128, 1150], ['N', 1241, 1261], ['S', 1243, 1253], ['S', 1275, 1286], ['S', 1370, 1380], ['S', 1443, 1454],
  ['N', 1444, 1454], ['S', 1491, 1496], ['S', 1516, 1524], ['S', 1563, 1577], ['S', 1650, 1662], ['N', 1672, 1687],
  ['S', 1697, 1707], ['N', 1706, 1712], ['S', 1726, 1737], ['S', 1771, 1783], ['N', 1794, 1814], ['S', 1800, 1810],
  ['S', 1816, 1824], ['S', 1843, 1853], ['S', 1898, 1914], ['N', 1900, 1913], ['S', 1990, 2004], ['N', 2028, 2078],
  ['S', 2074, 2090], ['N', 2134, 2140],
];
/** Green on the painted bike lanes of other streets: 1 for 12.2 m at each side of a junction (city sheet A710),
 *  2 all along (south.md, baystate.md 1; how far it goes on Mountfort is an ESTIMATE). */
export const STREET_GREEN = { 'Beacon Street': 1, 'Mountfort Street': 1, 'Bay State Road': 1, 'Carlton Street': 2 };
/** Junctions the bike lanes cross as green blocks between dotted white edges, with a box for riders who turn left
 *  in two steps (markings_covers.md 1c, south.md): [lng, lat], within 45 m. */
export const GREEN_CROSSINGS = [[-71.1052, 42.3466]];
/** The same boxes on the avenue (west.md 7.6): [side, s, m from the tracks]. */
export const TURN_BOXES = [['S', 1445, 14.9], ['N', 1683.5, 15.4]];
/** Yellow bars between the left edge line and the reservation (west.md 2.3, 2.4): [side, s0, s1]. */
export const RESERVATION_HATCH = [['N', 1462, 1530], ['N', 1770, 1840]];
/** Streets with painted places for parked cars (baystate.md 1, 5; markings_covers.md 1a). */
export const STALL_STREETS = ['Bay State Road', 'Silber Way', 'Deerfield Street', 'Granby Street', 'Raleigh Street', 'Beacon Street'];
/** A corner nobody parks at, hatched white (baystate.md 3, Raleigh): [lng, lat] of its middle. */
export const CORNER_HATCH = [[-71.095064, 42.349892]];
/** The bicycle box before the brick crossing: [side, s of the crossing]. */
export const BIKE_BOX = ['N', 671];

/** Accessible parking bays (plans, s; three seen in photos): [side, s]. */
export const ACCESSIBLE_BAYS = [['N', 1414], ['N', 1778], ['N', 2011], ['S', 1185], ['S', 1426], ['S', 1594], ['S', 1962]];

/** Shared lane marks (map: these streets, their whole length where there is no bike lane). */
export const SHARED_LANE_STREETS = ['Bay State Road', 'Babcock Street', 'Beacon Street', 'Naples Road', 'Saint Paul Street', 'Ipswich Street', 'Carlton Street'];
/** Small two-way streets that have a double yellow centre line (plans and photos). */
export const CENTRE_LINE_STREETS = ['Amory Street', 'Saint Paul Street', 'Buick Street', 'Pleasant Street', 'Harry Agganis Way', 'Babcock Street', 'Raleigh Street', 'Hinsdale Mall'];
/** Nobody parks here (south.md 1, service.md). */
export const NO_PARKING_STREETS = ['Hinsdale Mall', 'Cummington Mall'];
/** A yellow hatched strip along one kerb (south.md: Cummington, the whole south kerb: ESTIMATE). */
export const KERB_HATCH = [{ name: 'Cummington Mall', side: 'S', width: 2 }];

// Junctions, world metres [x, z] (city signal list, plates and photos; baystate.md 11, south.md 12, poles_signs.md 3).
/** No signal here, whatever the street classes suggest. */
export const NO_SIGNAL = [[586, -36], [-1309, -217], [-1291, -232], [-1321, -237]];
/** A signal the street classes do not suggest. */
export const SIGNALS = [[460, 272], [-280, 553], [-97, 595], [1513, -7], [1000, 529], [795, 604], [536, 568]];
/** Every arm stops. */
export const ALL_WAY_STOPS = [[586, -36], [817, -12]];
