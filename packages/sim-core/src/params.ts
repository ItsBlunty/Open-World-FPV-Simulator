// Compile a preset JSON (every field has value + source) into the flat numbers the model uses.

import type { RatesConfig, RatesType, ThrottleCurve } from './rates';
import { invertThrottle } from './rates';
import type { LevelParams } from './contracts';
import { compileWind } from './wind';
import { WAKE_LOSS_MAX } from './wake';
import type { WindConfig } from './wind';

export type FieldSource = 'manufacturer' | 'estimate' | 'bf-default' | `measured:${string}`;

export interface PresetField<T = unknown> {
    value: T;
    source: FieldSource;
    ref?: string;
    note?: string;
    min?: number;
    max?: number;
}

/** the FPV camera's place on the craft (SimParams.cameraLens) */
export interface CameraLens {
    /** body frame (x right, y up, z back), m */
    pos: [number, number, number];
    /** the ball of this radius around pos is inside the collider, m */
    clear: number;
}

export interface PresetJson {
    id: string;
    name: string;
    class: string;
    notes?: string;
    fields: Record<string, PresetField>;
}

export type GravityMode = 'honest' | 'same-twr' | 'auto-throttle';

export interface SimParams {
    presetId: string;
    mass: number; // kg
    inertia: [number, number, number]; // body x (pitch), y (yaw), z (roll), kg m^2
    twr: number;
    tmaxMotorNom: number; // N per motor at vNom
    vNom: number; // pack voltage under full load, fresh pack
    cells: number;
    capacityAs: number; // ampere-seconds
    rPack: number; // ohm
    eta: number;
    omegaMaxPerVolt: number; // rad/s per volt, loaded
    tau: number; // s
    kappa: number; // m
    idle: number;
    /** Betaflight's dynamic idle (dyn_idle_*), compiled for the 1 ms tick; null = off (the static idle above) */
    dynIdle: DynIdleParams | null;
    motorPos: Float64Array; // 4 x (x, y, z) body frame, m
    motorYaw: Float64Array; // +1 = CW prop (reaction yaw left, +y torque), -1 = CCW
    cda: [number, number, number]; // m^2 along body x, y, z
    spheres: Float64Array; // n x (x, y, z, r) body frame, m
    /**
     * the motor whose prop each sphere stands for (motor order), -1 for the frame: prop strikes look only at the props.
     * Presets with duct spheres have [0, 1, 2, 3, -1] (spheres 0-3 are the props), a lone body sphere [-1].
     */
    sphereMotor: Int8Array;
    /**
     * A capsule collider (preset collider_capsules_mm) is many small spheres, one chain per capsule: these are the
     * chains, 5 numbers each (first sphere, count, then the body-frame centre x, y, z and the radius of a ball holding
     * the whole chain, m), so the contact search asks about a chain only when its ball is near something, and about
     * the body only when the bounding ball is. null: the few spheres are asked about directly (the duct presets).
     */
    sphereGroups: Float64Array | null;
    /**
     * Resting (Sim REST): the body falls asleep when it sits still on something and skips its contact queries until the
     * forces on it change. On for capsule colliders (their many spheres made resting costly); off for every other
     * preset, which keeps their flights exactly as before.
     */
    rest: boolean;
    boundRadius: number; // body origin -> farthest sphere surface, m
    vBounce: number;
    vCrash: number;
    /**
     * Damage (this project, sim-core/0.3.0): a hit on the props, arms or top approaching at up to vHarm m/s does no
     * damage; from there the damage grows with the impact energy, to the whole health at vCrash. A hit on the
     * underside (the body landing) uses vLandSafe and vLandCrash instead.
     */
    vHarm: number;
    vLandSafe: number;
    vLandCrash: number;
    rates: RatesConfig;
    pid: { roll: number[]; pitch: number[]; yaw: number[] };
    throttle: ThrottleCurve;
    gravity: number; // m/s^2
    gravityMode: GravityMode;
    rho: number;
    cameraUptiltDeg: number;
    cameraFovDeg: number;
    /** self-level tuning of angle and horizon modes (B.1) */
    level: LevelParams;
    /** PT3 cutoff on the self-level rate output, Hz (Betaflight ATTITUDE_CUTOFF_HZ 50); 0 = unfiltered, a test control only */
    levelOutputHz: number;
    /** false: an impact above vCrash is a bounce, not a crash (C.7) */
    crashOn: boolean;
    /** false: the pack never drains (its state of charge stays where the life set it); its sag under load stays */
    batteryDrain: boolean;
    /**
     * arming needs the craft within this many degrees of level (Betaflight's small_angle, default 25); 180 arms at any
     * tilt, as Betaflight does with small_angle = 180 (src/main/flight/imu.c)
     */
    smallAngleDeg: number;
    /** rotor and duct momentum drag at hover rotor speed, 1/s (H.2 item 1) */
    ductDrag: number;
    /** rotor + prop inertia about the motor axis, kg m^2 (H.2 item 3) */
    rotorInertia: number;
    /** motor-mix range where the I-term starts to fade (Betaflight iterm_windup 85 %); 1 = v0.2 (freeze only when saturated) */
    itermWindup: number;
    /** lowest body point below the centre with the craft level, m: where the platform goes (C.2) */
    bodyBottom: number;
    /**
     * the FPV camera's lens (preset camera_pos_mm): where it sits in the body frame, m, and the radius of the ball
     * around it that stays inside the collider (less a spare for the solver's last fraction of a millimetre), m, which
     * the renderer's near plane must stay within. null: the camera sits at the body's centre (the presets without it).
     */
    cameraLens: CameraLens | null;
    /** the wind of the place (wind.ts); null: still air, exactly the model without wind */
    wind: WindConfig | null;
    /**
     * prop wash (wake.ts): the share of thrust lost at the worst point of a descent through the rotors'
     * own wake (preset wake_loss x the wake override); 0 = no prop-wash term, the model without it bit for bit
     */
    wakeLoss: number;
    /** prop wash: turbulent roll/pitch torque, share of one rotor's thrust times the arm (preset wake_shake) */
    wakeShake: number;
    /** total rotor disk area, m^2 (4 disks of preset prop_diameter_mm); 0 when the preset has no prop wash */
    wakeArea: number;
    /**
     * Rotor inflow (sim-core/0.6.0, this project; physics-review G1): each prop's thrust follows the air through it
     * (Gill and D'Andrea 2019, RotorInflow). null: the classic model, thrust from rotor speed alone (presets without
     * prop_pitch_in, and ParamOverrides.classicPhysics), bit for bit sim-core/0.5.0.
     */
    inflow: RotorInflow | null;
}

/**
 * The propeller of the rotor inflow model (Sim.inflowThrust): blade-element thrust from Gill and D'Andrea,
 * "Computationally Efficient Force and Moment Models for Propellers in UAV Forward Flight Applications", Drones
 * 3(4):77, 2019 (their eq. 27), with its parameters predicted from the static thrust alone (their Section 4:
 * symmetric airfoil c_l0 = 0, delta = 0.2, theta_tip = 1.25 P / (2 pi R)). With c_l0 = 0 the lift slope and the
 * solidity only appear as their product `a`, which the static thrust fixes, so the blade chord is not needed. The
 * induced inflow is Glauert's momentum theory, which fitted NeuroBEM's measured flights better than Gill and
 * D'Andrea's closed form (eq. 69) in forward flight (docs/physics-review.md G1).
 */
export interface RotorInflow {
    /** c_l,alpha x solidity, from the static thrust coefficient (Gill and D'Andrea eq. 87) */
    a: number;
    /** blade pitch angle at the tip, rad (their eq. 82) */
    theta: number;
    /** prop radius, m */
    radius: number;
    /** one prop's disk area, m^2 */
    area: number;
}

/** Gill and D'Andrea's "not useful" root fraction of the blade, fixed at 0.20 for predicted parameters (their Section 4.1). */
export const INFLOW_DELTA = 0.2;
/**
 * The inflow ratios are held inside the domain the model was checked on in the wind tunnel (Gill and D'Andrea: climb
 * ratio and advance ratio up to 0.3). Beyond it (a slow prop in a fast airflow: idle props in a dive or a fall) the
 * blade-element assumptions fail; the thrust stays at its value on the edge [numerical choice, this project].
 */
export const INFLOW_RATIO_MAX = 0.3;

export const EARTH_G = 9.81;
/** Air density, kg/m^3 (ISA sea level, 15 deg C). */
const RHO = 1.225;

/** Betaflight 4.5.1 self-level defaults (pid.c: angle_limit 60, PID_LEVEL 50/75/75/50, horizon 135 deg, 500 ms, FF smoothing 80 ms). */
export const LEVEL_DEFAULTS: Readonly<LevelParams> = {
    limitDeg: 60,
    gain: 50,
    ffGain: 0.5,
    ffSmoothMs: 80,
    horizonStrength: 75,
    horizonLimitSticks: 0.75,
    horizonLimitDeg: 135,
    horizonDelayMs: 500
};

export interface ParamOverrides {
    twr?: number;
    tauMs?: number;
    cdaScale?: number;
    gravity?: number;
    gravityMode?: GravityMode;
    rates?: RatesConfig;
    vCrash?: number;
    vBounce?: number;
    /** damage thresholds, m/s (SimParams.vHarm, vLandSafe, vLandCrash) */
    vHarm?: number;
    vLandSafe?: number;
    vLandCrash?: number;
    pid?: { roll?: number[]; pitch?: number[]; yaw?: number[] };
    throttle?: ThrottleCurve; // thr_mid / thr_expo, e.g. imported from a Betaflight diff
    uptiltDeg?: number;
    fovDeg?: number;
    /** self-level tuning; missing fields keep LEVEL_DEFAULTS */
    level?: Partial<LevelParams>;
    /** crashes on (default) or off (C.7); a flag, because JSON turns Infinity into null */
    crashOn?: boolean;
    /** rotor and duct momentum drag, 1/s at hover rotor speed (preset rotor_drag_per_s) */
    ductDrag?: number;
    /** multiplier on the preset rotor_inertia_kgm2 (1 = preset, 0 = no rotor-inertia yaw reaction) */
    propInertia?: number;
    /** motor idle as a fraction of full output (0.10 = Betaflight dshot_idle_value 1000) */
    idle?: number;
    /**
     * the wind of the place (v0.7, wind.ts): absent = still air. Speed and gust 0 compile to still
     * air too, so such a model flies exactly as one without the field (its configHash still differs).
     */
    wind?: WindConfig;
    /**
     * multiplier on the preset's prop wash (wake_loss and wake_shake; 1 = preset, 0 = off). Presets
     * without those fields have no prop wash whatever this says.
     */
    wake?: number;
    /**
     * true: the classic flight model of sim-core/0.5.0 even for a preset with rotor inflow (thrust from rotor speed
     * alone, the preset's cda_vertical_cm2), for comparing the two (owner, 2026-10-18). Absent or false: the preset's.
     */
    classicPhysics?: boolean;
    /**
     * false: the pack never drains, so every life flies on the charge it started with (a fresh pack after a respawn to
     * the start); the voltage still sags under load as a fresh pack's does. Absent or true: it drains (every version
     * before this flag). The game's "Battery simulation" switch (owner, 2026-10-19).
     */
    batteryDrain?: boolean;
    /**
     * Betaflight's small_angle, degrees, 0-180: arming needs the craft within it of level unless the turtle switch is on.
     * Absent: 25 (Betaflight's default, every version before this field). 180: arms at any tilt. The game's
     * "Arming angle" setting (owner, 2026-10-20).
     */
    smallAngleDeg?: number;
    /**
     * Betaflight's dynamic idle, in its CLI units. Absent, or minRpm 0: off, the static `idle` as before (bit for bit).
     * On: the static idle no longer applies (Betaflight 4.3+), the floor of the motor range follows a PID on the slowest
     * motor's rpm instead. The game's "Dynamic idle" setting (owner, 2026-10-20).
     */
    dynIdle?: DynIdleConfig;
}

/** Betaflight's dyn_idle_* settings (src/main/flight/pid.c, 4.5), CLI units; missing fields take Betaflight's defaults. */
export interface DynIdleConfig {
    /** dyn_idle_min_rpm: the slowest motor is held above this x 100 rpm; 0-200, 0 = off */
    minRpm: number;
    /** dyn_idle_p_gain, dyn_idle_i_gain (1-250), dyn_idle_d_gain (0-250), default 50 each (cli/settings.c) */
    p?: number;
    i?: number;
    d?: number;
    /** dyn_idle_max_increase: the most the floor rises once airmode is active, 0.1 % steps (150 = 15 %), 10-255 */
    maxIncrease?: number;
    /** dyn_idle_start_increase: the most it rises before airmode is active (on the ground), 0.1 % steps (50 = 5 %), 10-255 */
    startIncrease?: number;
}

/** Dynamic idle compiled as Betaflight's mixerInitProfile() does (src/main/flight/mixer_init.c, 4.5), for a 1 kHz loop. */
export interface DynIdleParams {
    /** dyn_idle_min_rpm x 100 / 60: target rotations per second of the slowest motor */
    minRps: number;
    pGain: number;
    iGain: number;
    dGain: number;
    maxIncrease: number;
    startIncrease: number;
    /** PT1 gain on the measured rps: 800 x dt / 20 */
    delayK: number;
}

/** Betaflight's defaults (pid.c resetPidProfile, 4.5) */
export const DYN_IDLE_DEFAULTS = { p: 50, i: 50, d: 50, maxIncrease: 150, startIncrease: 50 } as const;

function dynIdleOf(c: DynIdleConfig | undefined): DynIdleParams | null {
    if (c === undefined) return null;
    const whole = (v: number, lo: number, hi: number, name: string): number => {
        if (!Number.isFinite(v)) throw new RangeError(`dynIdle.${name} ${v}`);
        return Math.min(hi, Math.max(lo, Math.round(v)));
    };
    const minRpm = whole(c.minRpm, 0, 200, 'minRpm');
    if (minRpm === 0) return null;
    // the controller runs every 1 ms tick: Betaflight's pidGetDT() = 0.001, pidGetPidFrequency() = 1000
    const dt = 0.001;
    return {
        minRps: (minRpm * 100) / 60,
        pGain: whole(c.p ?? DYN_IDLE_DEFAULTS.p, 1, 250, 'p') * 0.00015,
        iGain: whole(c.i ?? DYN_IDLE_DEFAULTS.i, 1, 250, 'i') * 0.01 * dt,
        dGain: whole(c.d ?? DYN_IDLE_DEFAULTS.d, 0, 250, 'd') * 0.0000003 * (1 / dt),
        maxIncrease: whole(c.maxIncrease ?? DYN_IDLE_DEFAULTS.maxIncrease, 10, 255, 'maxIncrease') * 0.001,
        startIncrease: whole(c.startIncrease ?? DYN_IDLE_DEFAULTS.startIncrease, 10, 255, 'startIncrease') * 0.001,
        delayK: (800 * dt) / 20
    };
}

/**
 * The game's automatic dyn_idle_min_rpm (x 100 rpm) for a prop diameter: 175 / diameter in inches, so 35 (3500 rpm) on a
 * 5-inch. Betaflight's 4.3 tuning notes: 30-40 (3000-4000 rpm) for typical quads, and the minimum is otherwise found by
 * testing for desyncs, which the simulator does not have. Oscar Liang's ranges by size (7": 14-28, 5": 20-40, 3": 33-66)
 * scale as 1 / diameter; 175 / D falls inside each [estimate between the two sources].
 */
export function autoDynIdleMinRpm(propDiameterMm: number): number {
    const inches = propDiameterMm / 25.4;
    return Math.min(200, Math.max(1, Math.round(175 / inches)));
}

/** small_angle in Betaflight's range, 0-180 whole degrees (its CLI setting); absent: 25, its default */
function smallAngleOf(deg: number | undefined): number {
    if (deg === undefined) return 25;
    if (!Number.isFinite(deg)) throw new RangeError(`smallAngleDeg ${deg}`);
    return Math.min(180, Math.max(0, Math.round(deg)));
}

function num(p: PresetJson, key: string): number {
    const f = p.fields[key];
    if (!f || typeof f.value !== 'number') throw new Error(`preset ${p.id}: numeric field ${key} missing`);
    return f.value;
}

/** An optional numeric field: its value, or `fallback` when the preset does not have it. */
function optNum(p: PresetJson, key: string, fallback: number): number {
    const f = p.fields[key];
    if (f === undefined) return fallback;
    if (typeof f.value !== 'number' || !Number.isFinite(f.value)) throw new Error(`preset ${p.id}: field ${key} is not a number`);
    return f.value;
}

/**
 * The prop-wash terms of a preset (wake.ts): wake_loss and wake_shake (both optional, 0 when absent)
 * times the override, and the disk area from prop_diameter_mm, which a preset with prop wash must have.
 * A preset's own wake_loss outside 0..WAKE_LOSS_MAX is an authoring error (thrown); the override (the
 * pilot's prop wash setting, up to 2x) can push the product past it, and that is capped, never thrown:
 * a setting must not make a drone that cannot be flown (review R5, docs/wip/v08-d.md).
 */
function wakeOf(p: PresetJson, scale: number): { wakeLoss: number; wakeShake: number; wakeArea: number } {
    if (!(scale >= 0) || !Number.isFinite(scale)) throw new RangeError(`wake must be a number >= 0, got ${String(scale)}`);
    const own = optNum(p, 'wake_loss', 0), ownShake = optNum(p, 'wake_shake', 0);
    if (own < 0 || own > WAKE_LOSS_MAX || ownShake < 0) throw new RangeError(`preset ${p.id}: wake_loss must be 0..${WAKE_LOSS_MAX} and wake_shake >= 0`);
    const loss = Math.min(WAKE_LOSS_MAX, own * scale);
    const shake = ownShake * scale;
    if (loss === 0 && shake === 0) return { wakeLoss: 0, wakeShake: 0, wakeArea: 0 };
    const r = num(p, 'prop_diameter_mm') / 2000;
    return { wakeLoss: loss, wakeShake: shake, wakeArea: 4 * Math.PI * r * r };
}

/**
 * The level-mode numbers a preset may set (optional field `level`, its value an object of Betaflight CLI
 * names): the angle feed-forward and its smoothing, which a drone's tune sets as it sets its PID (a heavy,
 * slow craft needs less feed-forward or angle mode overshoots its limit and swings past level on release:
 * review R4, docs/wip/v08-d.md). Absent = Betaflight's defaults (LEVEL_DEFAULTS), so the presets without
 * the field fly as before. The level numbers the pilot sets (angle_limit, angle_p_gain,
 * horizon_level_strength: the settings level.*) are refused here: their settings show Betaflight's
 * defaults, and a preset value under them would make the settings screen show a number the drone does
 * not fly. ParamOverrides.level still wins over the preset.
 */
const PRESET_LEVEL_KEYS: Readonly<Record<string, (v: number) => Partial<LevelParams>>> = {
    /** Betaflight angle_feedforward, 0-200 (default 50): the feed-forward gain is it / 100 */
    angle_feedforward: (v) => ({ ffGain: v / 100 }),
    /** Betaflight angle_feedforward_smoothing_ms (default 80) */
    angle_feedforward_smoothing_ms: (v) => ({ ffSmoothMs: v })
};

function presetLevel(p: PresetJson): Partial<LevelParams> {
    const f = p.fields.level;
    if (f === undefined) return {};
    const v = f.value;
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`preset ${p.id}: field level must be an object of Betaflight names`);
    let out: Partial<LevelParams> = {};
    for (const [k, n] of Object.entries(v as Record<string, unknown>)) {
        const put = Object.hasOwn(PRESET_LEVEL_KEYS, k) ? PRESET_LEVEL_KEYS[k] : undefined;
        if (!put) throw new Error(`preset ${p.id}: level.${k} is not a level number a preset sets (${Object.keys(PRESET_LEVEL_KEYS).join(', ')})`);
        if (typeof n !== 'number' || !Number.isFinite(n) || n < 0) throw new Error(`preset ${p.id}: level.${k} must be a number >= 0`);
        out = { ...out, ...put(n) };
    }
    return out;
}

function voc(soc: number): number {
    // per cell, piecewise linear 4.2 / 3.7 / 3.3 V at SoC 1 / 0.5 / 0
    return soc >= 0.5 ? 3.7 + (soc - 0.5) * 1.0 : 3.3 + soc * 0.8;
}
export { voc as cellVoc };

export function compileParams(p: PresetJson, o: ParamOverrides = {}): SimParams {
    const mass = num(p, 'auw_g') / 1000;
    const twr = o.twr ?? num(p, 'twr');
    const gravity = o.gravity ?? EARTH_G;
    const gravityMode = o.gravityMode ?? 'honest';
    // thrust is defined on Earth: T_max = TWR * m * 9.81; "same TWR" rescales it with g
    let tmaxTotal = twr * mass * EARTH_G;
    if (gravityMode === 'same-twr') tmaxTotal *= gravity / EARTH_G;
    const tmaxMotorNom = tmaxTotal / 4;

    const cells = num(p, 'battery_cells');
    const capacityAs = (num(p, 'battery_capacity_mah') / 1000) * 3600;
    const rPack = num(p, 'pack_resistance_per_cell_ohm') * cells;
    const eta = num(p, 'efficiency');
    const kv = num(p, 'motor_kv');
    const rpmFrac = num(p, 'rpm_loaded_fraction');
    const omegaMaxPerVolt = kv * rpmFrac * 0.10471975511965977; // rpm -> rad/s
    const kappa = num(p, 'motor_kappa_m');

    // V_nom: loaded pack voltage at full throttle with a fresh pack (fixed point, deterministic).
    const vOc = cells * voc(1);
    let v = vOc;
    for (let i = 0; i < 60; i++) {
        const tNow = tmaxMotorNom; // at V = V_nom thrust is nominal by definition
        const omega = omegaMaxPerVolt * v;
        const current = (4 * kappa * tNow * omega) / (eta * v);
        v = vOc - current * rPack;
    }
    const vNom = v;

    const wb = num(p, 'wheelbase_mm');
    void wb;
    // a capsule collider (collider_capsules_mm) replaces the duct and body spheres; their fields are then not read
    const capsuleCollider = p.fields.collider_capsules_mm !== undefined;
    const off = capsuleCollider ? 0 : num(p, 'collider_duct_offset_mm') / 1000;
    const ductR = capsuleCollider ? 0 : num(p, 'collider_duct_radius_mm') / 1000;
    const bodyR = capsuleCollider ? 0 : num(p, 'collider_body_radius_mm') / 1000;
    // motor positions follow the wheelbase diagonal
    const arm = num(p, 'wheelbase_mm') / 2000 / Math.SQRT2;
    // Betaflight quad X order: M1 rear-right, M2 front-right, M3 rear-left, M4 front-left.
    // Body frame: x right, y up, z back (forward is -z).
    // A squashed (stretched) X names its front-to-rear motor spacing too: the side-to-side spacing follows from the
    // diagonal (wheelbase), and the collider spheres sit on each motor's diagonal, pushed out as far, in proportion, as
    // collider_duct_offset_mm puts them on a true X. Presets without the field keep the true X exactly.
    const fr = p.fields.motor_spacing_front_rear_mm;
    let motorPos: Float64Array;
    let squash: { hx: number; hz: number; scale: number } | null = null;
    if (fr !== undefined) {
        const d = num(p, 'wheelbase_mm') / 1000;
        const l = num(p, 'motor_spacing_front_rear_mm') / 1000;
        if (!(l > 0 && l < d)) throw new Error(`preset ${p.id}: motor_spacing_front_rear_mm must be above 0 and below wheelbase_mm`);
        const hz = l / 2;
        const hx = Math.sqrt(d * d - l * l) / 2;
        motorPos = new Float64Array([hx, 0, hz, hx, 0, -hz, -hx, 0, hz, -hx, 0, -hz]);
        squash = { hx, hz, scale: (off * Math.SQRT2) / (d / 2) };
    } else {
        motorPos = new Float64Array([arm, 0, arm, arm, 0, -arm, -arm, 0, arm, -arm, 0, -arm]);
    }
    // props-in default: M1 CW, M2 CCW, M3 CCW, M4 CW (seen from above)
    const motorYaw = new Float64Array([1, -1, -1, 1]);

    let spheres: Float64Array;
    let sphereMotor: Int8Array;
    let sphereGroups: Float64Array | null = null;
    if (capsuleCollider) {
        const c = capsuleSpheres(p, motorPos);
        spheres = c.spheres;
        sphereMotor = c.motor;
        sphereGroups = c.groups;
    } else if (ductR > 0 && squash) {
        const sx = squash.hx * squash.scale, sz = squash.hz * squash.scale;
        spheres = new Float64Array([
            sx, 0, sz, ductR,
            sx, 0, -sz, ductR,
            -sx, 0, sz, ductR,
            -sx, 0, -sz, ductR,
            0, 0, 0, bodyR
        ]);
    } else if (ductR > 0) {
        spheres = new Float64Array([
            off, 0, off, ductR,
            off, 0, -off, ductR,
            -off, 0, off, ductR,
            -off, 0, -off, ductR,
            0, 0, 0, bodyR
        ]);
    } else {
        spheres = new Float64Array([0, 0, 0, bodyR]);
    }
    if (!capsuleCollider) sphereMotor = new Int8Array(spheres.length > 4 ? [0, 1, 2, 3, -1] : [-1]);
    let boundRadius = 0;
    let bodyBottom = 0;
    for (let i = 0; i < spheres.length; i += 4) {
        const d = Math.sqrt(spheres[i] * spheres[i] + spheres[i + 1] * spheres[i + 1] + spheres[i + 2] * spheres[i + 2]) + spheres[i + 3];
        if (d > boundRadius) boundRadius = d;
        const below = spheres[i + 3] - spheres[i + 1];
        if (below > bodyBottom) bodyBottom = below;
    }
    const lv = o.level ?? {};
    const pl = presetLevel(p);
    const vBounce = o.vBounce ?? num(p, 'v_bounce_ms');
    const vCrash = o.vCrash ?? num(p, 'v_crash_ms');

    const rj = p.fields.rates.value as { type: RatesType; roll: number[]; pitch: number[]; yaw: number[]; rate_limit: number };
    const rates: RatesConfig = o.rates ?? {
        type: rj.type,
        roll: { rcRate: rj.roll[0], rate: rj.roll[1], expo: rj.roll[2] },
        pitch: { rcRate: rj.pitch[0], rate: rj.pitch[1], expo: rj.pitch[2] },
        yaw: { rcRate: rj.yaw[0], rate: rj.yaw[1], expo: rj.yaw[2] },
        rateLimit: rj.rate_limit
    };
    const thr = p.fields.throttle.value as { mid: number; expo: number };
    const cdaScale = o.cdaScale ?? 1;
    const cdaH = (num(p, 'cda_horizontal_cm2') / 10000) * cdaScale;
    const inflow = o.classicPhysics === true ? null : inflowOf(p, tmaxMotorNom, omegaMaxPerVolt * vNom);
    // with rotor inflow the props unload at speed themselves, so the vertical drag area is the frame's own; the
    // classic model's larger cda_vertical_cm2 stands in for that unloading
    const cdaV = (num(p, inflow ? 'cda_vertical_inflow_cm2' : 'cda_vertical_cm2') / 10000) * cdaScale;

    const ipr = num(p, 'inertia_roll_pitch_kgm2');
    const iy = num(p, 'inertia_yaw_kgm2');

    return {
        presetId: p.id,
        mass,
        inertia: [ipr, iy, ipr],
        twr,
        tmaxMotorNom,
        vNom,
        cells,
        capacityAs,
        rPack,
        eta,
        omegaMaxPerVolt,
        tau: (o.tauMs ?? num(p, 'motor_tau_ms')) / 1000,
        kappa,
        idle: o.idle ?? num(p, 'motor_idle'),
        dynIdle: dynIdleOf(o.dynIdle),
        motorPos,
        motorYaw,
        cda: [cdaH, cdaV, cdaH],
        spheres,
        sphereMotor: sphereMotor!,
        sphereGroups,
        rest: capsuleCollider,
        boundRadius,
        vBounce,
        vCrash,
        // [estimates, this project]: below the bounce speed a touch is a slide and does no harm; a 5-inch quad lands on
        // its frame's underside at a few m/s without damage and survives drops of a couple of metres (10 m/s is a
        // 5 m drop), so the underside takes 0.8 and 2 times the crash speed. To be tuned by flying.
        vHarm: o.vHarm ?? vBounce,
        vLandSafe: o.vLandSafe ?? 0.8 * vCrash,
        vLandCrash: o.vLandCrash ?? 2 * vCrash,
        rates,
        pid: {
            roll: o.pid?.roll ?? (p.fields.pid_roll.value as number[]),
            pitch: o.pid?.pitch ?? (p.fields.pid_pitch.value as number[]),
            yaw: o.pid?.yaw ?? (p.fields.pid_yaw.value as number[])
        },
        throttle: o.throttle ? { mid: o.throttle.mid, expo: o.throttle.expo } : { mid: thr.mid, expo: thr.expo },
        gravity,
        gravityMode,
        rho: RHO,
        cameraUptiltDeg: o.uptiltDeg ?? num(p, 'camera_uptilt_deg'),
        cameraFovDeg: o.fovDeg ?? num(p, 'camera_fov_deg'),
        level: {
            limitDeg: lv.limitDeg ?? LEVEL_DEFAULTS.limitDeg,
            gain: lv.gain ?? LEVEL_DEFAULTS.gain,
            ffGain: lv.ffGain ?? pl.ffGain ?? LEVEL_DEFAULTS.ffGain,
            ffSmoothMs: lv.ffSmoothMs ?? pl.ffSmoothMs ?? LEVEL_DEFAULTS.ffSmoothMs,
            horizonStrength: lv.horizonStrength ?? LEVEL_DEFAULTS.horizonStrength,
            horizonLimitSticks: lv.horizonLimitSticks ?? LEVEL_DEFAULTS.horizonLimitSticks,
            horizonLimitDeg: lv.horizonLimitDeg ?? LEVEL_DEFAULTS.horizonLimitDeg,
            horizonDelayMs: lv.horizonDelayMs ?? LEVEL_DEFAULTS.horizonDelayMs
        },
        levelOutputHz: 50,
        crashOn: o.crashOn ?? true,
        batteryDrain: o.batteryDrain ?? true,
        smallAngleDeg: smallAngleOf(o.smallAngleDeg),
        ductDrag: o.ductDrag ?? num(p, 'rotor_drag_per_s'),
        rotorInertia: num(p, 'rotor_inertia_kgm2') * (o.propInertia ?? 1),
        itermWindup: 0.85,
        bodyBottom,
        cameraLens: cameraLensOf(p, spheres),
        // validated here (a bad wind throws RangeError: a log carrying one refuses to replay)
        wind: compileWind(o.wind) ? { ...o.wind! } : null,
        ...wakeOf(p, o.wake ?? 1),
        inflow
    };
}

/** capsule chains: the surface between two neighbouring spheres dips at most this far below the capsule's, m [numerical choice] */
export const CAPSULE_DIP = 0.0015;
/** the lens ball's spare (the solver's resting skin of 0.5 mm plus 1.5 mm for a push-out not yet undone), m [numerical choice] */
export const LENS_SPARE = 0.002;

/**
 * A capsule collider (preset collider_capsules_mm, with collider_prop_discs_mm for the props) as chains of spheres,
 * since every ContactWorld answers for spheres. Each capsule (A, B, radius r, mm, body frame) becomes spheres of radius
 * r spaced along A-B no further apart than lets the surface between two dip CAPSULE_DIP. Each prop's disc is two
 * crossed capsules of radius collider_prop_discs_mm.radius at its height above the motor, reaching the prop tips
 * (prop_diameter_mm); the props come first, in motor order, so sphereMotor can name them.
 */
function capsuleSpheres(p: PresetJson, motorPos: Float64Array): { spheres: Float64Array; motor: Int8Array; groups: Float64Array } {
    const caps: { a: number[]; b: number[]; r: number; motor: number }[] = [];
    const disc = p.fields.collider_prop_discs_mm?.value as { height: number; radius: number } | undefined;
    if (disc) {
        const pr = num(p, 'prop_diameter_mm') / 2000;
        const h = disc.height / 1000, r = disc.radius / 1000, l = pr - r;
        if (!(r > 0 && l > 0)) throw new Error(`preset ${p.id}: collider_prop_discs_mm.radius must be above 0 and below the prop radius`);
        for (let m = 0; m < 4; m++) {
            const x = motorPos[m * 3], y = motorPos[m * 3 + 1] + h, z = motorPos[m * 3 + 2];
            caps.push({ a: [x - l, y, z], b: [x + l, y, z], r, motor: m });
            caps.push({ a: [x, y, z - l], b: [x, y, z + l], r, motor: m });
        }
    }
    for (const c of p.fields.collider_capsules_mm.value as number[][]) {
        if (c.length !== 7 || !(c[6] > 0)) throw new Error(`preset ${p.id}: each of collider_capsules_mm is [ax, ay, az, bx, by, bz, r] with r above 0`);
        caps.push({ a: [c[0] / 1000, c[1] / 1000, c[2] / 1000], b: [c[3] / 1000, c[4] / 1000, c[5] / 1000], r: c[6] / 1000, motor: -1 });
    }
    const sp: number[] = [], mo: number[] = [], gr: number[] = [];
    for (const c of caps) {
        const dx = c.b[0] - c.a[0], dy = c.b[1] - c.a[1], dz = c.b[2] - c.a[2];
        const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
        const dip = Math.min(CAPSULE_DIP, c.r / 2);
        const gap = 2 * Math.sqrt(c.r * c.r - (c.r - dip) * (c.r - dip));
        const steps = Math.max(1, Math.ceil(len / gap - 1e-9));
        const first = sp.length / 4;
        for (let k = 0; k <= steps; k++) {
            const t = len > 0 ? k / steps : 0;
            sp.push(c.a[0] + dx * t, c.a[1] + dy * t, c.a[2] + dz * t, c.r);
            mo.push(c.motor);
            if (len === 0) break;
        }
        gr.push(first, sp.length / 4 - first, c.a[0] + dx / 2, c.a[1] + dy / 2, c.a[2] + dz / 2, len / 2 + c.r);
    }
    return { spheres: new Float64Array(sp), motor: new Int8Array(mo), groups: new Float64Array(gr) };
}

/**
 * The lens of a preset with camera_pos_mm: its place, and the ball around it inside the collider's spheres (the
 * deepest sphere holding it, less LENS_SPARE). Throws when the lens is not that deep inside, since then a surface the
 * quad rests against could come between the lens and the near plane.
 */
function cameraLensOf(p: PresetJson, spheres: Float64Array): CameraLens | null {
    const f = p.fields.camera_pos_mm;
    if (f === undefined) return null;
    const v = f.value as number[];
    if (v.length !== 3) throw new Error(`preset ${p.id}: camera_pos_mm is [x, y, z]`);
    const pos: [number, number, number] = [v[0] / 1000, v[1] / 1000, v[2] / 1000];
    let deep = -Infinity;
    for (let i = 0; i < spheres.length; i += 4) {
        const dx = pos[0] - spheres[i], dy = pos[1] - spheres[i + 1], dz = pos[2] - spheres[i + 2];
        const d = spheres[i + 3] - Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (d > deep) deep = d;
    }
    const clear = deep - LENS_SPARE;
    if (!(clear > 0)) throw new Error(`preset ${p.id}: camera_pos_mm must be more than ${LENS_SPARE * 1000} mm inside the collider`);
    return { pos, clear };
}

/**
 * The rotor inflow model of a preset that has prop_pitch_in (with prop_diameter_mm and cda_vertical_inflow_cm2), or
 * null. Gill and D'Andrea's Section 4 parameter prediction: theta_tip from the pitch (their eq. 82), then the
 * lift-slope x solidity product `a` such that the model's static thrust coefficient is the preset's (their eq. 87):
 * hover with c_l0 = 0 gives C_T = (1 - delta) a (theta_tip - lambda_i) and momentum theory C_T = 4 lambda_i^2.
 * So at rest the model makes exactly the preset's thrust, and the hover throttle and thrust-to-weight stay.
 * tmaxMotor = one motor's full thrust at the nominal pack voltage, N; omegaMax = its rotor speed there, rad/s.
 */
function inflowOf(p: PresetJson, tmaxMotor: number, omegaMax: number): RotorInflow | null {
    if (p.fields.prop_pitch_in === undefined) return null;
    const radius = num(p, 'prop_diameter_mm') / 2000;
    const pitch = num(p, 'prop_pitch_in') * 0.0254;
    num(p, 'cda_vertical_inflow_cm2');
    const area = Math.PI * radius * radius;
    const theta = pitch / (2 * Math.PI * radius * (1 - INFLOW_DELTA));
    const tip = omegaMax * radius;
    // Gill and D'Andrea's normalisation: C_T = T / (1/2 rho A (Omega R)^2)
    const ct = tmaxMotor / (0.5 * RHO * area * tip * tip);
    const lambdaI = Math.sqrt(ct / 4);
    if (!(theta > lambdaI)) throw new Error(`preset ${p.id}: prop_pitch_in too small for its static thrust (rotor inflow)`);
    return { a: ct / ((1 - INFLOW_DELTA) * (theta - lambdaI)), theta, radius, area };
}

/** Throttle-curve output (0..1) that hovers at nominal voltage: u = (1/sqrt(TWR_local) - idle) / (1 - idle). */
export function hoverThrottle(sp: SimParams): number {
    const twrLocal = (4 * sp.tmaxMotorNom) / (sp.mass * sp.gravity);
    if (twrLocal <= 0) return 0;
    return (1 / Math.sqrt(twrLocal) - sp.idle) / (1 - sp.idle);
}

/**
 * Hover motor output and stick including battery sag at the given state of charge
 * (fixed point of thrust -> current -> voltage). Returns NaN outputs if it cannot hover.
 * throttle = the mixer throttle; stick = the stick position giving it (v0.2 returned the curve
 * output as `stick`, which only matched while the curve was linear). In auto-throttle mode the
 * stick goes through the Sim's auto-throttle map instead of the curve: stick 0.5 is the hover of a
 * fresh pack (the Sim's default hoverThr), so a drained pack needs a little more.
 */
export function hoverSolve(sp: SimParams, soc = 1): { motor: number; throttle: number; stick: number; volts: number } {
    const h = solveHover(sp, soc);
    if (!(h.motor <= 1)) return { motor: NaN, throttle: NaN, stick: NaN, volts: h.volts };
    const throttle = (h.motor - sp.idle) / (1 - sp.idle);
    let stick: number;
    if (sp.gravityMode === 'auto-throttle') {
        const fresh = soc === 1 ? h : solveHover(sp, 1);
        stick = autoThrottleStick(throttle, (fresh.motor - sp.idle) / (1 - sp.idle));
    } else stick = invertThrottle(throttle, sp.throttle);
    return { motor: h.motor, throttle, stick, volts: h.volts };
}

function solveHover(sp: SimParams, soc: number): { motor: number; volts: number } {
    const need = (sp.mass * sp.gravity) / 4; // N per motor
    const vOc = sp.cells * voc(soc);
    let v = vOc;
    let w = 0;
    for (let i = 0; i < 80; i++) {
        const tmax = sp.tmaxMotorNom * (v / sp.vNom) * (v / sp.vNom);
        w = Math.sqrt(need / tmax);
        const omega = w * sp.omegaMaxPerVolt * v;
        const current = (4 * sp.kappa * need * omega) / (sp.eta * v);
        v = vOc - current * sp.rPack;
    }
    return { motor: w, volts: v };
}

/**
 * Inverse of the Sim's auto-throttle map (stick 0..0.5 -> 0..hover, 0.5..1 -> hover..1, with the
 * hover throttle clamped to 0.02..0.98 as the Sim clamps it): the stick that gives mixer throttle t.
 */
export function autoThrottleStick(t: number, hover: number): number {
    const h = hover < 0.02 ? 0.02 : hover > 0.98 ? 0.98 : hover;
    const u = t <= h ? (0.5 * t) / h : 0.5 + (0.5 * (t - h)) / (1 - h);
    return u < 0 ? 0 : u > 1 ? 1 : u;
}
