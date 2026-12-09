// What the camera can see as a cone (render/view-cone.ts): what may be left out, and what must stay.

import { describe, expect, it } from 'vitest';
import { flatHalfRad, outOfView } from '../src/render/view-cone';
import type { ViewCone } from '../src/render/view-cone';

const deg = (d: number): number => (d * Math.PI) / 180;
/** looking along -z, a 160 deg wide cone, drawing 1600 m */
const cone: ViewCone = { dx: 0, dy: 0, dz: -1, halfRad: deg(80), far: 1600 };

describe('view cone', () => {
    it('keeps what is ahead and inside the cone, leaves out what is behind', () => {
        expect(outOfView(0, 0, -100, cone, 25)).toBe(false);
        expect(outOfView(300, 0, -100, cone, 25)).toBe(false); // 71.6 deg off the view direction
        expect(outOfView(0, 0, 100, cone, 25)).toBe(true);
        expect(outOfView(-200, 0, 100, cone, 25)).toBe(true); // 116.6 deg off
    });

    it('keeps a thing just outside the edge whose ball reaches in', () => {
        // 90 deg off the view direction, 10 deg past the edge: 100 m away a 25 m ball still reaches in (it spans 14.5 deg)
        expect(outOfView(100, 0, 0, cone, 25)).toBe(false);
        // 300 m away it does not (4.8 deg)
        expect(outOfView(300, 0, 0, cone, 25)).toBe(true);
    });

    it('never leaves out what the camera is inside of or right next to', () => {
        expect(outOfView(0, 0, 10, cone, 25)).toBe(false);
        expect(outOfView(0, -3, 24, cone, 25)).toBe(false);
    });

    it('leaves out what is past the far plane even straight ahead', () => {
        expect(outOfView(0, 0, -1620, cone, 25)).toBe(false);
        expect(outOfView(0, 0, -1630, cone, 25)).toBe(true);
    });

    it('a cone as wide as all round leaves nothing out by direction', () => {
        expect(outOfView(0, 0, 500, { ...cone, halfRad: Math.PI }, 25)).toBe(false);
        expect(outOfView(0, 0, 500, { ...cone, halfRad: deg(170) }, 25)).toBe(true);
        expect(outOfView(0, 0, 100, { ...cone, halfRad: deg(170) }, 25)).toBe(false); // the ball spans 14.5 deg
    });

    it("a flat picture's cone reaches its corner", () => {
        // 90 deg vertical, square: the corner is atan(sqrt 2) = 54.7 deg off
        expect(flatHalfRad(90, 1)).toBeCloseTo(deg(54.7356), 4);
        expect(flatHalfRad(60, 16 / 9)).toBeCloseTo(Math.atan(Math.tan(deg(30)) * Math.hypot(1, 16 / 9)), 9);
    });
});
