// The same at a large window (SIZE=2560x1440): main, one pass, no lens.
import { cases as all } from './plan-measure.mjs';
export const cases = all.filter((c) => /r186|one pass|no lens/.test(c.name));
