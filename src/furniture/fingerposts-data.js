// Written by tools/make_signposts.mjs: where the signposts stand (src/furniture/fingerposts.js). An arm, from the lowest up: the name on it,
// minutes on foot (80 m a minute), its turn about y (+x brought to where one sets out), and what it leads to.
export const POSTS = [
  { id: 'chapel', x: 66.05, z: -24.93, arms: [["KENMORE", 12, -0.13, 'stop/kenmore'], ["STACK OF BOOKS", 5, -0.13, 'way/277434241'], ["LAW TOWER", 2, 1.64, 'way/485223499'], ["LIBRARY", 2, 2.94, 'way/130209089']] },
  { id: 'bu-central', x: 58.06, z: 16.46, arms: [["STUDENT UNION", 4, 1.37, 'way/130209090'], ["THREE TOWERS", 3, -0.12, 'relation/20512578'], ["ROBOT WORKSHOP", 1, 2.99, 'way/29513001'], ["CHAPEL", 1, 1.37, 'way/1007090937']] },
  { id: 'bu-east', x: 310.87, z: 12.26, arms: [["CHAPEL", 3, 3.01, 'way/1007090937'], ["STACK OF BOOKS", 2, -0.22, 'way/277434241'], ["BIG HOUSE", 2, 1.34, 'way/29887049'], ["THREE TOWERS", 1, -1.82, 'relation/20512578']] },
  { id: 'blandford', x: 583.75, z: 60.83, arms: [["KENMORE", 6, -0.1, 'stop/kenmore'], ["OLD MOTOR HOTEL", 3, -0.1, 'way/316156067'], ["STACK OF BOOKS", 2, 2.9, 'way/277434241'], ["HALL WITH THE DOME", 1, -1.75, 'way/337210330']] },
  { id: 'amory', x: -595.46, z: -91.98, arms: [["CHAPEL", 10, -0.22, 'way/1007090937'], ["BIG HALL", 4, -3.12, 'way/102384832'], ["FIRST DORMITORIES", 4, -3.12, 'way/29927783'], ["ARTS BUILDING", 2, -0.22, 'way/29680728']] },
  { id: 'babcock', x: -1041, z: -160.5, arms: [["PACKARD'S CORNER", 6, 2.86, 'stop/packards'], ["RUNNING TRACK", 5, 2.86, 'place/track'], ["TWO TALL DORMITORIES", 4, -0.1, 'way/155291470'], ["BIG HALL", 3, -0.1, 'way/102384832']] },
  { id: 'packards', x: -1440.62, z: -251.08, arms: [["ARTS BUILDING", 13, 0.15, 'way/29680728'], ["BIG HALL", 7, 0.15, 'way/102384832'], ["RUNNING TRACK", 7, 0.15, 'place/track']] },
  { id: 'kenmore', x: 1017, z: 118, arms: [["CHAPEL", 13, -2.95, 'way/1007090937'], ["HALL WITH THE DOME", 6, -2.95, 'way/337210330'], ["OLD MOTOR HOTEL", 4, -2.95, 'way/316156067']] },
];
