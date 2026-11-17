// SPDX-License-Identifier: GPL-3.0-or-later
//
// What a camera can see, as a cone, for leaving out things it cannot (contributor, 2026-11-17: traffic was 60 % of a
// frame's CPU, every mover placed, sent to the GPU and drawn each frame wherever it was). Pure maths, no Three.js.
// Rendering only: nothing here feeds the sim.

/** A camera's view as a cone round its direction that holds the whole picture, and how far it draws. */
export interface ViewCone {
    /** unit view direction */
    dx: number;
    dy: number;
    dz: number;
    /** half the cone's opening, rad: the picture's furthest corner from the view direction */
    halfRad: number;
    /** the far plane, m */
    far: number;
}

/**
 * True when a ball of radius `keep` at (x, y, z) from the camera lies wholly outside the cone or past its far plane:
 * nothing inside it can be in the picture. A ball the camera is inside of is never out.
 */
export function outOfView(x: number, y: number, z: number, cone: ViewCone, keep: number): boolean {
    const d = Math.hypot(x, y, z);
    if (d <= keep) return false;
    if (d - keep > cone.far) return true;
    // the ball widens the cone by the angle it is seen under
    const reach = cone.halfRad + Math.asin(keep / d);
    if (reach >= Math.PI) return false;
    return (x * cone.dx + y * cone.dy + z * cone.dz) / d < Math.cos(reach);
}

/** Half the opening of the cone that holds a flat (perspective) picture: its corner's angle from the view direction. */
export function flatHalfRad(verticalFovDeg: number, aspect: number): number {
    const t = Math.tan((verticalFovDeg * Math.PI) / 360);
    return Math.atan(t * Math.hypot(1, aspect));
}
