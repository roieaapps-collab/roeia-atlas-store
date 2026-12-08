// Roeia VR Store — real 3D product viewer (Three.js, vendored locally).
// Loads lazily: three.js itself is fetched only when a 3D product opens.
// Exposes window.RoeiaViewer = { show(product, colorId), setColor(colorId), hide() }.
// Any failure (no WebGL, model error) hides the 3D layer and the photo stays.
//
// Renderer lifetime: ONE WebGLRenderer is created lazily on first show and
// kept alive for the whole page session. hide()/fail() only stop the RAF
// loop and dispose the current model's GPU resources — the renderer and its
// GL context are never destroyed, so close→reopen always works. (Destroying
// the context on hide was the old bug: a new renderer on a force-lost canvas
// throws, and every reopen silently fell back to the photo.)
(function () {
  "use strict";

  /* VIEWER-LIFECYCLE-BEGIN */
  // Pure lifecycle decisions for the 3D viewer (unit-tested in node).
  // State: { rendererAlive, modelLoaded, visible, contextLost, wantVisible, productId }
  // Events: { type:"show", productId } | { type:"hide" } | { type:"loadOk" }
  //       | { type:"loadFail" } | { type:"createFail" }
  //       | { type:"contextLost" } | { type:"contextRestored" }
  // Returns { state, effects } where effects are strings the impure layer runs.
  // Invariants: the renderer is created at most once per session; hide/fail
  // never destroy it and never lose the GL context.
  function viewerLifecycle(state, event) {
    var s = {
      rendererAlive: !!state.rendererAlive,
      modelLoaded: !!state.modelLoaded,
      visible: !!state.visible,
      contextLost: !!state.contextLost,
      wantVisible: !!state.wantVisible,
      productId: state.productId || null
    };
    var effects = [];
    switch (event.type) {
      case "show":
        s.wantVisible = true;
        var prevId = s.productId;
        s.productId = event.productId || s.productId;
        if (s.contextLost) { effects.push("warn"); break; }
        if (!s.rendererAlive) {
          s.rendererAlive = true; // optimistic; createFail reverts
          effects.push("createRenderer", "showWrap", "showLoading", "loadModel");
        } else if (s.modelLoaded && prevId === event.productId) {
          effects.push("showWrap", "setColor", "startLoop");
        } else {
          if (s.modelLoaded) effects.push("disposeModel");
          s.modelLoaded = false;
          effects.push("showWrap", "showLoading", "loadModel");
        }
        s.visible = true;
        break;
      case "loadOk":
        s.modelLoaded = true;
        if (s.visible) effects.push("hideLoading", "setColor", "startLoop");
        break;
      case "loadFail":
        s.modelLoaded = false;
        s.visible = false;
        s.wantVisible = false;
        effects.push("warn", "stopLoop", "hideWrap", "disposeModel");
        break;
      case "createFail":
        s.rendererAlive = false;
        s.modelLoaded = false;
        s.visible = false;
        s.wantVisible = false;
        effects.push("warn", "stopLoop", "hideWrap");
        break;
      case "hide":
        s.visible = false;
        s.wantVisible = false;
        s.modelLoaded = false;
        effects.push("stopLoop", "hideWrap", "disposeModel");
        break;
      case "contextLost":
        s.contextLost = true;
        s.modelLoaded = false;
        s.visible = false;
        effects.push("warn", "stopLoop", "hideWrap");
        break;
      case "contextRestored":
        s.contextLost = false;
        if (s.wantVisible && s.rendererAlive) {
          s.visible = true;
          effects.push("disposeModel", "showWrap", "showLoading", "loadModel");
        }
        break;
    }
    return { state: s, effects: effects };
  }
  /* VIEWER-LIFECYCLE-END */

  var wrap = null, canvas = null, loadingEl = null, hintEl = null;
  var THREE = null, GLTFLoader = null, RoomEnvironment = null;
  var renderer = null, scene = null, camera = null, pmrem = null;
  var modelRoot = null, materials = [];
  var rafId = 0, interacted = false;
  var pendingProduct = null, pendingColor = null, loadToken = 0, repushPending = false;
  var lc = { rendererAlive: false, modelLoaded: false, visible: false, contextLost: false, wantVisible: false, productId: null };
  var tryOnActive = false; // try-on viewer owns the shared canvas/renderer
  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Orbit state (custom controls: drag rotate w/ inertia, wheel + pinch zoom)
  var theta = -0.6, phi = 1.15, dist = 3, fitDist = 3;
  var thetaVel = 0, phiVel = 0;
  var pointers = new Map(), pinchDist = 0;
  var lastInteract = 0;

  function els() {
    if (!wrap) {
      wrap = document.getElementById("detail3d");
      canvas = document.getElementById("detail3dCanvas");
      loadingEl = document.getElementById("detail3dLoading");
      hintEl = document.getElementById("detail3dHint");
    }
    return !!wrap;
  }

  async function ensureThree() {
    if (THREE) return true;
    try {
      var mods = await Promise.all([
        import("three"),
        import("three/addons/loaders/GLTFLoader.js"),
        import("three/addons/environments/RoomEnvironment.js")
      ]);
      THREE = mods[0]; GLTFLoader = mods[1].GLTFLoader; RoomEnvironment = mods[2].RoomEnvironment;
      return true;
    } catch (e) {
      console.warn("[RoeiaViewer] three.js failed to load; photo fallback stays.", e);
      return false;
    }
  }

  /* COLOR-MATH-BEGIN */
  // Pure recolor math (unit-tested in node). The scene lights the model
  // with a 2.2 key light + room environment through ACES tonemapping
  // (three.js ACES input scale = exposure/0.6), so an albedo equal to the
  // swatch renders brighter and paler than the swatch (burnt orange read
  // as tan, forest as mint, burgundy as pink, black as gray). Instead of
  // hand-tuned multipliers, solveAlbedo() numerically inverts a render
  // model of that pipeline: it finds the linear albedo whose RENDERED
  // sRGB color equals the swatch, then the shader uniforms map the
  // model's measured native texture color onto that albedo.
  var SCENE_LIGHT = 1.75;   // avg irradiance: key 2.2 x NdotL + room env
  var ACES_GAIN = 1.05 / 0.6; // three.js ACESFilmic input scale at exposure 1.05
  // Per-model residual corrections (multipliers on satMul/valMul for hue
  // mode; val scales the recolor target), keyed by model file base name.
  // center (recolor only): multiplier on the texture's average luminance
  // used as the shade denominator. Textures whose mean luminance is
  // inflated by bright minority texels (boot sole/stitching: mean .061
  // vs median .0078) center the shade on the MEDIAN texel luminance, so
  // the typical visible texel lands at shade ~1.1-1.2 and camel reads
  // camel while black (target ~0) stays black. Ratios measured from the
  // .gltf baseColor textures (median/mean): shoe-boot .13 -> center .10
  // (slight extra lift for vertical-surface light falloff), shoe-oxford
  // .51 -> .55, cap-pom .59 -> .55, bag-handbag .34 -> .45.
  // hue (hue mode only, currently unused): extra degrees added to the
  // hue shift if a texture's visible distribution skews from its mean.
  var MODEL_CORRECTIONS = {
    "jacket-puffer": { sat: 1.06, val: 1.02 },
    "jacket-ski": { sat: 1.06, val: 1.08 },
    "jacket-coat": { sat: 1.03, val: 0.97 },
    "cap-baseball": { sat: 1.05, val: 0.97 },
    "cap-beanie": { sat: 1.04, val: 0.95 },
    "cap-pom": { sat: 1.04, val: 1.08, center: 0.55 },
    "bag-duffel": { sat: 1.02, val: 0.96 },
    "bag-handbag": { sat: 1.04, val: 1.05, center: 0.45 },
    "shoe-sneaker": { sat: 1.02, val: 0.98 },
    "shoe-boot": { sat: 1.00, val: 1.45, center: 0.07 },
    "shoe-oxford": { sat: 1.00, val: 1.25, center: 0.45 }
  };
  // Native texture HSV (linear space) baked at build time with the same
  // 64x64 canvas sampling measureNativeHSV uses. Runtime canvas sampling
  // proved environment-dependent (device GPU rendered jacket-ski magenta
  // for burnt orange while SwiftShader/cloud rendered it correctly), so
  // computeRecolor prefers these baked values for known models and only
  // falls back to runtime measurement for unknown ones.
  var NATIVE_HSV = {
    "bag-backpack": { h: 212.5, s: 0.320, v: 0.096, lum: 0.078 },
    "bag-duffel": { h: 12.7, s: 0.805, v: 0.133, lum: 0.072 },
    "bag-handbag": { h: 213.7, s: 0.318, v: 0.029, lum: 0.021 },
    "cap-baseball": { h: 214.4, s: 0.380, v: 0.024, lum: 0.019 },
    "cap-beanie": { h: 138.5, s: 0.802, v: 0.124, lum: 0.087 },
    "cap-pom": { h: 353.2, s: 0.782, v: 0.270, lum: 0.150 },
    "jacket-biker": { h: 210.2, s: 0.364, v: 0.046, lum: 0.043 },
    "jacket-coat": { h: 209.8, s: 0.281, v: 0.080, lum: 0.068 },
    "jacket-parka": { h: 89.3, s: 0.373, v: 0.130, lum: 0.114 },
    "jacket-puffer": { h: 358.5, s: 0.922, v: 0.675, lum: 0.238 },
    "jacket-ski": { h: 14.7, s: 0.716, v: 0.451, lum: 0.223 },
    "jacket-windbreaker": { h: 215.7, s: 0.747, v: 0.434, lum: 0.276 },
    "shoe-boot": { h: 221.6, s: 0.315, v: 0.029, lum: 0.062 },
    "shoe-oxford": { h: 216.8, s: 0.292, v: 0.092, lum: 0.091 },
    "shoe-running": { h: 219.2, s: 0.631, v: 0.493, lum: 0.327 },
    "shoe-sneaker": { h: 359.3, s: 0.766, v: 0.522, lum: 0.467 }
  };
  // Mean linear RGB of saturated texels per model (same 64x64 sampling).
  // Hue mode builds a YIQ rotation matrix anchored on this color: the
  // matrix maps the native dominant color EXACTLY onto the solved albedo
  // and keeps neutral texels neutral (panels/soles keep their identity).
  // Pure linear algebra in the shader — no step/abs/fract chains, which
  // rendered wrong hues for jacket-ski on ANGLE/D3D (magenta for burnt
  // orange) while SwiftShader/cloud rendered correctly.
  var NATIVE_RGB = {
    "bag-backpack": [0.066, 0.080, 0.096],
    "bag-duffel": [0.133, 0.050, 0.026],
    "bag-handbag": [0.027, 0.022, 0.013],
    "cap-baseball": [0.015, 0.019, 0.024],
    "cap-beanie": [0.026, 0.124, 0.057],
    "cap-pom": [0.270, 0.074, 0.096],
    "jacket-biker": [0.031, 0.038, 0.046],
    "jacket-coat": [0.059, 0.070, 0.080],
    "jacket-parka": [0.114, 0.120, 0.084],
    "jacket-puffer": [0.675, 0.050, 0.065],
    "jacket-ski": [0.449, 0.166, 0.085],
    "jacket-windbreaker": [0.151, 0.263, 0.434],
    "shoe-boot": [0.024, 0.024, 0.026],
    "shoe-oxford": [0.068, 0.077, 0.092],
    "shoe-running": [0.200, 0.300, 0.493],
    "shoe-sneaker": [0.522, 0.138, 0.143]
  };
  // 3x3 (row-major) mapping nativeRGB -> albedoRGB via YIQ rotation:
  // rotate chroma by the native->albedo angle, scale chroma by the
  // ratio of chroma magnitudes, scale Y by the luminance ratio.
  function buildHueMatrix(natRGB, albRGB, corr) {
    var B = [[0.299, 0.587, 0.114], [0.596, -0.274, -0.322], [0.211, -0.523, 0.312]];
    function mv(M, v) { return [M[0][0] * v[0] + M[0][1] * v[1] + M[0][2] * v[2], M[1][0] * v[0] + M[1][1] * v[1] + M[1][2] * v[2], M[2][0] * v[0] + M[2][1] * v[1] + M[2][2] * v[2]]; }
    function inv3(M) {
      var a = M[0][0], b = M[0][1], c = M[0][2], d = M[1][0], e = M[1][1], f = M[1][2], g = M[2][0], h = M[2][1], i = M[2][2];
      var det = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
      return [[(e * i - f * h) / det, (c * h - b * i) / det, (b * f - c * e) / det],
              [(f * g - d * i) / det, (a * i - c * g) / det, (c * d - a * f) / det],
              [(d * h - e * g) / det, (b * g - a * h) / det, (a * e - b * d) / det]];
    }
    function mul(A, B2) {
      var R = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
      for (var r = 0; r < 3; r++) for (var c2 = 0; c2 < 3; c2++) R[r][c2] = A[r][0] * B2[0][c2] + A[r][1] * B2[1][c2] + A[r][2] * B2[2][c2];
      return R;
    }
    var yn = mv(B, natRGB), ya = mv(B, albRGB);
    var kn = Math.hypot(yn[1], yn[2]), ka = Math.hypot(ya[1], ya[2]);
    var dth = Math.atan2(ya[2], ya[1]) - Math.atan2(yn[2], yn[1]) + (corr.hue || 0) * Math.PI / 180;
    var k = clampNum((kn > 1e-6 ? ka / kn : 0) * (corr.sat || 1), 0, 3.2);
    var ky = clampNum((yn[0] > 1e-6 ? ya[0] / yn[0] : 1) * (corr.val || 1), 0.02, 3.2);
    var cos = Math.cos(dth), sin = Math.sin(dth);
    var T = [[ky, 0, 0], [0, k * cos, -k * sin], [0, k * sin, k * cos]];
    var M = mul(inv3(B), mul(T, B));
    return [M[0][0], M[0][1], M[0][2], M[1][0], M[1][1], M[1][2], M[2][0], M[2][1], M[2][2]];
  }
  function srgbToLin(c) { return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  function linToSrgb(c) { return c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055; }
  function rgbToHsv(r, g, b) {
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, h = 0;
    if (d > 0) {
      if (mx === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
      else if (mx === g) h = ((b - r) / d + 2) * 60;
      else h = ((r - g) / d + 4) * 60;
    }
    return { h: h, s: mx === 0 ? 0 : d / mx, v: mx };
  }
  function hsvToRgb(h, s, v) {
    var c = v * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = v - c, r, g, b;
    if (h < 60) { r = c; g = x; b = 0; } else if (h < 120) { r = x; g = c; b = 0; }
    else if (h < 180) { r = 0; g = c; b = x; } else if (h < 240) { r = 0; g = x; b = c; }
    else if (h < 300) { r = x; g = 0; b = c; } else { r = c; g = 0; b = x; }
    return [r + m, g + m, b + m];
  }
  function hexToSrgbHSV(hex) {
    var n = parseInt(hex.slice(1), 16);
    return rgbToHsv(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
  }
  function hexToLinHSV(hex) {
    var n = parseInt(hex.slice(1), 16);
    var r = srgbToLin(((n >> 16) & 255) / 255), g = srgbToLin(((n >> 8) & 255) / 255), b = srgbToLin((n & 255) / 255);
    var hsv = rgbToHsv(r, g, b);
    return { h: hsv.h, s: hsv.s, v: hsv.v, r: r, g: g, b: b };
  }
  function angDiff(a, b) { var d = ((a - b) % 360 + 360) % 360; return d > 180 ? d - 360 : d; }
  function clampNum(x, lo, hi) { return Math.max(lo, Math.min(hi, x)); }
  function acesCurve(x) { return clampNum((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0, 1); }
  // Render model: linear albedo -> rendered sRGB HSV under the viewer scene.
  function renderHsv(albedoLinRgb) {
    var rgb = albedoLinRgb.map(function (c) { return linToSrgb(acesCurve(c * SCENE_LIGHT * ACES_GAIN)); });
    return rgbToHsv(rgb[0], rgb[1], rgb[2]);
  }
  // Find the linear albedo HSV whose rendered color equals the swatch.
  function solveAlbedo(targetHex) {
    var t = hexToSrgbHSV(targetHex);
    var lin = hexToLinHSV(targetHex);
    var h = lin.h, s = lin.s, v = lin.v;
    for (var i = 0; i < 28; i++) {
      var r = renderHsv(hsvToRgb(h, s, v));
      var dh = angDiff(t.h, r.h), ds = t.s - r.s, dv = t.v - r.v;
      if (Math.abs(ds) < 0.002 && Math.abs(dv) < 0.002 && (t.s < 0.05 || Math.abs(dh) < 0.4)) break;
      if (t.s >= 0.05) h = ((h + dh * 0.75) % 360 + 360) % 360;
      s = clampNum(s + ds * 0.75, 0, 1);
      v = clampNum(v * Math.pow(Math.max(t.v, 0.01) / Math.max(r.v, 0.01), 0.65), 0.0005, 1.6);
    }
    return { h: h, s: s, v: v, rgb: hsvToRgb(h, s, v) };
  }
  // native: {h,s,v,lum} measured from the model's texture (linear space);
  // h may be null when the texture has too few saturated pixels.
  // Returns shader uniforms: {mode, hueShift(turns), satMul, valMul,
  // target:[r,g,b] linear albedo, natLum}.
  function computeRecolor(native, targetHex, tintMode, modelKey, isNative, fallbackHue) {
    var corr = MODEL_CORRECTIONS[modelKey] || { sat: 1, val: 1 };
    if (NATIVE_HSV[modelKey]) native = NATIVE_HSV[modelKey];
    var out = { mode: 0, hueShift: 0, satMul: 1, valMul: 1, target: [1, 1, 1], natLum: Math.max((native.lum || 0.05) * (corr.center || 1), 0.004) };
    if (isNative) return out;
    var alb = solveAlbedo(targetHex);
    var tSrgb = hexToSrgbHSV(targetHex);
    if (tintMode === "hue") {
      out.mode = 1;
      var natRGB = NATIVE_RGB[modelKey] || hsvToRgb((typeof native.h === "number") ? native.h : (typeof fallbackHue === "number" ? fallbackHue : alb.h), native.s, native.v);
      out.matrix = buildHueMatrix(natRGB, alb.rgb, corr);
      out.target = alb.rgb;
    } else { // recolor: rebuild from luminance shade around the texture average
      out.mode = 2;
      out.target = [alb.rgb[0] * corr.val, alb.rgb[1] * corr.val, alb.rgb[2] * corr.val];
    }
    return out;
  }
  /* COLOR-MATH-END */

  // Average HSV + luminance of the model's own texture (saturated pixels,
  // LINEAR space — the shader's HSV runs on linear texels), measured from
  // the decoded texture image at load time, before any shader compiles.
  function measureNativeHSV(mat) {
    try {
      var img = mat.map && mat.map.image;
      if (!img) return { h: null, s: 0.9, v: 0.4, lum: 0.05 };
      var c = document.createElement("canvas"); c.width = 64; c.height = 64;
      var ctx = c.getContext("2d", { willReadFrequently: true });
      ctx.drawImage(img, 0, 0, 64, 64);
      var d = ctx.getImageData(0, 0, 64, 64).data;
      var ss = 0, sv = 0, n = 0, hx = 0, hy = 0, lum = 0, an = 0;
      for (var i = 0; i < d.length; i += 4) {
        var r = srgbToLin(d[i] / 255), g = srgbToLin(d[i + 1] / 255), b = srgbToLin(d[i + 2] / 255);
        lum += 0.299 * r + 0.587 * g + 0.114 * b; an++;
        var hsv = rgbToHsv(r, g, b);
        if (hsv.s > 0.18) {
          ss += hsv.s; sv += hsv.v; n++;
          var rad = hsv.h * Math.PI / 180;
          hx += Math.cos(rad); hy += Math.sin(rad);
        }
      }
      var avgLum = an ? lum / an : 0.05;
      if (n > 40) {
        var h = Math.atan2(hy, hx) * 180 / Math.PI;
        return { h: (h + 360) % 360, s: ss / n, v: sv / n, lum: avgLum };
      }
      return { h: null, s: 0.9, v: 0.4, lum: avgLum };
    } catch (e) { return { h: null, s: 0.9, v: 0.4, lum: 0.05 }; }
  }

  /* Recolor shader: mode 1 rotates hue and rescales saturation/value of
     saturated texels (neutrals like white soles barely move); mode 2
     rebuilds color as target x luminance-shade centered on the texture's
     own average luminance (dark leathers keep their shading, blacks stay
     black, brights do not wash to cream). Uniform values are computed by
     applyColor BEFORE the shader compiles and stored on
     mat.userData.pendingUniforms; onBeforeCompile pushes them the moment
     the shader exists — writing uniforms only after compile was the bug
     that dropped the initial color on every open and product switch. */
  function pushUniforms(mat) {
    var sh = mat.userData.shader, u = mat.userData.pendingUniforms;
    if (!sh || !u) return;
    sh.uniforms.uMode.value = u.mode;
    if (u.matrix) sh.uniforms.uMat.value.set(u.matrix[0], u.matrix[1], u.matrix[2], u.matrix[3], u.matrix[4], u.matrix[5], u.matrix[6], u.matrix[7], u.matrix[8]);
    sh.uniforms.uNatLum.value = u.natLum;
    sh.uniforms.uTarget.value.setRGB(u.target[0], u.target[1], u.target[2]);
  }
  function applyTintShader(mat) {
    mat.onBeforeCompile = function (shader) {
      shader.uniforms.uMat = { value: new THREE.Matrix3() };
      shader.uniforms.uTarget = { value: new THREE.Color(1, 1, 1) };
      shader.uniforms.uNatLum = { value: 0.05 };
      shader.uniforms.uMode = { value: 0 }; // 0 = native, 1 = hue, 2 = recolor
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform mat3 uMat; uniform vec3 uTarget; uniform float uNatLum; uniform float uMode;")
        .replace("#include <map_fragment>", "#include <map_fragment>\nif(uMode>0.5&&uMode<1.5){diffuseColor.rgb=max(uMat*diffuseColor.rgb,vec3(0.));}else if(uMode>1.5){float lum=dot(diffuseColor.rgb,vec3(.299,.587,.114));float shade=clamp(pow(lum/max(uNatLum,.004),.7),.22,1.9);diffuseColor.rgb=mix(diffuseColor.rgb,uTarget*shade,.97);}");
      mat.userData.shader = shader;
      pushUniforms(mat); // apply the color chosen before compile (initial open)
    };
    mat.customProgramCacheKey = function () { return "roeia-recolor"; };
  }

  function modelKeyOf(p) {
    var m = /models\/([a-z0-9-]+)\.gltf/.exec(p.model || "");
    return m ? m[1] : "";
  }

  // Computes the selected color's uniforms for every material and stores
  // them as pendingUniforms (pushed immediately when the shader exists, and
  // by onBeforeCompile when it compiles later). Called on loadOk, on every
  // product switch/reopen (via the lifecycle setColor effect), and on every
  // swatch click — so the model always shows the currently selected color.
  function applyColor(colorId) {
    if (!pendingProduct || !colorId) return;
    var p = pendingProduct;
    var colors = window.ROEIA_COLORS || {};
    var hex = colors[colorId] ? colors[colorId][0] : "#999999";
    var isNative = colorId === (p.modelNative || p.colors[0]);
    var key = modelKeyOf(p);
    materials.forEach(function (mat) {
      var nat = mat.userData.nativeHSV || { h: null, s: 0.9, v: 0.4, lum: 0.05 };
      mat.userData.pendingUniforms = computeRecolor(nat, hex, p.tintMode, key, isNative, p.modelHue);
      pushUniforms(mat);
    });
  }

  function setColor(colorId) {
    pendingColor = colorId;
    applyColor(colorId);
  }

  function frameCamera() {
    var box = new THREE.Box3().setFromObject(modelRoot);
    var size = box.getSize(new THREE.Vector3());
    var center = box.getCenter(new THREE.Vector3());
    modelRoot.position.x -= center.x;
    modelRoot.position.z -= center.z;
    modelRoot.position.y -= box.min.y; // ground at y=0
    var maxDim = Math.max(size.x, size.y, size.z);
    var fov = camera.fov * Math.PI / 180;
    fitDist = (maxDim / 2) / Math.tan(fov / 2) * 1.55;
    dist = fitDist;
    camera.near = fitDist / 50; camera.far = fitDist * 30;
    camera.updateProjectionMatrix();
    return size.y;
  }

  function updateCamera() {
    phi = Math.max(0.25, Math.min(1.52, phi));
    dist = Math.max(fitDist * 0.45, Math.min(fitDist * 2.4, dist));
    var targetY = modelRoot ? modelRoot.userData.halfH : 0.3;
    camera.position.set(
      dist * Math.sin(phi) * Math.sin(theta),
      targetY + dist * Math.cos(phi),
      dist * Math.sin(phi) * Math.cos(theta)
    );
    camera.lookAt(0, targetY, 0);
  }

  function loop() {
    if (!lc.visible || !renderer || !scene || !camera) return;
    rafId = requestAnimationFrame(loop);
    var now = performance.now();
    if (!interacted && !reducedMotion) theta += 0.0035; // gentle auto-rotate until touched
    else if (pointers.size === 0) {
      theta += thetaVel; phi += phiVel;
      thetaVel *= 0.94; phiVel *= 0.94;
      if (!reducedMotion && now - lastInteract > 6000) theta += 0.0012; // idle drift resumes
    }
    updateCamera();
    renderer.render(scene, camera);
    if (repushPending) { repushPending = false; materials.forEach(pushUniforms); }
  }

  function startLoop() {
    cancelAnimationFrame(rafId);
    loop();
  }

  function resize() {
    if (!renderer || !wrap || !camera) return;
    var w = wrap.clientWidth || 300, h = wrap.clientHeight || 300;
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  function bindPointer() {
    if (canvas.dataset.bound) return;
    canvas.dataset.bound = "1";
    canvas.addEventListener("pointerdown", function (e) {
      if (tryOnActive) return; // try-on viewer drives the shared canvas now
      canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2) {
        var pts = Array.from(pointers.values());
        pinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      }
      interacted = true; lastInteract = performance.now();
      thetaVel = 0; phiVel = 0;
    });
    canvas.addEventListener("pointermove", function (e) {
      if (tryOnActive) return;
      if (!pointers.has(e.pointerId)) return;
      var prev = pointers.get(e.pointerId);
      var dx = e.clientX - prev.x, dy = e.clientY - prev.y;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      lastInteract = performance.now();
      if (pointers.size === 2) {
        var pts = Array.from(pointers.values());
        var d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (pinchDist > 0) dist *= pinchDist / Math.max(20, d);
        pinchDist = d;
      } else {
        thetaVel = -dx * 0.005; phiVel = -dy * 0.003;
        theta += thetaVel; phi += phiVel;
      }
    });
    function release(e) { pointers.delete(e.pointerId); pinchDist = 0; lastInteract = performance.now(); }
    canvas.addEventListener("pointerup", release);
    canvas.addEventListener("pointercancel", release);
    canvas.addEventListener("wheel", function (e) {
      if (tryOnActive) return;
      e.preventDefault();
      interacted = true; lastInteract = performance.now();
      dist *= e.deltaY > 0 ? 1.09 : 0.92;
    }, { passive: false });
    canvas.addEventListener("webglcontextlost", function (e) {
      e.preventDefault(); // allow restore
      console.warn("[RoeiaViewer] WebGL context lost; photo fallback until restore.");
      dispatch({ type: "contextLost" });
    });
    canvas.addEventListener("webglcontextrestored", function () {
      console.warn("[RoeiaViewer] WebGL context restored; reloading model.");
      dispatch({ type: "contextRestored" });
    });
  }

  function disposeObject(root) {
    root.traverse(function (o) {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (m) {
          ["map", "normalMap", "roughnessMap", "metalnessMap", "aoMap", "emissiveMap"].forEach(function (k) { if (m[k]) m[k].dispose(); });
          m.dispose();
        });
      }
    });
  }

  function disposeModel() {
    if (modelRoot) {
      disposeObject(modelRoot);
      if (scene) scene.remove(modelRoot);
      modelRoot = null; materials = [];
    }
  }

  function createRenderer() { renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(34, 1, 0.01, 100);
    pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    var key = new THREE.DirectionalLight(0xffffff, 2.2);
    key.position.set(2.2, 3.4, 2.4);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.bias = -0.0004;
    scene.add(key);
    var rim = new THREE.DirectionalLight(0xdfe8ff, 0.7);
    rim.position.set(-2.4, 1.6, -2.2);
    scene.add(rim);
    var ground = new THREE.Mesh(
      new THREE.CircleGeometry(3.2, 48),
      new THREE.ShadowMaterial({ opacity: 0.22 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    ground.name = "__ground";
    scene.add(ground);
    bindPointer();
  }

  async function loadModel() {
    var product = pendingProduct;
    if (!product || !product.model) { dispatch({ type: "loadFail" }); return; }
    var token = ++loadToken;
    var ok = await ensureThree();
    if (token !== loadToken) return;
    if (!ok) { dispatch({ type: "createFail" }); return; }
    if (!renderer) {
      try { createRenderer(); }
      catch (e) {
        console.warn("[RoeiaViewer] WebGL renderer creation failed; photo fallback stays.", e);
        dispatch({ type: "createFail" });
        return;
      }
    }
    try {
      var loader = new GLTFLoader();
      var gltf = await loader.loadAsync(product.model);
      if (token !== loadToken) { disposeObject(gltf.scene); return; }
      modelRoot = gltf.scene;
      materials = [];
      modelRoot.traverse(function (o) {
        if (o.isMesh) {
          o.castShadow = true; o.receiveShadow = false;
          (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (m) {
            applyTintShader(m);
            m.userData.nativeHSV = measureNativeHSV(m);
            m.envMapIntensity = 0.9;
            materials.push(m);
          });
        }
      });
      scene.add(modelRoot);
      var h = frameCamera();
      modelRoot.userData.halfH = h * 0.42;
      var groundMesh = scene.getObjectByName("__ground");
      if (groundMesh) {
        var s = Math.max(0.6, fitDist * 0.55);
        groundMesh.scale.set(s, s, 1);
      }
      theta = -0.6; phi = 1.15; thetaVel = 0; phiVel = 0;
      interacted = false; lastInteract = performance.now();
      resize();
      dispatch({ type: "loadOk" });
    } catch (e) {
      if (token === loadToken) {
        console.warn("[RoeiaViewer] model load failed for " + product.id + "; photo fallback stays.", e);
        dispatch({ type: "loadFail" });
      }
    }
  }

  function runEffects(effects) {
    effects.forEach(function (fx) {
      switch (fx) {
        case "createRenderer": break; // loadModel creates it after ensureThree
        case "loadModel": loadModel(); break;
        case "disposeModel": disposeModel(); break;
        case "startLoop": startLoop(); break;
        case "stopLoop": cancelAnimationFrame(rafId); break;
        case "showWrap": if (wrap) wrap.hidden = false; break;
        case "hideWrap": if (wrap) wrap.hidden = true; break;
        case "showLoading":
          if (loadingEl) loadingEl.hidden = false;
          if (canvas) canvas.style.opacity = "0";
          break;
        case "hideLoading":
          if (loadingEl) loadingEl.hidden = true;
          if (canvas) canvas.style.opacity = "1";
          break;
        case "setColor": applyColor(pendingColor); repushPending = true; break;
        case "warn": break; // call sites log the concrete error
      }
    });
  }

  function dispatch(event) {
    var r = viewerLifecycle(lc, event);
    lc = r.state;
    runEffects(r.effects);
  }

  function show(product, colorId) {
    if (!els() || !product || !product.model) { hide(); return; }
    pendingProduct = product;
    pendingColor = colorId;
    dispatch({ type: "show", productId: product.id });
  }

  function hide() {
    if (!els()) return;
    loadToken++; // invalidate any in-flight load
    dispatch({ type: "hide" });
  }

  window.addEventListener("resize", function () { if (lc.visible) resize(); });
  window.RoeiaViewer = { show: show, setColor: setColor, hide: hide };
  // Shared with the try-on viewer (tryon3d.js) so garments on the body use
  // the exact same v15 color pipeline (CPU YIQ matrix + plain shader
  // multiply) as the product viewer — one pipeline, identical colors.
  window.RoeiaViewer._ensureThree = ensureThree;
  window.RoeiaViewer._color = {
    computeRecolor: computeRecolor,
    applyTintShader: applyTintShader,
    pushUniforms: pushUniforms,
    measureNativeHSV: measureNativeHSV,
    modelKeyOf: modelKeyOf
  };
  // ONE WebGLRenderer for the whole modal: the try-on viewer renders its
  // own scene through this renderer (the canvas node moves between the
  // two wraps), so the page never holds two GL contexts. ensure()
  // creates the renderer if the product viewer has not yet.
  async function ensureRenderer() {
    if (!els()) return null;
    var ok = await ensureThree();
    if (!ok) return null;
    if (!renderer) {
      try { createRenderer(); }
      catch (e) {
        console.warn("[RoeiaViewer] shared renderer creation failed.", e);
        return null;
      }
    }
    return { renderer: renderer, canvas: canvas, THREE: THREE, GLTFLoader: GLTFLoader, RoomEnvironment: RoomEnvironment };
  }
  window.RoeiaViewer._shared = {
    ensure: ensureRenderer,
    setTryOnActive: function (v) { tryOnActive = !!v; },
    // The product scene's PMREM environment, shared with the try-on
    // scene (same renderer/context): generating a second PMREM is
    // wasteful and crashes software GL stacks.
    getEnvironment: function () { return scene ? scene.environment : null; }
  };
  // app.js may have queued a show() before this module finished loading.
  if (typeof window.__roeiaOnViewerReady === "function") window.__roeiaOnViewerReady();
})();
