import * as THREE from 'three';
import {
  CLAW_ARM_ANGLES,
  CLAW_HUB_PIN_X,
  CLAW_TIP_X,
  CLAW_TIP_Y,
  PRONG_CONTROL_POINTS,
} from './cabinet';

interface ProngSample {
  x: number;
  y: number;
  z: number;
  radius: number;
}

// Build exact spline sample points matching cabinet.ts wide-span gold prongs + flat paddle tip
const PRONG_SAMPLES: ProngSample[] = (() => {
  const curve = new THREE.CatmullRomCurve3(
    PRONG_CONTROL_POINTS.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
  );
  const samples: ProngSample[] = [];
  const steps = 16;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const pt = curve.getPointAt(u);
    samples.push({
      x: pt.x,
      y: pt.y,
      z: pt.z,
      radius: u > 0.92 ? 0.013 : 0.012,
    });
  }
  // Tapered gold paddle tip mid & bottom point
  samples.push({ x: CLAW_TIP_X, y: -0.302, z: 0, radius: 0.012 });
  samples.push({ x: CLAW_TIP_X, y: CLAW_TIP_Y, z: 0, radius: 0.01 });
  return samples;
})();

const ARM_COS = CLAW_ARM_ANGLES.map((a) => Math.cos(a));
const ARM_SIN = CLAW_ARM_ANGLES.map((a) => Math.sin(a));

export function computeHubY(prongAngle: number): number {
  const closeAmount = THREE.MathUtils.clamp((0.14 - prongAngle) / 0.6, -0.8, 1);
  return -0.195 + closeAmount * 0.048;
}

// Pre-allocated scratch math objects (zero GC)
const _invPrizeQuat = new THREE.Quaternion();
const _clawToPrizeQuat = new THREE.Quaternion();
const _clawOriginInPrize = new THREE.Vector3();
const _ptClaw = new THREE.Vector3();
const _ptPrize = new THREE.Vector3();
const _nLocal = new THREE.Vector3();
const _nBest = new THREE.Vector3();
const _nWorld = new THREE.Vector3();
const _armPush = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
const _corePush = new THREE.Vector3();

function evalSphere(
  px: number,
  py: number,
  pz: number,
  cx: number,
  cy: number,
  cz: number,
  r: number,
  outN: THREE.Vector3,
): number {
  const dx = px - cx;
  const dy = py - cy;
  const dz = pz - cz;
  const lenSq = dx * dx + dy * dy + dz * dz;
  if (lenSq < 1e-10) {
    outN.set(0, 1, 0);
    return -r;
  }
  const len = Math.sqrt(lenSq);
  outN.set(dx / len, dy / len, dz / len);
  return len - r;
}

function evalCapsule(
  px: number,
  py: number,
  pz: number,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  r: number,
  outN: THREE.Vector3,
): number {
  const abx = bx - ax;
  const aby = by - ay;
  const abz = bz - az;
  const abLenSq = abx * abx + aby * aby + abz * abz;
  let t = 0;
  if (abLenSq > 1e-10) {
    t = THREE.MathUtils.clamp(
      ((px - ax) * abx + (py - ay) * aby + (pz - az) * abz) / abLenSq,
      0,
      1,
    );
  }
  const cx = ax + abx * t;
  const cy = ay + aby * t;
  const cz = az + abz * t;
  return evalSphere(px, py, pz, cx, cy, cz, r, outN);
}

function evalRoundBox(
  px: number,
  py: number,
  pz: number,
  cx: number,
  cy: number,
  cz: number,
  hx: number,
  hy: number,
  hz: number,
  bevel: number,
  outN: THREE.Vector3,
): number {
  const lx = px - cx;
  const ly = py - cy;
  const lz = pz - cz;
  const qx = Math.abs(lx) - hx;
  const qy = Math.abs(ly) - hy;
  const qz = Math.abs(lz) - hz;

  const ox = Math.max(qx, 0);
  const oy = Math.max(qy, 0);
  const oz = Math.max(qz, 0);
  const outLenSq = ox * ox + oy * oy + oz * oz;

  if (outLenSq > 1e-10) {
    const outLen = Math.sqrt(outLenSq);
    outN.set(
      (ox / outLen) * (lx >= 0 ? 1 : -1),
      (oy / outLen) * (ly >= 0 ? 1 : -1),
      (oz / outLen) * (lz >= 0 ? 1 : -1),
    );
    return outLen - bevel;
  }

  // Inside box core
  if (qx >= qy && qx >= qz) {
    outN.set(lx >= 0 ? 1 : -1, 0, 0);
    return qx - bevel;
  }
  if (qy >= qx && qy >= qz) {
    outN.set(0, ly >= 0 ? 1 : -1, 0);
    return qy - bevel;
  }
  outN.set(0, 0, lz >= 0 ? 1 : -1);
  return qz - bevel;
}

const STAR_ANGLES = [0, 1, 2, 3, 4].map(
  (i) => (i * Math.PI * 2) / 5 + Math.PI / 2,
);

/**
 * Computes exact signed distance (negative = inside prize) and outward unit normal
 * in prize-local space matching the composite procedural geometry in prizes.ts.
 */
export function queryPrizeLocalSDF(
  catalogId: string,
  px: number,
  py: number,
  pz: number,
  outN: THREE.Vector3,
): number {
  let bestD = Infinity;
  _nBest.set(0, 1, 0);

  const consider = (d: number) => {
    if (d < bestD) {
      bestD = d;
      _nBest.copy(_nLocal);
    }
  };

  switch (catalogId) {
    case 'mochi-bear': {
      consider(evalSphere(px, py, pz, 0, -0.05, 0, 0.145, _nLocal));
      consider(evalSphere(px, py, pz, 0, 0.12, 0, 0.132, _nLocal));
      consider(evalSphere(px, py, pz, -0.095, 0.21, 0, 0.046, _nLocal));
      consider(evalSphere(px, py, pz, 0.095, 0.21, 0, 0.046, _nLocal));
      consider(evalSphere(px, py, pz, -0.135, -0.02, 0.02, 0.052, _nLocal));
      consider(evalSphere(px, py, pz, 0.135, -0.02, 0.02, 0.052, _nLocal));
      consider(evalSphere(px, py, pz, -0.072, -0.175, 0.055, 0.055, _nLocal));
      consider(evalSphere(px, py, pz, 0.072, -0.175, 0.055, 0.055, _nLocal));
      break;
    }
    case 'gacha-orb': {
      consider(evalSphere(px, py, pz, 0, 0, 0, 0.184, _nLocal));
      break;
    }
    case 'daruma-doll': {
      consider(evalSphere(px, py, pz, 0, -0.04, 0, 0.165, _nLocal));
      consider(evalSphere(px, py, pz, 0, 0.06, 0, 0.146, _nLocal));
      break;
    }
    case 'retro-handheld': {
      consider(
        evalRoundBox(px, py, pz, 0, 0, 0, 0.127, 0.177, 0.042, 0.012, _nLocal),
      );
      break;
    }
    case 'boba-cup': {
      consider(evalSphere(px, py, pz, 0, -0.08, 0, 0.106, _nLocal));
      consider(evalSphere(px, py, pz, 0, 0.0, 0, 0.122, _nLocal));
      consider(evalSphere(px, py, pz, 0, 0.08, 0, 0.138, _nLocal));
      consider(evalSphere(px, py, pz, 0, 0.11, 0, 0.126, _nLocal));
      consider(
        evalCapsule(px, py, pz, 0.01, 0.1, 0, 0.055, 0.27, 0, 0.02, _nLocal),
      );
      break;
    }
    case 'crown-duck': {
      consider(evalSphere(px, py, pz, 0, -0.055, -0.065, 0.126, _nLocal));
      consider(evalSphere(px, py, pz, 0, -0.055, 0.045, 0.132, _nLocal));
      consider(evalSphere(px, py, pz, 0, 0.085, 0.055, 0.098, _nLocal));
      consider(evalSphere(px, py, pz, 0, 0.068, 0.15, 0.055, _nLocal));
      consider(evalSphere(px, py, pz, 0, 0.19, 0.05, 0.048, _nLocal));
      consider(evalSphere(px, py, pz, 0, -0.01, -0.16, 0.042, _nLocal));
      break;
    }
    case 'astro-cat': {
      consider(
        evalCapsule(px, py, pz, 0, -0.12, 0, 0, -0.03, 0, 0.108, _nLocal),
      );
      consider(
        evalRoundBox(
          px,
          py,
          pz,
          0,
          -0.065,
          -0.105,
          0.06,
          0.06,
          0.025,
          0.008,
          _nLocal,
        ),
      );
      consider(evalSphere(px, py, pz, 0, 0.11, 0, 0.134, _nLocal));
      break;
    }
    case 'star-cushion':
    default: {
      consider(evalSphere(px, py, pz, 0, 0, 0, 0.112, _nLocal));
      for (let i = 0; i < 5; i++) {
        const ang = STAR_ANGLES[i];
        consider(
          evalCapsule(
            px,
            py,
            pz,
            0,
            0,
            0,
            Math.cos(ang) * 0.165,
            Math.sin(ang) * 0.165,
            0,
            0.056,
            _nLocal,
          ),
        );
      }
      consider(evalSphere(px, py, pz, 0, 0.21, 0, 0.028, _nLocal));
      break;
    }
  }

  outN.copy(_nBest);
  return bestD;
}

export interface ClawContactEvaluation {
  maxPenetration: number;
  minClearance: number;
  armsTouchingCount: number;
  coreHitTop: boolean;
  prongHitTop: boolean;
  pushWorld: THREE.Vector3;
}

export function createClawContactEvaluation(): ClawContactEvaluation {
  return {
    maxPenetration: 0,
    minClearance: Infinity,
    armsTouchingCount: 0,
    coreHitTop: false,
    prongHitTop: false,
    pushWorld: new THREE.Vector3(),
  };
}

/**
 * Evaluates full 3D contact between the entire claw (3 curved prongs, upper link struts,
 * sliding lower hub, and solenoid housing) and a prize at an arbitrary `prongAngle`.
 * Zero heap allocations per call.
 */
export function evaluateClawPrizeContact(
  catalogId: string,
  prizePos: THREE.Vector3,
  prizeQuat: THREE.Quaternion,
  clawHeadPos: THREE.Vector3,
  clawHeadQuat: THREE.Quaternion,
  prongAngle: number,
  out: ClawContactEvaluation,
  clawScale = 1,
  prongLenScale = 1,
  prizeScale = 1,
): void {
  out.maxPenetration = 0;
  out.minClearance = Infinity;
  out.armsTouchingCount = 0;
  out.coreHitTop = false;
  out.prongHitTop = false;
  out.pushWorld.set(0, 0, 0);

  _invPrizeQuat.copy(prizeQuat).invert();
  // Combined rotation: clawLocal -> world -> prizeLocal
  _clawToPrizeQuat.copy(_invPrizeQuat).multiply(clawHeadQuat);
  // Claw head origin expressed in prize-local space
  _clawOriginInPrize
    .copy(clawHeadPos)
    .sub(prizePos)
    .applyQuaternion(_invPrizeQuat);

  const hubY = computeHubY(prongAngle);
  const cosA = Math.cos(prongAngle);
  const sinA = Math.sin(prongAngle);

  const invPrizeScale = prizeScale > 0.001 ? 1 / prizeScale : 1;

  // 1. Check central solenoid + sliding lower hub core (vertical segment in clawHead local)
  _corePush.set(0, 0, 0);
  let maxCorePen = 0;
  for (let i = 0; i < 5; i++) {
    const t = i / 4;
    const cy = THREE.MathUtils.lerp(hubY - 0.01, 0.13, t) * clawScale;
    const cr = (i === 0 ? 0.042 : 0.092) * clawScale;
    _ptClaw.set(0, cy, 0);
    _ptPrize.copy(_ptClaw).applyQuaternion(_clawToPrizeQuat).add(_clawOriginInPrize);

    const d =
      queryPrizeLocalSDF(
        catalogId,
        _ptPrize.x * invPrizeScale,
        _ptPrize.y * invPrizeScale,
        _ptPrize.z * invPrizeScale,
        _nLocal,
      ) * prizeScale;
    const clearance = d - cr;
    if (clearance < out.minClearance) {
      out.minClearance = clearance;
    }
    if (clearance < 0) {
      const pen = -clearance;
      if (pen > maxCorePen) {
        maxCorePen = pen;
        _nWorld.copy(_nLocal).applyQuaternion(prizeQuat);
        _corePush.copy(_nWorld).multiplyScalar(-pen);
        if (_nWorld.y > 0.35) {
          out.coreHitTop = true;
        }
      }
      if (pen > out.maxPenetration) {
        out.maxPenetration = pen;
      }
    }
  }

  // Mid-shoulder pin position in armWrapper local space (for upper link strut checks)
  const midX =
    CLAW_HUB_PIN_X + (0.102 * cosA - 0.006 * sinA) * prongLenScale;
  const midY = hubY + (0.102 * sinA + 0.006 * cosA) * prongLenScale;
  const prongTubeScale = clawScale * (0.6 + 0.4 * prongLenScale);

  // 2. Check all 3 curved prongs + upper link struts
  for (let k = 0; k < 3; k++) {
    const ca = ARM_COS[k];
    const sa = ARM_SIN[k];
    let armMaxPen = 0;
    let armMinClearance = Infinity;
    _armPush[k].set(0, 0, 0);

    // 2a. Prong curve & rubber boot samples
    for (let s = 0; s < PRONG_SAMPLES.length; s++) {
      const sample = PRONG_SAMPLES[s];
      // Transform from pivot local -> armWrapper local -> clawHead local (scaled by prongLenScale & clawScale)
      const rx =
        (CLAW_HUB_PIN_X + (sample.x * cosA - sample.y * sinA) * prongLenScale) *
        clawScale;
      const ly =
        (hubY + (sample.x * sinA + sample.y * cosA) * prongLenScale) * clawScale;
      // Rotate by armWrapper.rotation.y = CLAW_ARM_ANGLES[k]
      _ptClaw.set(rx * ca, ly, -rx * sa);
      _ptPrize.copy(_ptClaw).applyQuaternion(_clawToPrizeQuat).add(_clawOriginInPrize);

      const d =
        queryPrizeLocalSDF(
          catalogId,
          _ptPrize.x * invPrizeScale,
          _ptPrize.y * invPrizeScale,
          _ptPrize.z * invPrizeScale,
          _nLocal,
        ) * prizeScale;
      const clearance = d - sample.radius * prongTubeScale;
      if (clearance < armMinClearance) {
        armMinClearance = clearance;
      }
      if (clearance < out.minClearance) {
        out.minClearance = clearance;
      }
      if (clearance < 0) {
        const pen = -clearance;
        if (pen > armMaxPen) {
          armMaxPen = pen;
          _nWorld.copy(_nLocal).applyQuaternion(prizeQuat);
          _armPush[k].copy(_nWorld).multiplyScalar(-pen);
          if (_nWorld.y > 0.5 && s < 7) {
            out.prongHitTop = true;
          }
        }
        if (pen > out.maxPenetration) {
          out.maxPenetration = pen;
        }
      }
    }

    // 2b. Upper link strut samples (2 points between collar pin & mid-shoulder)
    for (let u = 0; u < 2; u++) {
      const frac = u === 0 ? 0.35 : 0.7;
      const rx = THREE.MathUtils.lerp(0.072, midX, frac) * clawScale;
      const ly = THREE.MathUtils.lerp(0.012, midY, frac) * clawScale;
      _ptClaw.set(rx * ca, ly, -rx * sa);
      _ptPrize.copy(_ptClaw).applyQuaternion(_clawToPrizeQuat).add(_clawOriginInPrize);

      const d =
        queryPrizeLocalSDF(
          catalogId,
          _ptPrize.x * invPrizeScale,
          _ptPrize.y * invPrizeScale,
          _ptPrize.z * invPrizeScale,
          _nLocal,
        ) * prizeScale;
      const clearance = d - 0.013 * clawScale;
      if (clearance < armMinClearance) {
        armMinClearance = clearance;
      }
      if (clearance < out.minClearance) {
        out.minClearance = clearance;
      }
      if (clearance < 0) {
        const pen = -clearance;
        if (pen > armMaxPen) {
          armMaxPen = pen;
          _nWorld.copy(_nLocal).applyQuaternion(prizeQuat);
          _armPush[k].copy(_nWorld).multiplyScalar(-pen);
          if (_nWorld.y > 0.45) {
            out.prongHitTop = true;
          }
        }
        if (pen > out.maxPenetration) {
          out.maxPenetration = pen;
        }
      }
    }

    if (armMinClearance <= 0.025 * clawScale) {
      out.armsTouchingCount++;
    }
    out.pushWorld.add(_armPush[k]);
  }

  out.pushWorld.add(_corePush);
}
