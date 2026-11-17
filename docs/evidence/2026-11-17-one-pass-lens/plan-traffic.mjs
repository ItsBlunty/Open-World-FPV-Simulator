// Traffic the camera cannot see left out: the cost of a frame with the cut and without it (?alltraffic), one build.
import { measure } from './probes.mjs';
const run = async (api) => api.evalIn(measure(10));
const B = process.env.BUILD ?? 'cull';
export const cases = [
    { name: 'all traffic drawn (?alltraffic)', url: `/${B}/?demo&alltraffic`, run },
    { name: 'traffic out of view left out', url: `/${B}/?demo`, run },
    { name: 'no traffic at all', url: `/${B}/?demo`, settings: { cars: false, people: false, train: false, air: false }, run }
];
