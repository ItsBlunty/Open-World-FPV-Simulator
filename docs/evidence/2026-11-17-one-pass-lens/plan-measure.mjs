// The lens's cost per frame, flying the scripted ?demo: builds r186 (main), and r187 with a pass per face and with one pass.
import { measure } from './probes.mjs';
const run = async (api) => api.evalIn(measure(10));
const B = process.env.BUILD ?? 'onepass';
export const cases = [
    { name: 'r186, a pass per face (main)', url: '/r186/?demo', run },
    { name: 'r187, a pass per face', url: `/${B}/?demo&facepasses`, run },
    { name: 'r187, one pass', url: `/${B}/?demo`, run },
    { name: 'r187, fast lens (one wide face)', url: `/${B}/?demo`, settings: { lensDrawing: 'fast' }, run },
    { name: 'r187, no lens', url: `/${B}/?demo`, settings: { lens: 'none' }, run }
];
