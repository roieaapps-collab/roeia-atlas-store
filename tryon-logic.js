// «جرّب على مقاسك» — pure measurement/morph/fitting logic for Roeia VR Store.
// No DOM, no three.js: unit-tested in node (tryon.test.js), used by
// tryon3d.js (rendering) and app.js (size recommendation).
// Human base model: Mint "A-Pose Male Character" (CC0), 1.892 m, feet at
// y=0 after the ground shift applied by the renderer (base positions
// stored with feet at y=0, front toward +Z, x=0 body axis).
(function (global) {
  "use strict";

  var BASE = {
    heightCm: 189.2,
    weightKg: 84,
    chestCm: 102,
    waistCm: 88,
    H: 1.892,
    bmi0: 84 / (1.892 * 1.892), // 23.47
    // Geometric anchors measured from the base mesh (meters, ground-relative).
    a: {
      shoulderY: 1.545, shoulderHalfW: 0.247,
      chestY: 1.380, chestHalfW: 0.215, chestDepth: 0.310, chestZc: -0.021,
      waistY: 1.145, waistHalfW: 0.195, waistDepth: 0.300,
      hipY: 0.990, hipHalfW: 0.200, hipDepth: 0.330,
      neckY: 1.600, headTopY: 1.892, headCenterY: 1.720,
      headW: 0.205, headD: 0.251, headZc: 0.012,
      handX: 0.460, handY: 0.935, handZ: -0.024,
      // v23 measured arm axis (thin-slice medians of arm-only verts,
      // human.gltf): shoulder joint / elbow / wrist. The old
      // shoulderHalfW->handX line sat ~6cm lateral of the real
      // forearm (handX is the fingertip), leaving the medial
      // forearm outside the sleeve tube from behind.
      armShX: 0.215, armShY: 1.470, armShZ: -0.055,
      armElX: 0.310, armElY: 1.170, armElZ: -0.055,
      // v23: mid-forearm anchor for the morph blend axis.
      armMidX: 0.322, armMidY: 1.100, armMidZ: -0.055,
      armWrX: 0.400, armWrY: 0.970, armWrZ: -0.035,
      // v23 round-7: TRUE arm cross-section centers (q05/q95
      // midpoints of base arm verts per y-band), used ONLY as the
      // sleeve-bend target axis. The morph blend axis above sits
      // ~3-5cm medial of the real forearm center (it was measured
      // from surface-vert medians, which track the medial wall);
      // bending the tube onto it left the tube medial of the arm
      // and the forearm bare from back/side views.
      armCxShX: 0.250, armCxShY: 1.470, armCxShZ: -0.065,
      armCxElX: 0.339, armCxElY: 1.175, armCxElZ: -0.067,
      armCxMidX: 0.372, armCxMidY: 1.100, armCxMidZ: -0.059,
      armCxWrX: 0.435, armCxWrY: 0.975, armCxWrZ: -0.029,
      footX: 0.173, footLen: 0.349, footToeZ: 0.197, footHeelZ: -0.152, ankleY: 0.110,
      // v19 measured leg/foot cross-sections (ground-relative meters,
      // from human.gltf vertex bands): ankle narrowest at y≈0.11,
      // calf widest at y≈0.22; foot toe tip (0.198,·,0.197), heel
      // z=-0.152, foot width 0.169 (x 0.088..0.257).
      ankleX: 0.143, ankleZ: -0.069, ankleW: 0.132, ankleD: 0.165,
      calfX: 0.142, calfZ: -0.068, calfW: 0.158, calfD: 0.164, calfY: 0.220,
      footW: 0.169, footToeX: 0.198, footHeelX: 0.149,
      footYaw: 0.140,
      thighX: 0.118
    }
  };

  var LIMITS = {
    heightCm: [140, 200],
    weightKg: [40, 140],
    chestCm: [75, 145],
    waistCm: [60, 145]
  };

  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
  function smoothstep(a, b, x) {
    var t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  }
  function bump(t, c, w) { var d = (t - c) / w; return Math.exp(-d * d); }
  function mix(a, b, t) { return a + (b - a) * t; }

  // y-scale at normalized height t (legs grow a touch faster than torso).
  function yScaleAt(t, p) {
    return mix(p.sLeg, p.sTorso, smoothstep(0.46, 0.60, t));
  }
  // Map a base ground-relative y to morphed y (head grows slower, pivoting at neck).
  function yOf(y0, p) {
    var t = y0 / BASE.H;
    var body = y0 * yScaleAt(t, p);
    var neck1 = BASE.a.neckY * p.sTorso;
    var head = neck1 + (y0 - BASE.a.neckY) * p.sHead;
    return mix(body, head, smoothstep(0.845, 0.880, t));
  }

  function computeBodyParams(m) {
    m = m || {};
    var h = clamp(m.heightCm != null ? m.heightCm : BASE.heightCm, LIMITS.heightCm[0], LIMITS.heightCm[1]);
    var w = clamp(m.weightKg != null ? m.weightKg : BASE.weightKg, LIMITS.weightKg[0], LIMITS.weightKg[1]);
    var chestIn = m.chestCm != null ? clamp(m.chestCm, LIMITS.chestCm[0], LIMITS.chestCm[1]) : null;
    var waistIn = m.waistCm != null ? clamp(m.waistCm, LIMITS.waistCm[0], LIMITS.waistCm[1]) : null;
    var bmi = w / Math.pow(h / 100, 2);
    var g = bmi / BASE.bmi0;
    var hr = h / BASE.heightCm;

    // v17 polish: softer, capped girth response so high-BMI bodies keep a
    // human silhouette (shoulders/neck/head stay natural, no blob torso).
    function softPow(g, e, lo, hi) { return clamp(Math.pow(g, e), lo, hi); }
    var p = {
      heightCm: h, weightKg: w, bmi: bmi,
      sLeg: Math.pow(hr, 1.05),
      sTorso: Math.pow(hr, 0.95),
      sHead: Math.pow(hr, 0.35),
      fChest: chestIn != null ? clamp(chestIn / BASE.chestCm, 0.80, 1.32) : softPow(g, 0.32, 0.82, 1.28),
      fWaist: waistIn != null ? clamp(waistIn / BASE.waistCm, 0.78, 1.42) : softPow(g, 0.45, 0.80, 1.38),
      fHip: softPow(g, 0.38, 0.84, 1.30),
      fThigh: softPow(g, 0.34, 0.84, 1.28),
      fArm: softPow(g, 0.30, 0.86, 1.24),
      fCalf: softPow(g, 0.24, 0.88, 1.20)
    };
    p.chestEst = chestIn != null ? chestIn : Math.round(BASE.chestCm * p.fChest * Math.pow(hr, 0.25));
    p.waistEst = waistIn != null ? waistIn : Math.round(BASE.waistCm * p.fWaist * Math.pow(hr, 0.20));
    p.chestMeasured = chestIn != null;
    p.waistMeasured = waistIn != null;

    var a = BASE.a;
    p.anchors = {
      shoulderY: yOf(a.shoulderY, p),
      shoulderHalfW: a.shoulderHalfW * clamp(0.92 + 0.08 * p.fChest, 0.94, 1.06),
      chestY: yOf(a.chestY, p),
      chestHalfW: a.chestHalfW * p.fChest,
      chestDepth: a.chestDepth * (1 + (p.fChest - 1) * 0.85),
      chestZc: a.chestZc,
      waistY: yOf(a.waistY, p),
      waistHalfW: a.waistHalfW * p.fWaist,
      hipY: yOf(a.hipY, p),
      hipHalfW: a.hipHalfW * p.fHip,
      neckY: yOf(a.neckY, p),
      headTopY: yOf(a.headTopY, p),
      headCenterY: yOf(a.headCenterY, p),
      // Head size follows height only — never weight (v17: no widened head).
      headW: a.headW * Math.pow(hr, 0.12),
      headD: a.headD * Math.pow(hr, 0.12),
      headZc: a.headZc,
      handX: a.handX * (0.85 + 0.15 * p.fChest),
      handY: yOf(a.handY, p),
      handZ: a.handZ,
      thighX: a.thighX * (0.55 + 0.45 * p.fHip)
    };
    // v19: foot/leg anchors are the MORPHED positions of measured base
    // sample points, so anchors can never drift from morphVertex (the
    // v18 anchors scaled foot length by height while the morph scaled
    // foot z by calf girth — at 175/120 the real foot was ~5cm longer
    // than the anchor and the white sneaker toe poked out of the boot).
    var toeP = morphVertex(a.footToeX, 0.003, a.footToeZ, p);
    var heelP = morphVertex(a.footHeelX, 0.050, a.footHeelZ, p);
    var footMinP = morphVertex(0.088, 0.030, 0.020, p);
    var footMaxP = morphVertex(0.257, 0.020, 0.020, p);
    var ankC = morphVertex(a.ankleX, a.ankleY, a.ankleZ, p);
    var ankL = morphVertex(0.077, a.ankleY, a.ankleZ, p);
    var ankR = morphVertex(0.209, a.ankleY, a.ankleZ, p);
    var ankB = morphVertex(a.ankleX, a.ankleY, a.footHeelZ, p);
    var ankF = morphVertex(a.ankleX, a.ankleY, 0.012, p);
    var calfC = morphVertex(a.calfX, a.calfY, a.calfZ, p);
    var calfL = morphVertex(0.063, a.calfY, a.calfZ, p);
    var calfR = morphVertex(0.221, a.calfY, a.calfZ, p);
    var calfB = morphVertex(a.calfX, a.calfY, -0.150, p);
    var calfF = morphVertex(a.calfX, a.calfY, 0.014, p);
    // v23: arm-axis anchors are morphed measured sample points
    // (same anti-drift pattern as the foot anchors above).
    var armShP = morphVertex(a.armShX, a.armShY, a.armShZ, p);
    var armElP = morphVertex(a.armElX, a.armElY, a.armElZ, p);
    var armWrP = morphVertex(a.armWrX, a.armWrY, a.armWrZ, p);
    var armMidP = morphVertex(a.armMidX, a.armMidY, a.armMidZ, p);
    p.anchors.armShX = armShP[0]; p.anchors.armShY = armShP[1]; p.anchors.armShZ = armShP[2];
    p.anchors.armElX = armElP[0]; p.anchors.armElY = armElP[1]; p.anchors.armElZ = armElP[2];
    p.anchors.armMidX = armMidP[0]; p.anchors.armMidY = armMidP[1]; p.anchors.armMidZ = armMidP[2];
    p.anchors.armWrX = armWrP[0]; p.anchors.armWrY = armWrP[1]; p.anchors.armWrZ = armWrP[2];
    var armCxShP = morphVertex(a.armCxShX, a.armCxShY, a.armCxShZ, p);
    var armCxElP = morphVertex(a.armCxElX, a.armCxElY, a.armCxElZ, p);
    var armCxMidP = morphVertex(a.armCxMidX, a.armCxMidY, a.armCxMidZ, p);
    var armCxWrP = morphVertex(a.armCxWrX, a.armCxWrY, a.armCxWrZ, p);
    p.anchors.armCxShX = armCxShP[0]; p.anchors.armCxShY = armCxShP[1]; p.anchors.armCxShZ = armCxShP[2];
    p.anchors.armCxElX = armCxElP[0]; p.anchors.armCxElY = armCxElP[1]; p.anchors.armCxElZ = armCxElP[2];
    p.anchors.armCxMidX = armCxMidP[0]; p.anchors.armCxMidY = armCxMidP[1]; p.anchors.armCxMidZ = armCxMidP[2];
    p.anchors.armCxWrX = armCxWrP[0]; p.anchors.armCxWrY = armCxWrP[1]; p.anchors.armCxWrZ = armCxWrP[2];
    p.anchors.ankleX = ankC[0]; p.anchors.ankleY = ankC[1]; p.anchors.ankleZ = ankC[2];
    p.anchors.ankleW = ankR[0] - ankL[0]; p.anchors.ankleD = ankF[2] - ankB[2];
    p.anchors.calfX = calfC[0]; p.anchors.calfY = calfC[1]; p.anchors.calfZ = calfC[2];
    p.anchors.calfW = calfR[0] - calfL[0]; p.anchors.calfD = calfF[2] - calfB[2];
    p.anchors.footToeX = toeP[0]; p.anchors.footToeZ = toeP[2];
    p.anchors.footHeelX = heelP[0]; p.anchors.footHeelZ = heelP[2];
    p.anchors.footMinX = footMinP[0]; p.anchors.footMaxX = footMaxP[0];
    p.anchors.footW = footMaxP[0] - footMinP[0];
    p.anchors.footX = (footMinP[0] + footMaxP[0]) / 2;
    // Foot direction = heel-center -> toe tip (ankle->toe overstates
    // toe-out; the foot centerline runs heel to second toe).
    p.anchors.footYaw = Math.atan2(toeP[0] - heelP[0], toeP[2] - heelP[2]);
    // Morphed sole outline (right foot) for shoe containment checks.
    p.anchors.footOutline = [
      [0.198, 0.197], [0.235, 0.145], [0.257, 0.030], [0.215, -0.120],
      [0.202, -0.132], [0.149, -0.152], [0.108, -0.132], [0.102, -0.090],
      [0.097, 0.045], [0.150, 0.165]
    ].map(function (pt) { var m = morphVertex(pt[0], 0.02, pt[1], p); return [m[0], m[2]]; });
    var axx = Math.sin(p.anchors.footYaw), axz = Math.cos(p.anchors.footYaw);
    p.anchors.footLen = (toeP[0] - heelP[0]) * axx + (toeP[2] - heelP[2]) * axz;
    return p;
  }

  // Deform one base vertex (feet at y=0) into morphed space. Pure.
  // Measured base arm axis (x,z) at height y: piecewise
  // shoulder->elbow->wrist, flat outside the span.
  function armAxisBaseAt(y) {
    var a = BASE.a;
    if (y >= a.armShY) return [a.armShX, a.armShZ];
    if (y <= a.armWrY) return [a.armWrX, a.armWrZ];
    if (y >= a.armElY) {
      var k1 = (a.armShY - y) / (a.armShY - a.armElY);
      return [mix(a.armShX, a.armElX, k1), mix(a.armShZ, a.armElZ, k1)];
    }
    if (y >= a.armMidY) {
      var k2 = (a.armElY - y) / (a.armElY - a.armMidY);
      return [mix(a.armElX, a.armMidX, k2), mix(a.armElZ, a.armMidZ, k2)];
    }
    var k3 = (a.armMidY - y) / (a.armMidY - a.armWrY);
    return [mix(a.armMidX, a.armWrX, k3), mix(a.armMidZ, a.armWrZ, k3)];
  }

  function morphVertex(x, y, z, p) {
    var H = BASE.H, a = BASE.a;
    var t = y / H;
    var y1 = yOf(y, p);

    // Torso girth by height bands (v17: wider, gentler bands — no bulge spikes).
    var fxTorso = 1
      + (p.fChest - 1) * bump(t, 0.730, 0.078)
      + (p.fWaist - 1) * bump(t, 0.605, 0.068)
      + (p.fHip - 1) * bump(t, 0.520, 0.058);
    var fzTorso = 1 + (fxTorso - 1) * 0.85;
    var x1 = x * fxTorso;
    var z1 = a.chestZc + (z - a.chestZc) * fzTorso;

    // Legs: scale around each leg axis.
    var legBlend = 1 - smoothstep(0.46, 0.52, t);
    if (legBlend > 0) {
      var fLeg = mix(p.fThigh, p.fCalf, smoothstep(0.30, 0.12, t));
      var xc = Math.sign(x || 1) * a.thighX * (0.55 + 0.45 * p.fHip);
      var lx = xc + (x - xc) * fLeg;
      var lz = -0.02 + (z + 0.02) * (1 + (fLeg - 1) * 0.85);
      x1 = mix(x1, lx, legBlend);
      z1 = mix(z1, lz, legBlend);
    }

    // v19 foot region: the foot (incl. the base model's own sneaker)
    // scales in LENGTH with height only (sLeg around the ankle joint)
    // and in width by a bounded factor — never lengthened by weight.
    // The v18 morph scaled foot z by calf girth, so heavy bodies grew
    // ~5cm of extra foot that burst out of the worn shoe.
    var footWgt = 1 - smoothstep(0.045, 0.085, t);
    if (footWgt > 0) {
      var fwm = p.sLeg * clamp(1 + (p.fCalf - 1) * 0.30, 0.97, 1.12);
      var fax = Math.sign(x || 1) * a.footX * (0.75 + 0.25 * p.fHip);
      var fx2 = fax + (x - fax) * fwm;
      var fz2 = a.ankleZ + (z - a.ankleZ) * p.sLeg;
      x1 = mix(x1, fx2, footWgt);
      z1 = mix(z1, fz2, footWgt);
    }

    // Arms: scale around the measured shoulder→elbow→wrist axis.
    // The arm region starts just inside the axis so torso-surface
    // vertices are never captured.
    var armBand = smoothstep(0.44, 0.55, t) * (1 - smoothstep(0.80, 0.86, t));
    var axBase = armAxisBaseAt(y)[0];
    var armW = smoothstep(axBase - 0.075, axBase - 0.010, Math.abs(x)) * armBand;
    if (armW > 0) {
      var sgn = Math.sign(x || 1);
      var ax = sgn * axBase * clamp(0.92 + 0.08 * p.fChest, 0.94, 1.06);
      var az = armAxisBaseAt(y)[1];
      var ax1 = ax + (x - ax) * p.fArm;
      var az1 = az + (z - az) * p.fArm;
      x1 = mix(x1, ax1, armW);
      z1 = mix(z1, az1, armW);
    }

    // Head/neck: no weight girth at all (v17) — the head keeps its shape;
    // only the y mapping (height) applies, handled by yOf above.
    var headW = smoothstep(0.845, 0.880, t);
    if (headW > 0) {
      x1 = mix(x1, x, headW);
      z1 = mix(z1, z, headW);
    }
    return [x1, y1, z1];
  }

  function recommendSizes(p) {
    var chest = p.chestEst;
    var jacket = chest < 94 ? "S" : chest < 102 ? "M" : chest < 110 ? "L" : "XL";
    var footCm = 28.7 * (p.heightCm / BASE.heightCm);
    var shoeEU = clamp(Math.round(footCm * 1.5), 38, 48);
    var torsoLen = p.anchors.shoulderY - p.anchors.hipY;
    var bagSize = torsoLen < 0.52 ? "small" : torsoLen < 0.565 ? "medium" : "large";
    return {
      jacket: jacket,
      shoeEU: shoeEU,
      bagSize: bagSize,
      chestCm: chest,
      waistCm: p.waistEst,
      bmi: Math.round(p.bmi * 10) / 10
    };
  }

  // Per-garment model facts measured from the store glTFs (H-normalized
  // units, model recentered on its bbox center). Jackets: torsoW/torsoD =
  // torso shell size; shoulderHalf = armhole x where the sleeve leaves the
  // torso; cuffX/cuffT = sleeve cuff center (t from hem); pivotT = sleeve
  // rotation pivot height; hemDrop = hem below hip anchor (meters, base
  // body); hoodBaseT (hooded models) = t where the hood starts — the hood
  // is worn UP: Y scale maps shoulder→hood-top onto shoulder→head-top.
  var GARMENT_FACTS = {
    // v23 sleeveZC: measured sleeve-tube bbox-center z per u station
    // (model sleeves curve forward toward the cuff, -0.03 -> +0.05);
    // tubeR: tube radius for the bend-weight dist3 gate.
    "jacket-puffer":     { torsoW: 0.60, torsoD: 0.50, shoulderHalf: 0.300, cuffX: 0.409, cuffT: 0.049, shoulderTopT: 0.86, pivotT: 0.88, sleeveStretch: 1.16, easeX: 1.16, easeZ: 1.22, zOff: 0.004, hemDrop: 0.100, tubeR: 0.090, tubeRx: 0.09, sleeveZC: [[0, -0.042], [0.3, -0.045], [0.6, -0.022], [0.8, -0.001], [1, 0.010]] },
    "jacket-biker":      { torsoW: 0.46, torsoD: 0.40, shoulderHalf: 0.240, cuffX: 0.407, cuffT: 0.057, shoulderTopT: 0.86, pivotT: 0.88, sleeveStretch: 1.14, easeX: 1.28, easeZ: 1.30, zOff: 0.010, hemDrop: 0.080, tuckMul: 0.4, tubeR: 0.075, tubeRx: 0.08, sleeveZC: [[0, -0.036], [0.3, -0.047], [0.6, -0.020], [0.8, 0.018], [1, 0.068]] },
    "jacket-ski":        { torsoW: 0.467, torsoD: 0.274, shoulderHalf: 0.215, cuffX: 0.310, cuffT: 0.073, shoulderTopT: 0.68, pivotT: 0.74, sleeveStretch: 0.85, easeX: 1.18, easeZ: 1.26, zOff: 0.004, hoodBaseT: 0.68, tubeR: 0.065, tubeRx: 0.066, sleeveZC: [[0, -0.035], [0.3, -0.035], [0.6, -0.036], [0.8, -0.024], [1, 0.008]] },
    "jacket-parka":      { torsoW: 0.474, torsoD: 0.328, shoulderHalf: 0.218, cuffX: 0.289, cuffT: 0.126, shoulderTopT: 0.70, pivotT: 0.76, sleeveStretch: 0.84, easeX: 1.19, easeZ: 1.32, zOff: 0.010, hoodBaseT: 0.70, tubeR: 0.070, tubeRx: 0.087, sleeveZC: [[0, -0.040], [0.3, -0.040], [0.6, -0.039], [0.8, -0.019], [1, -0.001]] },
    // v22: cuff point re-measured to the model's actual sleeve-end
    // ring center (0.192/0.413) — the v21 point (0.233/0.380) sat
    // 4cm outside the model centerline and past the tube end
    // (tube ends at proj 0.95), so the solved cuff never reached
    // the visible sleeve end.
    "jacket-coat":       { torsoW: 0.430, torsoD: 0.256, shoulderHalf: 0.192, cuffX: 0.192, cuffT: 0.413, shoulderTopT: 0.92, pivotT: 0.90, sleeveStretch: 1.05, easeX: 1.21, easeZ: 1.28, zOff: 0.006, hemDrop: 0.340, tubeR: 0.065, tubeRx: 0.052, sleeveZC: [[0, -0.014], [0.3, -0.009], [0.6, 0.010], [0.8, 0.037], [1, 0.049]] },
    "jacket-windbreaker":{ torsoW: 0.607, torsoD: 0.394, shoulderHalf: 0.291, cuffX: 0.361, cuffT: 0.124, shoulderTopT: 0.86, pivotT: 0.88, sleeveStretch: 1.14, easeX: 1.15, easeZ: 1.21, zOff: 0.004, hemDrop: 0.060, tubeR: 0.075, tubeRx: 0.09, sleeveZC: [[0, -0.038], [0.3, -0.041], [0.6, -0.030], [0.8, 0.006], [1, 0.046]] }
  };

  // Cap facts (x-normalized: model width = 1). yMul scales height, yOff is
  // how far the cap center sits below the head top (in capS units).
  var CAP_FACTS = {
    "cap-baseball": { wMul: 1.07, yMul: 0.92, yOff: 0.08, zMul: 1.00, tilt: -0.05 },
    "cap-beanie":   { wMul: 1.10, yMul: 0.78, yOff: 0.12, zMul: 1.02, tilt: -0.02 },
    "cap-pom":      { wMul: 1.10, yMul: 0.80, yOff: 0.10, zMul: 1.02, tilt: -0.02 }
  };

  // Shoe facts (z-normalized: model length = 1, toe toward +Z for all
  // four). v19: profile = measured raw shaft cross-sections per height
  // band [yn, halfW, zcZn, halfD] (yn from sole, zn from heel).
  // v22: halfW re-measured over the SHAFT band only (zn 0.18-0.36) —
  // the v19 values included vamp/ball verts (boot 0.192 vs shaft-band
  // 0.124 at yn 0.05), so kx under-scaled the shaft back to 55mm
  // against a 67mm target and the heel block read detached. The
  // shaping sets ABSOLUTE target radii from the leg profile instead
  // of multiplying raw widths (v18 multiplied the wide heel/sole
  // verts by the shaft factor and the boot flared like a bell).
  // ballHalfW = raw max half-width at the ball (zn 0.5-0.7).
  var SHOE_FACTS = {
    "shoe-sneaker": { heelFill: 0.03, breastDrop: 0.05, hRatio: 0.714, wRatio: 0.435, targetH: 0.60, shaftCzn: 0.267, ankleH: 0.15, ballHalfW: 0.218, widthProfile: [[0,0.139],[0.1,0.177],[0.2,0.187],[0.3,0.183],[0.4,0.179],[0.5,0.207],[0.6,0.218],[0.7,0.216],[0.8,0.199],[0.9,0.159],[1,0.02]], soleProfile: [[0,0.118],[0.05,0.138],[0.1,0.149],[0.15,0.153],[0.2,0.153],[0.3,0.153],[0.4,0.167],[0.5,0.192],[0.6,0.215],[0.7,0.216],[0.8,0.199],[0.9,0.159],[1,0.02]],
      profile: [[0.05,0.153,0.247,0.247],[0.10,0.154,0.252,0.247],[0.15,0.159,0.254,0.245],[0.20,0.165,0.258,0.238],[0.25,0.158,0.263,0.234],[0.30,0.156,0.267,0.232],[0.35,0.165,0.267,0.233],[0.40,0.169,0.270,0.229],[0.45,0.173,0.262,0.227],[0.50,0.177,0.241,0.211],[0.55,0.186,0.242,0.198],[0.60,0.187,0.313,0.126],[0.65,0.182,0.359,0.071],[0.70,0.124,0.370,0.026]] },
    "shoe-running": { heelFill: 0.06, breastDrop: 0.05, hRatio: 0.502, wRatio: 0.390, targetH: 0.44, shaftCzn: 0.287, ankleH: 0.14, ballHalfW: 0.195, widthProfile: [[0,0.156],[0.1,0.172],[0.2,0.172],[0.3,0.163],[0.4,0.172],[0.5,0.190],[0.6,0.195],[0.7,0.191],[0.8,0.173],[0.9,0.139],[1,0.02]], soleProfile: [[0,0.121],[0.05,0.156],[0.1,0.165],[0.15,0.172],[0.2,0.172],[0.3,0.161],[0.4,0.161],[0.5,0.182],[0.6,0.195],[0.7,0.191],[0.8,0.173],[0.85,0.131],[0.9,0.10],[1,0.02]],
      profile: [[0.05,0.172,0.249,0.249],[0.10,0.172,0.248,0.248],[0.15,0.165,0.258,0.240],[0.20,0.159,0.267,0.230],[0.25,0.162,0.281,0.219],[0.30,0.163,0.287,0.211],[0.35,0.149,0.294,0.205],[0.40,0.151,0.302,0.198],[0.45,0.139,0.305,0.194]] },
    "shoe-boot":    { heelFill: 0.06, breastDrop: 0.05, easeD: 0.012, hRatio: 0.850, wRatio: 0.418, targetH: 0.52, shaftCzn: 0.250, ankleH: 0.15, ballHalfW: 0.209, widthProfile: [[0,0.132],[0.1,0.151],[0.2,0.157],[0.3,0.171],[0.4,0.192],[0.5,0.208],[0.6,0.209],[0.7,0.204],[0.8,0.183],[0.9,0.140],[1,0.02]], soleProfile: [[0,0.054],[0.05,0.102],[0.1,0.115],[0.15,0.120],[0.2,0.120],[0.25,0.120],[0.35,0.150],[0.45,0.191],[0.5,0.203],[0.6,0.209],[0.7,0.204],[0.8,0.183],[0.9,0.139],[1,0.02]],
      profile: [[0.05,0.124,0.263,0.236],[0.10,0.158,0.259,0.240],[0.15,0.160,0.254,0.244],[0.20,0.165,0.250,0.249],[0.25,0.165,0.250,0.250],[0.30,0.161,0.250,0.250],[0.35,0.152,0.253,0.246],[0.40,0.140,0.263,0.236],[0.45,0.131,0.271,0.229],[0.50,0.129,0.280,0.219],[0.55,0.129,0.281,0.214],[0.60,0.127,0.275,0.208],[0.65,0.123,0.268,0.205],[0.70,0.139,0.264,0.204],[0.75,0.138,0.260,0.206],[0.80,0.137,0.258,0.204]] },
    "shoe-oxford":  { heelFill: 0.05, breastDrop: 0.05, soleTuck: 0.02, hRatio: 0.412, wRatio: 0.354, targetH: 0.38, shaftCzn: 0.267, ankleH: 0.13, ballHalfW: 0.177, widthProfile: [[0,0.111],[0.1,0.125],[0.2,0.130],[0.3,0.145],[0.4,0.164],[0.5,0.176],[0.6,0.177],[0.7,0.173],[0.8,0.152],[0.9,0.115],[1,0.02]], soleProfile: [[0,0.088],[0.05,0.111],[0.1,0.121],[0.15,0.125],[0.2,0.126],[0.3,0.135],[0.4,0.154],[0.5,0.172],[0.6,0.177],[0.7,0.173],[0.8,0.152],[0.9,0.115],[1,0.02]],
      profile: [[0.05,0.138,0.250,0.250],[0.10,0.138,0.250,0.249],[0.15,0.132,0.250,0.249],[0.20,0.131,0.252,0.247],[0.25,0.124,0.259,0.240],[0.30,0.112,0.267,0.233],[0.35,0.098,0.432,0.067]] }
  };

  // Leg half-width/depth at world height yw (ankle-to-calf blend).
  function legHalfWAt(fit, yw) {
    return mix(fit.ankleHalfW, fit.calfHalfW, smoothstep(fit.ankleYw, fit.calfYw, yw));
  }
  function legHalfDAt(fit, yw) {
    return mix(fit.ankleHalfD, fit.calfHalfD, smoothstep(fit.ankleYw, fit.calfYw, yw));
  }
  // Raw shaft profile at normalized height yn (linear interp, clamped).
  function shaftProfileAt(f, yn) {
    var pr = f.profile;
    if (yn <= pr[0][0]) return pr[0];
    for (var i = 1; i < pr.length; i++) {
      if (yn <= pr[i][0]) {
        var a = pr[i - 1], b = pr[i], k = (yn - a[0]) / Math.max(1e-6, b[0] - a[0]);
        return [yn, mix(a[1], b[1], k), mix(a[2], b[2], k), mix(a[3], b[3], k)];
      }
    }
    return pr[pr.length - 1];
  }

  // Raw shoe width profile at zn (linear interp, clamped).
  function widthProfileAt(f, zn) {
    var wp = f.widthProfile;
    if (zn <= wp[0][0]) return wp[0][1];
    for (var i = 1; i < wp.length; i++) {
      if (zn <= wp[i][0]) {
        var a = wp[i - 1], b = wp[i];
        return mix(a[1], b[1], (zn - a[0]) / Math.max(1e-6, b[0] - a[0]));
      }
    }
    return wp[wp.length - 1][1];
  }
  function soleProfileAt(f, zn) {
    var wp = f.soleProfile;
    if (zn <= wp[0][0]) return wp[0][1];
    for (var i = 1; i < wp.length; i++) {
      if (zn <= wp[i][0]) {
        var a = wp[i - 1], b = wp[i];
        return mix(a[1], b[1], (zn - a[0]) / Math.max(1e-6, b[0] - a[0]));
      }
    }
    return wp[wp.length - 1][1];
  }
  // Shaping taper applied to width at zn (must mirror shapeShoeVertex).
  function shoeTaperAt(zn) {
    return mix(1, 0.88, smoothstep(0.62, 0.95, zn)) *
      mix(1, 0.96, (1 - smoothstep(0.02, 0.16, zn)) * 0.5) * 0.97;
  }

  // v19 shoe fit (pure): the worn shoe ENVELOPS the human foot incl.
  // its built-in sneaker. The shoe sits on the foot CENTERLINE
  // (heel->toe line; the ankle joint sits ~19mm medial of it, so the
  // shaft is shifted medially in shaping to hug the leg). Length =
  // morphed foot length + 26mm (heel allowance 2mm, toe >=8mm).
  // Width: sx floored so every foot-outline point keeps >=4mm cover
  // at the ball/toe; the narrow raw heel is widened in shaping.
  function shoeFit(p, modelKey) {
    var A = p.anchors, f = SHOE_FACTS[modelKey];
    var axis = { x: Math.sin(A.footYaw), z: Math.cos(A.footYaw) };
    var perp = { x: axis.z, z: -axis.x };
    var O = { x: A.footHeelX, z: A.footHeelZ }; // heel point on centerline
    var footAxisLen = A.footLen;
    var len = footAxisLen + 0.026;
    var widthMul = clamp(1 + (p.fCalf - 1) * 0.30, 0.97, 1.12);
    var sy = len, sz = len;
    var cy = f.targetH * sy / 2;
    var centerFromHeel = -0.002 + len / 2;
    var posR = [O.x + centerFromHeel * axis.x, cy, O.z + centerFromHeel * axis.z];
    var posL = [-posR[0], cy, posR[2]];
    var toeAllow = len - 0.002 - footAxisLen;
    var heelAllow = 0.002;
    // Ankle joint relative to the foot centerline.
    var anklePerp = (A.ankleX - O.x) * perp.x + (A.ankleZ - O.z) * perp.z;
    var ankleAlong = (A.ankleX - O.x) * axis.x + (A.ankleZ - O.z) * axis.z;
    // Outline containment + heel target.
    var sxFloor = 0, heelHalfW = 0;
    A.footOutline.forEach(function (pt) {
      var along = (pt[0] - O.x) * axis.x + (pt[1] - O.z) * axis.z;
      var d = Math.abs((pt[0] - O.x) * perp.x + (pt[1] - O.z) * perp.z);
      var zn = (along + 0.002) / len;
      if (zn < 0.30) { if (d + 0.008 > heelHalfW) heelHalfW = d + 0.008; return; }
      var need = (d + 0.004) / Math.max(0.02, soleProfileAt(f, zn) * shoeTaperAt(zn));
      if (need > sxFloor) sxFloor = need;
    });
    var sx = Math.max(len * widthMul, sxFloor);
    function heelKAt(zn) {
      return clamp((heelHalfW / sx) / Math.max(0.02, soleProfileAt(f, zn)), 1, 1.85);
    }
    var widthContain = Infinity;
    A.footOutline.forEach(function (pt) {
      var along = (pt[0] - O.x) * axis.x + (pt[1] - O.z) * axis.z;
      var d = Math.abs((pt[0] - O.x) * perp.x + (pt[1] - O.z) * perp.z);
      var zn = (along + 0.002) / len;
      var cover = soleProfileAt(f, zn) * shoeTaperAt(zn) * heelKAt(zn) * sx - d;
      if (cover < widthContain) widthContain = cover;
    });
    // Shaft center: pull back toward the ankle joint (leave <=6mm fwd).
    var shaftAlongFromHeel = 0.002 + f.shaftCzn * len;
    var shaftErr = shaftAlongFromHeel - ankleAlong;
    var shaftZNudge = -clamp(shaftErr - 0.006, 0, 0.024);
    var shaftAlong = shaftAlongFromHeel + shaftZNudge;
    var shaftR = [O.x + shaftAlong * axis.x + anklePerp * perp.x, O.z + shaftAlong * axis.z + anklePerp * perp.z];
    var fit = {
      len: len, sx: sx, sy: sy, sz: sz, widthMul: widthMul, yaw: A.footYaw,
      targetH: f.targetH, toeAllow: toeAllow, heelAllow: heelAllow,
      widthContain: widthContain, heelHalfW: heelHalfW,
      anklePerp: anklePerp, shaftCxNorm: anklePerp / sx, shaftZNudge: shaftZNudge,
      ankleHalfW: A.ankleW / 2, calfHalfW: A.calfW / 2,
      ankleHalfD: A.ankleD / 2, calfHalfD: A.calfD / 2,
      ankleYw: A.ankleY, calfYw: A.calfY,
      // v21: tighter shaft hug (was 6/7mm) + legTuck narrows the
      // trouser so the shaft reads as hugging, not standing loose.
      easeW: 0.004, easeD: (f.easeD != null ? f.easeD : 0.005),
      posR: posR, posL: posL,
      toeZ: posR[2] + (len / 2) * axis.z, heelZ: posR[2] - (len / 2) * axis.z,
      soleY: cy - f.targetH * sy / 2, shaftR: shaftR
    };
    fit.shaftTopYw = f.targetH * len;
    fit.shaftTopHalfW = Math.min(legHalfWAt(fit, fit.shaftTopYw) + fit.easeW, fit.calfHalfW + 0.006);
    fit.shaftAnkleHalfW = legHalfWAt(fit, fit.ankleYw) + fit.easeW;
    return fit;
  }

  // v19 shoe shaping (pure, normalized shoe space: length 1 centered,
  // y in [-hRatio/2, hRatio/2]). Height compresses to ankle-boot
  // height; the shaft is set to an ABSOLUTE leg-hugging profile
  // (ankle radius +6mm ease, top <= calf +8mm, no bell flare — sole
  // verts are excluded from shaft widening) and shifted medially
  // onto the ankle joint; the raw heel widens to contain the human
  // heel; the sole keeps its full length (v18 trimmed the sole toe
  // 4.5% and ate the toe allowance).
  function shapeShoeVertex(x, y, z, f, fit) {
    var yn = y + f.hRatio / 2, zn = z + 0.5;
    var kH = (f.targetH - f.ankleH) / (f.hRatio - f.ankleH);
    var yn2 = yn <= f.ankleH ? yn : f.ankleH + (yn - f.ankleH) * kH;
    // Gentle instep lowering (v18's 0.74 read as a cut-off toe cap).
    var wv = smoothstep(0.50, 0.62, zn) * (1 - smoothstep(0.80, 0.92, zn));
    if (yn2 > 0.20) yn2 = 0.20 + (yn2 - 0.20) * mix(1, 0.88, wv);
    // Shaft weight first: heel widening must not fight the shaft's
    // absolute profile where the shaft takes over (zn~0.25 overlap).
    // v21: ws reaches down to yn 0.02 so the shaft back plane
    // continues to the sole and merges the heel block into the
    // shaft silhouette (v20's brown heel read as a detached wedge
    // behind/below the boot).
    var ws = smoothstep(0.0, 0.06, yn) * (1 - smoothstep(0.46, 0.56, zn));
    // Heel widening (raw heels are narrower than the human heel),
    // sized from the SOLE-level profile (sole bottom corners are
    // rounder than the upper outline).
    var heelW = (1 - smoothstep(0.20, 0.34, zn)) * (1 - ws * smoothstep(0.30, 0.46, zn));
    var heelMix = 1;
    if (heelW > 0) {
      // v22: widen to the SHAFT silhouette width (not just the
      // human heel cover) and size through the shaping tapers —
      // the v21 heel block measured 58mm wide under a 67mm shaft,
      // so it read as a separate narrower block (detached heel).
      var heelTarget = Math.max(fit.heelHalfW, fit.shaftAnkleHalfW || 0);
      // Solve hk THROUGH the shaft blend: final sole-max width =
      // R * H * mix(1, T/(P*H), ws) must equal T (R = tapered sole
      // profile, P = shaft profile halfW, T = target/sx). Sizing
      // hk without the blend left the block 8mm narrow at ws~0.26.
      var T = heelTarget / fit.sx;
      var R = Math.max(0.02, soleProfileAt(f, zn) * shoeTaperAt(zn));
      var P = Math.max(0.02, shaftProfileAt(f, yn)[1]);
      var M = T / R;
      var hk = ws >= 0.95 ? M : clamp((M - ws * T / P) / Math.max(0.05, 1 - ws), 1, 2.6);
      heelMix = mix(1, hk, heelW);
      x = x * heelMix;
      // v22: the heel block must share the shaft's medial center
      // shift — widening around the shoe centerline left the block
      // offset ~17mm from the shaft center (inset medially,
      // protruding laterally), which read as a detached block
      // from the back. Shaft scaling adds shaftCxNorm*ws; add the
      // remainder here so the block centers on the shaft.
      x += fit.shaftCxNorm * heelW * (1 - ws);
    }
    // Shaft absolute profile (above the sole only), centered on the
    // ankle joint (medial shift + backward nudge from the fit).
    if (ws > 0) {
      var yw = yn2 * fit.len;
      var prof = shaftProfileAt(f, yn);
      var tHW = Math.min(legHalfWAt(fit, yw) + fit.easeW, fit.calfHalfW + 0.006);
      // v21: below ankle height the shaft silhouette must still cover
      // the heel width so the brown heel reads as part of the boot.
      if (yw < fit.ankleYw) tHW = Math.max(tHW, fit.heelHalfW - 0.004);
      var tHD = legHalfDAt(fit, yw) + fit.easeD;
      var kx = clamp((tHW / fit.sx) / prof[1] / heelMix, 0.55, 3.20);
      x = x * mix(1, kx, ws) + fit.shaftCxNorm * ws;
      // v22 silhouette cap: verts beyond the measured shaft profile
      // overshot the target width by up to 16mm mid-shaft (profile
      // is a center-section measure), breaking width continuity
      // with the heel block. Cap the shaped silhouette at tHW.
      var capX = (tHW + 0.0015) / fit.sx;
      var cxS = fit.shaftCxNorm * ws;
      x = cxS + clamp(x - cxS, -capX, capX);
      var zc = prof[2] - 0.5;
      var kz = clamp((tHD / fit.sz) / prof[3], 0.55, 3.20);
      z = zc + (z - zc) * mix(1, kz, ws) + (fit.shaftZNudge / fit.sz) * ws;
    }
    // Heel breast flattening: sole bottoms curve up at the heel
    // (breast), exposing the human sole's side wall below the breast
    // line as a light wedge. Drop heel sole verts toward the ground.
    if (yn < 0.07 && f.breastDrop) {
      yn2 = yn2 - yn2 * (1 - smoothstep(0.16, 0.34, zn)) * smoothstep(0.07, 0.03, yn) * clamp(f.breastDrop * 20, 0, 1);
    }
    // v22 breast flatten: the raw arch notch measured 34mm deep
    // with a near-vertical front wall (sole bottom 4mm at zn 0.25
    // jumping to 34mm at zn 0.32) — from the side it reads as a
    // shadow gap separating the heel block from the forefoot.
    // Cap sole-region height with a smooth ramp peaking ~11mm so
    // the sole line runs continuous from heel to forefoot.
    if (yn < 0.20 && f.breastDrop) {
      var ramp = 0.004 + 0.024 * smoothstep(0.18, 0.38, zn) * (1 - smoothstep(0.44, 0.60, zn));
      if (yn2 > ramp) yn2 = mix(yn2, ramp, 1 - smoothstep(0.12, 0.20, yn));
    }
    // Heel sole fill: some models (boot) recess the sole center-back
    // (heel breast) — the human sneaker sole heel showed through the
    // recess as a white wedge. Pull center sole verts back to zn~0.
    if (yn < 0.12 && f.heelFill) {
      z -= f.heelFill * (1 - smoothstep(0.11, 0.24, zn)) * (1 - smoothstep(0.10, 0.20, Math.abs(x))) * smoothstep(0.12, 0.05, yn);
      if (z < -0.498) z = -0.498; // never past the heel line (plate overhang)
    }
    // Sole back tuck: rounded heel counters (oxford) leave the sole
    // bottom back edge sticking out behind the counter as a plate.
    if (yn < 0.055 && f.soleTuck) z += f.soleTuck * (1 - smoothstep(0.0, 0.10, zn));
    // Toe/heel taper; sole sits just inside the upper outline.
    x = x * mix(1, 0.88, smoothstep(0.62, 0.95, zn));
    x = x * mix(1, 0.96, (1 - smoothstep(0.02, 0.16, zn)) * 0.5);
    if (yn < 0.055) x = x * 0.97;
    if (z < -0.498) z = -0.498; // shaft z-expansion must not pass the heel line
    return [x, yn2 - f.targetH / 2, z];
  }

  // v18 hood-down (pure): hood vertices rotate back/down around the
  // neck pivot so the hood rests behind the shoulders when a cap is
  // worn. Weight excludes sleeves/outer shoulders (|x| falloff).
  function hoodWeight(x, t, facts) {
    if (!facts.hoodBaseT) return 0;
    return smoothstep(facts.hoodBaseT - 0.03, facts.hoodBaseT + 0.10, t)
      * (1 - smoothstep(0.17, 0.26, Math.abs(x)));
  }
  function hoodDownPoint(x, y, z, facts, amt) {
    var w = hoodWeight(x, y + 0.5, facts) * clamp(amt, 0, 1);
    if (w <= 0) return [x, y, z, 0];
    var py = facts.hoodBaseT - 0.5 + 0.015, pz = -0.01;
    var th = -1.85 * w, cos = Math.cos(th), sin = Math.sin(th);
    var compact = 1 - 0.08 * w;
    var dy = y - py, dz = z - pz;
    return [x, py + (dy * cos - dz * sin) * compact, pz + (dy * sin + dz * cos) * compact, w];
  }

  // v18 cuff taper (pure): sleeve radius factor along the sleeve axis
  // (u: 0 at shoulder pivot, 1 at cuff) — cuffs hug the wrist.
  // v19 sleeve taper: the jacket tube is scaled with chest width,
  // which balloons the sleeves; pull the tube toward the arm axis
  // along its whole length (radius ~ arm + 1.6cm at the wrist) with
  // an extra elbow pinch so the forearm hugs instead of finning.
  function sleeveTaper(u, fArm) {
    // v23: end radius must exceed the ARM radius plus ~1.2cm of
    // coverage margin at every weight — v21's tighter taper
    // (end 0.57-0.64) shrank the tube to arm radius, so the
    // medial forearm poked out of the tube from back/side views
    // (device round 7). Arm radius grows with fArm; so does end.
    var end = clamp(0.58 * (fArm || 1) + 0.16, 0.64, 0.90);
    var t = mix(1, end, smoothstep(0.14, 0.72, u));
    // v23 round-7: no elbow pinch — the pinch let the elbow's
    // back-lateral point poke through the tube wall (skin patch
    // at the elbow in side/back views at both weights).
    return t;
  }
  function cuffTaper(u) {
    return mix(1, 0.64, smoothstep(0.66, 1.0, u));
  }

  // Sleeve bend weight (pure): how much a garment vertex follows
  // the sleeve rotation. v23 rewrite — gates are RELATIVE to the
  // sleeve span (proj along pivot->cuff, true 3D distance to the
  // segment, a t-window anchored at cuffT). v22's absolute t
  // windows (tube t<0.55, tGate 0.80-0.90, armhole x-gate at
  // px+0.01..px+0.07) assumed cuffT≈0.07 and cuffX well past the
  // armhole: the coat (cuffT 0.413, cuffX == shoulderHalf) got
  // w≈0 along its whole mid-sleeve — only the v22 cuff-band boost
  // bent, so the cuff ring sat at wrist height while the forearm
  // exited the unbent tube at the elbow (device FAIL, front view
  // deceived twice). Now the whole tube carries full weight: the
  // tube centerline rotates rigidly onto the arm axis.
  // Hem guard: hem verts project past the cuff (proj>1.02 fade)
  // and sit below cuffT-0.03 (t-window); torso front/back verts
  // sit beyond the tube radius in dist3. inwardN = original
  // normal x * sign(x) in garment-normalized space.
  function sleeveBendWeight(bxv, byv, bz, inwardN, facts, nz) {
    var px = facts.shoulderHalf, py = facts.pivotT - 0.5;
    var t = byv + 0.5;
    var lx = Math.abs(bxv);
    var ax = px, ay = py, bx = facts.cuffX, by = facts.cuffT - 0.5;
    var abx = bx - ax, aby = by - ay;
    var abLen2 = abx * abx + aby * aby;
    var projRaw = ((lx - ax) * abx + (byv - ay) * aby) / abLen2;
    var u = clamp(projRaw, 0, 1);
    // True 3D distance to the tube centerline: z measured from
    // the measured tube-center z at this station, not from z=0
    // (front/back walls sit at |z|≈0.1 on the coat and were
    // underweighted until diffusion rescued them).
    var dist3 = Math.hypot(lx - (ax + abx * u), byv - (ay + aby * u), bz - sleeveZCAt(facts, u));
    var dist2 = Math.hypot(lx - (ax + abx * u), byv - (ay + aby * u));
    var tubeR = facts.tubeR || 0.07;
    var topGate = smoothstep(-0.35, -0.05, projRaw);
    var hemGate = smoothstep(facts.cuffT - 0.09, facts.cuffT - 0.03, t);
    // Past-cuff fade (spatial): cuff-strap verts sit at proj
    // 1.0-1.04 and must bend; skirt verts below the cuff plane
    // fade out by proj 1.12. Wide (4cm along axis) so the
    // transition never tears.
    var projGate = smoothstep(-0.12, 0.08, projRaw) * (1 - smoothstep(1.04, 1.12, projRaw));
    // Front/back shell-sector gate (spatial): the torso front and
    // back panels pass within tube radius of the sleeve axis near
    // the cuff, but they sit ON the torso ellipse (e≈1) while the
    // tube front/back walls sit outside it (e≈1.2). e is a pure
    // function of position, so coincident verts of the two
    // surfaces still share one weight — no tear. The gate applies
    // only in the front/back sectors (|z| large); the medial tube
    // wall (z≈0, e<1) is unaffected.
    var thW = facts.torsoW / 2, thD = facts.torsoD / 2;
    var ex2 = (lx / thW) * (lx / thW), ez2 = (bz / thD) * (bz / thD);
    var eShell = ex2 * ex2 + ez2 * ez2; // superellipse: torso corners sit at e≈1
    var fbSector = smoothstep(0.03, 0.06, Math.abs(bz - sleeveZCAt(facts, u)));
    // v23 round-7 fix: the shell gate must not cut TRUE tube-wall
    // verts. The coat's back wall sits at bz≈-0.03, inside the
    // torso depth ellipse (eShell 0.64), and the old ramp already
    // engaged at dist3=tubeR-0.01 — back-wall w capped at 0.70,
    // so the back wall under-bent and the forearm poked out of
    // the tube from back/side views. Wall verts live at
    // dist3≈tubeR; torso panel verts pass OUTSIDE the tube
    // (dist3>tubeR). Engage the gate only beyond tubeR+0.005.
    var shellGate = 1 - fbSector * smoothstep(tubeR + 0.005, tubeR + 0.035, dist3)
      * (1 - smoothstep(0.85, 1.15, eShell));
    // SPATIAL weight field (v23 fin fix, final form): w depends
    // ONLY on 3D position (dist3 to the tube centerline + proj
    // along it), never on normals or surface identity. The torso
    // and sleeve surfaces intersect; any surface-dependent gate
    // (normal/ellipse tests tried earlier) assigns different
    // weights to coincident verts of the two surfaces and tears
    // the intersection strip into hip fins. A spatial field moves
    // intersecting surfaces together — torso verts inside the
    // tube volume bend with it (hidden), the side-seam strip
    // follows partially and smoothly, like cloth pulled by the
    // sleeve. The dist3 ramp spans 6.5cm so per-edge Δw stays
    // small even across the coat's sliver triangles.
    var wTube = smoothstep(tubeR + 0.045, tubeR - 0.005, dist3) * projGate * topGate * hemGate * shellGate;
    // Shoulder/upper-arm blend: verts just outside the tube near
    // the armhole follow partially so the shoulder cap stays
    // attached to the bending sleeve (deltoid coverage). Also
    // purely spatial.
    var wOuter = smoothstep(tubeR + 0.075, tubeR + 0.02, dist3)
      * smoothstep(px - 0.03, px + 0.04, lx)
      * smoothstep(-0.12, 0.08, projRaw) * (1 - smoothstep(0.65, 0.85, projRaw))
      * topGate * hemGate * shellGate;
    // v23 round-7: cap verts bend at FULL weight through the
    // elbow station — at 0.85 the elbow tube center lagged ~3cm
    // medial of the arm axis and the elbow poked out laterally.
    var w = Math.max(wTube, wOuter);
    // wCuff floors the renderer's smoothed weight at the tube
    // weight so diffusion cannot average the tube back down.
    return { w: w, u: u, dist: dist2, wCuff: wTube };
  }

  // Measured sleeve-tube center z (normalized) at station u.
  function sleeveZCAt(facts, u) {
    var tab = facts.sleeveZC;
    if (!tab || !tab.length) return 0;
    if (u <= tab[0][0]) return tab[0][1];
    for (var i = 1; i < tab.length; i++) {
      if (u <= tab[i][0]) {
        var a = tab[i - 1], b = tab[i];
        return a[1] + (b[1] - a[1]) * ((u - a[0]) / Math.max(1e-6, b[0] - a[0]));
      }
    }
    return tab[tab.length - 1][1];
  }

  // Arm axis z (world meters) at height y: shoulder plane
  // (chestZc) to hand (handZ), same k as armAxisXAt.
  function armAxisZAt(y, p) {
    var A = p.anchors;
    if (y >= A.armCxShY) return A.armCxShZ;
    if (y >= A.armCxElY) return mix(A.armCxShZ, A.armCxElZ, (A.armCxShY - y) / Math.max(0.05, A.armCxShY - A.armCxElY));
    if (y >= A.armCxMidY) return mix(A.armCxElZ, A.armCxMidZ, (A.armCxElY - y) / Math.max(0.03, A.armCxElY - A.armCxMidY));
    var k = clamp((A.armCxMidY - y) / Math.max(0.05, A.armCxMidY - A.armCxWrY), 0, 1.15);
    return mix(A.armCxMidZ, A.armCxWrZ, k);
  }

  // World position of the sleeve axis point at station u after the
  // bend (generalizes cuffWorldAt, which is u=1).
  function axisWorldAt(p, facts, jt, th, stretch, u) {
    var px = facts.shoulderHalf, py = facts.pivotT - 0.5;
    var dx = (facts.cuffX - px) * u, dy = ((facts.cuffT - 0.5) - py) * u;
    var rx = px + (dx * Math.cos(th) - dy * Math.sin(th)) * stretch;
    var ry = py + (dx * Math.sin(th) + dy * Math.cos(th)) * stretch;
    return [rx * jt.scale[0], jt.position[1] + ry * jt.scale[1]];
  }

  // Bend one sleeve vertex (normalized garment space): radial
  // taper toward the axis, z-centering onto the arm-axis z, then
  // arc rotation by theta*w with stretch. zTargetN = normalized z
  // the tube CENTER should sit at for this vert's station (null =
  // no z-centering). Pure so tests assert the same math the
  // renderer runs.
  function bendSleevePoint(bxv, byv, bz, w, u, theta, stretch, facts, fArm, zTargetN, xShiftN, tapFloorN) {
    var px = facts.shoulderHalf, py = facts.pivotT - 0.5;
    var s = Math.sign(bxv || 1);
    var ax = px, ay = py, bx = facts.cuffX, by = facts.cuffT - 0.5;
    var abx = bx - ax, aby = by - ay;
    var tapS = sleeveTaper(u, fArm);
    var tap = Math.min(cuffTaper(u), tapS);
    // v23 round-7: per-jacket taper floor — the bent tube's world
    // x-radius must exceed the arm radius + margin at elbow and
    // forearm stations (elbow point + forearm diagonal poked
    // through on ski/coat). Applied after the cuff taper (which
    // otherwise governs u>0.85), fading to zero at the cuff ring
    // so the cuff still hugs the wrist.
    if (tapFloorN) {
      // Elbow bulge: the elbow point + forearm-top diagonal poke
      // through faceted tube walls near u=0.72 even when station
      // radii look sufficient; +12% radius there, nowhere else.
      var bulge = 0.20 * Math.exp(-Math.pow((u - 0.72) / 0.16, 2));
      tap = Math.max(tap, Math.min(1.22, tapFloorN * 0.85 * (1 - smoothstep(0.92, 1.0, u)) + bulge));
    }
    var tapEff = 1 + (tap - 1) * w;
    var axp = s * (ax + abx * u), ayp = ay + aby * u;
    var abLen = Math.hypot(abx, aby) || 1;
    var dirx = s * abx / abLen, diry = aby / abLen;
    var ox = bxv - axp, oy = byv - ayp;
    var along = ox * dirx + oy * diry;
    var tx = axp + along * dirx + (ox - along * dirx) * tapEff;
    var ty = ayp + along * diry + (oy - along * diry) * tapEff;
    var tz = bz * tapEff;
    // v23 round-7 radial floor: some models pinch the sleeve
    // cross-section at the back-lateral quadrant (parka wall
    // radius 0.036 vs nominal 0.061 there), letting the forearm
    // poke through despite correct center + lateral radius.
    // Push outer wall verts out to the nominal tube radius.
    if (tapFloorN && facts.tubeR && u > 0.3 && u < 0.97) {
      var prx = (ox - along * dirx) * tapEff, pry = (oy - along * diry) * tapEff;
      var prz = tz - sleeveZCAt(facts, u) * tapEff;
      var rN = Math.hypot(prx, pry, prz);
      var rT = facts.tubeR * tapEff * 1.02;
      if (rN > 0.25 * rT && rN < rT) {
        var kk = rT / rN;
        tx = axp + along * dirx + prx * kk;
        ty = ayp + along * diry + pry * kk;
        tz = sleeveZCAt(facts, u) * tapEff + prz * kk;
      }
    }
    // v23 z-centering: model sleeves curve forward toward the
    // cuff (tube center z -0.02 -> +0.05); without this the tube
    // sits ~4cm in front of the arm axis at the cuff in world z.
    if (zTargetN != null) tz += (zTargetN - sleeveZCAt(facts, u) * tapEff) * w;
    var dx = Math.abs(tx) - px, dy = ty - py;
    var st = 1 + (stretch - 1) * w;
    var ca = Math.cos(theta * w), sa = Math.sin(theta * w);
    // v23 round-7: stretch scales ONLY the along-axis component.
    // Scaling the whole (dx,dy) vector also scaled the radial
    // offset: the ski jacket (stretch 0.77) lost 23% of its tube
    // x-radius and the forearm poked out laterally. The radial
    // component is already tapered above; leave it unscaled.
    var dirx0 = abx / abLen, diry0 = aby / abLen;
    var alongD = dx * dirx0 + dy * diry0;
    var vx = alongD * st * dirx0 + (dx - alongD * dirx0);
    var vy = alongD * st * diry0 + (dy - alongD * diry0);
    var rx = px + (vx * ca - vy * sa);
    // v23 x-coaxial shift: rigid rotation lands the CUFF on the
    // arm axis, but the pivot sits off-axis (chest-driven scaleX
    // puts armholes lateral of the deltoids), so mid-sleeve
    // stations drifted 2-10cm off the arm axis. Shift the tube
    // onto the axis, ramped in along u so the armhole stays
    // attached at the shoulder.
    if (xShiftN) rx += xShiftN * w * smoothstep(0.0, 0.35, u);
    return [s * rx, py + (vx * sa + vy * ca), tz];
  }

  // v23 hem tame (normalized garment space): long coats flare
  // into horizontal fins at hip height (A-line hem stretched by
  // the shoulder-driven scaleX). Pull hem verts below cuff level
  // gently toward the torso half-width.
  function hemTame(x, y, z, facts) {
    if (!facts.hemDrop || facts.hemDrop < 0.15) return [x, y, z];
    var t = y + 0.5;
    // v24 decisive cap: below cuff level, hem verts may not exceed
    // torso half-width + 0.02 (normalized) — excess folds back at
    // 25% so the A-line reads as a gentle skirt, never horizontal
    // hip fins. v23's flat 10% pull left the fins standing.
    var band = smoothstep(facts.cuffT - 0.02, facts.cuffT - 0.20, t);
    if (band <= 0) return [x, y, z];
    var capX = facts.torsoW / 2 - 0.01;
    var ax = Math.abs(x);
    var nx = x;
    if (ax > capX) nx = Math.sign(x) * mix(ax, capX + (ax - capX) * 0.15, band);
    return [nx, y, z * (1 - 0.10 * band * smoothstep(capX, capX + 0.05, ax))];
  }

  // v20 yoke factor (pure): 1 on the shoulder/chest yoke band
  // (upper torso, inside the armholes), 0 on sleeves/hem. Weights
  // the try-on dark-texel lift so the yoke matches the product
  // view's slate without washing the sleeve panels.
  // v20 shoulder clearance: world-meter lift the jacket's shoulder
  // slope (at facts.shoulderTopT) needs so it rests ABOVE the human
  // shoulder/chest volume instead of the chest bursting through it.
  function shoulderLift(p, facts, jt) {
    var A = p.anchors;
    var slopeY = jt.position[1] + (facts.shoulderTopT - 0.5) * jt.scale[1];
    // v21: decisive margin (was +0.09/cap 0.11) — v20 still let the
    // chest show at the side seam on heavy bodies and the device
    // read dark lobes over the shoulders.
    return clamp((A.shoulderY + 0.13) - slopeY, 0, 0.16);
  }

  // v20 shoulder shaping (normalized garment space): raise the
  // shoulder-slope band (centered on shoulderTopT, off-center only
  // so the zipper strip and collar stay put) by liftN and push its
  // front edge forward by zPushN, so the slope covers the human
  // chest instead of the black base t-shirt showing through.
  function shoulderShape(x, y, z, facts, liftN, zPushN) {
    if (!liftN && !zPushN) return [x, y, z];
    var t = y + 0.5;
    var topT = facts.shoulderTopT;
    // v21: wider bump reaching further down the chest so the slope
    // covers the chest front with margin at every body.
    var bump = smoothstep(topT - 0.30, topT - 0.10, t)
      * (1 - smoothstep(topT + 0.12, topT + 0.24, t))
      // Torso only: sleeve verts past the armhole must not be
      // lifted/pushed (parka sleeve spikes).
      * (1 - smoothstep(facts.shoulderHalf + 0.01, facts.shoulderHalf + 0.05, Math.abs(x)));
    if (bump <= 0) return [x, y, z];
    var side = smoothstep(0.02, 0.07, Math.abs(x));
    var front = smoothstep(-0.04, 0.03, z);
    // v23: push the slope's BACK edge backward too — from behind,
    // black t-shirt triangles showed at both deltoids where the
    // slope ended short of the deltoid back surface.
    var back = smoothstep(0.04, -0.03, z);
    // z push reaches the zipper strip too (chest-center poke);
    // y lift stays off-center so the collar does not distort.
    var zSide = 0.35 + 0.65 * side;
    return [x, y + liftN * bump * side, z + zPushN * bump * zSide * front - zPushN * 0.8 * bump * side * back];
  }

  // v20 chest tuck (morphed human space): pull the human chest
  // front and deltoid tops inward by amt while a jacket is worn,
  // so the chest never bursts through the jacket's shoulder slope
  // or recessed zipper bands (parka/puffer center-chest poke).
  // Invisible in practice: the tucked region sits under the jacket.
  function chestTuck(x, y, z, p, amt) {
    if (!amt) return [x, y, z];
    var A = p.anchors;
    // v21 decisive tuck: the tucked region is fully covered by the
    // jacket (torso + deltoids), so shrinking it costs nothing
    // visually and buys centimeters of poke-through margin. Front
    // pull-in amt (0.055), wider band, lateral shrink toward the
    // body axis, deltoid drop at full amt. Neck (|x| small, high
    // y) and arms below the deltoid band are untouched.
    // v22: band reaches 12cm lower (was chestY-0.30) — at 123kg a
    // black t-shirt speck poked through the ski side seam at hip
    // height, where the old band had already faded out.
    var bandY = smoothstep(A.chestY - 0.42, A.chestY - 0.20, y)
      * (1 - smoothstep(A.shoulderY - 0.01, A.shoulderY + 0.03, y));
    var front = smoothstep(A.chestZc - 0.04, A.chestZc + 0.05, z);
    var dz = amt * bandY * front;
    var delt = smoothstep(A.shoulderY - 0.06, A.shoulderY + 0.01, y)
      * (1 - smoothstep(A.shoulderY + 0.02, A.shoulderY + 0.07, y))
      * smoothstep(0.08, 0.16, Math.abs(x));
    // Lateral shrink: torso + deltoid verts pull toward the axis.
    var torsoGate = (1 - smoothstep(A.shoulderHalfW * 1.05, A.shoulderHalfW * 1.30, Math.abs(x)));
    var lat = bandY * torsoGate;
    var nx = x * (1 - 0.16 * lat) - Math.sign(x) * amt * 0.35 * delt;
    return [nx, y - amt * 1.0 * delt, z - dz];
  }

  // v24 arm tuck (morphed human space): while a jacket is worn,
  // shrink forearm+upper-arm verts radially toward the arm axis to
  // <=48% radius (hand/fingers below the wrist fade untouched),
  // and the deltoid cap to <=70% with an inward pull. Round 8
  // rendered-scene measurement: v23 elbow margin arm-vs-tube was
  // 0.2mm (coat) to -33mm (parka) — geometry marginal, so device
  // drag angles/DPR tipped skin outside the tube while local
  // exact-yaw shots occluded it. A 55% arm inside the v23 tube
  // leaves 28-47mm of margin no angle can defeat (the chestTuck
  // pattern: the body yields, the garment keeps its shape).
  function armTuck(x, y, z, p, amt) {
    if (!amt || Math.abs(x) < 0.08) return [x, y, z];
    var A = p.anchors;
    var side = x < 0 ? -1 : 1;
    var ax = armAxisXAt(y, p) * side, az = armAxisZAt(y, p);
    var dx = x - ax, dz = z - az;
    var r = Math.hypot(dx, dz);
    if (r > 0.16 || r < 1e-6) return [x, y, z];
    // Arm-side gate: torso verts sit medial of the axis line.
    var gate = smoothstep(Math.abs(ax) * 0.38, Math.abs(ax) * 0.62, Math.abs(x));
    if (gate <= 0) return [x, y, z];
    // Vertical band: full from just above the wrist to the
    // shoulder; hand/fingers (below wrist fade) and neck/head
    // (above shoulder fade) untouched.
    var band = smoothstep(A.armCxWrY - 0.055, A.armCxWrY + 0.015, y)
      * (1 - smoothstep(A.shoulderY + 0.01, A.shoulderY + 0.06, y));
    // Deltoid cap: milder shrink + inward pull so the t-shirt
    // deltoid surface stays under the shoulder slope from behind.
    var delt = smoothstep(A.shoulderY - 0.09, A.shoulderY - 0.02, y)
      * (1 - smoothstep(A.shoulderY + 0.02, A.shoulderY + 0.07, y))
      * smoothstep(0.10, 0.18, Math.abs(x));
    var kArm = mix(1, 0.48, amt * band * gate);
    var kDelt = mix(1, 0.70, amt * delt * gate);
    var k = Math.min(kArm, kDelt);
    var pull = 0.022 * amt * delt * gate;
    return [ax + dx * k - side * pull, y, az + dz * k];
  }

  // v21 leg tuck (morphed human space): while shoes are worn, the
  // trouser leg bottom pulls toward the leg axis so it enters the
  // boot shaft cleanly instead of poking over the shaft rim.
  // v22 ellipsoid tuck pulled leg verts to ellipsoid radius 0.90
  // of the shaft — device still failed at the BACK: hems descended
  // over the shaft with jagged points and black shaft fragments
  // zigzagged across the trouser bottoms. Two causes: 0.90 left
  // the trouser surface crossing the shaft surface right AT the
  // jagged rim edge (intersection zigzag), and the back sector
  // (where the shaft back plane sits furthest from the leg axis
  // after morph) needed more margin than the front.
  // v23: decisive sector targets — back 0.76, front 0.86 of the
  // shaft ellipsoid — held FULL until rim+35mm, releasing by
  // rim+160mm, so the trouser/shaft crossing happens on the
  // smooth shaft cylinder well above the rim edge, never at it.
  // Forefoot verts are excluded (the shoe envelops the foot).
  function legTuck(x, y, z, p, amt, topY) {
    if (!amt || Math.abs(x) < 0.015) return [x, y, z];
    var A = p.anchors;
    var top = (topY != null ? topY : 0.52 * (A.footLen + 0.026));
    var band = smoothstep(-0.01, 0.02, y) * (1 - smoothstep(top + 0.010, top + 0.12, y));
    if (band <= 0) return [x, y, z];
    var side = x < 0 ? -1 : 1;
    var cx = side * A.ankleX, cz = A.ankleZ;
    var dx = x - cx, dz = z - cz;
    if (Math.hypot(dx, dz) > 0.16) return [x, y, z];
    if (dz > 0.09 && y < 0.10) return [x, y, z];
    var tHW = Math.min(mix(A.ankleW / 2, A.calfW / 2, smoothstep(A.ankleY, A.calfY, y)) + 0.004, A.calfW / 2 + 0.006);
    var tHD = mix(A.ankleD / 2, A.calfD / 2, smoothstep(A.ankleY, A.calfY, y)) + 0.010;
    var er = Math.hypot(dx / tHW, dz / tHD);
    var back = smoothstep(0.02, -0.03, dz);
    // v24 decisive: collapse to <=0.50 shaft radius at the back
    // (0.60 front), full until rim+10mm, released by rim+120mm.
    // v23's 0.76 still let the trouser surface cross the shaft
    // right at the rim (white flecks/jagged flaps on device).
    var target = mix(0.60, 0.50, back);
    var k = er <= target ? mix(1, 0.90, amt * band) : mix(1, target / er, amt * band);
    return [cx + dx * k, y, cz + dz * k];
  }

  function yokeFactor(x, t) {
    // v21: x gate widened so the shoulder CAPS get full lift too
    // (device read caps near-black; local gate faded before them).
    return smoothstep(0.58, 0.68, t) * (1 - smoothstep(0.34, 0.42, Math.abs(x)));
  }

  // Rotate a normal around Z by angle a (sleeve bend axis). Bent
  // sleeve normals come from rotating the model's ORIGINAL normals
  // by theta*w — rigid rotation preserves shading; recomputing
  // normals from sheared transition triangles tilted the yoke
  // normals down and shaded the whole chest band near-black (v19).
  function rotateNormalZ(nx, ny, nz, a) {
    var c = Math.cos(a), s = Math.sin(a);
    return [nx * c - ny * s, nx * s + ny * c, nz];
  }

  // Arm axis x (one side) at world height y, from morphed anchors.
  function armAxisXAt(y, p) {
    var A = p.anchors;
    if (y >= A.armCxShY) return A.armCxShX;
    if (y >= A.armCxElY) return mix(A.armCxShX, A.armCxElX, (A.armCxShY - y) / Math.max(0.05, A.armCxShY - A.armCxElY));
    if (y >= A.armCxMidY) return mix(A.armCxElX, A.armCxMidX, (A.armCxElY - y) / Math.max(0.03, A.armCxElY - A.armCxMidY));
    var k = clamp((A.armCxMidY - y) / Math.max(0.05, A.armCxMidY - A.armCxWrY), 0, 1.15);
    return mix(A.armCxMidX, A.armCxWrX, k);
  }

  // Sleeve bend angle (radians, outward, applied in model space) so the
  // jacket cuff lands on the arm axis at its final height, after the
  // radial sleeve stretch that brings the cuff down to wrist level.
  // Solved by Newton iteration through the full model→world mapping.
  // v21: the stretch itself is SOLVED per body so the cuff lands at
  // wrist height on every jacket — fixed per-model stretches left
  // the parka at 3/4 sleeves (bare forearms) on the device.
  function cuffWorldAt(p, facts, jt, th, stretch) {
    var len = jt.scale[1], sx = jt.scale[0];
    var px = facts.shoulderHalf, py = facts.pivotT - 0.5;
    var dx = facts.cuffX - px, dy = (facts.cuffT - 0.5) - py;
    var rx = px + (dx * Math.cos(th) - dy * Math.sin(th)) * stretch;
    var ry = py + (dx * Math.sin(th) + dy * Math.cos(th)) * stretch;
    return [rx * sx, jt.position[1] + ry * len];
  }
  function bendForStretch(p, facts, jt, stretch) {
    var th = 0;
    for (var i = 0; i < 8; i++) {
      var cw = cuffWorldAt(p, facts, jt, th, stretch);
      var err = (armAxisXAt(cw[1], p) - 0.005) - cw[0];
      if (Math.abs(err) < 0.001) break;
      var cw2 = cuffWorldAt(p, facts, jt, th + 0.01, stretch);
      var d = (cw2[0] - cw[0]) / 0.01;
      if (Math.abs(d) < 1e-6) break;
      th = clamp(th + err / d, -0.30, 0.50);
    }
    return th;
  }
  function sleeveStretchFor(p, facts, jt) {
    var wristY = p.anchors.handY + 0.055;
    var stretch = facts.sleeveStretch || 1;
    for (var i = 0; i < 6; i++) {
      var th = bendForStretch(p, facts, jt, stretch);
      var cw = cuffWorldAt(p, facts, jt, th, stretch);
      var err = cw[1] - wristY; // cuff too high -> stretch more
      if (Math.abs(err) < 0.004) break;
      var cw2 = cuffWorldAt(p, facts, jt, bendForStretch(p, facts, jt, stretch + 0.02), stretch + 0.02);
      var d = (cw2[1] - cw[1]) / 0.02;
      if (Math.abs(d) < 1e-6) break;
      stretch = clamp(stretch - err / d, 0.55, 1.55);
    }
    return stretch;
  }
  function sleeveBendAngle(p, facts, jt) {
    return bendForStretch(p, facts, jt, sleeveStretchFor(p, facts, jt));
  }

  // Returns transforms in meters for the morphed body, keyed by model key
  // (shoes get "-r"/"-l" pairs). Model origins are bbox centers (the
  // renderer recenters each garment geometry to its bbox center and
  // normalizes: jackets/bags by height, caps by width, shoes by length,
  // duffel by length).
  function garmentTransforms(p, opts) {
    var A = p.anchors;
    var out = {};
    // v17: heavier bodies get a touch more garment clearance so the
    // jacket reads as worn clothing (collar/zip/sleeves), not body mass.
    var clearMul = 1 + 0.10 * clamp((p.bmi - 27) / 12, 0, 1);

    function jacketFor(facts) {
      // Width: shoulder-driven so the armhole sits on the deltoid, but
      // never narrower than the chest needs (heavy bodies widen the
      // torso); the sleeve bend then aligns the cuff with the arm axis.
      // v20: shoulder factor 1.12 (was 1.05) — the human deltoid
      // poked through the jacket shoulder slope and the black
      // t-shirt showed as a wide "yoke band" across the chest.
      var shoulderScaleX = (A.shoulderHalfW * 1.12) / facts.shoulderHalf;
      var chestScaleX = (2 * A.chestHalfW * facts.easeX * clearMul) / facts.torsoW;
      var scaleX = Math.max(shoulderScaleX, chestScaleX);
      var scaleZ = (A.chestDepth * facts.easeZ * clearMul) / facts.torsoD;
      var posY, scaleY;
      if (facts.hoodBaseT) {
        // Hood worn up: Y maps the model's shoulder→hood-top span onto
        // the body's shoulder→head-top span; the hem lands where it lands
        // (parka/ski read as longer winter jackets).
        scaleY = (A.headTopY + 0.04 - A.shoulderY) / (1 - facts.hoodBaseT);
        posY = A.shoulderY + (0.5 - facts.hoodBaseT) * scaleY;
      } else {
        var topY = A.neckY + 0.012;
        var hemY = A.hipY - (facts.hemDrop != null ? facts.hemDrop : 0.04);
        scaleY = topY - hemY;
        posY = topY - scaleY / 2;
      }
      // v20 deltoid clearance lives in shoulderShape (vertex-level):
      // the jacket's shoulder SLOPE surface must clear the human
      // chest/shoulder volume, or the black base t-shirt shows
      // through as a near-black chest band (the v19 "yoke" defect —
      // texels/lighting were innocent; the human chest front sits
      // ~14cm ahead of the jacket slope surface at seam height).
      return {
        position: [0, posY, A.chestZc + facts.zOff],
        scale: [scaleX, scaleY, scaleZ],
        rotationY: 0
      };
    }
    Object.keys(GARMENT_FACTS).forEach(function (k) { out[k] = jacketFor(GARMENT_FACTS[k]); });

    Object.keys(CAP_FACTS).forEach(function (k) {
      var f = CAP_FACTS[k];
      // v18: with a cap worn, a hooded jacket's hood folds DOWN behind
      // the neck (hoodDown) and the cap seats normally on the head.
      // Cap-over-hood (v17) read as a lump on the hood — retired.
      var hooded = !!(opts && opts.hooded) && !(opts && opts.hoodDown);
      var capS = A.headW * f.wMul * (hooded ? 1.22 : 1);
      out[k] = {
        position: [0, A.headTopY - capS * (hooded ? f.yOff * 0.35 : f.yOff) + (hooded ? 0.035 : 0), A.headZc + 0.006 + (hooded ? 0.018 : 0)],
        scale: [capS, capS * f.yMul, capS * f.zMul],
        rotationY: 0,
        rotationX: f.tilt
      };
    });

    // v18: shoes fitted by shoeFit — length/height from foot length
    // (height only), width bounded, shaft centered over the ankle
    // joint, yawed with the foot. Geometry is shaped by
    // shapeShoeVertex in the renderer (shaft hug, ankle-boot height).
    Object.keys(SHOE_FACTS).forEach(function (k) {
      var fit = shoeFit(p, k);
      out[k + "-r"] = { position: fit.posR, scale: [fit.sx, fit.sy, fit.sz], rotationY: fit.yaw };
      out[k + "-l"] = { position: fit.posL, scale: [-fit.sx, fit.sy, fit.sz], rotationY: -fit.yaw };
    });

    // Backpack hugs the back so its straps read over the shoulders from
    // the front (v17: closer + slightly wider than v16).
    out["bag-backpack"] = {
      position: [0, A.chestY - 0.030, A.chestZc - A.chestDepth / 2 - 0.095 * p.sTorso],
      scale: [(2 * A.chestHalfW * 0.99) / 0.72, 0.47 * p.sTorso, 0.47 * p.sTorso * 0.88],
      rotationY: Math.PI
    };
    out["bag-handbag"] = {
      position: [A.handX + 0.015, A.handY - 0.155 * p.sTorso, A.handZ + 0.01],
      scale: [0.36 * p.sTorso, 0.36 * p.sTorso, 0.36 * p.sTorso],
      rotationY: -0.12
    };
    // Duffel (x-normalized, handles on top): carried by the handles in the
    // right hand, long axis front-to-back beside the thigh.
    var ds = 0.54 * (0.7 + 0.3 * p.sTorso);
    out["bag-duffel"] = {
      position: [A.handX + 0.055, A.handY - 0.03 - 0.426 * ds, A.handZ + 0.01],
      scale: [ds, ds, ds],
      rotationY: Math.PI / 2
    };
    return out;
  }

  // Which garment keys a model key wears.
  function garmentKeysFor(modelKey) {
    if (SHOE_FACTS[modelKey]) return [modelKey + "-r", modelKey + "-l"];
    return [modelKey];
  }

  /* ---------------- Outfit composition (FITTING ROOM) ----------------
     One worn piece per section; dressing a section swaps its piece.
     Preview = a temporary outfit derived from the committed one;
     reverting is just falling back to the committed outfit. */
  var SECTIONS = ["clothing", "caps", "shoes", "bags"];
  function emptyOutfit() {
    return { clothing: null, caps: null, shoes: null, bags: null };
  }
  function cloneOutfit(o) {
    var out = emptyOutfit();
    SECTIONS.forEach(function (s) {
      out[s] = o && o[s] ? { id: o[s].id, color: o[s].color } : null;
    });
    return out;
  }
  // Returns a NEW outfit with section's piece set (piece null = undress).
  function dressPiece(outfit, section, piece) {
    var out = cloneOutfit(outfit);
    if (SECTIONS.indexOf(section) < 0) return out;
    out[section] = piece ? { id: piece.id, color: piece.color } : null;
    return out;
  }
  function outfitPieces(outfit) {
    return SECTIONS.filter(function (s) { return outfit && outfit[s]; })
      .map(function (s) { return { section: s, id: outfit[s].id, color: outfit[s].color }; });
  }
  // Cart payload for «أضف الإطلالة إلى السلة»: one line per worn piece,
  // size resolved by the caller's sizeFor(product) (recommended size),
  // sold-out / sizeless pieces skipped and reported in `skipped`.
  function outfitCartPayload(outfit, byId, sizeFor) {
    var lines = [], skipped = [];
    outfitPieces(outfit).forEach(function (piece) {
      var p = byId(piece.id);
      if (!p || p.stock === "out") { skipped.push(piece.id); return; }
      var size = sizeFor(p);
      if (!size) { skipped.push(piece.id); return; }
      lines.push({ id: p.id, color: piece.color, size: size, qty: 1 });
    });
    return { lines: lines, skipped: skipped };
  }
  // Pure outfit helpers (v17): total price + per-piece color change.
  // v18: sold-out pieces are excluded from the purchasable total and
  // reported in `unavailable` — previously the total counted a
  // sold-out cap (k12) that the cart payload then silently dropped.
  function outfitTotal(outfit, byId) {
    var total = 0, count = 0, unavailable = [];
    outfitPieces(outfit).forEach(function (piece) {
      var p = byId(piece.id);
      if (!p) return;
      if (p.stock === "out") { unavailable.push(piece.id); return; }
      if (typeof p.price === "number") { total += p.price; count++; }
    });
    return { total: total, count: count, unavailable: unavailable };
  }
  function dressPieceColor(outfit, section, color) {
    var out = cloneOutfit(outfit);
    if (out[section]) out[section] = { id: out[section].id, color: color };
    return out;
  }

  // Camera framing (v17): the FULL body always fits with headroom and
  // footroom, at any height/weight and any aspect. Pure math, tested.
  function frameCamera(p, aspect, fovDeg) {
    var A = p.anchors;
    var top = A.headTopY * 1.075;          // headroom ~7.5% of height
    var bottom = -A.headTopY * 0.055;      // footroom below the soles
    var span = top - bottom;
    var targetY = (top + bottom) / 2;
    var vfov = (fovDeg || 36) * Math.PI / 180;
    var distV = (span / 2) / Math.tan(vfov / 2);
    // Horizontal: arms + bag clearance must fit too (wide bodies, narrow
    // portrait viewports). Half-width budget from morphed anchors.
    var halfW = Math.max(A.handX + 0.16, A.chestHalfW + 0.22, A.hipHalfW + 0.20, 0.52);
    var hfov = 2 * Math.atan(Math.tan(vfov / 2) * Math.max(0.2, aspect || 1));
    var distH = halfW / Math.tan(hfov / 2);
    return {
      dist: Math.max(distV, distH) * 1.01,
      targetY: targetY,
      spanTop: top, spanBottom: bottom,
      fillRatio: (A.headTopY / span) // body share of frame height (~0.88)
    };
  }

  // Slot anchor (world meters) a piece flies in from / returns to: beside
  // the human, tops high, bottoms low — the FITTING ROOM layout.
  function slotAnchor(section, p) {
    var A = p.anchors;
    var x = (section === "clothing" || section === "bags") ? -0.98 : 0.98;
    var y = section === "caps" ? A.headTopY - 0.18
      : section === "clothing" ? A.chestY + 0.05
      : section === "bags" ? A.waistY - 0.05
      : 0.30;
    return { position: [x, y, 0.10], scaleMul: 0.55, rotationY: x < 0 ? 0.35 : -0.35 };
  }

  var api = {
    BASE: BASE, LIMITS: LIMITS, GARMENT_FACTS: GARMENT_FACTS,
    CAP_FACTS: CAP_FACTS, SHOE_FACTS: SHOE_FACTS,
    clamp: clamp, smoothstep: smoothstep,
    computeBodyParams: computeBodyParams, morphVertex: morphVertex,
    recommendSizes: recommendSizes, garmentTransforms: garmentTransforms,
    garmentKeysFor: garmentKeysFor, sleeveBendAngle: sleeveBendAngle,
    armAxisXAt: armAxisXAt, yOf: yOf,
    shoeFit: shoeFit, shapeShoeVertex: shapeShoeVertex,
    legHalfWAt: legHalfWAt, legHalfDAt: legHalfDAt, shaftProfileAt: shaftProfileAt,
    widthProfileAt: widthProfileAt, soleProfileAt: soleProfileAt, shoeTaperAt: shoeTaperAt,
    legHalfWAt: legHalfWAt, legHalfDAt: legHalfDAt, shaftProfileAt: shaftProfileAt,
    widthProfileAt: widthProfileAt, soleProfileAt: soleProfileAt, shoeTaperAt: shoeTaperAt,
    hoodWeight: hoodWeight, hoodDownPoint: hoodDownPoint, cuffTaper: cuffTaper, sleeveTaper: sleeveTaper,
    sleeveBendWeight: sleeveBendWeight, shoulderLift: shoulderLift, chestTuck: chestTuck, armTuck: armTuck, legTuck: legTuck, shoulderShape: shoulderShape, yokeFactor: yokeFactor, rotateNormalZ: rotateNormalZ,
    sleeveStretchFor: sleeveStretchFor, cuffWorldAt: cuffWorldAt,
    sleeveZCAt: sleeveZCAt, armAxisZAt: armAxisZAt, axisWorldAt: axisWorldAt,
    bendSleevePoint: bendSleevePoint, hemTame: hemTame,
    SECTIONS: SECTIONS, emptyOutfit: emptyOutfit, cloneOutfit: cloneOutfit,
    dressPiece: dressPiece, outfitPieces: outfitPieces,
    outfitCartPayload: outfitCartPayload, slotAnchor: slotAnchor,
    outfitTotal: outfitTotal, dressPieceColor: dressPieceColor,
    frameCamera: frameCamera
  };
  global.RoeiaTryOnLogic = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
