// The seal before the chapel (src/marsh-plaza.js). Students say that who steps on it does not graduate in time: they walk round it.
import { SEAL } from '../marsh-plaza.js';

export default {
  id: 'seal', title: 'The seal on Marsh Plaza', at: { x: SEAL.x, z: SEAL.z, r: SEAL.r }, keep: [], open: () => true,
  remark: { r: SEAL.r - 0.05, away: 40, who: 'Somebody passing by', lines: [
    'You stepped on the seal! They say you will not graduate in time now.',
    'Again? Well. A fifth year has its charms.',
    'Quick, into the chapel. Some say that undoes it.',
  ] },
};
