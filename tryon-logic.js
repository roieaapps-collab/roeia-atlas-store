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
      footX: 0.173, footLen: 0.348, footToeZ: 0.197, footHeelZ: -0.152, ankleY: 0.100,
      // v18 measured leg/foot cross-sections (ground-relative meters):
      // ankle joint center + size, calf center + size, foot yaw (toe-out).
      ankleX: 0.152, ankleZ: -0.041, ankleW: 0.140, ankleD: 0.120,
      calfX: 0.142, calfZ: -0.068, calfW: 0.159, calfD: 0.170,
      footYaw: 0.143,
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
      footX: a.footX * (0.75 + 0.25 * p.fHip),
      footLen: a.footLen * p.sLeg,
      footToeZ: a.footToeZ * p.sLeg,
      footHeelZ: a.footHeelZ * p.sLeg,
      thighX: a.thighX * (0.55 + 0.45 * p.fHip)
    };
    // v18: morphed ankle/calf anchors (leg region scales around the leg
    // axis with fCalf at ankle/calf heights — mirrors morphVertex).
    var legAxisX = a.thighX * (0.55 + 0.45 * p.fHip);
    var zCalf = 1 + (p.fCalf - 1) * 0.85;
    p.anchors.ankleX = legAxisX + (a.ankleX - legAxisX) * p.fCalf;
    p.anchors.ankleZ = -0.02 + (a.ankleZ + 0.02) * zCalf;
    p.anchors.ankleW = a.ankleW * p.fCalf;
    p.anchors.ankleD = a.ankleD * zCalf;
    p.anchors.calfX = legAxisX + (a.calfX - legAxisX) * p.fCalf;
    p.anchors.calfZ = -0.02 + (a.calfZ + 0.02) * zCalf;
    p.anchors.calfW = a.calfW * p.fCalf;
    p.anchors.calfD = a.calfD * zCalf;
    p.anchors.footYaw = a.footYaw;
    return p;
  }

  // Deform one base vertex (feet at y=0) into morphed space. Pure.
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

    // Arms: scale around the shoulder→hand axis. The arm region starts just
    // inside the axis so torso-surface vertices are never captured.
    var armBand = smoothstep(0.44, 0.55, t) * (1 - smoothstep(0.80, 0.86, t));
    var axBase = a.shoulderHalfW + (a.shoulderY - y) * ((a.handX - a.shoulderHalfW) / (a.shoulderY - a.handY));
    var armW = smoothstep(axBase - 0.075, axBase - 0.010, Math.abs(x)) * armBand;
    if (armW > 0) {
      var sgn = Math.sign(x || 1);
      var ax = sgn * axBase * clamp(0.92 + 0.08 * p.fChest, 0.94, 1.06);
      var az = -0.03;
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
    "jacket-puffer":     { torsoW: 0.60, torsoD: 0.50, shoulderHalf: 0.300, cuffX: 0.409, cuffT: 0.049, pivotT: 0.88, sleeveStretch: 1.16, easeX: 1.13, easeZ: 1.16, zOff: 0.004, hemDrop: 0.040 },
    "jacket-biker":      { torsoW: 0.46, torsoD: 0.40, shoulderHalf: 0.240, cuffX: 0.407, cuffT: 0.057, pivotT: 0.88, sleeveStretch: 1.14, easeX: 1.28, easeZ: 1.30, zOff: 0.010, hemDrop: 0.040 },
    "jacket-ski":        { torsoW: 0.467, torsoD: 0.274, shoulderHalf: 0.215, cuffX: 0.310, cuffT: 0.073, pivotT: 0.74, sleeveStretch: 0.85, easeX: 1.15, easeZ: 1.20, zOff: 0.004, hoodBaseT: 0.68 },
    "jacket-parka":      { torsoW: 0.474, torsoD: 0.328, shoulderHalf: 0.218, cuffX: 0.289, cuffT: 0.126, pivotT: 0.76, sleeveStretch: 0.84, easeX: 1.16, easeZ: 1.18, zOff: 0.004, hoodBaseT: 0.70 },
    "jacket-coat":       { torsoW: 0.430, torsoD: 0.256, shoulderHalf: 0.192, cuffX: 0.233, cuffT: 0.380, pivotT: 0.90, sleeveStretch: 1.05, easeX: 1.18, easeZ: 1.22, zOff: 0.006, hemDrop: 0.340 },
    "jacket-windbreaker":{ torsoW: 0.607, torsoD: 0.394, shoulderHalf: 0.291, cuffX: 0.361, cuffT: 0.124, pivotT: 0.88, sleeveStretch: 1.14, easeX: 1.12, easeZ: 1.15, zOff: 0.004, hemDrop: 0.020 }
  };

  // Cap facts (x-normalized: model width = 1). yMul scales height, yOff is
  // how far the cap center sits below the head top (in capS units).
  var CAP_FACTS = {
    "cap-baseball": { wMul: 1.07, yMul: 0.92, yOff: 0.08, zMul: 1.00, tilt: -0.05 },
    "cap-beanie":   { wMul: 1.10, yMul: 0.78, yOff: 0.12, zMul: 1.02, tilt: -0.02 },
    "cap-pom":      { wMul: 1.10, yMul: 0.80, yOff: 0.10, zMul: 1.02, tilt: -0.02 }
  };

  // Shoe facts (z-normalized: model length = 1, toe toward +Z for all
  // four). v18: targetH = worn height/length after shaping (ankle boot,
  // not mid-calf); shaftCzn = shaft center along the length (0=heel);
  // shaftHalfW/D = measured mid-shaft half extents; ankleH = height of
  // the ankle line; shaftShift moves the shaft forward in shaping so
  // the shaft sits over the ankle joint without pushing the toe out.
  var SHOE_FACTS = {
    "shoe-sneaker": { hRatio: 0.714, wRatio: 0.435, targetH: 0.60, shaftCzn: 0.22, shaftHalfW: 0.168, shaftHalfD: 0.195, ankleH: 0.15, shaftShift: 0.05 },
    "shoe-running": { hRatio: 0.502, wRatio: 0.390, targetH: 0.44, shaftCzn: 0.23, shaftHalfW: 0.151, shaftHalfD: 0.190, ankleH: 0.14, shaftShift: 0.05 },
    "shoe-boot":    { hRatio: 0.850, wRatio: 0.418, targetH: 0.52, shaftCzn: 0.21, shaftHalfW: 0.143, shaftHalfD: 0.195, ankleH: 0.15, shaftShift: 0.05 },
    "shoe-oxford":  { hRatio: 0.412, wRatio: 0.354, targetH: 0.38, shaftCzn: 0.21, shaftHalfW: 0.130, shaftHalfD: 0.200, ankleH: 0.13, shaftShift: 0.05 }
  };

  // v18 shoe fit (pure): length/height derive from foot length (height
  // only); width grows with calf girth but is hard-bounded to <=1.12.
  // The shoe is placed so its shaft center sits over the ankle joint,
  // yawed with the foot's natural toe-out.
  function shoeFit(p, modelKey) {
    var A = p.anchors, f = SHOE_FACTS[modelKey];
    var len = A.footLen * 1.05;
    var widthMul = clamp(1 + (p.fCalf - 1) * 0.30, 0.97, 1.12);
    // The shoe must always contain the foot: floor the width scale so
    // shoe width >= foot width + 1.6cm (foot sides poked out at the
    // ball when width came from length alone).
    var footW = 0.144 * (0.75 + 0.25 * p.fCalf) * (A.footLen / 0.353);
    var minSx = (footW + 0.016) / f.wRatio;
    var sx = Math.max(len * widthMul, minSx), sy = len, sz = len;
    // Tall shafts (boot/sneaker) must contain the calf; low shoes
    // (running/oxford) only the ankle/heel.
    var tallShaft = f.targetH * len > 0.16;
    var shaftW = (tallShaft ? A.calfW : A.ankleW) + 0.014;
    var shaftD = (tallShaft ? A.calfD : A.ankleD + 0.045) + 0.014;
    var yaw = A.footYaw;
    var zc = (f.shaftCzn + f.shaftShift - 0.5) * sz; // shaft center, shoe-local z
    var cy = f.targetH * sy / 2;
    var posR = [A.ankleX - zc * Math.sin(yaw), cy, A.ankleZ - zc * Math.cos(yaw) - 0.008];
    var posL = [-A.ankleX + zc * Math.sin(yaw), cy, A.ankleZ - zc * Math.cos(yaw) - 0.008];
    // Auto-shift so the shoe heel sits 1mm behind the foot heel; the
    // remaining slack becomes toe allowance (~1-1.5cm at all heights).
    var heelGap0 = (posR[2] - 0.5 * sz * Math.cos(yaw)) - A.footHeelZ;
    var zShift = -(heelGap0 + 0.001);
    posR[2] += zShift; posL[2] += zShift;
    var toeZ = posR[2] + 0.5 * sz * Math.cos(yaw);
    var heelZ = posR[2] - 0.5 * sz * Math.cos(yaw);
    // Shaft world center (right) for alignment checks.
    var shaftR = [posR[0] + zc * Math.sin(yaw), posR[2] + zc * Math.cos(yaw)];
    return {
      len: len, sx: sx, sy: sy, sz: sz, widthMul: widthMul, yaw: yaw,
      shaftW: shaftW, shaftD: shaftD, targetH: f.targetH,
      legAnkleW: A.ankleW, legCalfW: A.calfW,
      legAnkleD: A.ankleD + 0.045, legCalfD: A.calfD,
      posR: posR, posL: posL, toeZ: toeZ, heelZ: heelZ,
      soleY: cy - f.targetH * sy / 2, shaftR: shaftR
    };
  }

  // v18 shoe shaping (pure, normalized shoe space: length 1 centered,
  // y in [-hRatio/2, hRatio/2]). Compresses the shaft to ankle-boot
  // height, widens/deepens the shaft to hug the calf (the raw models'
  // shafts are narrower than the leg and the calf poked through),
  // pinches at the ankle, lowers the vamp, tapers the toe, trims the
  // sole tip. Sole vertices (yn=0) keep y=0 exactly.
  function shapeShoeVertex(x, y, z, f, fit) {
    var yn = y + f.hRatio / 2, zn = z + 0.5;
    var kH = (f.targetH - f.ankleH) / (f.hRatio - f.ankleH);
    var yn2 = yn <= f.ankleH ? yn : f.ankleH + (yn - f.ankleH) * kH;
    // Lower the instep/vamp slope (raw models read as galoshes).
    var wv = smoothstep(0.42, 0.58, zn) * (1 - smoothstep(0.72, 0.88, zn));
    if (yn2 > 0.19) yn2 = 0.19 + (yn2 - 0.19) * mix(1, 0.74, wv);
    // Shaft hug: widen/deepen to the leg profile at this height
    // (ankle narrow, calf wider — a constant calf-width shaft bellied
    // out around the ankle in the first v18 render).
    var ws = smoothstep(f.ankleH * 0.6, f.ankleH * 1.7, yn) * (1 - smoothstep(0.44, 0.60, zn));
    if (ws > 0) {
      var yw = yn2 * fit.len; // world height of this vertex
      var legW = mix(fit.legAnkleW, fit.legCalfW, smoothstep(0.10, 0.24, yw));
      var legD = mix(fit.legAnkleD, fit.legCalfD, smoothstep(0.10, 0.24, yw));
      var hwT = ((legW / 2) + 0.006) / fit.sx;
      var fx = clamp(hwT / f.shaftHalfW, 0.85, 1.90);
      x = x * mix(1, fx, ws);
      var hdT = ((legD / 2) + 0.006) / fit.sz;
      var fz = clamp(hdT / f.shaftHalfD, 0.85, 1.70);
      var zc = f.shaftCzn - 0.5;
      z = zc + (z - zc) * mix(1, fz, ws) + f.shaftShift * ws;
    }
    // Toe + heel taper, sole follows the upper outline (the raw white
    // sole slab stuck out past the shaped upper on every body).
    x = x * mix(1, 0.82, smoothstep(0.60, 0.94, zn));
    x = x * mix(1, 0.94, (1 - smoothstep(0.02, 0.18, zn)) * 0.6);
    if (yn < 0.055) {
      x = x * 0.95;
      z = z - 0.045 * smoothstep(0.82, 1.0, zn) + 0.008 * (1 - smoothstep(0.0, 0.10, zn));
    }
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
  // Sleeve taper: the jacket tube is scaled with chest width, which
  // balloons the sleeves; pull the tube toward the arm axis along its
  // length so the sleeve hugs the arm (radius ~ arm + 2.2cm at wrist).
  function sleeveTaper(u, fArm) {
    var end = clamp((0.050 * (fArm || 1) + 0.022) / 0.088, 0.68, 0.95);
    return mix(1, end, smoothstep(0.25, 1.0, u));
  }
  function cuffTaper(u) {
    return mix(1, 0.76, smoothstep(0.72, 1.0, u));
  }

  // Arm axis x (one side) at world height y, from morphed anchors.
  function armAxisXAt(y, p) {
    var A = p.anchors;
    var k = (A.shoulderY - y) / Math.max(0.05, A.shoulderY - A.handY);
    return A.shoulderHalfW + clamp(k, 0, 1.15) * (A.handX - A.shoulderHalfW);
  }

  // Sleeve bend angle (radians, outward, applied in model space) so the
  // jacket cuff lands on the arm axis at its final height, after the
  // radial sleeve stretch that brings the cuff down to wrist level.
  // Solved by Newton iteration through the full model→world mapping.
  function sleeveBendAngle(p, facts, jt) {
    var len = jt.scale[1], sx = jt.scale[0];
    var px = facts.shoulderHalf, py = facts.pivotT - 0.5;
    var dx = facts.cuffX - px, dy = (facts.cuffT - 0.5) - py;
    var stretch = facts.sleeveStretch || 1;
    function cuffWorld(th) {
      var rx = px + (dx * Math.cos(th) - dy * Math.sin(th)) * stretch;
      var ry = py + (dx * Math.sin(th) + dy * Math.cos(th)) * stretch;
      return [rx * sx, jt.position[1] + ry * len];
    }
    var th = 0;
    for (var i = 0; i < 8; i++) {
      var cw = cuffWorld(th);
      var err = (armAxisXAt(cw[1], p) - 0.005) - cw[0];
      if (Math.abs(err) < 0.001) break;
      var cw2 = cuffWorld(th + 0.01);
      var d = (cw2[0] - cw[0]) / 0.01;
      if (Math.abs(d) < 1e-6) break;
      th = clamp(th + err / d, -0.30, 0.50);
    }
    return th;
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
      var shoulderScaleX = (A.shoulderHalfW * 1.05) / facts.shoulderHalf;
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
    hoodWeight: hoodWeight, hoodDownPoint: hoodDownPoint, cuffTaper: cuffTaper, sleeveTaper: sleeveTaper,
    SECTIONS: SECTIONS, emptyOutfit: emptyOutfit, cloneOutfit: cloneOutfit,
    dressPiece: dressPiece, outfitPieces: outfitPieces,
    outfitCartPayload: outfitCartPayload, slotAnchor: slotAnchor,
    outfitTotal: outfitTotal, dressPieceColor: dressPieceColor,
    frameCamera: frameCamera
  };
  global.RoeiaTryOnLogic = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
