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

  // v25 measured leg profile (base space, right leg, trousers incl.):
  // [y, cx, cz, halfW, halfD, maxR] per 20mm band from human.gltf
  // verts. The v24 shaft ellipse (anchor halfW+4mm / halfD+5mm) sat
  // INSIDE the leg's back-lateral radius by up to 12mm at ankle
  // height — the trouser drape was geometric, not a tuning miss.
  // v25 shaft targets come from this profile + 8mm with a diagonal
  // floor, so the shaft envelops the leg by construction and no
  // leg tuck is needed.
  var LEG_PROFILE = [
    [0.08, 0.149, -0.051, 0.061, 0.101, 0.101], [0.10, 0.145, -0.060, 0.065, 0.091, 0.092],
    [0.12, 0.142, -0.070, 0.067, 0.082, 0.086], [0.14, 0.139, -0.070, 0.069, 0.081, 0.088],
    [0.16, 0.141, -0.071, 0.074, 0.081, 0.086], [0.18, 0.142, -0.070, 0.077, 0.081, 0.083],
    [0.20, 0.143, -0.068, 0.077, 0.082, 0.085], [0.22, 0.142, -0.068, 0.079, 0.082, 0.086],
    [0.24, 0.142, -0.069, 0.079, 0.081, 0.086], [0.26, 0.141, -0.068, 0.079, 0.082, 0.087],
    [0.28, 0.140, -0.068, 0.077, 0.083, 0.089], [0.30, 0.138, -0.068, 0.076, 0.085, 0.090],
    [0.32, 0.139, -0.069, 0.077, 0.085, 0.090], [0.34, 0.139, -0.067, 0.078, 0.086, 0.090],
    [0.36, 0.139, -0.064, 0.078, 0.089, 0.091], [0.38, 0.138, -0.062, 0.078, 0.091, 0.092],
    [0.40, 0.138, -0.057, 0.077, 0.091, 0.092], [0.44, 0.134, -0.051, 0.075, 0.094, 0.095],
    [0.48, 0.129, -0.043, 0.078, 0.095, 0.097], [0.50, 0.125, -0.038, 0.077, 0.095, 0.098]
  ];
  // Morphed leg profile at world height yw: profile sample points are
  // pushed through morphVertex (same anti-drift pattern as anchors),
  // so targets can never drift from the rendered leg.
  function legProfileAt(p, yw) {
    var prof = LEG_PROFILE;
    // find base y whose morphed y is yw (yOf is monotonic; invert by scan)
    var yb = prof[0][0];
    for (var i = 0; i < prof.length; i++) { if (yOf(prof[i][0], p) <= yw) yb = prof[i][0]; }
    function sample(row) {
      var c = morphVertex(row[1], row[0], row[2], p);
      var lx = morphVertex(row[1] - row[3], row[0], row[2], p);
      var rx = morphVertex(row[1] + row[3], row[0], row[2], p);
      var bz = morphVertex(row[1], row[0], row[2] - row[4], p);
      var fz = morphVertex(row[1], row[0], row[2] + row[4], p);
      var dg = morphVertex(row[1] + row[5] * 0.7071, row[0], row[2] - row[5] * 0.7071, p);
      return {
        cx: c[0], cz: c[2],
        halfW: (rx[0] - lx[0]) / 2, halfD: (fz[2] - bz[2]) / 2,
        maxR: Math.hypot(dg[0] - c[0], dg[2] - c[2])
      };
    }
    var lo = prof[0], hi = prof[prof.length - 1];
    for (var j = 1; j < prof.length; j++) {
      if (prof[j][0] >= yb) { hi = prof[j]; lo = prof[j - 1]; break; }
    }
    var sLo = sample(lo), sHi = sample(hi);
    var yLo = yOf(lo[0], p), yHi = yOf(hi[0], p);
    var k = clamp((yw - yLo) / Math.max(1e-6, yHi - yLo), 0, 1);
    return {
      cx: mix(sLo.cx, sHi.cx, k), cz: mix(sLo.cz, sHi.cz, k),
      halfW: mix(sLo.halfW, sHi.halfW, k), halfD: mix(sLo.halfD, sHi.halfD, k),
      maxR: mix(sLo.maxR, sHi.maxR, k)
    };
  }
  // v25 measured leg sector radii (base space, right leg): per
  // 20mm band, 16 sectors (k*22.5deg, 0 = lateral +x, CCW toward
  // front +z). Shaft shaping targets sector radius + 8mm per
  // vertex angle, so the shaft hugs the trouser leg and envelops
  // it in every sector (0 = no verts in band, interpolated).
  var LEG_SECTORS = [
    [0.08, 0.059, 0.074, 0.099, 0.101, 0.082, 0.059, 0.049, 0.058, 0.061, 0.080, 0.094, 0.101, 0.099, 0.091, 0.074, 0.064],
    [0.10, 0.065, 0.071, 0.090, 0.092, 0.077, 0.056, 0.054, 0.065, 0.066, 0.072, 0.087, 0.091, 0.091, 0.084, 0.068, 0.065],
    [0.12, 0.070, 0.079, 0.086, 0.085, 0.077, 0.066, 0.064, 0.068, 0.067, 0.071, 0.077, 0.082, 0.082, 0.080, 0.072, 0.000],
    [0.14, 0.070, 0.080, 0.088, 0.086, 0.075, 0.063, 0.061, 0.070, 0.066, 0.069, 0.072, 0.081, 0.083, 0.081, 0.074, 0.069],
    [0.16, 0.076, 0.085, 0.086, 0.083, 0.078, 0.069, 0.070, 0.075, 0.071, 0.070, 0.075, 0.081, 0.081, 0.080, 0.070, 0.068],
    [0.18, 0.079, 0.083, 0.082, 0.081, 0.079, 0.000, 0.074, 0.077, 0.072, 0.072, 0.077, 0.081, 0.081, 0.079, 0.072, 0.070],
    [0.20, 0.080, 0.080, 0.083, 0.085, 0.079, 0.068, 0.076, 0.079, 0.077, 0.075, 0.080, 0.082, 0.082, 0.075, 0.072, 0.075],
    [0.22, 0.080, 0.080, 0.086, 0.086, 0.072, 0.068, 0.074, 0.080, 0.078, 0.075, 0.080, 0.082, 0.082, 0.078, 0.073, 0.000],
    [0.24, 0.079, 0.080, 0.085, 0.086, 0.070, 0.068, 0.075, 0.080, 0.078, 0.000, 0.079, 0.081, 0.081, 0.078, 0.076, 0.079],
    [0.26, 0.079, 0.077, 0.086, 0.087, 0.072, 0.068, 0.077, 0.079, 0.077, 0.078, 0.081, 0.083, 0.082, 0.080, 0.078, 0.078],
    [0.28, 0.077, 0.079, 0.089, 0.088, 0.073, 0.068, 0.075, 0.077, 0.077, 0.079, 0.083, 0.083, 0.084, 0.083, 0.080, 0.080],
    [0.30, 0.077, 0.081, 0.090, 0.088, 0.076, 0.068, 0.074, 0.076, 0.077, 0.080, 0.085, 0.085, 0.085, 0.085, 0.084, 0.000]
  ];
  function sectorRadiusBase(yb, theta) {
    var prof = LEG_SECTORS;
    var lo = prof[0], hi = prof[prof.length - 1];
    for (var j = 1; j < prof.length; j++) {
      if (prof[j][0] >= yb) { hi = prof[j]; lo = prof[j - 1]; break; }
    }
    function rowR(row, th) {
      var u = ((th % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) / (Math.PI * 2) * 16;
      var k0 = Math.floor(u) % 16, k1 = (k0 + 1) % 16, fr = u - Math.floor(u);
      function val(k) {
        if (row[1 + k] > 0) return row[1 + k];
        // missing sector: nearest present neighbor
        for (var d = 1; d < 8; d++) {
          if (row[1 + ((k + d) % 16)] > 0) return row[1 + ((k + d) % 16)];
          if (row[1 + ((k - d + 16) % 16)] > 0) return row[1 + ((k - d + 16) % 16)];
        }
        return 0.08;
      }
      return mix(val(k0), val(k1), fr);
    }
    var k = clamp((yb - lo[0]) / Math.max(1e-6, hi[0] - lo[0]), 0, 1);
    return mix(rowR(lo, theta), rowR(hi, theta), k);
  }
  // Morphed leg sector radius at world height yw and world angle
  // theta (0 = lateral +x for the right leg, CCW toward front +z).
  // center = [cx, cz] world measurement center (default: profile
  // center; shaft shaping passes the ankle-joint shaft center so
  // targets are radii from the shaft axis itself).
  var _baseParams = null;
  function legSectorAt(p, yw, theta, center) {
    var yb = LEG_SECTORS[0][0];
    for (var i = 0; i < LEG_SECTORS.length; i++) { if (yOf(LEG_SECTORS[i][0], p) <= yw) yb = LEG_SECTORS[i][0]; }
    var pr = legProfileAt(p, yw);
    var rB = sectorRadiusBase(yb, theta);
    if (!_baseParams) _baseParams = computeBodyParams({ heightCm: BASE.heightCm, weightKg: BASE.weightKg });
    var cB = legProfileAt(_baseParams, yb);
    var pt = morphVertex(cB.cx + rB * Math.cos(theta), yb, cB.cz + rB * Math.sin(theta), p);
    var ccx = center ? center[0] : pr.cx, ccz = center ? center[1] : pr.cz;
    return Math.hypot(pt[0] - ccx, pt[2] - ccz);
  }
  // Shaft target half-extents at world height yw (reporting/tests):
  // sector radii + 8mm from the shaft center.
  function shaftTargetAt(p, yw, center) {
    var pr = legProfileAt(p, yw);
    var maxR = 0;
    for (var k = 0; k < 16; k++) maxR = Math.max(maxR, legSectorAt(p, yw, k * Math.PI / 8, center));
    return {
      halfW: Math.max(legSectorAt(p, yw, 0, center), legSectorAt(p, yw, Math.PI, center)) + 0.008,
      halfD: Math.max(legSectorAt(p, yw, Math.PI / 2, center), legSectorAt(p, yw, Math.PI * 1.5, center)) + 0.008,
      legHalfW: pr.halfW, legHalfD: pr.halfD, legMaxR: maxR, cx: pr.cx, cz: pr.cz
    };
  }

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
      // v25: shaft targets from the measured leg profile + 8mm
      // (shaftTargetAt) — the shaft envelops the trouser leg by
      // construction; no leg tuck. easeW/easeD kept as the nominal
      // ease for reporting/tests.
      easeW: 0.008, easeD: 0.008, p: p,
      posR: posR, posL: posL,
      toeZ: posR[2] + (len / 2) * axis.z, heelZ: posR[2] - (len / 2) * axis.z,
      soleY: cy - f.targetH * sy / 2, shaftR: shaftR
    };
    fit.shaftTopYw = f.targetH * len;
    var stTop = shaftTargetAt(p, fit.shaftTopYw);
    fit.shaftTopHalfW = stTop.halfW;
    fit.shaftTopHalfD = stTop.halfD;
    var stAnk = shaftTargetAt(p, fit.ankleYw);
    fit.shaftAnkleHalfW = stAnk.halfW;
    fit.shaftAnkleHalfD = stAnk.halfD;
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
      // v25 angular shaft targeting: outer-wall verts are set to
      // the measured leg sector radius + 8mm at their own angle,
      // around the ankle-joint shaft center. The shaft envelops
      // the trouser leg in every sector by construction (the v24
      // ellipse sat inside the back-lateral radius by 12mm).
      var cxS = fit.shaftCxNorm;
      var zc0 = prof[2] - 0.5;
      var zcS = zc0 + fit.shaftZNudge / fit.sz;
      var dxw = x * fit.sx, dzw = (z - zc0) * fit.sz;
      var rW = Math.hypot(dxw, dzw);
      var theta = Math.atan2(dzw, dxw);
      var targetR = legSectorAt(fit.p, yw, theta, fit.shaftR) + 0.008;
      // Back wall cannot pass the shoe heel line: cap the back
      // sector target at the heel-line distance (achilles ease
      // narrows to ~1-5mm at the extreme back-bottom corner).
      if (Math.sin(theta) < -0.3) targetR = Math.min(targetR, (0.5 + zcS) * fit.sz - 0.001);
      if (yw < fit.ankleYw) targetR = Math.max(targetR, fit.heelHalfW - 0.004);
      if (rW > 0.30 * targetR) {
        var kR = targetR / Math.max(0.004, rW);
        x = mix(x, cxS + x * kR, ws);
        z = mix(z, zcS + (z - zc0) * kR, ws);
      }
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

  // v20 yoke factor (pure): 1 on the shoulder/chest yoke band
  // (upper torso, inside the armholes), 0 on sleeves/hem. Weights
  // the try-on dark-texel lift so the yoke matches the product
  // view's slate without washing the sleeve panels.
  // v20 yoke factor (pure): 1 on the shoulder/chest yoke band
  // (upper torso, inside the armholes), 0 on sleeves/hem. Weights
  // the try-on dark-texel lift so the yoke matches the product
  // view's slate without washing the sleeve panels.
  function yokeFactor(x, t) {
    // v21: x gate widened so the shoulder CAPS get full lift too
    // (device read caps near-black; local gate faded before them).
    return smoothstep(0.58, 0.68, t) * (1 - smoothstep(0.34, 0.42, Math.abs(x)));
  }

  // Rotate a normal around Z by angle a (sleeve bend axis; bind-time
  // reference placement only in v25).
  function rotateNormalZ(nx, ny, nz, a) {
    var c = Math.cos(a), s = Math.sin(a);
    return [nx * c - ny * s, nx * s + ny * c, nz];
  }

  /* ---------------- v25 WRAP BINDING (skinned garment system) ----------------
     Professional fitting-room technique: every garment vertex is
     bound to the body surface (closest body triangle + barycentric
     + normal/tangential offsets, normal offset clamped to an ease
     allowance) and skinned to a virtual skeleton derived from the
     measured body anchors. At render, the bound point is pushed
     through the SAME morph deformation as the body, so the garment
     wraps the body at every size by construction — no body
     shrinking (tucks), no tube re-alignment (sleeve bend at
     runtime). The old bend math survives only to place the garment
     in its reference worn pose ONCE at bind time. */

  var REF_MEAS = { heightCm: 175, weightKg: 78, chestCm: null, waistCm: null };
  // Ease allowance (m): minimum normal offset of garment surface
  // from body surface. Diag gate requires >= 6mm rendered clearance.
  var WRAP_EASE = {
    "jacket-puffer": 0.016, "jacket-coat": 0.012, "jacket-ski": 0.014,
    "jacket-parka": 0.015, "jacket-biker": 0.010, "jacket-windbreaker": 0.011,
    "cap-baseball": 0.006, "cap-beanie": 0.006, "cap-pom": 0.006
  };
  var WRAP_EASE_MAX = 0.18; // cap on preserved normal offset (puffer volume)

  // Virtual skeleton joints (base-space meters, right side; mirror x
  // for left). Derived from the measured anchors + knee station.
  function skeletonJoints(p) {
    var A = p.anchors;
    return {
      pelvis: [0, A.hipY, A.chestZc], spine: [0, A.waistY, A.chestZc],
      chest: [0, A.chestY, A.chestZc], neck: [0, A.neckY, A.chestZc],
      head: [0, A.headCenterY, A.headZc],
      shoulderR: [A.armCxShX, A.armCxShY, A.armCxShZ],
      elbowR: [A.armCxElX, A.armCxElY, A.armCxElZ],
      wristR: [A.armCxWrX, A.armCxWrY, A.armCxWrZ],
      hipR: [A.thighX, A.hipY, -0.02],
      kneeR: [A.thighX, yOf(0.50, p), -0.04],
      ankleR: [A.ankleX, A.ankleY, A.ankleZ]
    };
  }

  // Body region of a BASE-space vertex (mirrors morphVertex gates so
  // regions track the morph's own region blends).
  function classifyBodyVertex(x, y, z) {
    var H = BASE.H, t = y / H;
    if (smoothstep(0.845, 0.880, t) > 0.5) return "head";
    var side = x < 0 ? "L" : "R";
    var armBand = smoothstep(0.44, 0.55, t) * (1 - smoothstep(0.80, 0.86, t));
    if (armBand > 0.5 && Math.abs(x) > armAxisBaseAt(y)[0] - 0.02) return "arm" + side;
    if (t < 0.06) return "foot" + side;
    if (1 - smoothstep(0.46, 0.52, t) > 0.5) return "leg" + side;
    return "torso";
  }

  // Build a queryable body surface from positions (any morph state)
  // + index. Triangles carry the majority region of their verts
  // (regions classified in BASE space, passed via vertRegions).
  function buildBodySurface(positions, index, vertRegions) {
    var tris = [];
    var grid = {};
    var CELL = 0.06;
    function cellKey(cx, cy, cz) { return (cx + 512) * 1048576 + (cy + 512) * 1024 + (cz + 512); }
    for (var ti = 0; ti < index.length; ti += 3) {
      var a = index[ti], b = index[ti + 1], c = index[ti + 2];
      var ax = positions[a * 3], ay = positions[a * 3 + 1], az = positions[a * 3 + 2];
      var bx = positions[b * 3], by = positions[b * 3 + 1], bz = positions[b * 3 + 2];
      var cx2 = positions[c * 3], cy2 = positions[c * 3 + 1], cz2 = positions[c * 3 + 2];
      var ux = bx - ax, uy = by - ay, uz = bz - az;
      var vx = cx2 - ax, vy = cy2 - ay, vz = cz2 - az;
      var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      var nl = Math.hypot(nx, ny, nz) || 1;
      var region = vertRegions[a];
      if (vertRegions[b] === vertRegions[c]) region = vertRegions[b];
      var tri = {
        a: a, b: b, c: c, region: region,
        cx: (ax + bx + cx2) / 3, cy: (ay + by + cy2) / 3, cz: (az + bz + cz2) / 3,
        nx: nx / nl, ny: ny / nl, nz: nz / nl
      };
      var id = tris.length;
      tris.push(tri);
      if (!isFinite(ax + ay + az + bx + by + bz + cx2 + cy2 + cz2)) continue;
      var x0 = Math.floor((Math.min(ax, bx, cx2) - 0.03) / CELL), x1 = Math.floor((Math.max(ax, bx, cx2) + 0.03) / CELL);
      var y0 = Math.floor((Math.min(ay, by, cy2) - 0.03) / CELL), y1 = Math.floor((Math.max(ay, by, cy2) + 0.03) / CELL);
      var z0 = Math.floor((Math.min(az, bz, cz2) - 0.03) / CELL), z1 = Math.floor((Math.max(az, bz, cz2) + 0.03) / CELL);
      if (x1 - x0 > 10 || y1 - y0 > 10 || z1 - z0 > 10) continue; // degenerate span guard
      for (var gx = x0; gx <= x1; gx++) for (var gy = y0; gy <= y1; gy++) for (var gz = z0; gz <= z1; gz++) {
        var k = cellKey(gx, gy, gz);
        (grid[k] = grid[k] || []).push(id);
      }
    }
    return { tris: tris, grid: grid, cell: CELL, positions: positions };
  }

  // Closest point on triangle (Ericson). Returns [px,py,pz, u,v,w].
  function closestOnTri(px, py, pz, ax, ay, az, bx, by, bz, cx, cy, cz) {
    var abx = bx - ax, aby = by - ay, abz = bz - az;
    var acx = cx - ax, acy = cy - ay, acz = cz - az;
    var apx = px - ax, apy = py - ay, apz = pz - az;
    var d1 = abx * apx + aby * apy + abz * apz;
    var d2 = acx * apx + acy * apy + acz * apz;
    if (d1 <= 0 && d2 <= 0) return [ax, ay, az, 1, 0, 0];
    var bpx = px - bx, bpy = py - by, bpz = pz - bz;
    var d3 = abx * bpx + aby * bpy + abz * bpz;
    var d4 = acx * bpx + acy * bpy + acz * bpz;
    if (d3 >= 0 && d4 <= d3) return [bx, by, bz, 0, 1, 0];
    var vc = d1 * d4 - d3 * d2;
    if (vc <= 0 && d1 >= 0 && d3 <= 0) {
      var v1 = d1 / (d1 - d3);
      return [ax + abx * v1, ay + aby * v1, az + abz * v1, 1 - v1, v1, 0];
    }
    var cpx = px - cx, cpy = py - cy, cpz = pz - cz;
    var d5 = abx * cpx + aby * cpy + abz * cpz;
    var d6 = acx * cpx + acy * cpy + acz * cpz;
    if (d6 >= 0 && d5 <= d6) return [cx, cy, cz, 0, 0, 1];
    var vb = d5 * d2 - d1 * d6;
    if (vb <= 0 && d2 >= 0 && d6 <= 0) {
      var w1 = d2 / (d2 - d6);
      return [ax + acx * w1, ay + acy * w1, az + acz * w1, 1 - w1, 0, w1];
    }
    var va = d3 * d6 - d5 * d4;
    if (va <= 0 && (d4 - d3) >= 0 && (d5 - d6) >= 0) {
      var w2 = (d4 - d3) / ((d4 - d3) + (d5 - d6));
      return [bx + (cx - bx) * w2, by + (cy - by) * w2, bz + (cz - bz) * w2, 0, 1 - w2, w2];
    }
    var denom = 1 / (va + vb + vc);
    var vv = vb * denom, ww = vc * denom;
    return [ax + abx * vv + acx * ww, ay + aby * vv + acy * ww, az + abz * vv + acz * ww, 1 - vv - ww, vv, ww];
  }

  // Closest body-surface point to (x,y,z). allowed = array of regions
  // or null (all). Searches expanding grid rings up to maxDist.
  function closestBodyPoint(surface, x, y, z, allowed, maxDist, seedTri) {
    var CELL = surface.cell, pos = surface.positions;
    var ccx = Math.floor(x / CELL), ccy = Math.floor(y / CELL), ccz = Math.floor(z / CELL);
    var best = null, bestD2 = (maxDist || 0.30) * (maxDist || 0.30);
    // Dedup: tris are registered in every overlapped cell, so the
    // same tri recurs across ring cells; stamp-skip repeats.
    if (!surface._stamp) { surface._stamp = new Int32Array(surface.tris.length); surface._stampId = 0; }
    var stampId = ++surface._stampId;
    var stamp = surface._stamp;
    if (seedTri != null && surface.tris[seedTri]) {
      var st = surface.tris[seedTri];
      if (!allowed || allowed.indexOf(st.region) >= 0) {
        var sa = st.a, sb = st.b, sc = st.c;
        var scp = closestOnTri(x, y, z, pos[sa * 3], pos[sa * 3 + 1], pos[sa * 3 + 2], pos[sb * 3], pos[sb * 3 + 1], pos[sb * 3 + 2], pos[sc * 3], pos[sc * 3 + 1], pos[sc * 3 + 2]);
        var sdx = x - scp[0], sdy = y - scp[1], sdz = z - scp[2];
        var sd2 = sdx * sdx + sdy * sdy + sdz * sdz;
        if (sd2 < bestD2) { bestD2 = sd2; best = { tri: seedTri, point: [scp[0], scp[1], scp[2]], bary: [scp[3], scp[4], scp[5]], dist: Math.sqrt(sd2), region: st.region }; }
      }
    }
    var maxRing = Math.ceil((maxDist || 0.30) / CELL) + 1;
    for (var ring = 0; ring <= maxRing; ring++) {
      for (var gx = ccx - ring; gx <= ccx + ring; gx++)
      for (var gy = ccy - ring; gy <= ccy + ring; gy++)
      for (var gz = ccz - ring; gz <= ccz + ring; gz++) {
        if (ring > 0 && Math.abs(gx - ccx) < ring && Math.abs(gy - ccy) < ring && Math.abs(gz - ccz) < ring) continue;
        var cell = surface.grid[(gx + 512) * 1048576 + (gy + 512) * 1024 + (gz + 512)];
        if (!cell) continue;
        for (var ci = 0; ci < cell.length; ci++) {
          var triId = cell[ci];
          if (stamp[triId] === stampId) continue;
          stamp[triId] = stampId;
          var tri = surface.tris[triId];
          if (allowed && allowed.indexOf(tri.region) < 0) continue;
          var a = tri.a, b = tri.b, c = tri.c;
          var cp = closestOnTri(x, y, z,
            pos[a * 3], pos[a * 3 + 1], pos[a * 3 + 2],
            pos[b * 3], pos[b * 3 + 1], pos[b * 3 + 2],
            pos[c * 3], pos[c * 3 + 1], pos[c * 3 + 2]);
          var dx = x - cp[0], dy = y - cp[1], dz = z - cp[2];
          var d2 = dx * dx + dy * dy + dz * dz;
          if (d2 < bestD2) {
            bestD2 = d2;
            best = { tri: cell[ci], point: [cp[0], cp[1], cp[2]], bary: [cp[3], cp[4], cp[5]], dist: Math.sqrt(d2), region: tri.region };
          }
        }
      }
      // ring fully beyond best distance: stop
      if (best && ring * CELL > best.dist + CELL) break;
      if (best && best.dist < 0.002) break; // cannot meaningfully improve
    }
    return best;
  }

  // Skin weights for a bound body point: bone blend pairs. Joints
  // blend over +-40mm of arc (elbow/knee), torso over 60mm bands.
  var _jointsMemo = { p: null, J: null };
  function skinWeights(point, region, p) {
    if (_jointsMemo.p !== p) { _jointsMemo.p = p; _jointsMemo.J = skeletonJoints(p); }
    var J = _jointsMemo.J;
    var side = region.slice(-1) === "L" ? "L" : "R";
    function mx(j) { return side === "L" ? [-j[0], j[1], j[2]] : j; }
    if (region.indexOf("arm") === 0) {
      var sh = mx(J.shoulderR), el = mx(J.elbowR), wr = mx(J.wristR);
      // arc param: project on shoulder->elbow->wrist chain
      function projSeg(P, A2, B2) {
        var abx = B2[0] - A2[0], aby = B2[1] - A2[1], abz = B2[2] - A2[2];
        var l2 = abx * abx + aby * aby + abz * abz || 1e-9;
        return clamp(((P[0] - A2[0]) * abx + (P[1] - A2[1]) * aby + (P[2] - A2[2]) * abz) / l2, 0, 1);
      }
      var lSE = Math.hypot(el[0] - sh[0], el[1] - sh[1], el[2] - sh[2]);
      var lEW = Math.hypot(wr[0] - el[0], wr[1] - el[1], wr[2] - el[2]);
      var s1 = projSeg(point, sh, el) * lSE;
      var s2 = lSE + projSeg(point, el, wr) * lEW;
      // pick segment by closeness to elbow plane
      var s = (point[1] >= el[1]) ? s1 : s2;
      var wFore = smoothstep(lSE - 0.04, lSE + 0.04, s);
      return [["upperArm" + side, 1 - wFore], ["forearm" + side, wFore]];
    }
    if (region.indexOf("leg") === 0 || region.indexOf("foot") === 0) {
      var kn = mx(J.kneeR);
      var wShin = smoothstep(kn[1] + 0.04, kn[1] - 0.04, point[1]);
      return [["thigh" + side, 1 - wShin], ["shin" + side, wShin]];
    }
    if (region === "head") {
      var wHead = smoothstep(J.neck[1] + 0.01, J.neck[1] + 0.07, point[1]);
      return [["neck", 1 - wHead], ["head", wHead]];
    }
    var y = point[1];
    var wSpine = smoothstep(J.pelvis[1] + 0.03, J.spine[1] - 0.03, y);
    var wChest = smoothstep(J.spine[1] + 0.03, J.chest[1] - 0.03, y);
    var wNeck = smoothstep(J.chest[1] + 0.06, J.neck[1] - 0.02, y);
    var wPelvis = (1 - wSpine), wSp = wSpine * (1 - wChest), wCh = wChest * (1 - wNeck), wNe = wNeck;
    return [["pelvis", wPelvis], ["spine", wSp], ["chest", wCh], ["neck", wNe]];
  }

  // Radial direction of a bone at a body point (for normal blending
  // across joints): arm/leg bones radiate from their axis segment;
  // torso/head bones radiate horizontally from the body axis.
  function boneRadial(bone, point, p) {
    var A = p.anchors;
    var side = bone.slice(-1) === "L" ? -1 : 1;
    if (bone.indexOf("upperArm") === 0 || bone.indexOf("forearm") === 0) {
      var ax = armAxisXAt(point[1], p) * side, az = armAxisZAt(point[1], p);
      var dx = point[0] - ax, dz = point[2] - az;
      var l = Math.hypot(dx, dz) || 1;
      return [dx / l, 0, dz / l];
    }
    if (bone.indexOf("thigh") === 0 || bone.indexOf("shin") === 0) {
      var pr = legProfileAt(p, point[1]);
      var dx2 = point[0] - pr.cx * side, dz2 = point[2] - pr.cz;
      var l2 = Math.hypot(dx2, dz2) || 1;
      return [dx2 / l2, 0, dz2 / l2];
    }
    var dx3 = point[0], dz3 = point[2] - A.chestZc;
    var l3 = Math.hypot(dx3, dz3) || 1;
    return [dx3 / l3, 0, dz3 / l3];
  }

  // Bone axis direction (for stable bind frames): the frame's
  // tangent is derived from the bone axis, never from a triangle
  // edge — triangle edges rotate/flip under morph and swing
  // large-tangential-offset verts (hems, hoods) through the body.
  function boneAxis(bone, p) {
    if (_jointsMemo.p !== p) { _jointsMemo.p = p; _jointsMemo.J = skeletonJoints(p); }
    var J = _jointsMemo.J;
    var side = bone.slice(-1) === "L" ? -1 : 1;
    function dir(a, b) {
      var dx = (b[0] - a[0]) * (side < 0 ? -1 : 1), dy = b[1] - a[1], dz = b[2] - a[2];
      var l = Math.hypot(dx, dy, dz) || 1;
      return [dx / l, dy / l, dz / l];
    }
    if (bone.indexOf("upperArm") === 0) return dir(J.shoulderR, J.elbowR);
    if (bone.indexOf("forearm") === 0) return dir(J.elbowR, J.wristR);
    if (bone.indexOf("thigh") === 0) return dir(J.hipR, J.kneeR);
    if (bone.indexOf("shin") === 0) return dir(J.kneeR, J.ankleR);
    return [0, 1, 0];
  }

  // Notch-escape hint: direction a garment vert should slide to
  // leave a concave notch (armpit/crotch/throat) where the two
  // walls oppose each other and no normal push can gain clearance.
  function boneEscape(bone, p) {
    if (bone.indexOf("upperArm") === 0 || bone.indexOf("forearm") === 0 ||
        bone.indexOf("thigh") === 0 || bone.indexOf("shin") === 0) return boneAxis(bone, p);
    if (bone === "torsoLower") return [0, -1, 0];
    return [0, 1, 0]; // torsoUpper, chest, neck, head
  }
  function escapeHint(skin, p) {
    var hx = 0, hy = 0, hz = 0;
    skin.forEach(function (sw) {
      var e = boneEscape(sw[0], p);
      hx += e[0] * sw[1]; hy += e[1] * sw[1]; hz += e[2] * sw[1];
    });
    var l = Math.hypot(hx, hy, hz) || 1;
    return [hx / l, hy / l, hz / l];
  }

  // Push direction for repair: bisector of bound-wall normal and
  // closest-wall normal; when the walls oppose (notch), slide
  // along the notch axis toward its opening instead.
  function pushDir(nb, nClosest, skin, p) {
    var dx = nb[0] + nClosest[0], dy = nb[1] + nClosest[1], dz = nb[2] + nClosest[2];
    var dl = Math.hypot(dx, dy, dz);
    if (dl >= 0.5) return [dx / dl, dy / dl, dz / dl];
    var cx = nb[1] * nClosest[2] - nb[2] * nClosest[1];
    var cy = nb[2] * nClosest[0] - nb[0] * nClosest[2];
    var cz = nb[0] * nClosest[1] - nb[1] * nClosest[0];
    var cl = Math.hypot(cx, cy, cz);
    if (cl < 0.05) { cx = nb[0]; cy = nb[1]; cz = nb[2]; cl = 1; }
    cx /= cl; cy /= cl; cz /= cl;
    var hint = escapeHint(skin, p);
    if (cx * hint[0] + cy * hint[1] + cz * hint[2] < 0) { cx = -cx; cy = -cy; cz = -cz; }
    dx = cx + dx * 0.3; dy = cy + dy * 0.3; dz = cz + dz * 0.3;
    dl = Math.hypot(dx, dy, dz) || 1;
    return [dx / dl, dy / dl, dz / dl];
  }

  // Blended bind frame at a surface point: triangle normal blended
  // toward the skin-weighted bone radial near joints (smooths the
  // offset field where bound triangles change region). The SAME
  // frame construction runs at bind time (reference params) and at
  // render time (current params), so bound positions reproduce the
  // reference placement EXACTLY at reference size — no cracks.
  function blendedFrame(tri, px, py, pz, region, p, morphedPos, skinCache) {
    var a = tri.a, b = tri.b, c = tri.c;
    var abx = morphedPos[b * 3] - morphedPos[a * 3], aby = morphedPos[b * 3 + 1] - morphedPos[a * 3 + 1], abz = morphedPos[b * 3 + 2] - morphedPos[a * 3 + 2];
    var acx = morphedPos[c * 3] - morphedPos[a * 3], acy = morphedPos[c * 3 + 1] - morphedPos[a * 3 + 1], acz = morphedPos[c * 3 + 2] - morphedPos[a * 3 + 2];
    var nx = aby * acz - abz * acy, ny = abz * acx - abx * acz, nz = abx * acy - aby * acx;
    var nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl; ny /= nl; nz /= nl;
    var abl = Math.hypot(abx, aby, abz) || 1;
    var t1 = [abx / abl, aby / abl, abz / abl];
    var skin = skinCache || skinWeights([px, py, pz], region, p);
    var maxW = 0;
    skin.forEach(function (sw) { if (sw[1] > maxW) maxW = sw[1]; });
    var jointBlend = clamp(1 - maxW, 0, 0.5);
    var rx = 0, ry = 0, rz = 0;
    skin.forEach(function (sw) {
      var rd = boneRadial(sw[0], [px, py, pz], p);
      rx += rd[0] * sw[1]; ry += rd[1] * sw[1]; rz += rd[2] * sw[1];
    });
    var rl = Math.hypot(rx, ry, rz) || 1;
    // Anchor nb to the bone radial (morph-stable: radial morphs
    // scale distance, barely rotate direction). Morphed tri
    // normals tilt under anisotropic chest/waist growth and swung
    // tangential offsets into the body at 95-123kg.
    var radialBlend = 0.55 + jointBlend * 0.7;
    var bx2 = nx + (rx / rl - nx) * radialBlend;
    var by2 = ny + (ry / rl - ny) * radialBlend;
    var bz2 = nz + (rz / rl - nz) * radialBlend;
    var bl = Math.hypot(bx2, by2, bz2) || 1;
    bx2 /= bl; by2 /= bl; bz2 /= bl;
    // Stable tangent frame from the skin-weighted bone axis:
    // u2 = normalize(cross(nb, axis)), u1 = cross(u2, nb). Both
    // rotate smoothly with the morph (no edge-flip swings).
    var axx = 0, axy = 0, axz = 0;
    skin.forEach(function (sw) {
      var ba = boneAxis(sw[0], p);
      axx += ba[0] * sw[1]; axy += ba[1] * sw[1]; axz += ba[2] * sw[1];
    });
    var al2 = Math.hypot(axx, axy, axz) || 1;
    axx /= al2; axy /= al2; axz /= al2;
    // u2 from a fixed blend of cross(nb, axis) and cross(nb, Z):
    // continuous everywhere (a hard fallback threshold flipped
    // cuff-rim frames between bind and render).
    var u2 = [
      (by2 * axz - bz2 * axy) + 0.3 * by2,
      (bz2 * axx - bx2 * axz) - 0.3 * bx2,
      (bx2 * axy - by2 * axx)
    ];
    var ul2 = Math.hypot(u2[0], u2[1], u2[2]) || 1;
    u2 = [u2[0] / ul2, u2[1] / ul2, u2[2] / ul2];
    var u1 = [u2[1] * bz2 - u2[2] * by2, u2[2] * bx2 - u2[0] * bz2, u2[0] * by2 - u2[1] * bx2];
    return { n: [nx, ny, nz], nb: [bx2, by2, bz2], u1: u1, u2: u2, skin: skin };
  }

  // Bind garment vertices (reference worn world positions) to the
  // reference body surface. opts: { easeMin, easeMax, regionFor(i,
  // pos)->allowed[], hoodW, adjacency, weldGroups, refParams }.
  // Returns binds[]: { tri, bary[3], offN, offT[2], region, skin }.
  // Offsets live in the blended bind frame; at reference params
  // boundPosition reproduces refPos exactly (modulo the ease
  // floor), so the garment surface stays continuous.
  function bindGarment(refPos, surface, opts) {
    var easeMin = opts.easeMin, easeMax = opts.easeMax || WRAP_EASE_MAX;
    var refP = opts.refParams || null;
    if (refP && refP.chestEst != null) _refChest = refP.chestEst;
    var n = refPos.length / 3;
    var pos = surface.positions;
    function bindOne(x, y, z, allowed, hoodW, seedTri) {
      var hit = closestBodyPoint(surface, x, y, z, allowed, 0.30, seedTri);
      if (!hit && allowed) hit = closestBodyPoint(surface, x, y, z, null, 0.45, seedTri);
      if (!hit) return null;
      var tri = surface.tris[hit.tri];
      var fr = refP
        ? blendedFrame(tri, hit.point[0], hit.point[1], hit.point[2], tri.region, refP, pos, null)
        : null;
      var nb, u1, u2, skin = null;
      if (fr) { nb = fr.nb; u1 = fr.u1; u2 = fr.u2; skin = fr.skin; }
      else {
        nb = [tri.nx, tri.ny, tri.nz];
        var a = tri.a, b = tri.b;
        var abx = pos[b * 3] - pos[a * 3], aby = pos[b * 3 + 1] - pos[a * 3 + 1], abz = pos[b * 3 + 2] - pos[a * 3 + 2];
        var abl = Math.hypot(abx, aby, abz) || 1;
        u1 = [abx / abl, aby / abl, abz / abl];
        u2 = [nb[1] * u1[2] - nb[2] * u1[1], nb[2] * u1[0] - nb[0] * u1[2], nb[0] * u1[1] - nb[1] * u1[0]];
      }
      var ox = x - hit.point[0], oy = y - hit.point[1], oz = z - hit.point[2];
      var offN = ox * nb[0] + oy * nb[1] + oz * nb[2];
      var offT = [ox * u1[0] + oy * u1[1] + oz * u1[2], ox * u2[0] + oy * u2[1] + oz * u2[2]];
      var tMag = Math.hypot(offT[0], offT[1]);
      if (tMag > 0.30) { offT[0] *= 0.30 / tMag; offT[1] *= 0.30 / tMag; }
      return {
        tri: hit.tri, bary: hit.bary,
        offN: clamp(offN, easeMin, Math.max(easeMax, 0.30)), offT: offT, offT2: [0, 0], offN2: 0,
        region: tri.region, skin: skin, blended: !!refP, hoodW: hoodW || 0,
        refBasis: fr ? [fr.nb, fr.u1, fr.u2] : null
      };
    }
    function allowedFor(i, x, y, z) { return opts.regionFor ? opts.regionFor(i, x, y, z) : null; }
    var binds = new Array(n);
    var skipVert = null;
    if (opts.weldGroups && opts.weldGroups.length) {
      skipVert = new Uint8Array(n);
      opts.weldGroups.forEach(function (grp) { for (var gj = 1; gj < grp.length; gj++) skipVert[grp[gj]] = 1; });
    }
    var seedTri = null;
    for (var i = 0; i < n; i++) {
      if (skipVert && skipVert[i]) { binds[i] = null; continue; }
      binds[i] = bindOne(refPos[i * 3], refPos[i * 3 + 1], refPos[i * 3 + 2], allowedFor(i, refPos[i * 3], refPos[i * 3 + 1], refPos[i * 3 + 2]), opts.hoodW ? opts.hoodW[i] : 0, seedTri);
      if (binds[i]) seedTri = binds[i].tri;
    }
    function fillAndWeld() {
      if (opts.adjacency) {
        var queue = [];
        for (var qi = 0; qi < n; qi++) if (binds[qi]) queue.push(qi);
        var seen = new Uint8Array(n);
        queue.forEach(function (q) { seen[q] = 1; });
        for (var head = 0; head < queue.length; head++) {
          var cur = queue[head];
          var nb = opts.adjacency[cur] || [];
          for (var ni = 0; ni < nb.length; ni++) {
            var nbI = nb[ni];
            if (!seen[nbI]) { seen[nbI] = 1; binds[nbI] = binds[cur]; queue.push(nbI); }
          }
        }
      }
      // Weld groups (UV-seam duplicates) share ONE bind record ->
      // identical bound positions, no seam zigzag.
      if (opts.weldGroups) {
        for (var gi = 0; gi < opts.weldGroups.length; gi++) {
          var grp = opts.weldGroups[gi];
          if (!grp || grp.length < 2) continue;
          var pick = -1;
          for (var gj = 0; gj < grp.length; gj++) { if (binds[grp[gj]]) { pick = grp[gj]; break; } }
          if (pick < 0) continue;
          for (var gk = 0; gk < grp.length; gk++) {
            if (grp[gk] !== pick && binds[grp[gk]]) {
              var srcB = binds[pick];
              binds[grp[gk]] = { tri: srcB.tri, bary: srcB.bary, offN: srcB.offN, offT: srcB.offT, offT2: srcB.offT2 || [0, 0], offN2: srcB.offN2 || 0, region: srcB.region, skin: srcB.skin, blended: srcB.blended, refBasis: srcB.refBasis, hoodW: binds[grp[gk]].hoodW };
            }
          }
        }
      }
    }
    fillAndWeld();
    // Fitting rounds: Laplacian-smooth the REF bound positions over
    // garment topology, then rebind. Closes gaps where panel shells
    // meet and the closest-triangle choice flips across a seam.
    if (refP && opts.adjacency) {
      for (var round = 0; round < 0; round++) {
        var bp = new Float32Array(n * 3);
        for (var bi = 0; bi < n; bi++) {
          if (!binds[bi]) continue;
          var rp0 = boundPosition(binds[bi], surface, pos, refP, 0);
          bp[bi * 3] = rp0[0]; bp[bi * 3 + 1] = rp0[1]; bp[bi * 3 + 2] = rp0[2];
        }
        for (var pass2 = 0; pass2 < 2; pass2++) {
          var nbp = new Float32Array(bp);
          for (var si = 0; si < n; si++) {
            if (!binds[si]) continue;
            var adj = opts.adjacency[si] || [];
            var sx2 = 0, sy2 = 0, sz2 = 0, cnt = 0;
            for (var ai = 0; ai < adj.length; ai++) {
              var nbI = adj[ai]; if (!binds[nbI]) continue;
              sx2 += bp[nbI * 3]; sy2 += bp[nbI * 3 + 1]; sz2 += bp[nbI * 3 + 2]; cnt++;
            }
            if (!cnt) continue;
            var lam = 0.30;
            nbp[si * 3] = bp[si * 3] + (sx2 / cnt - bp[si * 3]) * lam;
            nbp[si * 3 + 1] = bp[si * 3 + 1] + (sy2 / cnt - bp[si * 3 + 1]) * lam;
            nbp[si * 3 + 2] = bp[si * 3 + 2] + (sz2 / cnt - bp[si * 3 + 2]) * lam;
          }
          bp = nbp;
        }
        for (var ri2 = 0; ri2 < n; ri2++) {
          var nb3 = bindOne(bp[ri2 * 3], bp[ri2 * 3 + 1], bp[ri2 * 3 + 2], allowedFor(ri2, bp[ri2 * 3], bp[ri2 * 3 + 1], bp[ri2 * 3 + 2]), opts.hoodW ? opts.hoodW[ri2] : 0);
          if (nb3) binds[ri2] = nb3;
        }
        fillAndWeld();
      }
    }
    // Repair rounds: REF repair and multi-morph pushes alternate
    // until clearance holds at REF AND at every check morph.
    // (Morph pushes alone can shove a valley vert into the
    // opposite wall at REF; REF rebinds escape the valley.)
    if (refP) {
      // Rounds 6->9 (2026-12-10): biker armL stalled at +5.1mm at
      // 123kg (repair target ease-2 = 8mm) with rounds exhausted.
      // Converged garments break out early, so only hard cases pay.
      for (var round2 = 0; round2 < 9; round2++) {
      var recheck = null; // null = all verts (first pass)
      for (var pass = 0; pass < 12; pass++) {
        var changedSet = [];
        var list = recheck || null;
        var count = list ? list.length : n;
        for (var li = 0; li < count; li++) {
          var ri = list ? list[li] : li;
          var rb = binds[ri]; if (!rb) continue;
          var rp = boundPosition(rb, surface, pos, refP, 0);
          var rh = closestBodyPoint(surface, rp[0], rp[1], rp[2], null, 0.35, rb.tri);
          if (!rh) {
            // Vert flung far from the body: rebind from authored pos.
            changedSet.push(ri);
            var nbF = bindOne(refPos[ri * 3], refPos[ri * 3 + 1], refPos[ri * 3 + 2], allowedFor(ri, refPos[ri * 3], refPos[ri * 3 + 1], refPos[ri * 3 + 2]), rb.hoodW, rb.tri);
            if (nbF) { nbF.offT = [nbF.offT[0] * 0.5, nbF.offT[1] * 0.5]; binds[ri] = nbF; }
            continue;
          }
          var tri2 = surface.tris[rh.tri];
          var signed = (rp[0] - rh.point[0]) * tri2.nx + (rp[1] - rh.point[1]) * tri2.ny + (rp[2] - rh.point[2]) * tri2.nz;
          if (signed >= easeMin - 0.001) continue;
          changedSet.push(ri);
          if (signed < -0.03 && rh.tri !== rb.tri &&
              (surface.tris[rb.tri].nx * tri2.nx + surface.tris[rb.tri].ny * tri2.ny + surface.tris[rb.tri].nz * tri2.nz) > 0.3) {
            // Deep inside another wall: rebind from authored pos.
            var nb4 = bindOne(refPos[ri * 3], refPos[ri * 3 + 1], refPos[ri * 3 + 2], allowedFor(ri, refPos[ri * 3], refPos[ri * 3 + 1], refPos[ri * 3 + 2]), rb.hoodW, rh.tri);
            if (nb4) {
              nb4.offN = Math.max(nb4.offN, easeMin + 0.002);
              nb4.offT = [nb4.offT[0] * 0.5, nb4.offT[1] * 0.5];
              binds[ri] = nb4;
              if (nb4.tri !== rb.tri) continue;
              rb = nb4;
            }
          }
          // Bisector push: move away from BOTH the bound wall and
          // the closest wall (concave notches: armpit/crotch/
          // throat — pushing along nb alone dives into the
          // opposite wall). Decompose into frame offsets.
          var frR = blendedFrame(surface.tris[rb.tri], rp[0], rp[1], rp[2], rb.region, refP, pos, rb.skin);
          var pdR = pushDir(frR.nb, [tri2.nx, tri2.ny, tri2.nz], frR.skin, refP);
          var stepR = Math.min(0.06, (easeMin + 0.001 - signed) / Math.max(0.15, pdR[0] * tri2.nx + pdR[1] * tri2.ny + pdR[2] * tri2.nz));
          rb.offN = clamp(rb.offN + stepR * (pdR[0] * frR.nb[0] + pdR[1] * frR.nb[1] + pdR[2] * frR.nb[2]), 0, 0.35);
          rb.offT = [rb.offT[0] + stepR * (pdR[0] * frR.u1[0] + pdR[1] * frR.u1[1] + pdR[2] * frR.u1[2]),
                     rb.offT[1] + stepR * (pdR[0] * frR.u2[0] + pdR[1] * frR.u2[1] + pdR[2] * frR.u2[2])];
        }
        if (!changedSet.length) break;
        recheck = changedSet;
      }
      // Multi-morph repair: clearance must hold across the size
      // range, not only at REF. Push offN (monotone: also helps
      // REF) until every check morph clears easeMin - 2mm.
      var morphBadTotal = 0;
      if (opts.morphChecks && opts.morphChecks.length) {
        opts.morphChecks.forEach(function (chk) {
          // Risk filter: only verts that can plausibly lose
          // clearance under morph (small REF margin or large
          // tangential offset) need pushing; a final full
          // measure pass below keeps the guarantee exact.
          var skinCache = new Array(n);
          function measureFull(ri3) {
            var rb3 = binds[ri3]; if (!rb3) return null;
            var savedSkin = rb3.skin;
            rb3.skin = skinCache[ri3] || null;
            var rp3 = boundPosition(rb3, surface, chk.positions, chk.p, 0);
            skinCache[ri3] = rb3.skin;
            rb3.skin = savedSkin;
            var rh3 = closestBodyPoint(chk.surface, rp3[0], rp3[1], rp3[2], null, 0.35, rb3.tri);
            if (!rh3) return { signed: null, tri: -1, dot: 1 };
            var tri3 = chk.surface.tris[rh3.tri];
            var fr3 = blendedFrame(surface.tris[rb3.tri], rp3[0], rp3[1], rp3[2], rb3.region, chk.p, chk.positions, skinCache[ri3]);
            return {
              signed: (rp3[0] - rh3.point[0]) * tri3.nx + (rp3[1] - rh3.point[1]) * tri3.ny + (rp3[2] - rh3.point[2]) * tri3.nz,
              tri: rh3.tri,
              dot: fr3.nb[0] * tri3.nx + fr3.nb[1] * tri3.ny + fr3.nb[2] * tri3.nz,
              fr: fr3, nClosest: [tri3.nx, tri3.ny, tri3.nz]
            };
          }
          function measure(ri3) { var m = measureFull(ri3); return m ? m.signed : null; }
          // Bisector push away from both walls (see REF repair).
          function bisectorPush(ri3, mf) {
            var rb3 = binds[ri3], fr3 = mf.fr, nc = mf.nClosest;
            var pd = pushDir(fr3.nb, nc, fr3.skin, chk.p);
            var step = Math.min(0.06, (easeMin - mf.signed) / Math.max(0.15, pd[0] * nc[0] + pd[1] * nc[1] + pd[2] * nc[2]));
            var dN = step * (pd[0] * fr3.nb[0] + pd[1] * fr3.nb[1] + pd[2] * fr3.nb[2]);
            var dT0 = step * (pd[0] * fr3.u1[0] + pd[1] * fr3.u1[1] + pd[2] * fr3.u1[2]);
            var dT1 = step * (pd[0] * fr3.u2[0] + pd[1] * fr3.u2[1] + pd[2] * fr3.u2[2]);
            // Round-6 configuration (stabilized 2026-12-10): morph
            // pushes write the plain offsets. The morph-scaled
            // offT2/offN2 variant (rounds 7-8) regressed armR to
            // -101mm at REF and was reverted; alternating REF/morph
            // repair rounds keep both ends clean with plain offsets.
            rb3.offN = clamp(rb3.offN + dN, 0, 0.40);
            rb3.offT = [rb3.offT[0] + dT0, rb3.offT[1] + dT1];
          }
          function rebindFromRef(ri3, seedTri3) {
            var rb3 = binds[ri3];
            var nb3 = bindOne(refPos[ri3 * 3], refPos[ri3 * 3 + 1], refPos[ri3 * 3 + 2], allowedFor(ri3, refPos[ri3 * 3], refPos[ri3 * 3 + 1], refPos[ri3 * 3 + 2]), rb3.hoodW, seedTri3 >= 0 ? seedTri3 : rb3.tri);
            if (nb3) {
              nb3.offN = Math.max(nb3.offN, easeMin + 0.002);
              nb3.offT = [nb3.offT[0] * 0.5, nb3.offT[1] * 0.5];
              // Same tri as before: push, or the vert oscillates.
              if (nb3.tri === rb3.tri) nb3.offN = Math.min(nb3.offN + 0.02, 0.40);
              binds[ri3] = nb3;
              skinCache[ri3] = null;
            }
          }
          var risky = [];
          for (var ri4 = 0; ri4 < n; ri4++) {
            var rb4 = binds[ri4]; if (!rb4) continue;
            var tMag4 = Math.hypot(rb4.offT[0], rb4.offT[1]);
            if (rb4.offN < easeMin + 0.030 || tMag4 > 0.05) risky.push(ri4);
          }
          var recheck2 = risky;
          for (var pass3 = 0; pass3 < 12; pass3++) {
            var changed2 = [];
            for (var li2 = 0; li2 < recheck2.length; li2++) {
              var ri3 = recheck2[li2];
              var mf = measureFull(ri3);
              if (!mf) continue;
              if (mf.signed == null) { changed2.push(ri3); rebindFromRef(ri3, mf.tri); continue; }
              if (mf.signed >= easeMin - 0.002) continue;
              changed2.push(ri3);
              // Deep inside another wall: rebind. Otherwise push
              // along the wall bisector (notch-safe).
              if (mf.signed < -0.03 && mf.tri !== binds[ri3].tri && mf.dot > 0.3) {
                rebindFromRef(ri3, mf.tri);
              } else {
                bisectorPush(ri3, mf);
              }
            }
            if (!changed2.length) break;
            recheck2 = changed2;
          }
          // Full verification sweep (measure-only unless a vert
          // outside the risk filter still fails).
          for (var sweep = 0; sweep < 3; sweep++) {
            var bad = [];
            for (var ri5 = 0; ri5 < n; ri5++) {
              var signed5 = measure(ri5);
              if (signed5 != null && signed5 < easeMin - 0.002) bad.push(ri5);
            }
            if (sweep === 2) morphBadTotal += bad.length;
            if (!bad.length) break;
            bad.forEach(function (ri6) {
              var mf6 = measureFull(ri6);
              if (!mf6) return;
              if (mf6.signed == null || (mf6.signed < -0.03 && mf6.tri !== binds[ri6].tri && mf6.dot > 0.3)) {
                rebindFromRef(ri6, mf6.tri);
              } else {
                bisectorPush(ri6, mf6);
              }
            });
          }
        });
      }
        // REF re-verify: morph pushes must not break REF.
        var refBad = 0;
        for (var vi9 = 0; vi9 < n; vi9++) {
          var rb9 = binds[vi9]; if (!rb9) continue;
          var rp9 = boundPosition(rb9, surface, pos, refP, 0);
          var rh9 = closestBodyPoint(surface, rp9[0], rp9[1], rp9[2], null, 0.35, rb9.tri);
          if (!rh9) continue;
          var tri9 = surface.tris[rh9.tri];
          var s9 = (rp9[0] - rh9.point[0]) * tri9.nx + (rp9[1] - rh9.point[1]) * tri9.ny + (rp9[2] - rh9.point[2]) * tri9.nz;
          if (s9 < easeMin - 0.001) refBad++;
        }
        if (!refBad && !morphBadTotal) break;
        // Offset-field smoothing between rounds: repair slides can
        // move neighboring verts differently and flip triangles
        // (dark shards). Averaging offsets over mesh neighbors
        // keeps the field coherent; the next round's repair
        // restores the clearance guarantee.
        if (opts.adjacency && round2 === 0) {
          for (var sm = 0; sm < 2; sm++) {
            var newOff = new Array(n);
            for (var si2 = 0; si2 < n; si2++) {
              var sb = binds[si2]; if (!sb) continue;
              var adj2 = opts.adjacency[si2] || [];
              var so = 0, st0 = 0, st1 = 0, st2 = 0, st3 = 0, cnt2 = 0;
              for (var ai2 = 0; ai2 < adj2.length; ai2++) {
                var nb2 = binds[adj2[ai2]]; if (!nb2) continue;
                so += nb2.offN; st0 += nb2.offT[0]; st1 += nb2.offT[1]; st2 += nb2.offT2 ? nb2.offT2[0] : 0; st3 += nb2.offT2 ? nb2.offT2[1] : 0; cnt2++;
              }
              if (!cnt2) continue;
              newOff[si2] = [
                sb.offN,
                sb.offT[0] + (st0 / cnt2 - sb.offT[0]) * 0.35,
                sb.offT[1] + (st1 / cnt2 - sb.offT[1]) * 0.35,
                (sb.offT2 ? sb.offT2[0] : 0) + (st2 / cnt2 - (sb.offT2 ? sb.offT2[0] : 0)) * 0.35,
                (sb.offT2 ? sb.offT2[1] : 0) + (st3 / cnt2 - (sb.offT2 ? sb.offT2[1] : 0)) * 0.35
              ];
            }
            for (var si3 = 0; si3 < n; si3++) {
              if (!newOff[si3] || !binds[si3]) continue;
              binds[si3].offN = clamp(newOff[si3][0], 0, 0.40);
              binds[si3].offT = [newOff[si3][1], newOff[si3][2]];
              binds[si3].offT2 = [newOff[si3][3], newOff[si3][4]];
            }
          }
        }
      }
      fillAndWeld();
    }
    return binds;
  }

  var _refChest = 100;
  function slideScale(p) {
    if (!p || p.chestEst == null) return 0;
    return clamp((p.chestEst - _refChest) / 19, 0, 1);
  }

  // World position of a bound vertex under the current morph.
  // morphedPos = current body vertex positions (same indexing as
  // the surface was built from). easeExtra widens the wrap during
  // fly-on (ramps +50mm -> 0 as the garment lands).
  function boundPosition(bind, surface, morphedPos, p, easeExtra) {
    var tri = surface.tris[bind.tri];
    var a = tri.a, b = tri.b, c = tri.c;
    var w0 = bind.bary[0], w1 = bind.bary[1], w2 = bind.bary[2];
    var px = morphedPos[a * 3] * w0 + morphedPos[b * 3] * w1 + morphedPos[c * 3] * w2;
    var py = morphedPos[a * 3 + 1] * w0 + morphedPos[b * 3 + 1] * w1 + morphedPos[c * 3 + 1] * w2;
    var pz = morphedPos[a * 3 + 2] * w0 + morphedPos[b * 3 + 2] * w1 + morphedPos[c * 3 + 2] * w2;
    var off = bind.offN + (easeExtra || 0);
    if (bind.blended) {
      var fr = frameFor(bind, tri, px, py, pz, p, morphedPos);
      // Round-6 configuration: plain offsets only (offT2/offN2
      // morph-scaled offsets reverted 2026-12-10 — they regressed
      // armR at REF in round 7).
      var t0 = bind.offT[0];
      var t1v = bind.offT[1];
      return [
        px + fr.u1[0] * t0 + fr.u2[0] * t1v + fr.nb[0] * off,
        py + fr.u1[1] * t0 + fr.u2[1] * t1v + fr.nb[1] * off,
        pz + fr.u1[2] * t0 + fr.u2[2] * t1v + fr.nb[2] * off
      ];
    }
    var abx = morphedPos[b * 3] - morphedPos[a * 3], aby = morphedPos[b * 3 + 1] - morphedPos[a * 3 + 1], abz = morphedPos[b * 3 + 2] - morphedPos[a * 3 + 2];
    var acx = morphedPos[c * 3] - morphedPos[a * 3], acy = morphedPos[c * 3 + 1] - morphedPos[a * 3 + 1], acz = morphedPos[c * 3 + 2] - morphedPos[a * 3 + 2];
    var nx = aby * acz - abz * acy, ny = abz * acx - abx * acz, nz = abx * acy - aby * acx;
    var nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl; ny /= nl; nz /= nl;
    var abl = Math.hypot(abx, aby, abz) || 1;
    var t1 = [abx / abl, aby / abl, abz / abl];
    var t2 = [ny * t1[2] - nz * t1[1], nz * t1[0] - nx * t1[2], nx * t1[1] - ny * t1[0]];
    return [
      px + t1[0] * bind.offT[0] + t2[0] * bind.offT[1] + nx * off,
      py + t1[1] * bind.offT[0] + t2[1] * bind.offT[1] + ny * off,
      pz + t1[2] * bind.offT[0] + t2[2] * bind.offT[1] + nz * off
    ];
  }

  // Frame cache: the blended frame depends only on (tri, bary
  // point, region, params, morphed positions) — all fixed per
  // (bind, params) pair, so repair measures can reuse it.
  function frameFor(bind, tri, px, py, pz, p, morphedPos) {
    var key = p.heightCm + "|" + p.weightKg + "|" + p.chestEst + "|" + p.waistEst;
    var c = bind._frCache;
    if (c && c.key === key && c.pos === morphedPos) return c.fr;
    var fr = blendedFrame(tri, px, py, pz, bind.region, p, morphedPos, bind.skin);
    bind.skin = fr.skin;
    bind._frCache = { key: key, pos: morphedPos, fr: fr };
    return fr;
  }

  // Transport an authored reference normal through the morph:
  // rotate by the bind-frame rotation (REF basis -> current
  // basis). Preserves the model's authored shading (panel seams
  // stay soft) instead of recomputing per-shell normals.
  function boundNormal(bind, surface, morphedPos, p, refN) {
    if (!bind.blended || !bind.refBasis || !refN) return null;
    var tri = surface.tris[bind.tri];
    var a = tri.a, b = tri.b, c = tri.c;
    var w0 = bind.bary[0], w1 = bind.bary[1], w2 = bind.bary[2];
    var px = morphedPos[a * 3] * w0 + morphedPos[b * 3] * w1 + morphedPos[c * 3] * w2;
    var py = morphedPos[a * 3 + 1] * w0 + morphedPos[b * 3 + 1] * w1 + morphedPos[c * 3 + 1] * w2;
    var pz = morphedPos[a * 3 + 2] * w0 + morphedPos[b * 3 + 2] * w1 + morphedPos[c * 3 + 2] * w2;
    var fr = frameFor(bind, tri, px, py, pz, p, morphedPos);
    var rb = bind.refBasis;
    var c0 = refN[0] * rb[0][0] + refN[1] * rb[0][1] + refN[2] * rb[0][2];
    var c1 = refN[0] * rb[1][0] + refN[1] * rb[1][1] + refN[2] * rb[1][2];
    var c2 = refN[0] * rb[2][0] + refN[1] * rb[2][1] + refN[2] * rb[2][2];
    var nx = fr.nb[0] * c0 + fr.u1[0] * c1 + fr.u2[0] * c2;
    var ny = fr.nb[1] * c0 + fr.u1[1] * c1 + fr.u2[1] * c2;
    var nz = fr.nb[2] * c0 + fr.u1[2] * c1 + fr.u2[2] * c2;
    var nl = Math.hypot(nx, ny, nz) || 1;
    return [nx / nl, ny / nl, nz / nl];
  }

  // v25 hood fold in WORLD space: hood verts (bound to the head)
  // rotate back/down around the neck pivot when a cap is worn,
  // then a clearance push keeps the folded hood outside the back
  // surface (torso ellipse + 8mm) so it never buries into the
  // shoulder blades mid-fold.
  function torsoEllipseAt(p, y) {
    var A = p.anchors;
    var hw = mix(A.hipHalfW, A.waistHalfW, smoothstep(A.hipY, A.waistY, y));
    hw = mix(hw, A.chestHalfW, smoothstep(A.waistY, A.chestY, y));
    hw = mix(hw, A.shoulderHalfW, smoothstep(A.chestY, A.shoulderY, y));
    var hd = mix(A.hipHalfW * 0.82, A.chestDepth / 2, smoothstep(A.hipY, A.chestY, y));
    return { hw: hw, hd: hd, cz: A.chestZc };
  }
  function hoodDownWorld(x, y, z, p, amt, w) {
    var ww = clamp(amt, 0, 1) * clamp(w, 0, 1);
    if (ww <= 0) return [x, y, z];
    var A = p.anchors;
    var py = A.neckY + 0.005, pz = A.chestZc - 0.01;
    var th = -1.85 * ww, cos = Math.cos(th), sin = Math.sin(th);
    var compact = 1 - 0.06 * ww;
    var dy = y - py, dz = z - pz;
    var ry = py + (dy * cos - dz * sin) * compact;
    var rz = pz + (dy * sin + dz * cos) * compact;
    // clearance push: below the neck, keep the folded hood outside
    // the torso ellipse + 8mm (only the back hemisphere matters).
    // (Widening to +14mm/neckY+0.12 was tried 2026-12-10 and
    // reverted: the hood-down signed metric is dominated by the
    // neck/shoulder notch geometry, not ellipse clearance, and
    // the wider push measured worse at 78kg. The folded hood
    // rests on the jacket back visually with no skin through it;
    // the wrap-clearance guarantee applies to the hood-up state.)
    if (ry < A.neckY + 0.06 && rz < A.chestZc) {
      var el = torsoEllipseAt(p, ry);
      var ex = x / (el.hw + 0.008), ez = (rz - el.cz) / (el.hd + 0.008);
      var e = Math.hypot(ex, ez);
      if (e < 1 && e > 1e-6) {
        x = x / e;
        rz = el.cz + (rz - el.cz) / e;
      }
    }
    return [x, ry, rz];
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
    hoodWeight: hoodWeight, cuffTaper: cuffTaper, sleeveTaper: sleeveTaper,
    sleeveBendWeight: sleeveBendWeight, yokeFactor: yokeFactor, rotateNormalZ: rotateNormalZ,
    sleeveStretchFor: sleeveStretchFor, cuffWorldAt: cuffWorldAt,
    sleeveZCAt: sleeveZCAt, armAxisZAt: armAxisZAt, axisWorldAt: axisWorldAt,
    bendSleevePoint: bendSleevePoint,
    // v25 wrap binding (skinned garment system)
    REF_MEAS: REF_MEAS, WRAP_EASE: WRAP_EASE, WRAP_EASE_MAX: WRAP_EASE_MAX,
    LEG_PROFILE: LEG_PROFILE, LEG_SECTORS: LEG_SECTORS, legProfileAt: legProfileAt, legSectorAt: legSectorAt, sectorRadiusBase: sectorRadiusBase, shaftTargetAt: shaftTargetAt,
    skeletonJoints: skeletonJoints, classifyBodyVertex: classifyBodyVertex,
    buildBodySurface: buildBodySurface, closestBodyPoint: closestBodyPoint,
    closestOnTri: closestOnTri, skinWeights: skinWeights, boneRadial: boneRadial,
    bindGarment: bindGarment, boundPosition: boundPosition, boundNormal: boundNormal, hoodDownWorld: hoodDownWorld, torsoEllipseAt: torsoEllipseAt,
    SECTIONS: SECTIONS, emptyOutfit: emptyOutfit, cloneOutfit: cloneOutfit,
    dressPiece: dressPiece, outfitPieces: outfitPieces,
    outfitCartPayload: outfitCartPayload, slotAnchor: slotAnchor,
    outfitTotal: outfitTotal, dressPieceColor: dressPieceColor,
    frameCamera: frameCamera
  };
  global.RoeiaTryOnLogic = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
