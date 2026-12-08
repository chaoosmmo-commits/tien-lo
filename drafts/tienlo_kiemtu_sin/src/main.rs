//! Tiên Lộ — Thanh Vân Kiếm Tu (100% Pure Rust Code 2D Pixel-Art Side-Scrolling Hero on beanfx).
//! 168x124, 72 frames, 16 fps, multi-state (idle/run/jump/attack1/attack2/attack3/dash), painterly 32-bit HD pixel art,
//! 1px dark outline, multi-material 5-tone ramps, 2-bone IK limbs, trailing Bezier sleeves, multi-frequency sinusoidal hair/ribbons/flaps & dual-buffer glow.

use beanfx::color;
use beanfx::cs::{self, P};
use beanfx::dr::{self, ease_in, ease_io, ease_out, hash01, hex, Canvas, Effect, Layer, Spec};
use beanfx::ex;
use beanfx::np;
use std::f64::consts::{PI, TAU};
use std::process::ExitCode;

const W: usize = 168;
const H: usize = 124;
const N: usize = 72;
const FPS: f64 = 16.0;
const PIVOT: P = [76.0, 108.0];

// ---- Multi-material 5-tone hue-shifted pixel ramps (dark shadow -> hot highlight)
const RAMP_HAIR: [&str; 5] = ["#0e1120", "#1b2238", "#2d3a59", "#4e648c", "#8eb0d9"];
const RAMP_SKIN: [&str; 5] = ["#7c493a", "#b5765c", "#e3a888", "#f7ccae", "#fff0e0"];
const RAMP_OUTER: [&str; 5] = ["#1d3c47", "#3d6e78", "#7db2b8", "#c9ebe8", "#f4fffd"];
const RAMP_INNER: [&str; 5] = ["#101829", "#1d2d4a", "#304b73", "#4e76a3", "#8bb8db"];
const RAMP_RIBBON: [&str; 5] = ["#0d423e", "#187a6e", "#2ec4aa", "#7ef5db", "#e8fff9"];
const RAMP_GOLD: [&str; 5] = ["#4f2b0d", "#945a18", "#d99b2e", "#f7d469", "#fff7cc"];
const RAMP_BOOT: [&str; 5] = ["#141521", "#262a3d", "#3f4661", "#657091", "#9eabcc"];
const RAMP_BLADE: [&str; 5] = ["#174759", "#2a8ca3", "#64d9e8", "#c7fbff", "#ffffff"];
const RAMP_SCABBARD: [&str; 5] = ["#162230", "#273f54", "#3d6680", "#6ca1b8", "#b3e0ed"];

const INK_HEX: &str = "#0f0c18";
const EYE_JADE: &str = "#66ffea";
const EYE_WHITE: &str = "#ffffff";
const GRIP_CRIMSON: &str = "#a8243a";

fn pal5(arr: [&str; 5]) -> [[f64; 3]; 5] {
    let mut out = [[0.0; 3]; 5];
    for (i, s) in arr.iter().enumerate() {
        let c = color::rgb(s).unwrap();
        out[i] = [c[0] as f64 / 255.0, c[1] as f64 / 255.0, c[2] as f64 / 255.0];
    }
    out
}

fn lerp1(a: f64, b: f64, t: f64) -> f64 {
    a + (b - a) * t
}

fn lerp2(a: P, b: P, t: f64) -> P {
    [lerp1(a[0], b[0], t), lerp1(a[1], b[1], t)]
}

fn seg_d(x: f64, y: f64, a: P, b: P) -> f64 {
    let (ex, ey) = (b[0] - a[0], b[1] - a[1]);
    let den = ex * ex + ey * ey;
    let den = if den < 1e-9 { 1e-9 } else { den };
    let h = np::clip(((x - a[0]) * ex + (y - a[1]) * ey) / den, 0.0, 1.0);
    np::hypot(x - a[0] - ex * h, y - a[1] - ey * h)
}

/// Analytic 2-bone 2D IK solver (y down). `bend_sign`: +1 bends forward (+x for knees), -1 bends down/back (elbows).
fn solve_ik(root: P, target: P, l1: f64, l2: f64, bend_sign: f64) -> (P, P) {
    let dx = target[0] - root[0];
    let dy = target[1] - root[1];
    let max_r = (l1 + l2) * 0.996;
    let min_r = (l1 - l2).abs() + 0.2;
    let d_raw = np::hypot(dx, dy).max(1e-5);
    let d = np::clip(d_raw, min_r, max_r);
    let ux = dx / d_raw;
    let uy = dy / d_raw;
    let end = [root[0] + ux * d, root[1] + uy * d];
    let cos_a = np::clip((l1 * l1 + d * d - l2 * l2) / (2.0 * l1 * d), -1.0, 1.0);
    let sin_a = (1.0 - cos_a * cos_a).max(0.0).sqrt() * bend_sign;
    let jx = root[0] + l1 * (ux * cos_a - uy * sin_a);
    let jy = root[1] + l1 * (ux * sin_a + uy * cos_a);
    ([jx, jy], end)
}

#[derive(Clone, Copy)]
struct HeroPose {
    hip_dx: f64,
    hip_dy: f64,
    lean: f64,     // radians forward (+) or back (-)
    head_nod: f64, // radians
    // Foot targets relative to PIVOT (y down, 0 = ground)
    foot_f: P,
    foot_b: P,
    // Hand targets relative to shoulder center
    hand_f: P,
    hand_b: P,
    elbow_f_sign: f64,
    elbow_b_sign: f64,
    sword_ang: f64, // radians (0 = +x right, -PI/2 = up, PI/2 = down)
    two_hand: bool,
    wind: f64,      // horizontal wind stream strength (0.25 idle -> 1.35 run/dash)
    lift: f64,      // vertical lift (for jump / attack windup)
    flut: f64,      // sinusoidal flutter amplitude
    sin_phase: f64, // continuous sinusoidal wave phase
    glow_sword: f64,
    ghosts: usize,
}

fn blend_pose(a: HeroPose, b: HeroPose, t: f64) -> HeroPose {
    HeroPose {
        hip_dx: lerp1(a.hip_dx, b.hip_dx, t),
        hip_dy: lerp1(a.hip_dy, b.hip_dy, t),
        lean: lerp1(a.lean, b.lean, t),
        head_nod: lerp1(a.head_nod, b.head_nod, t),
        foot_f: lerp2(a.foot_f, b.foot_f, t),
        foot_b: lerp2(a.foot_b, b.foot_b, t),
        hand_f: lerp2(a.hand_f, b.hand_f, t),
        hand_b: lerp2(a.hand_b, b.hand_b, t),
        elbow_f_sign: if t < 0.5 { a.elbow_f_sign } else { b.elbow_f_sign },
        elbow_b_sign: if t < 0.5 { a.elbow_b_sign } else { b.elbow_b_sign },
        sword_ang: lerp1(a.sword_ang, b.sword_ang, t),
        two_hand: if t < 0.5 { a.two_hand } else { b.two_hand },
        wind: lerp1(a.wind, b.wind, t),
        lift: lerp1(a.lift, b.lift, t),
        flut: lerp1(a.flut, b.flut, t),
        sin_phase: lerp1(a.sin_phase, b.sin_phase, t),
        glow_sword: lerp1(a.glow_sword, b.glow_sword, t),
        ghosts: if t < 0.5 { a.ghosts } else { b.ghosts },
    }
}

fn idle_pose(u: f64) -> HeroPose {
    let ph = u * TAU;
    let s = ph.sin();
    let c = ph.cos();
    HeroPose {
        hip_dx: s * 0.6,
        hip_dy: -0.4 + s * 1.1,
        lean: 0.04 + s * 0.025,
        head_nod: -0.02 + c * 0.03,
        foot_f: [8.0, 0.0],
        foot_b: [-8.5, 0.0],
        hand_f: [12.5 + c * 0.9, 10.5 + s * 1.3],
        hand_b: [-10.5 - c * 0.7, 9.0 - s * 1.0],
        elbow_f_sign: -1.0,
        elbow_b_sign: 1.0,
        sword_ang: -0.32 + s * 0.045,
        two_hand: false,
        wind: 0.36 + 0.08 * c,
        lift: 0.22 + 0.08 * s,
        flut: 0.65,
        sin_phase: ph,
        glow_sword: 0.55 + 0.18 * (ph * 2.0).sin(),
        ghosts: 0,
    }
}

fn run_pose(u: f64) -> HeroPose {
    let ph = u * TAU;
    let s = ph.sin();
    let c = ph.cos();
    let bob = -(ph * 2.0).sin().abs() * 3.4;
    let lift_f = (-c).max(0.0) * 10.5;
    let lift_b = c.max(0.0) * 10.5;
    HeroPose {
        hip_dx: 2.0 + s * 1.1,
        hip_dy: 2.4 + bob,
        lean: 0.26 + (ph * 2.0).cos() * 0.04,
        head_nod: -0.08 + (ph * 2.0).sin() * 0.03,
        foot_f: [s * 17.0 + 1.5, -lift_f],
        foot_b: [-s * 17.0 + 1.5, -lift_b],
        hand_f: [-13.5 - s * 3.0, 10.0 + c * 2.2],
        hand_b: [11.0 + s * 6.5, 8.5 - c * 3.0],
        elbow_f_sign: 1.0,
        elbow_b_sign: -1.0,
        sword_ang: 2.68 + s * 0.14, // Blade swept sleekly back!
        two_hand: false,
        wind: 1.18,
        lift: 0.55,
        flut: 1.15,
        sin_phase: ph * 2.0,
        glow_sword: 0.68,
        ghosts: 0,
    }
}

fn pose_for_frame(f: f64) -> HeroPose {
    // 0..11: IDLE (12f seamless sine loop)
    if f < 12.0 {
        return idle_pose((f.rem_euclid(12.0)) / 12.0);
    }
    // 12..23: RUN (12f seamless sine stride)
    if f < 24.0 {
        return run_pose(((f - 12.0).rem_euclid(12.0)) / 12.0);
    }
    // 24..31: JUMP (8f: crouch -> spring -> apex -> descend)
    if f < 32.0 {
        let lf = f - 24.0;
        let crouch = HeroPose {
            hip_dx: -1.0, hip_dy: 6.5, lean: 0.22, head_nod: 0.06,
            foot_f: [9.0, 0.0], foot_b: [-8.0, 0.0],
            hand_f: [-8.0, 12.0], hand_b: [10.0, 11.0],
            elbow_f_sign: 1.0, elbow_b_sign: -1.0,
            sword_ang: 2.55, two_hand: false, wind: 0.4, lift: 0.15, flut: 0.8, sin_phase: lf * 0.7, glow_sword: 0.6, ghosts: 0,
        };
        let apex = HeroPose {
            hip_dx: 3.0, hip_dy: -16.5, lean: 0.14, head_nod: -0.06,
            foot_f: [11.5, -18.5], foot_b: [-11.0, -10.5],
            hand_f: [-11.0, 6.0], hand_b: [13.5, 4.0],
            elbow_f_sign: 1.0, elbow_b_sign: -1.0,
            sword_ang: 2.35, two_hand: false, wind: 0.95, lift: 0.95, flut: 1.25, sin_phase: lf * 0.9 + 1.2, glow_sword: 0.85, ghosts: 0,
        };
        let land = HeroPose {
            hip_dx: 1.0, hip_dy: 3.5, lean: 0.16, head_nod: 0.04,
            foot_f: [10.0, 0.0], foot_b: [-9.0, 0.0],
            hand_f: [10.5, 11.0], hand_b: [-9.0, 9.5],
            elbow_f_sign: -1.0, elbow_b_sign: 1.0,
            sword_ang: -0.25, two_hand: false, wind: 0.55, lift: 0.3, flut: 0.85, sin_phase: lf * 0.8 + 2.5, glow_sword: 0.6, ghosts: 0,
        };
        return if lf < 1.5 {
            blend_pose(idle_pose(0.0), crouch, ease_out(lf / 1.5))
        } else if lf < 4.5 {
            blend_pose(crouch, apex, ease_out((lf - 1.5) / 3.0))
        } else {
            blend_pose(apex, land, ease_in((lf - 4.5) / 2.5))
        };
    }
    // 32..41: ATTACK 1 (10f: Horizontal Jade Crescent Slash)
    if f < 42.0 {
        let lf = f - 32.0;
        let windup = HeroPose {
            hip_dx: -6.5, hip_dy: 4.5, lean: -0.14, head_nod: 0.04,
            foot_f: [7.0, 0.0], foot_b: [-13.5, 0.0],
            hand_f: [-13.5, 4.0], hand_b: [12.0, 8.0],
            elbow_f_sign: 1.0, elbow_b_sign: -1.0,
            sword_ang: -2.45, two_hand: false, wind: 0.65, lift: 0.45, flut: 1.0, sin_phase: lf * 0.8, glow_sword: 0.9, ghosts: 0,
        };
        let strike = HeroPose {
            hip_dx: 9.5, hip_dy: 5.5, lean: 0.34, head_nod: -0.05,
            foot_f: [16.5, 0.0], foot_b: [-14.5, 0.0],
            hand_f: [19.5, 6.5], hand_b: [-14.0, 8.0],
            elbow_f_sign: -1.0, elbow_b_sign: 1.0,
            sword_ang: 0.16, two_hand: false, wind: 1.35, lift: 0.65, flut: 1.3, sin_phase: lf * 1.1 + 1.0, glow_sword: 1.35, ghosts: 1,
        };
        return if lf < 3.0 {
            blend_pose(idle_pose(0.0), windup, ease_out(lf / 3.0))
        } else if lf < 5.0 {
            blend_pose(windup, strike, ease_out((lf - 3.0) / 2.0))
        } else {
            blend_pose(strike, idle_pose(0.2), ease_io((lf - 5.0) / 4.5))
        };
    }
    // 42..51: ATTACK 2 (10f: Rising Dragon Uppercut)
    if f < 52.0 {
        let lf = f - 42.0;
        let low = HeroPose {
            hip_dx: -4.0, hip_dy: 7.5, lean: 0.25, head_nod: 0.06,
            foot_f: [10.0, 0.0], foot_b: [-12.0, 0.0],
            hand_f: [-9.0, 17.5], hand_b: [12.0, 4.0],
            elbow_f_sign: 1.0, elbow_b_sign: -1.0,
            sword_ang: 2.15, two_hand: false, wind: 0.75, lift: 0.3, flut: 1.0, sin_phase: lf * 0.9, glow_sword: 0.95, ghosts: 0,
        };
        let rise = HeroPose {
            hip_dx: 8.0, hip_dy: -6.5, lean: -0.18, head_nod: -0.12,
            foot_f: [13.0, -7.5], foot_b: [-10.0, -1.0],
            hand_f: [15.5, -14.5], hand_b: [-13.0, 10.0],
            elbow_f_sign: -1.0, elbow_b_sign: 1.0,
            sword_ang: -1.18, two_hand: false, wind: 1.3, lift: 1.05, flut: 1.35, sin_phase: lf * 1.1 + 1.8, glow_sword: 1.4, ghosts: 1,
        };
        return if lf < 3.0 {
            blend_pose(idle_pose(0.1), low, ease_out(lf / 3.0))
        } else if lf < 5.0 {
            blend_pose(low, rise, ease_out((lf - 3.0) / 2.0))
        } else {
            blend_pose(rise, idle_pose(0.4), ease_io((lf - 5.0) / 4.5))
        };
    }
    // 52..63: ATTACK 3 (12f: Overhead Heaven-Cleaving Finisher)
    if f < 64.0 {
        let lf = f - 52.0;
        let charge = HeroPose {
            hip_dx: -5.0, hip_dy: -11.0, lean: -0.24, head_nod: -0.1,
            foot_f: [9.0, -11.5], foot_b: [-11.5, -7.5],
            hand_f: [-6.0, -16.5], hand_b: [-1.0, -14.5],
            elbow_f_sign: -1.0, elbow_b_sign: -1.0,
            sword_ang: -2.28, two_hand: true, wind: 1.05, lift: 1.1, flut: 1.35, sin_phase: lf * 1.0, glow_sword: 1.45, ghosts: 1,
        };
        let slam = HeroPose {
            hip_dx: 11.5, hip_dy: 7.5, lean: 0.42, head_nod: 0.08,
            foot_f: [17.5, 0.0], foot_b: [-15.5, 0.0],
            hand_f: [19.0, 13.0], hand_b: [14.0, 11.0],
            elbow_f_sign: -1.0, elbow_b_sign: -1.0,
            sword_ang: 0.48, two_hand: true, wind: 1.45, lift: 0.7, flut: 1.45, sin_phase: lf * 1.2 + 2.0, glow_sword: 1.65, ghosts: 2,
        };
        return if lf < 4.0 {
            blend_pose(idle_pose(0.0), charge, ease_out(lf / 4.0))
        } else if lf < 6.0 {
            blend_pose(charge, slam, ease_out((lf - 4.0) / 2.0))
        } else {
            blend_pose(slam, idle_pose(0.0), ease_io((lf - 6.0) / 5.5))
        };
    }
    // 64..71: DASH (8f: Sinusoidal Phantom Step)
    let lf = f - 64.0;
    let u = lf / 7.0;
    let sin_arc = (u * PI).sin();
    HeroPose {
        hip_dx: -6.0 + u * 16.0,
        hip_dy: -3.0 - (u * TAU).sin() * 4.2,
        lean: 0.46,
        head_nod: -0.1,
        foot_f: [11.0, -6.5 - sin_arc * 3.0],
        foot_b: [-16.0, -3.5 - sin_arc * 2.0],
        hand_f: [-15.5, 8.0],
        hand_b: [13.0, 7.5],
        elbow_f_sign: 1.0,
        elbow_b_sign: -1.0,
        sword_ang: 2.86,
        two_hand: false,
        wind: 1.65,
        lift: 0.85,
        flut: 1.55,
        sin_phase: lf * 1.35,
        glow_sword: 1.15,
        ghosts: 2,
    }
}

// ---- Custom High-Detail Multi-Material Pixel Character Rasterizer
struct CharBuf {
    w: usize,
    h: usize,
    mat: Vec<u8>,   // 0 = empty, 1..=10 material ID
    tone: Vec<i8>,  // 0..=4 tone index inside material ramp
    part: Vec<u8>,  // part id for internal seam lines
    emit: Vec<f64>, // additive glow intensity per pixel
}

impl CharBuf {
    fn new(w: usize, h: usize) -> Self {
        let n = w * h;
        Self { w, h, mat: vec![0; n], tone: vec![-1; n], part: vec![0; n], emit: vec![0.0; n] }
    }

    fn stamp_mask<F>(&mut self, x0: f64, y0: f64, x1: f64, y1: f64, mat: u8, base: i8, part: u8, emit: f64, f: F)
    where
        F: Fn(f64, f64) -> bool,
    {
        let xa = (x0.floor() as i64).clamp(1, (self.w - 2) as i64) as usize;
        let xb = (x1.ceil() as i64).clamp(1, (self.w - 2) as i64) as usize;
        let ya = (y0.floor() as i64).clamp(1, (self.h - 2) as i64) as usize;
        let yb = (y1.ceil() as i64).clamp(1, (self.h - 2) as i64) as usize;
        if xa > xb || ya > yb {
            return;
        }
        let bw = xb - xa + 1;
        let bh = yb - ya + 1;
        let mut m = vec![false; bw * bh];
        for j in 0..bh {
            let py = (ya + j) as f64 + 0.5;
            for i in 0..bw {
                let px = (xa + i) as f64 + 0.5;
                m[j * bw + i] = f(px, py);
            }
        }
        // Beanfx neighbour shading: +1 top-left rim highlight, -1 bottom-right core shadow!
        for j in 0..bh {
            for i in 0..bw {
                if !m[j * bw + i] {
                    continue;
                }
                let ul = i > 0 && j > 0 && m[(j - 1) * bw + (i - 1)];
                let dr = i + 1 < bw && j + 1 < bh && m[(j + 1) * bw + (i + 1)];
                let mut t = base;
                if !ul {
                    t = (t + 1).min(4);
                } else if !dr {
                    t = (t - 1).max(0);
                }
                let idx = (ya + j) * self.w + (xa + i);
                self.mat[idx] = mat;
                self.tone[idx] = t;
                self.part[idx] = part;
                if emit > self.emit[idx] {
                    self.emit[idx] = emit;
                }
            }
        }
    }

    fn capsule(&mut self, a: P, b: P, ra: f64, rb: f64, mat: u8, base: i8, part: u8, emit: f64) {
        let rmax = ra.max(rb) + 1.5;
        let (x0, x1) = (a[0].min(b[0]) - rmax, a[0].max(b[0]) + rmax);
        let (y0, y1) = (a[1].min(b[1]) - rmax, a[1].max(b[1]) + rmax);
        let (ex, ey) = (b[0] - a[0], b[1] - a[1]);
        let den = (ex * ex + ey * ey).max(1e-9);
        self.stamp_mask(x0, y0, x1, y1, mat, base, part, emit, |px, py| {
            let h = np::clip(((px - a[0]) * ex + (py - a[1]) * ey) / den, 0.0, 1.0);
            let r = ra + (rb - ra) * h;
            np::hypot(px - a[0] - ex * h, py - a[1] - ey * h) <= r
        });
    }

    fn ellipse(&mut self, c: P, rx: f64, ry: f64, rot: f64, mat: u8, base: i8, part: u8, emit: f64) {
        let big = rx.max(ry) + 1.5;
        let (cr, sr) = (rot.cos(), rot.sin());
        self.stamp_mask(c[0] - big, c[1] - big, c[0] + big, c[1] + big, mat, base, part, emit, |px, py| {
            let dx = px - c[0];
            let dy = py - c[1];
            let lx = dx * cr + dy * sr;
            let ly = -dx * sr + dy * cr;
            (lx / rx) * (lx / rx) + (ly / ry) * (ly / ry) <= 1.0
        });
    }

    fn poly(&mut self, pts: &[P], mat: u8, base: i8, part: u8, emit: f64) {
        let mut x0 = 1e9f64;
        let mut x1 = -1e9f64;
        let mut y0 = 1e9f64;
        let mut y1 = -1e9f64;
        for p in pts {
            x0 = x0.min(p[0]);
            x1 = x1.max(p[0]);
            y0 = y0.min(p[1]);
            y1 = y1.max(p[1]);
        }
        self.stamp_mask(x0 - 1.0, y0 - 1.0, x1 + 1.0, y1 + 1.0, mat, base, part, emit, |px, py| {
            let mut inside = false;
            for i in 0..pts.len() {
                let a = pts[i];
                let b = pts[(i + 1) % pts.len()];
                let cross = (a[1] > py) != (b[1] > py);
                if cross {
                    let denom = if (b[1] - a[1]).abs() < 1e-9 { 1e-9 } else { b[1] - a[1] };
                    let xi = (b[0] - a[0]) * (py - a[1]) / denom + a[0];
                    if px < xi {
                        inside = !inside;
                    }
                }
            }
            inside
        });
    }

    /// Multi-segment sinusoidal flowing strand (hair locks, jade ribbons, trailing robe flaps).
    #[allow(clippy::too_many_arguments)]
    fn sin_strand(
        &mut self,
        start: P,
        a0: f64,
        a1: f64,
        len: f64,
        w0: f64,
        w1: f64,
        segs: usize,
        wave: impl Fn(usize, f64) -> f64,
        mat: u8,
        base: i8,
        part: u8,
        emit: f64,
    ) {
        let mut pts = Vec::with_capacity(segs + 1);
        let mut cur = start;
        pts.push(cur);
        let step = len / segs as f64;
        for k in 0..segs {
            let t = k as f64 / (segs - 1).max(1) as f64;
            let ang = a0 + (a1 - a0) * t + wave(k, t) * (0.25 + 0.75 * t);
            cur = [cur[0] + ang.cos() * step, cur[1] + ang.sin() * step];
            pts.push(cur);
        }
        let mut x0 = 1e9f64;
        let mut x1 = -1e9f64;
        let mut y0 = 1e9f64;
        let mut y1 = -1e9f64;
        let rmax = w0.max(w1) + 1.5;
        for p in &pts {
            x0 = x0.min(p[0] - rmax);
            x1 = x1.max(p[0] + rmax);
            y0 = y0.min(p[1] - rmax);
            y1 = y1.max(p[1] + rmax);
        }
        self.stamp_mask(x0, y0, x1, y1, mat, base, part, emit, |px, py| {
            for k in 0..segs {
                let t = k as f64 / segs as f64;
                let r = (w0 + (w1 - w0) * t).max(0.62);
                if seg_d(px, py, pts[k], pts[k + 1]) <= r {
                    return true;
                }
            }
            false
        });
    }

    fn set_px(&mut self, x: f64, y: f64, mat: u8, tone: i8, part: u8, emit: f64) {
        let xi = x.floor() as i64;
        let yi = y.floor() as i64;
        if xi >= 1 && yi >= 1 && (xi as usize) < self.w - 1 && (yi as usize) < self.h - 1 {
            let idx = (yi as usize) * self.w + (xi as usize);
            self.mat[idx] = mat;
            self.tone[idx] = tone;
            self.part[idx] = part;
            self.emit[idx] = emit;
        }
    }

    /// Draw a sleek martial Xianxia sleeve (clamped trailing silk drape + fitted indigo-gold wrist bracer).
    #[allow(clippy::too_many_arguments)]
    fn draw_sleeve(&mut self, sh: P, el: P, ha: P, trail_el: P, trail_ha: P, pose: &HeroPose, is_front: bool, part: u8) {
        let base_o = if is_front { 3 } else { 2 };
        let base_i = if is_front { 2 } else { 1 };
        let base_t = if is_front { 3 } else { 1 };
        let mid_arm = lerp2(el, ha, 0.48);
        let cuff = lerp2(el, ha, 0.56);
        let wrist = lerp2(el, ha, 0.90);

        // Clamp trailing inertia so fast attack swings NEVER stretch the sleeve into a giant wing!
        let raw_tmid = lerp2(trail_el, trail_ha, 0.45);
        let dtx = raw_tmid[0] - mid_arm[0];
        let dty = raw_tmid[1] - mid_arm[1];
        let dlen = np::hypot(dtx, dty);
        let max_lag = 5.5;
        let tmid = if dlen > max_lag {
            [mid_arm[0] + dtx * (max_lag / dlen), mid_arm[1] + dty * (max_lag / dlen)]
        } else {
            raw_tmid
        };

        let wv = (pose.sin_phase * 1.45 + if is_front { 0.0 } else { 1.9 }).sin() * pose.flut;
        let tight = if pose.ghosts > 0 { 0.60 } else { 0.90 };
        let tail = [
            tmid[0] - (5.0 + 4.8 * pose.wind) * tight,
            tmid[1] + (4.2 - 1.8 * pose.lift) * tight + 1.4 * wv,
        ];
        let pit = [lerp1(sh[0], el[0], 0.30) - 1.2, lerp1(sh[1], el[1], 0.30) + 2.8];
        // Pull drop softly backward toward elbow so cuff sweeps gracefully with ZERO 90° box corner!
        let drop = [
            lerp1(cuff[0], tail[0], 0.62) + 0.8 * wv,
            lerp1(cuff[1], tail[1], 0.55) + 2.2 * tight,
        ];
        let sag = [
            (tail[0] + pit[0]) * 0.5 + 0.5,
            tail[1].max(pit[1]) + 1.2 * tight + 0.8 * wv,
        ];

        // Flowing tapered silk drape behind forearm
        let mut outline = vec![sh, el, cuff];
        outline.extend(cs::bez(cuff, drop, tail, 7).into_iter().skip(1));
        let back = cs::bez(tail, sag, pit, 7);
        outline.extend(back[1..back.len() - 1].iter().copied());
        self.poly(&outline, 3, base_o, part, 0.0);

        // Jade trim along outer drape rim
        let trim_pts = cs::bez(cuff, drop, tail, 6);
        for seg in trim_pts.windows(2) {
            self.capsule(seg[0], seg[1], 0.68, 0.58, 5, base_t, part, 0.0);
        }

        // Upper white sleeve volume
        self.capsule(sh, el, 2.5, 2.15, 3, base_o, part, 0.0);
        self.capsule(el, cuff, 2.05, 1.85, 3, base_o, part, 0.0);
        // Fitted martial forearm bracer (deep indigo + gold cuff band) peeking crisply from sleeve!
        self.capsule(cuff, wrist, 1.65, 1.38, 4, base_i, part, 0.0);
        self.capsule(lerp2(cuff, wrist, 0.15), lerp2(cuff, wrist, 0.35), 1.8, 1.75, 6, if is_front { 3 } else { 2 }, part, 0.0);
    }

    /// Blit multi-material pixel character into beanfx Canvas with 1px dark silhouette ink & optional ghost tint.
    fn blit_to(&self, cv: &mut Canvas, alpha_mul: f64, ghost_tint: Option<[f64; 3]>) {
        let pals = [
            pal5(RAMP_HAIR),     // 1
            pal5(RAMP_SKIN),     // 2
            pal5(RAMP_OUTER),    // 3
            pal5(RAMP_INNER),    // 4
            pal5(RAMP_RIBBON),   // 5
            pal5(RAMP_GOLD),     // 6
            pal5(RAMP_BOOT),     // 7
            pal5(RAMP_BLADE),    // 8
            pal5(RAMP_SCABBARD), // 9
        ];
        let ink = hex(INK_HEX);
        let eye_j = hex(EYE_JADE);
        let eye_w = hex(EYE_WHITE);
        let grip_c = hex(GRIP_CRIMSON);

        // 1px outer silhouette ink ring (skip on ghost afterimages so ghosts stay ethereal)
        if ghost_tint.is_none() {
            for y in 1..self.h - 1 {
                for x in 1..self.w - 1 {
                    let idx = y * self.w + x;
                    if self.mat[idx] != 0 {
                        continue;
                    }
                    let touch = self.mat[idx - 1] != 0
                        || self.mat[idx + 1] != 0
                        || self.mat[idx - self.w] != 0
                        || self.mat[idx + self.w] != 0;
                    if touch {
                        cv.px(y, x, ink, alpha_mul);
                    }
                }
            }
        }

        // Fill body pixels + internal part seam darkening + additive emissive glow
        for y in 1..self.h - 1 {
            for x in 1..self.w - 1 {
                let idx = y * self.w + x;
                let m = self.mat[idx];
                if m == 0 {
                    continue;
                }
                let t = (self.tone[idx].clamp(0, 4)) as usize;
                let mut rgb = match m {
                    1..=9 => pals[(m - 1) as usize][t],
                    10 => eye_j,
                    11 => eye_w,
                    12 => grip_c,
                    _ => ink,
                };
                // Subtle internal seam where distinct body parts overlap
                if ghost_tint.is_none() && m <= 9 {
                    let p = self.part[idx];
                    if (self.part[idx + 1] != 0 && self.part[idx + 1] != p)
                        || (self.part[idx + self.w] != 0 && self.part[idx + self.w] != p)
                    {
                        rgb = [rgb[0] * 0.72, rgb[1] * 0.72, rgb[2] * 0.75];
                    }
                }
                if let Some(gt) = ghost_tint {
                    rgb = [
                        lerp1(rgb[0], gt[0], 0.72),
                        lerp1(rgb[1], gt[1], 0.72),
                        lerp1(rgb[2], gt[2], 0.72),
                    ];
                }
                cv.px(y, x, rgb, alpha_mul);
                if self.emit[idx] > 0.01 && ghost_tint.is_none() {
                    cv.glow(x as f64 + 0.5, y as f64 + 0.5, 4.2, self.emit[idx] * 0.14);
                }
            }
        }
    }
}

/// Draw the full detailed Thanh Vân Kiếm Tu at `pose` (with `trail` pose for lagging cloth!).
fn render_hero(pose: HeroPose, trail: HeroPose, anchor: P) -> (CharBuf, P, P) {
    let mut cb = CharBuf::new(W, H);
    let hip = [anchor[0] + pose.hip_dx, anchor[1] - 28.0 + pose.hip_dy];
    let sl = pose.lean.sin();
    let cl = pose.lean.cos();
    let up = |dist: f64| [hip[0] + sl * dist, hip[1] - cl * dist];
    let chest = up(16.0);
    let sh_center = up(21.5);
    let neck = up(24.5);
    let head_lean = pose.lean * 0.55 + pose.head_nod;
    let head = [neck[0] + head_lean.sin() * 7.8, neck[1] - head_lean.cos() * 7.8];

    // Shoulders & hips in 3/4 side-profile facing right (+x)
    let sh_b = [sh_center[0] - 4.2, sh_center[1] + 0.8];
    let sh_f = [sh_center[0] + 3.6, sh_center[1] + 0.4];
    let hip_b = [hip[0] - 2.6, hip[1] + 1.0];
    let hip_f = [hip[0] + 2.4, hip[1] + 1.0];

    // 2-bone IK legs (thigh = 14.5px, shin = 14.0px -> total ~64px tall 1:5.5 heroic Xianxia!)
    let target_fb = [anchor[0] + pose.foot_b[0], anchor[1] + pose.foot_b[1] - 2.0];
    let target_ff = [anchor[0] + pose.foot_f[0], anchor[1] + pose.foot_f[1] - 2.0];
    let (knee_b, ankle_b) = solve_ik(hip_b, target_fb, 14.5, 14.0, -1.0);
    let (knee_f, ankle_f) = solve_ik(hip_f, target_ff, 14.5, 14.0, -1.0);

    // 2-bone IK arms (upper = 11.0px, fore = 10.5px)
    let hb_t = [sh_center[0] + pose.hand_b[0], sh_center[1] + pose.hand_b[1]];
    let hf_t = [sh_center[0] + pose.hand_f[0], sh_center[1] + pose.hand_f[1]];
    let (el_b, ha_b) = solve_ik(sh_b, hb_t, 11.0, 10.5, pose.elbow_b_sign);
    let (el_f, ha_f) = solve_ik(sh_f, hf_t, 11.0, 10.5, pose.elbow_f_sign);

    // Trailing arm positions for wide lagging Bezier sleeves!
    let t_hip = [anchor[0] + trail.hip_dx, anchor[1] - 28.0 + trail.hip_dy];
    let t_sh = [t_hip[0] + trail.lean.sin() * 21.5, t_hip[1] - trail.lean.cos() * 21.5];
    let (tel_b, tha_b) = solve_ik(
        [t_sh[0] - 4.2, t_sh[1] + 0.8],
        [t_sh[0] + trail.hand_b[0], t_sh[1] + trail.hand_b[1]],
        11.0, 10.5, trail.elbow_b_sign,
    );
    let (tel_f, tha_f) = solve_ik(
        [t_sh[0] + 3.6, t_sh[1] + 0.4],
        [t_sh[0] + trail.hand_f[0], t_sh[1] + trail.hand_f[1]],
        11.0, 10.5, trail.elbow_f_sign,
    );

    // 1. BACK LAYER: Immortal Silk Ribbons (Tiên Đái) + 6 Flowing Sinusoidal Long Hair Locks + Scabbard
    for r in 0..2usize {
        let rf = r as f64;
        let a0 = (148.0 - rf * 16.0).to_radians();
        let a1 = a0 + (18.0 + rf * 10.0).to_radians() * pose.lift;
        let len = 34.0 + rf * 9.0 + pose.wind * 11.0;
        let ph = pose.sin_phase;
        let fl = pose.flut;
        cb.sin_strand(
            [sh_center[0] - 3.0 - rf * 1.5, sh_center[1] + 2.0 + rf * 2.0],
            a0, a1, len, 2.2, 0.7, 12,
            move |k, _| fl * (0.45 * (k as f64 * 0.58 - ph + rf * 2.1).sin() + 0.18 * (k as f64 * 1.25 - ph * 2.0 + rf).sin()),
            5, if r == 0 { 3 } else { 2 }, 1, 0.25,
        );
    }

    // Lush back-hair volume base behind skull & nape so sinusoidal locks flow naturally (never twiggy!)
    cb.capsule([head[0] - 2.2, head[1] - 4.0], [head[0] - 5.5 - pose.wind * 2.5, head[1] + 5.0], 3.8, 2.4, 1, 1, 2, 0.0);
    // 6 Multi-Frequency Sinusoidal Long Back Hair Locks
    for j in 0..6usize {
        let jf = j as f64;
        let a0 = (108.0 + jf * 7.5 + pose.wind * 24.0).to_radians();
        let a1 = a0 + (22.0 + jf * 5.5).to_radians() * (0.3 + pose.lift);
        let len = 24.0 + ((j * 7) % 10) as f64 + pose.wind * 8.0;
        let ph = pose.sin_phase;
        let fl = pose.flut;
        cb.sin_strand(
            [head[0] - 3.4 - jf * 0.45, head[1] - 3.0 + jf * 1.4],
            a0, a1, len, 2.55, 0.65, 11,
            move |k, _| fl * (0.36 * (k as f64 * 0.55 - ph + jf * 1.3).sin() + 0.14 * (k as f64 * 1.35 - ph * 1.8).sin()),
            1, if j % 2 == 0 { 2 } else { 1 }, 2, 0.0,
        );
    }

    // Jade sword scabbard slung cleanly diagonally behind back shoulder & rear hip
    let sc_a = [chest[0] - 2.0, chest[1] - 8.5];
    let sc_b = [hip[0] - 16.5, hip[1] + 10.5];
    cb.capsule(sc_a, sc_b, 1.45, 1.15, 9, 2, 3, 0.0);
    cb.capsule(lerp2(sc_a, sc_b, 0.05), lerp2(sc_a, sc_b, 0.16), 1.8, 1.8, 6, 3, 3, 0.0);

    // 2. FAR ARM + WIDE BEZIER SLEEVE + FAR HAND
    cb.draw_sleeve(sh_b, el_b, ha_b, tel_b, tha_b, &pose, false, 4);
    cb.ellipse(ha_b, 1.8, 1.7, 0.0, 2, 2, 4, 0.0);

    // 3. BACK & FRONT LEGS + MARTIAL BOOTS (2-Bone IK!)
    let draw_leg = |cb: &mut CharBuf, hp: P, kn: P, ak: P, is_front: bool, part: u8| {
        let tb = if is_front { 2 } else { 1 };
        let bb = if is_front { 2 } else { 1 };
        cb.capsule(hp, kn, 3.3, 2.5, 4, tb, part, 0.0);
        cb.capsule(kn, ak, 2.35, 1.75, 7, bb, part, 0.0);
        // Boot toe facing right
        cb.capsule([ak[0] - 1.2, ak[1] + 1.0], [ak[0] + 4.4, ak[1] + 1.4], 1.7, 1.35, 7, bb, part, 0.0);
        // Gold ankle greave band
        cb.capsule(lerp2(kn, ak, 0.25), lerp2(kn, ak, 0.36), 2.35, 2.25, 6, if is_front { 3 } else { 2 }, part, 0.0);
    };
    draw_leg(&mut cb, hip_b, knee_b, ankle_b, false, 5);

    // 4. TRAILING SINUSOIDAL ROBE FLAPS (3 layered panels behind hips)
    for (j, (dx, dy, ln, w0)) in [(-4.0, 1.0, 22.0, 4.0), (-5.5, 3.0, 26.0, 4.6), (-3.0, 5.0, 19.0, 3.4)].into_iter().enumerate() {
        let jf = j as f64;
        let a0 = (118.0 + pose.wind * 34.0 - jf * 6.0).to_radians();
        let a1 = a0 + (18.0 + jf * 8.0).to_radians() * pose.lift;
        let ph = pose.sin_phase;
        let fl = pose.flut;
        cb.sin_strand(
            [hip[0] + dx, hip[1] + dy],
            a0, a1, ln * (0.85 + 0.25 * pose.wind), w0, 1.3, 10,
            move |k, _| fl * 0.45 * (k as f64 * 0.65 - ph + jf * 1.9).sin(),
            3, if j == 1 { 3 } else { 2 }, 6, 0.0,
        );
    }

    draw_leg(&mut cb, hip_f, knee_f, ankle_f, true, 7);

    // 5. LAYERED XIANXIA TORSO, CROSSED LAPEL, WAIST SASH & JADE PENDANT
    let torso_poly = [
        [sh_center[0] - 6.6, sh_center[1] - 0.5],
        [sh_center[0] + 6.4, sh_center[1] - 0.5],
        [hip[0] + 5.2, hip[1] + 2.0],
        [hip[0] - 5.4, hip[1] + 2.0],
    ];
    cb.poly(&torso_poly, 3, 3, 8, 0.0);
    // Front lower robe tabard (splits dynamically around legs with sine wave!)
    let hem_sway = (pose.sin_phase + 0.6).sin() * 2.2 * pose.flut - pose.wind * 4.5;
    let tabard = [
        [hip[0] - 4.2, hip[1] + 1.5],
        [hip[0] + 5.0, hip[1] + 1.5],
        [hip[0] + 6.8 + hem_sway * 0.5, hip[1] + 19.0],
        [hip[0] - 5.8 + hem_sway, hip[1] + 19.5],
    ];
    cb.poly(&tabard, 3, 3, 9, 0.0);
    // Inner jade-emerald vertical stripe down tabard
    cb.capsule([hip[0] + 0.8, hip[1] + 2.5], [hip[0] + 1.2 + hem_sway * 0.7, hip[1] + 18.0], 1.5, 1.3, 5, 2, 9, 0.0);
    // Crossed V-collar lapel
    cb.capsule([sh_center[0] - 2.4, sh_center[1] - 0.8], [chest[0] + 3.8, chest[1] + 7.5], 1.4, 1.15, 5, 3, 8, 0.0);
    cb.capsule([sh_center[0] + 3.2, sh_center[1] - 0.8], [chest[0] - 1.4, chest[1] + 6.0], 1.2, 1.0, 4, 2, 8, 0.0);
    // Broad waist sash + golden belt clasp + luminous jade pendant
    cb.capsule([hip[0] - 5.4, hip[1] + 0.5], [hip[0] + 5.4, hip[1] + 0.5], 2.2, 2.2, 4, 2, 10, 0.0);
    cb.ellipse([hip[0] + 1.8, hip[1] + 0.5], 2.2, 1.9, 0.0, 6, 3, 10, 0.15);
    cb.set_px(hip[0] + 1.8, hip[1] + 0.5, 10, 4, 10, 0.55);
    // Shoulder pauldrons (jade-trimmed layered silk-steel)
    cb.ellipse([sh_b[0] - 0.8, sh_b[1] - 0.8], 3.8, 2.6, -0.25, 6, 2, 11, 0.0);
    cb.ellipse([sh_f[0] + 0.8, sh_f[1] - 0.8], 4.2, 2.8, 0.2, 6, 3, 11, 0.0);

    // 6. NECK, HEAD, EXPRESSIVE FACE, LUMINOUS EYES, TOPKNOT & LOTUS CROWN
    cb.capsule([sh_center[0], sh_center[1] - 0.5], [neck[0], neck[1] - 2.0], 2.2, 2.0, 2, 2, 12, 0.0);
    cb.ellipse(head, 5.8, 6.2, head_lean, 2, 3, 13, 0.0);
    // Crisp sculpted hair crown (high above eyebrows so face & jade eyes stay 100% uncovered!)
    cb.ellipse([head[0] - 1.4, head[1] - 2.6], 6.0, 4.9, head_lean - 0.12, 1, 2, 14, 0.0);
    // Specular indigo hair sheen along top of crown
    cb.capsule([head[0] - 4.0, head[1] - 6.0], [head[0] + 1.5, head[1] - 6.4], 1.1, 0.85, 1, 3, 14, 0.0);
    // Side hair framing ear behind cheek (leaves jawline & eye super clean!)
    cb.capsule([head[0] - 1.5, head[1] - 2.2], [head[0] - 2.4, head[1] + 4.8], 1.7, 0.95, 1, 2, 14, 0.0);
    // Two fluttering temple hair wisps flanking the brow & ear
    for j in 0..2usize {
        let jf = j as f64;
        let ph = pose.sin_phase;
        let fl = pose.flut;
        let sx = if j == 0 { head[0] + 3.2 } else { head[0] - 1.4 };
        cb.sin_strand(
            [sx, head[1] - 5.2],
            (108.0 + jf * 10.0 + pose.wind * 18.0).to_radians(),
            (130.0 + pose.wind * 22.0).to_radians(),
            7.2 + jf * 2.5, 1.0, 0.42, 6,
            move |k, _| fl * 0.28 * (k as f64 * 0.8 - ph + jf).sin(),
            1, 3, 14, 0.0,
        );
    }
    // Topknot bun + ornate Golden Lotus Crown + Solid Jade Hairpin (subtle 1px tip glint, NO halo blob!)
    let bun = [head[0] - 2.0, head[1] - 7.4];
    cb.ellipse(bun, 2.8, 2.6, head_lean, 1, 2, 15, 0.0);
    cb.ellipse([bun[0] + 0.2, bun[1] + 1.3], 2.7, 1.5, head_lean, 6, 3, 15, 0.0);
    cb.capsule([bun[0] - 4.4, bun[1] - 0.1], [bun[0] + 3.8, bun[1] - 1.8], 0.65, 0.65, 5, 3, 15, 0.0);
    cb.set_px(bun[0] + 4.0, bun[1] - 1.9, 10, 4, 15, 0.25);

    // Expressive glowing 3/4 jade-cyan eyes + crisp dark brow + subtle nose/jaw highlight
    let ex = head[0] + 3.1;
    let ey = head[1] + 0.1;
    cb.set_px(ex - 1.0, ey - 1.0, 1, 0, 13, 0.0);
    cb.set_px(ex, ey - 1.0, 1, 0, 13, 0.0);
    cb.set_px(ex + 1.0, ey - 1.0, 1, 0, 13, 0.0);
    cb.set_px(ex, ey, 11, 4, 13, 0.18);
    cb.set_px(ex + 1.0, ey, 10, 4, 13, 0.55);
    cb.set_px(ex, ey + 1.0, 10, 4, 13, 0.35);
    cb.set_px(ex + 1.0, ey + 1.0, 1, 1, 13, 0.0);

    // 7. THANH VÂN SPIRIT SWORD (held in front hand, detailed hilt + lotus guard + luminous tapered blade!)
    let (ca, sa) = (pose.sword_ang.cos(), pose.sword_ang.sin());
    let perp = [-sa, ca];
    let pt_sw = |along: f64, across: f64| [ha_f[0] + ca * along + perp[0] * across, ha_f[1] + sa * along + perp[1] * across];
    // Pommel + Crimson Grip
    let pom = pt_sw(-6.5, 0.0);
    cb.capsule(pom, pt_sw(2.5, 0.0), 1.05, 1.05, 12, 2, 16, 0.0);
    cb.ellipse(pom, 1.4, 1.4, 0.0, 6, 3, 16, 0.0);
    // Flowing crimson-silk sword tassel (Kiếm Tuệ) from pommel (sinusoidal!)
    let ph = pose.sin_phase;
    let fl = pose.flut;
    cb.sin_strand(
        pom, (125.0 + pose.wind * 25.0).to_radians(), (155.0 + pose.wind * 20.0).to_radians(),
        8.5, 0.9, 0.45, 6,
        move |k, _| fl * 0.45 * (k as f64 * 0.9 - ph * 1.4).sin(),
        12, 2, 16, 0.0,
    );
    // Winged Golden Crossguard + inlaid jade gem
    cb.capsule(pt_sw(2.8, -4.8), pt_sw(2.8, 4.8), 1.15, 1.15, 6, 3, 16, 0.0);
    cb.ellipse(pt_sw(3.0, 0.0), 1.5, 1.5, 0.0, 10, 4, 16, 0.45);
    // Tapered Spirit Blade (32px long, glowing core ridge!)
    let blade_len = 32.0;
    let tip = pt_sw(3.5 + blade_len, 0.0);
    let blade_poly = [
        pt_sw(3.5, -2.1),
        pt_sw(3.5 + blade_len * 0.82, -1.6),
        tip,
        pt_sw(3.5 + blade_len * 0.82, 1.6),
        pt_sw(3.5, 2.1),
    ];
    cb.poly(&blade_poly, 8, 3, 16, pose.glow_sword * 0.42);
    // White-hot central blade fuller
    cb.capsule(pt_sw(4.8, 0.0), pt_sw(3.5 + blade_len * 0.88, 0.0), 0.72, 0.35, 8, 4, 16, pose.glow_sword * 0.78);

    // 8. FRONT ARM + MARTIAL SLEEVE + FRONT HAND (wrapping over sword grip!)
    cb.draw_sleeve(sh_f, el_f, ha_f, tel_f, tha_f, &pose, true, 17);
    cb.ellipse(ha_f, 1.9, 1.8, 0.0, 2, 3, 17, 0.0);
    if pose.two_hand {
        cb.ellipse(pt_sw(-3.5, 0.0), 1.8, 1.7, 0.0, 2, 2, 17, 0.0);
    }

    (cb, ha_f, tip)
}

/// Draw massive, razor-sharp multi-layered beanfx Dual-Buffer Jade Sword-Qi Crescent Arc!
/// `u` in 0..1: impact hits around u=0.16..0.25 with FULL sweeping crescent ending right at `a1`!
#[allow(clippy::too_many_arguments)]
fn draw_slash_arc(
    cv: &mut Canvas,
    center: P,
    rx: f64,
    ry: f64,
    a0: f64,
    a1: f64,
    u: f64,
    width_scale: f64,
    double_ring: bool,
    seed: u64,
) {
    if u < 0.0 || u >= 1.0 {
        return;
    }
    let fade = (1.0 - u).powf(0.75);
    // Instant snap-open so the hit-frame (u ~ 0.18) displays the FULL dramatic sweeping blade crescent!
    let head_u = (0.58 + u * 2.4).min(1.0);
    let tail_u = ((u - 0.14) * 1.18).clamp(0.0, 0.92);
    if head_u <= tail_u + 0.02 {
        return;
    }
    let head = lerp1(a0, a1, head_u);
    let tail = lerp1(a0, a1, tail_u);
    let steps = 28;
    let c_ink = hex("#0b3b3c");
    let c_deep = hex("#14786e");
    let c_mid = hex("#3ef2d2");
    let c_bright = hex("#b8fff0");
    let c_hot = hex("#ffffff");

    // 1. Precompute smooth crescent spine + widths, then render in 4 clean passes (ZERO banding!)
    let mut segs: Vec<(P, P, P, P, f64, f64)> = Vec::with_capacity(steps);
    for i in 0..steps {
        let t0 = i as f64 / steps as f64;
        let t1 = (i + 1) as f64 / steps as f64;
        let ang0 = lerp1(tail, head, t0);
        let ang1 = lerp1(tail, head, t1);
        let rib0 = (t0 * PI * 3.5 - u * 11.0).sin() * 1.3 * fade;
        let rib1 = (t1 * PI * 3.5 - u * 11.0).sin() * 1.3 * fade;
        let p0 = [center[0] + ang0.cos() * (rx + rib0), center[1] + ang0.sin() * (ry + rib0 * 0.75)];
        let p1 = [center[0] + ang1.cos() * (rx + rib1), center[1] + ang1.sin() * (ry + rib1 * 0.75)];
        let env = (t1.powf(0.65) * (1.0 - t1 * 0.15) * (t1 * PI).sin().powf(0.45)).clamp(0.0, 1.0);
        let wd = (env * 8.2 * width_scale * fade).max(0.8);
        let rim0 = [center[0] + ang0.cos() * (rx + wd * 0.34), center[1] + ang0.sin() * (ry + wd * 0.34)];
        let rim1 = [center[0] + ang1.cos() * (rx + wd * 0.34), center[1] + ang1.sin() * (ry + wd * 0.34)];
        segs.push((p0, p1, rim0, rim1, wd, t1));
    }
    for &(p0, p1, _, _, wd, _) in &segs {
        cv.thick(p0, p1, wd + 2.0, c_ink, fade * 0.62);
    }
    for &(p0, p1, _, _, wd, _) in &segs {
        cv.thick(p0, p1, wd + 0.8, c_deep, fade * 0.88);
    }
    for &(p0, p1, _, _, wd, _) in &segs {
        cv.thick(p0, p1, wd * 0.76, c_mid, fade * 0.96);
    }
    for (i, &(_, p1, rim0, rim1, wd, t1)) in segs.iter().enumerate() {
        if t1 > 0.22 {
            cv.thick(rim0, rim1, (wd * 0.38).max(0.9), c_bright, fade);
        }
        if t1 > 0.48 {
            cv.thick(rim0, rim1, (wd * 0.22).max(0.7), c_hot, fade);
        }
        if i % 3 == 0 {
            cv.glow(p1[0], p1[1], 8.5 + wd, fade * 0.28);
        }
    }

    // 2. Inner secondary sinusoidal qi filament (gives iconic layered Xianxia sword-wave detail!)
    let irx = rx * 0.78;
    let iry = ry * 0.78;
    for i in 0..20 {
        let t0 = i as f64 / 20.0;
        let t1 = (i + 1) as f64 / 20.0;
        let ang0 = lerp1(tail, head, t0);
        let ang1 = lerp1(tail, head, t1);
        let w0 = (t0 * TAU * 2.0 - u * 12.0).sin() * 2.2;
        let w1 = (t1 * TAU * 2.0 - u * 12.0).sin() * 2.2;
        let q0 = [center[0] + ang0.cos() * (irx + w0), center[1] + ang0.sin() * (iry + w0)];
        let q1 = [center[0] + ang1.cos() * (irx + w1), center[1] + ang1.sin() * (iry + w1)];
        cv.thick(q0, q1, (1.4 * fade).max(0.6), c_bright, fade * 0.72);
    }

    // 3. Optional outer golden-jade dragon shock-crescent for Attack 3 Finisher!
    if double_ring {
        let orx = rx + 6.5 + u * 5.0;
        let ory = ry + 5.5 + u * 4.0;
        let c_gold = hex("#ffe68a");
        for i in 0..22 {
            let t0 = i as f64 / 22.0;
            let t1 = (i + 1) as f64 / 22.0;
            if t1 < 0.2 {
                continue;
            }
            let ang0 = lerp1(tail, head, t0);
            let ang1 = lerp1(tail, head, t1);
            let q0 = [center[0] + ang0.cos() * orx, center[1] + ang0.sin() * ory];
            let q1 = [center[0] + ang1.cos() * orx, center[1] + ang1.sin() * ory];
            cv.thick(q0, q1, (1.6 * fade).max(0.65), c_gold, fade * 0.85);
            if i % 4 == 0 {
                cv.glow(q1[0], q1[1], 7.0, fade * 0.24);
            }
        }
    }

    // 4. Seeded flying jade sparks & razor petals peeling off the arc
    for s in 0..14u64 {
        let r1 = hash01(seed, s * 3 + 1);
        let r2 = hash01(seed, s * 3 + 2);
        let ang = lerp1(tail, head, r1);
        let dist = 2.0 + u * (6.0 + r2 * 13.0);
        let sx = (center[0] + ang.cos() * (rx + dist)).clamp(8.0, W as f64 - 8.0);
        let sy = (center[1] + ang.sin() * (ry + dist * 0.75) + u * u * 5.0).clamp(8.0, H as f64 - 8.0);
        let sc = if s % 3 == 0 { c_hot } else { c_mid };
        cv.ellipse(sx, sy, 1.05, 1.05, sc, fade);
        if s % 3 == 0 {
            cv.glow(sx, sy, 4.5, fade * 0.30);
        }
    }
}

struct HeroFx;

impl Effect for HeroFx {
    fn spec(&self) -> Spec {
        let mut sp = Spec::new(env!("CARGO_PKG_NAME"), W, H, N, FPS);
        sp.pivot = PIVOT;
        sp.hold = true;
        sp.trim = None;
        sp.edge_fade = 5.0;
        sp.glow = "medium".into();
        sp.clarity = "clear".into();
        sp.light_ramp = vec!["#0d3b38".into(), "#20a896".into(), "#8cfce6".into(), "#ffffff".into()];
        sp.states = vec![
            ("idle".into(), [0, 11]),
            ("run".into(), [12, 23]),
            ("jump".into(), [24, 31]),
            ("attack1".into(), [32, 41]),
            ("attack2".into(), [42, 51]),
            ("attack3".into(), [52, 63]),
            ("dash".into(), [64, 71]),
        ];
        sp.hits = vec![
            ex::hit(36, FPS, ex::Hit { freeze: Some(0.05), shake: Some(2.5), push: Some(5.0), dir: Some(0.0), ..Default::default() }),
            ex::hit(46, FPS, ex::Hit { freeze: Some(0.05), shake: Some(3.0), push: Some(6.0), dir: Some(-35.0), ..Default::default() }),
            ex::hit(57, FPS, ex::Hit { freeze: Some(0.09), shake: Some(5.0), push: Some(10.0), dir: Some(20.0), ..Default::default() }),
        ];
        sp.pick = vec![0, 6, 14, 19, 27, 36, 46, 55, 57, 60, 66, 69];
        sp
    }

    fn draw(&self, cv: &mut Canvas, f: usize, seed: u64, layer: Layer) -> Result<(), String> {
        if layer != Layer::Effect {
            return Ok(());
        }
        let ft = f as f64;
        let pose = pose_for_frame(ft);
        // Trailing pose from 2.2 frames earlier so Bezier sleeves & cloth naturally lag!
        let trail_f = if f < 12 {
            (ft - 2.0).rem_euclid(12.0)
        } else if f < 24 {
            12.0 + (ft - 12.0 - 2.0).rem_euclid(12.0)
        } else {
            (ft - 2.0).max(0.0)
        };
        let trail = pose_for_frame(trail_f);

        // Soft ground contact shadow under hero
        let shadow_r = (13.0 * (1.0 + pose.hip_dy.min(0.0) / 48.0)).clamp(6.0, 15.0);
        cv.ellipse(PIVOT[0] + pose.hip_dx * 0.7, PIVOT[1] + 1.0, shadow_r, 3.2, hex("#0a1218"), 0.48);

        // Phantom jade-lit sinusoidal afterimages during attacks & dash
        let ghost_tint = hex("#45e6c8");
        for g in (1..=pose.ghosts).rev() {
            let gf = (ft - g as f64 * 1.4).max(0.0);
            let gp = pose_for_frame(gf);
            let gt = pose_for_frame((gf - 1.5).max(0.0));
            let (gbuf, _, _) = render_hero(gp, gt, [PIVOT[0] - g as f64 * 7.5, PIVOT[1]]);
            gbuf.blit_to(cv, 0.36 / g as f64, Some(ghost_tint));
        }

        // Main Hero Body & Spirit Sword
        let (buf, _hand, tip) = render_hero(pose, trail, PIVOT);
        buf.blit_to(cv, 1.0, None);

        // Soft ambient sword-tip qi glow
        cv.glow(tip[0], tip[1], 7.5, 0.22 * pose.glow_sword);

        // State-specific 100% beanfx Dual-Buffer VFX!
        // Idle gentle orbiting sinusoidal jade qi motes
        if f < 12 {
            let u = ft / 12.0;
            for i in 0..4u64 {
                let ph = (u + i as f64 * 0.25) % 1.0;
                let ang = ph * TAU + i as f64 * 1.4;
                let mx = PIVOT[0] + ang.cos() * (18.0 + (ph * PI).sin() * 5.0);
                let my = PIVOT[1] - 10.0 - ph * 44.0;
                let a = (ph * PI).sin() * 0.85;
                cv.ellipse(mx, my, 1.0, 1.0, hex("#c7fff4"), a);
                cv.glow(mx, my, 4.5, a * 0.24);
            }
        }
        // Run ground dust puffs at foot strike frames
        if (12..24).contains(&f) {
            let lf = (f - 12) % 6;
            let u = lf as f64 / 6.0;
            let fade = 1.0 - u;
            cv.ellipse(PIVOT[0] - 12.0 - u * 16.0, PIVOT[1] - 2.0 - u * 5.0, 3.8 * fade + 0.8, 2.2 * fade + 0.6, hex("#a8c2bd"), 0.55 * fade);
            cv.ellipse(PIVOT[0] - 18.0 - u * 20.0, PIVOT[1] - 1.0 - u * 3.0, 2.4 * fade + 0.5, 1.6 * fade + 0.4, hex("#e3f5f0"), 0.4 * fade);
        }
        // Attack 1: Horizontal-Diagonal Jade Crescent Slash (full sweep on impact frame 36!)
        if (35..41).contains(&f) {
            let u = (ft - 35.0) / 5.5;
            draw_slash_arc(
                cv,
                [PIVOT[0] + 18.0, PIVOT[1] - 32.0],
                46.0, 18.0, -1.65, 0.58, u, 1.05, false, seed + 101,
            );
        }
        // Attack 2: Rising Dragon Uppercut Arc (sweeps low-front -> high overhead on impact frame 46!)
        if (45..51).contains(&f) {
            let u = (ft - 45.0) / 5.5;
            draw_slash_arc(
                cv,
                [PIVOT[0] + 16.0, PIVOT[1] - 38.0],
                40.0, 36.0, 1.15, -1.35, u, 1.15, false, seed + 202,
            );
        }
        // Attack 3: Overhead Heaven-Cleaving Dragon Finisher (double jade+gold crescent + ground shockwave!)
        if (53..57).contains(&f) {
            let u = (ft - 53.0) / 4.0;
            cv.glow(PIVOT[0] - 2.0, PIVOT[1] - 58.0, 14.0 + u * 8.0, 0.32 + u * 0.24);
        }
        if (56..63).contains(&f) {
            let u = (ft - 56.0) / 6.8;
            draw_slash_arc(
                cv,
                [PIVOT[0] + 16.0, PIVOT[1] - 42.0],
                46.0, 40.0, -2.05, 0.62, u, 1.32, true, seed + 303,
            );
            let fade = (1.0 - u).powf(0.8);
            let gx = PIVOT[0] + 44.0;
            let gy = PIVOT[1] - 1.5;
            cv.ellipse(gx, gy, 10.0 + u * 26.0, 2.2 + u * 4.8, hex("#187a6e"), 0.52 * fade);
            cv.ellipse(gx, gy, 7.0 + u * 19.0, 1.8 + u * 3.4, hex("#4ef0d4"), 0.72 * fade);
            cv.ellipse(gx, gy, 4.0 + u * 11.0, 1.2 + u * 2.0, hex("#ffffff"), 0.85 * fade);
            // Rising vertical qi shards from ground impact
            for p in 0..4u64 {
                let px = gx + (hash01(seed + 400, p) - 0.5) * (18.0 + u * 16.0);
                let py = gy - 2.0 - u * (14.0 + hash01(seed + 410, p) * 18.0);
                cv.thick([px, py + 5.0], [px, py], 1.2 * fade, hex("#d4fff5"), fade * 0.88);
            }
            cv.glow(gx, gy - 4.0, 18.0, 0.55 * fade);
        }
        // Dash: Supersonic sinusoidal wind-shearing qi ribbons wrapping around the dashing hero
        if (64..72).contains(&f) {
            let u = (ft - 64.0) / 8.0;
            let fade = (u * PI).sin();
            for s in 0..3 {
                let sy = PIVOT[1] - 12.0 - s as f64 * 17.0;
                let sx = PIVOT[0] + 18.0 - (s as f64 * 5.0);
                for seg in 0..10 {
                    let t0 = seg as f64 / 10.0;
                    let t1 = (seg + 1) as f64 / 10.0;
                    let x0 = (sx - t0 * 48.0).clamp(10.0, W as f64 - 10.0);
                    let x1 = (sx - t1 * 48.0).clamp(10.0, W as f64 - 10.0);
                    let y0 = sy + (t0 * TAU * 1.6 - u * 12.0 + s as f64 * 1.7).sin() * 2.8;
                    let y1 = sy + (t1 * TAU * 1.6 - u * 12.0 + s as f64 * 1.7).sin() * 2.8;
                    let w = (1.9 * (1.0 - t0 * 0.75) * fade).max(0.6);
                    let col = if t0 < 0.28 { hex("#ffffff") } else { hex("#5cf7dc") };
                    cv.thick([x0, y0], [x1, y1], w, col, (1.0 - t0 * 0.65) * fade * 0.92);
                }
                cv.glow(sx - 6.0, sy, 6.5, 0.28 * fade);
            }
        }

        Ok(())
    }
}

fn main() -> ExitCode {
    dr::main(&HeroFx, env!("CARGO_MANIFEST_DIR"))
}
