// Roeia VR Store — «جرّب على مقاسك» try-on viewer (FITTING ROOM style).
// A realistic human (Mint CC0) morphed to the visitor's measurements,
// wearing a composed outfit: one piece per section (jacket + cap + shoes
// + bag at once). Choosing a piece flies it from its side slot onto the
// body (position/scale/rotation eased over ~520ms) into the exact
// measurement-fitted placement; the replaced piece flies back to its
// slot. Hover previews dress temporarily; the app reverts by re-sending
// the committed outfit.
//
// window.RoeiaTryOn = { show(product, colorId, measurements, outfit),
//   setOutfit(outfit), setPieceColor(section, colorId),
//   setMeasurements(m), hide() }
// outfit = { clothing:{product,color}|null, caps:…, shoes:…, bags:… }
//
// Renderer: SHARED with the product viewer (RoeiaViewer._shared) — one
// WebGLRenderer and one canvas for the whole modal; the canvas node
// moves into this wrap while try-on is active and back on hide. The GL
// context is never destroyed, so close→reopen and product next/prev
// always work. Any failure (no WebGL, model error) shows the Arabic
// fallback message over the product render — never a silent blank.
//
// Garment color uses the product viewer's exact v15 pipeline through
// RoeiaViewer._color (CPU-computed YIQ matrix; the shader only
// multiplies the matrix), so try-on colors match the product view.
(function () {
  "use strict";

  var L = window.RoeiaTryOnLogic;
  var wrap = null, canvas = null, productWrap = null, loadingEl = null, failEl = null;
  var THREE = null, GLTFLoader = null, RoomEnvironment = null;
  var renderer = null, scene = null, camera = null;
  var humanMesh = null, basePositions = null, humanLoaded = false;
  var garmentCache = {}; // modelKey -> { modelKey, parts:[{key,group,materials,bendParts}] }
  var worn = {};         // section -> { product, color, entry, anim } | null
  var rafId = 0, visible = false, contextLost = false, failed = false;
  var loadToken = 0, repushPending = false;
  var pendingProduct = null, pendingColor = null, pendingOutfit = null;
  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var FLY_MS = 520, RETURN_MS = 420;

  var state = {
    target: { heightCm: 175, weightKg: 78, chestCm: null, waistCm: null },
    current: { heightCm: 175, weightKg: 78, chestCm: null, waistCm: null },
    params: null,
    morphDirty: true
  };

  // Orbit: drag rotate w/ inertia, wheel + pinch zoom, idle auto-rotate.
  var orbit = { theta: -0.35, phi: 1.42, dist: 3.9, tVel: 0, pVel: 0, last: 0, userZoomed: false };
  var pointers = new Map(), pinchDist = 0;

  function els() {
    if (!wrap) {
      wrap = document.getElementById("detailTryOn");
      productWrap = document.getElementById("detail3d");
      canvas = document.getElementById("detail3dCanvas");
      loadingEl = document.getElementById("tryonLoading");
      failEl = document.getElementById("tryonFail");
    }
    return !!wrap && !!canvas;
  }

  function colorApi() { return window.RoeiaViewer && window.RoeiaViewer._color; }
  function sharedApi() { return window.RoeiaViewer && window.RoeiaViewer._shared; }

  function showFail() {
    failed = true;
    visible = false;
    cancelAnimationFrame(rafId);
    if (loadingEl) loadingEl.hidden = true;
    if (canvas) canvas.style.opacity = "0";
    if (failEl) failEl.hidden = false;
    if (wrap) wrap.hidden = false; // message overlays the product render
  }

  function moveCanvas(toTryOn) {
    if (!canvas) return;
    if (toTryOn) {
      wrap.insertBefore(canvas, loadingEl);
    } else if (productWrap) {
      productWrap.insertBefore(canvas, productWrap.firstChild);
    }
  }

  function createScene() {
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(36, 1, 0.05, 60);
    // Reuse the product viewer's PMREM environment (same renderer): a
    // second PMREM generation crashes software GL stacks and would make
    // try-on lighting drift from the product view anyway.
    var S = sharedApi();
    var env = S && S.getEnvironment ? S.getEnvironment() : null; if (env) scene.environment = env;
    else {
      var pmrem = new THREE.PMREMGenerator(renderer);
      scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    }
    var key = new THREE.DirectionalLight(0xffffff, 2.2);
    key.position.set(2.2, 3.4, 2.6);
    key.castShadow = true;
    key.shadow.mapSize.set(512, 512);
    key.shadow.camera.left = -1.4; key.shadow.camera.right = 1.4;
    key.shadow.camera.top = 2.6; key.shadow.camera.bottom = -0.4;
    key.shadow.bias = -0.0004;
    scene.add(key);
    var rim = new THREE.DirectionalLight(0xdfe8ff, 0.7);
    rim.position.set(-2.4, 1.6, -2.2);
    scene.add(rim);
    var ground = new THREE.Mesh(
      new THREE.CircleGeometry(1.6, 48),
      new THREE.ShadowMaterial({ opacity: 0.22 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = 0.001;
    ground.receiveShadow = true;
    scene.add(ground);
    var disc = new THREE.Mesh(
      new THREE.CircleGeometry(0.85, 48),
      new THREE.MeshStandardMaterial({ color: 0xe9e2d6, roughness: 0.95 })
    );
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = 0.0005;
    disc.receiveShadow = true;
    scene.add(disc); bindPointer();
  }

  function bindPointer() {
    if (canvas.dataset.tryonBound) return;
    canvas.dataset.tryonBound = "1";
    canvas.addEventListener("pointerdown", function (e) {
      if (!visible) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      canvas.setPointerCapture(e.pointerId);
      orbit.last = performance.now();
      if (pointers.size === 2) {
        var pts = Array.from(pointers.values());
        pinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      }
    });
    canvas.addEventListener("pointermove", function (e) {
      if (!visible || !pointers.has(e.pointerId)) return;
      var prev = pointers.get(e.pointerId);
      var dx = e.clientX - prev.x, dy = e.clientY - prev.y;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      orbit.last = performance.now();
      if (pointers.size === 1) {
        orbit.tVel = -dx * 0.0009; orbit.pVel = -dy * 0.0009;
        orbit.theta -= dx * 0.005;
        orbit.phi = Math.min(1.52, Math.max(0.55, orbit.phi - dy * 0.005));
      } else if (pointers.size === 2) {
        var pts = Array.from(pointers.values());
        var d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (pinchDist > 0) { orbit.dist = Math.min(7, Math.max(1.4, orbit.dist * (pinchDist / Math.max(20, d)))); orbit.userZoomed = true; }
        pinchDist = d;
      }
    });
    function release(e) { pointers.delete(e.pointerId); if (pointers.size < 2) pinchDist = 0; orbit.last = performance.now(); }
    canvas.addEventListener("pointerup", release);
    canvas.addEventListener("pointercancel", release);
    canvas.addEventListener("wheel", function (e) {
      if (!visible) return;
      e.preventDefault();
      orbit.dist = Math.min(7, Math.max(1.4, orbit.dist * (e.deltaY > 0 ? 1.09 : 0.92)));
      orbit.userZoomed = true;
      orbit.last = performance.now();
    }, { passive: false });
    canvas.addEventListener("webglcontextlost", function () {
      if (!visible) return;
      contextLost = true;
      console.warn("[RoeiaTryOn] WebGL context lost; product photo fallback until restore.");
      showFail();
    });
    canvas.addEventListener("webglcontextrestored", function () {
      if (!visible && !contextLost) return;
      contextLost = false;
      console.warn("[RoeiaTryOn] WebGL context restored; reloading try-on.");
      humanLoaded = false; humanMesh = null; basePositions = null;
      garmentCache = {}; worn = {};
      if (pendingProduct) show(pendingProduct, pendingColor, state.target, pendingOutfit);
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

  function disposeGarments() {
    Object.keys(garmentCache).forEach(function (k) {
      garmentCache[k].parts.forEach(function (g) {
        disposeObject(g.group);
        if (scene) scene.remove(g.group);
      });
    });
    garmentCache = {};
    worn = {};
  }

  // Rebuild a garment scene with plain float positions (source attributes
  // may be quantized/interleaved; sleeve bending writes raw positions),
  // recenter on the bbox center and normalize by the type's axis.
  function prepareGarment(gltf, normalizeAxis, doubleSide) {
    var C = colorApi();
    var group = new THREE.Group();
    var materials = [];
    var meshes = [];
    gltf.scene.traverse(function (o) {
      if (!o.isMesh) return;
      o.castShadow = true;
      var srcPos = o.geometry.attributes.position;
      var positions = new Float32Array(srcPos.count * 3);
      for (var i = 0; i < srcPos.count; i++) {
        positions[i * 3] = srcPos.getX(i);
        positions[i * 3 + 1] = srcPos.getY(i);
        positions[i * 3 + 2] = srcPos.getZ(i);
      }
      var geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      if (o.geometry.attributes.uv) geo.setAttribute("uv", o.geometry.attributes.uv);
      if (o.geometry.index) geo.setIndex(o.geometry.index);
      geo.computeVertexNormals();
      o.geometry = geo;
      meshes.push(o);
      (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (m) {
        if (C) { C.applyTintShader(m); m.userData.nativeHSV = C.measureNativeHSV(m); }
        m.envMapIntensity = 0.9;
        if (doubleSide) m.side = THREE.DoubleSide;
        materials.push(m);
      });
    });
    var box = new THREE.Box3().setFromObject(gltf.scene);
    var size = box.getSize(new THREE.Vector3());
    var center = box.getCenter(new THREE.Vector3());
    gltf.scene.position.sub(center);
    var inner = new THREE.Group();
    inner.add(gltf.scene);
    var norm = normalizeAxis === "y" ? size.y : normalizeAxis === "x" ? size.x : size.z;
    inner.scale.setScalar(1 / norm);
    group.add(inner);
    group.visible = false;
    scene.add(group);
    // Normalized-space base positions for jacket sleeve bending.
    var bendParts = meshes.map(function (mesh) {
      mesh.updateWorldMatrix(true, false);
      var pos = mesh.geometry.attributes.position;
      var base = new Float32Array(pos.count * 3);
      var v = new THREE.Vector3();
      var inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
      for (var i = 0; i < pos.count; i++) {
        v.set(pos.getX(i), pos.getY(i), pos.getZ(i)).applyMatrix4(mesh.matrixWorld).applyMatrix4(inv);
        base[i * 3] = v.x; base[i * 3 + 1] = v.y; base[i * 3 + 2] = v.z;
      }
      return { mesh: mesh, base: base, localInv: null };
    });
    return { group: group, materials: materials, bendParts: bendParts };
  }

  // Rotate jacket sleeve vertices around the shoulder pivot so cuffs track
  // the arm axis. Works in garment-normalized space (H=1, centered).
  function applySleeveBend(g, facts, theta) {
    if (!g.bendParts) return;
    var px = facts.shoulderHalf, py = facts.pivotT - 0.5;
    var cos = Math.cos(theta), sin = Math.sin(theta);
    g.bendParts.forEach(function (part) {
      var pos = part.mesh.geometry.attributes.position;
      if (!part.localInv) {
        g.group.updateMatrixWorld(true);
        var m = new THREE.Matrix4().copy(g.group.matrixWorld).invert().multiply(part.mesh.matrixWorld);
        part.localInv = new THREE.Matrix4().copy(m).invert();
      }
      var v = new THREE.Vector3();
      var ax = px, ay = py, bx = facts.cuffX, by = facts.cuffT - 0.5;
      var abx = bx - ax, aby = by - ay;
      var abLen2 = abx * abx + aby * aby;
      for (var i = 0; i < pos.count; i++) {
        var bxv = part.base[i * 3], byv = part.base[i * 3 + 1], bz = part.base[i * 3 + 2];
        var t = byv + 0.5;
        var lx = Math.abs(bxv);
        var u = Math.min(1, Math.max(0, ((lx - ax) * abx + (byv - ay) * aby) / abLen2));
        var dist = Math.hypot(lx - (ax + abx * u), byv - (ay + aby * u));
        var w = L.smoothstep(0.17, 0.09, dist) * (1 - L.smoothstep(0.80, 0.90, t)) * L.smoothstep(px - 0.06, px + 0.02, lx);
        var x = bxv, y = byv;
        if (w > 0) {
          var s = Math.sign(bxv || 1);
          var dx = Math.abs(bxv) - px, dy = byv - py;
          var stretch = facts.sleeveStretch || 1;
          var rx = s * (px + (dx * cos - dy * sin) * stretch);
          var ry = py + (dx * sin + dy * cos) * stretch;
          x = bxv + (rx - bxv) * w;
          y = byv + (ry - byv) * w;
        }
        v.set(x, y, bz).applyMatrix4(part.localInv);
        pos.setXYZ(i, v.x, v.y, v.z);
      }
      pos.needsUpdate = true;
      part.mesh.geometry.computeVertexNormals();
      part.mesh.geometry.computeBoundingSphere();
    });
  }

  function normalizeAxisFor(modelKey) {
    if (L.CAP_FACTS[modelKey]) return "x";
    if (L.SHOE_FACTS[modelKey]) return "z";
    if (modelKey === "bag-duffel") return "x";
    return "y";
  }

  async function loadHuman(loader) { var human = await loader.loadAsync("models/human.gltf"); var srcMesh = null;
    human.scene.traverse(function (o) { if (o.isMesh) srcMesh = o; });
    if (!srcMesh) throw new Error("human mesh missing");
    srcMesh.updateWorldMatrix(true, false);
    var srcGeo = srcMesh.geometry;
    var srcPos = srcGeo.attributes.position;
    var positions = new Float32Array(srcPos.count * 3);
    var tmpV = new THREE.Vector3();
    for (var i = 0; i < srcPos.count; i++) {
      tmpV.set(srcPos.getX(i), srcPos.getY(i), srcPos.getZ(i));
      tmpV.applyMatrix4(srcMesh.matrixWorld);
      positions[i * 3] = tmpV.x; positions[i * 3 + 1] = tmpV.y; positions[i * 3 + 2] = tmpV.z;
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    if (srcGeo.attributes.uv) geo.setAttribute("uv", srcGeo.attributes.uv);
    if (srcGeo.index) geo.setIndex(srcGeo.index);
    geo.computeBoundingBox();
    geo.translate(0, -geo.boundingBox.min.y, 0); // feet at y=0
    geo.computeVertexNormals();
    var mat = srcMesh.material;
    mat.envMapIntensity = 0.55;
    humanMesh = new THREE.Mesh(geo, mat);
    humanMesh.castShadow = true;
    basePositions = Float32Array.from(geo.attributes.position.array);
    scene.add(humanMesh); humanLoaded = true;
  }

  async function loadGarmentEntry(product) {
    var C = colorApi();
    var modelKey = C ? C.modelKeyOf(product) : "";
    if (garmentCache[modelKey]) return garmentCache[modelKey];
    var axis = normalizeAxisFor(modelKey);
    var keys = L.garmentKeysFor(modelKey);
    var loader = new GLTFLoader();
    var parts = [];
    for (var i = 0; i < keys.length; i++) {
      var gltf = await loader.loadAsync(product.model);
      var part = prepareGarment(gltf, axis, keys[i].slice(-2) === "-l");
      part.key = keys[i];
      parts.push(part);
    }
    var entry = { modelKey: modelKey, parts: parts };
    garmentCache[modelKey] = entry;
    return entry;
  }

  // Same pendingUniforms pattern as the product viewer.
  function applyColorToEntry(entry, product, colorId) {
    var C = colorApi();
    if (!C || !entry || !product || !colorId) return;
    var colors = window.ROEIA_COLORS || {};
    var hex = colors[colorId] ? colors[colorId][0] : "#999999";
    var isNative = colorId === (product.modelNative || product.colors[0]);
    entry.parts.forEach(function (g) {
      g.materials.forEach(function (mat) {
        var nat = mat.userData.nativeHSV || { h: null, s: 0.9, v: 0.4, lum: 0.05 };
        mat.userData.pendingUniforms = C.computeRecolor(nat, hex, product.tintMode, entry.modelKey, isNative, product.modelHue);
        C.pushUniforms(mat);
      });
    });
    repushPending = true;
  }

  function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }

  // Fitted transform for one part key under current params.
  function fittedFor(key) {
    var T = L.garmentTransforms(state.params);
    return T[key];
  }

  // Place one part: fitted transform, or interpolated from its slot
  // anchor while its fly-on / return animation runs.
  function placePart(g, section, anim, now) {
    var t = fittedFor(g.key);
    if (!t) { g.group.visible = false; return; }
    g.group.visible = true;
    var pos = t.position, scl = t.scale, rotY = t.rotationY || 0, rotX = t.rotationX || 0;
    if (anim) {
      var k = Math.min(1, (now - anim.t0) / anim.dur);
      var e = easeOutCubic(k);
      var slot = L.slotAnchor(section, state.params);
      // Shoes fly as a pair: offset each shoe's slot x by its fitted x.
      var slotPos = [slot.position[0] + (g.key.slice(-2) === "-l" ? -0.09 : g.key.slice(-2) === "-r" ? 0.09 : 0), slot.position[1], slot.position[2]];
      var from = anim.dir === "in" ? slotPos : pos;
      var to = anim.dir === "in" ? pos : slotPos;
      var fromS = anim.dir === "in" ? scl.map(function (s) { return s * slot.scaleMul; }) : scl;
      var toS = anim.dir === "in" ? scl : scl.map(function (s) { return s * slot.scaleMul; });
      var fromR = anim.dir === "in" ? slot.rotationY : rotY;
      var toR = anim.dir === "in" ? rotY : slot.rotationY;
      pos = [from[0] + (to[0] - from[0]) * e, from[1] + (to[1] - from[1]) * e, from[2] + (to[2] - from[2]) * e];
      scl = [fromS[0] + (toS[0] - fromS[0]) * e, fromS[1] + (toS[1] - fromS[1]) * e, fromS[2] + (toS[2] - fromS[2]) * e];
      rotY = fromR + (toR - fromR) * e;
      rotX = rotX * e;
      if (k >= 1 && anim.dir === "out") { g.group.visible = false; }
    }
    g.group.position.set(pos[0], pos[1], pos[2]);
    g.group.scale.set(scl[0], scl[1], scl[2]);
    g.group.rotation.set(rotX, rotY, 0);
    var facts = L.GARMENT_FACTS[g.modelKey];
    if (facts && state.params) applySleeveBend(g, facts, L.sleeveBendAngle(state.params, facts, t));
  }

  function applyGarments(now) {
    if (!state.params) return;
    L.SECTIONS.forEach(function (section) {
      var w = worn[section];
      if (!w) return;
      if (w.anim && now - w.anim.t0 >= w.anim.dur) {
        if (w.anim.dir === "out") { worn[section] = null; return; }
        w.anim = null;
      }
      w.entry.parts.forEach(function (g) { g.modelKey = w.entry.modelKey; placePart(g, section, w.anim, now); });
    });
  }

  function applyMorph() {if (!humanMesh || !state.params) return;
    var pos = humanMesh.geometry.attributes.position;
    var arr = pos.array, base = basePositions, p = state.params;
    for (var i = 0; i < arr.length; i += 3) {
      var v = L.morphVertex(base[i], base[i + 1], base[i + 2], p);
      arr[i] = v[0]; arr[i + 1] = v[1]; arr[i + 2] = v[2];
    }
    pos.needsUpdate = true;
    humanMesh.geometry.computeVertexNormals();
    humanMesh.geometry.computeBoundingSphere();
  }

  // Dress/swap/undress sections to match the outfit. Changes fly;
  // same-product color changes only recolor.
  async function setOutfit(outfit) { pendingOutfit = outfit;
    if (!visible || failed || !humanLoaded) return;
    var token = loadToken;
    for (var si = 0; si < L.SECTIONS.length; si++) {
      var section = L.SECTIONS[si];
      var want = outfit ? outfit[section] : null;
      var cur = worn[section];
      var curId = cur && cur.anim && cur.anim.dir === "out" ? null : (cur ? cur.product.id : null);
      if (!want) {
        if (cur && curId) cur.anim = { dir: "out", t0: performance.now(), dur: reducedMotion ? 1 : RETURN_MS };
        continue;
      }
      if (cur && curId === want.product.id) {
        if (cur.color !== want.color) {
          cur.color = want.color;
          applyColorToEntry(cur.entry, want.product, want.color);
        }
        if (cur.anim && cur.anim.dir === "out") cur.anim = { dir: "in", t0: performance.now(), dur: reducedMotion ? 1 : FLY_MS };
        continue;
      }
      // Swap: outgoing flies back, incoming loads then flies on.
      if (cur && curId) cur.anim = { dir: "out", t0: performance.now(), dur: reducedMotion ? 1 : RETURN_MS };
      var entry;
      try { entry = await loadGarmentEntry(want.product); }
      catch (e) {
        console.warn("[RoeiaTryOn] garment load failed for " + want.product.id, e);
        continue;
      }
      if (token !== loadToken || !visible) return;
      // A newer setOutfit may have superseded this section meanwhile.
      var latest = pendingOutfit && pendingOutfit[section];
      if (!latest || latest.product.id !== want.product.id) continue;
      var prev = worn[section];
      if (prev && prev.entry !== entry) {
        // outgoing already animating out under its own entry reference
        prev.entry.parts.forEach(function (g) { g.modelKey = prev.entry.modelKey; });
        worn[section] = { product: want.product, color: want.color, entry: entry, anim: { dir: "in", t0: performance.now(), dur: reducedMotion ? 1 : FLY_MS }, outgoing: prev };
      } else {
        worn[section] = { product: want.product, color: want.color, entry: entry, anim: { dir: "in", t0: performance.now(), dur: reducedMotion ? 1 : FLY_MS } };
      }
      applyColorToEntry(entry, want.product, want.color);
      state.morphDirty = true;
    }
  }

  function setPieceColor(section, colorId) {
    var w = worn[section];
    if (!w) return;
    w.color = colorId;
    applyColorToEntry(w.entry, w.product, colorId);
    if (pendingOutfit && pendingOutfit[section]) pendingOutfit[section].color = colorId;
  }

  function lerpMeasurements() {
    var c = state.current, t = state.target;
    var moved = false;
    ["heightCm", "weightKg"].forEach(function (k) {
      var d = t[k] - c[k];
      if (Math.abs(d) > 0.01) { c[k] += d * 0.12; moved = true; } else c[k] = t[k];
    });
    ["chestCm", "waistCm"].forEach(function (k) {
      if (t[k] == null) { if (c[k] != null) { c[k] = null; moved = true; } }
      else if (c[k] == null) { c[k] = t[k]; moved = true; }
      else {
        var d = t[k] - c[k];
        if (Math.abs(d) > 0.01) { c[k] += d * 0.12; moved = true; } else c[k] = t[k];
      }
    });
    return moved;
  }

  function fitDist() {
    if (!state.params || !camera) return 3.9;
    // Fit by height (the visual area is portrait): the full body fills
    // the frame; slot anchors sit just off-frame and pieces fly in.
    var h = state.params.anchors.headTopY * 1.10;
    var fov = camera.fov * Math.PI / 180;
    return (h / 2) / Math.tan(fov / 2) * 1.12;
  }

  function loop(now) {
    if (!visible || !renderer || !scene || !camera) return;
    rafId = requestAnimationFrame(loop);
    if (lerpMeasurements() || state.morphDirty) {
      state.params = L.computeBodyParams(state.current); applyMorph(); state.morphDirty = false;
    }
    // Outgoing pieces finish their return flight independently.
    L.SECTIONS.forEach(function (section) {
      var w = worn[section];
      if (w && w.outgoing) {
        var o = w.outgoing;
        if (now - o.anim.t0 >= o.anim.dur) {
          o.entry.parts.forEach(function (g) { g.group.visible = false; });
          w.outgoing = null;
        } else {
          o.entry.parts.forEach(function (g) { g.modelKey = o.entry.modelKey; placePart(g, section, o.anim, now); });
        }
      }
    });
    applyGarments(now);
    if (pointers.size === 0) {
      orbit.theta += orbit.tVel * 16;
      orbit.phi = Math.min(1.52, Math.max(0.55, orbit.phi + orbit.pVel * 16));
      orbit.tVel *= 0.94; orbit.pVel *= 0.94;
      if (!reducedMotion && now - orbit.last > 4000) orbit.theta -= 0.0016;
    }
    if (!orbit.userZoomed) orbit.dist = fitDist();
    var targetY = state.params ? state.params.anchors.headTopY * 0.50 : 0.95;
    var sp = Math.sin(orbit.phi), cp = Math.cos(orbit.phi);
    camera.position.set(
      Math.sin(orbit.theta) * sp * orbit.dist,
      targetY + cp * orbit.dist,
      Math.cos(orbit.theta) * sp * orbit.dist
    );
    camera.lookAt(0, targetY, 0);
    renderer.render(scene, camera);
    if (repushPending) {
      repushPending = false;
      var C = colorApi();
      if (C) Object.keys(garmentCache).forEach(function (k) {
        garmentCache[k].parts.forEach(function (g) { g.materials.forEach(C.pushUniforms); });
      });
    }
  }

  function resize() {
    if (!renderer || !wrap || !camera) return;
    var w = wrap.clientWidth || 300, h = wrap.clientHeight || 300;
    renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  async function show(product, colorId, measurements, outfit) { if (!els() || !product || !product.model || !L) { hide(); return; }
    pendingProduct = product;
    pendingColor = colorId;
    if (outfit) pendingOutfit = outfit;
    if (measurements) setMeasurements(measurements, true);
    if (contextLost) { showFail(); return; }
    failed = false;
    if (failEl) failEl.hidden = true;
    wrap.hidden = false;
    visible = true;
    var S = sharedApi();
    if (S) S.setTryOnActive(true);
    moveCanvas(true); var token = ++loadToken;
    if (renderer && humanLoaded && scene) {
      if (loadingEl) loadingEl.hidden = true;
      canvas.style.opacity = "1";
      state.morphDirty = true;
      resize();
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(loop);
      setOutfit(pendingOutfit); return;
    }
    if (loadingEl) loadingEl.hidden = false;
    canvas.style.opacity = "0";
    if (!S) { console.warn("[RoeiaTryOn] shared renderer unavailable."); showFail(); return; }
    var shared = await S.ensure(); if (token !== loadToken) return;
    if (!shared || !colorApi()) { console.warn("[RoeiaTryOn] renderer or color pipeline unavailable."); showFail(); return; }
    renderer = shared.renderer;
    THREE = shared.THREE; GLTFLoader = shared.GLTFLoader; RoomEnvironment = shared.RoomEnvironment;
    if (!scene) createScene(); try {
      var loader = new GLTFLoader();
      if (!humanLoaded) await loadHuman(loader); if (token !== loadToken) return;
      state.params = L.computeBodyParams(state.current); applyMorph(); orbit.theta = -0.35; orbit.phi = 1.42; orbit.tVel = 0; orbit.pVel = 0;
      orbit.userZoomed = false; orbit.last = performance.now();
      resize(); if (loadingEl) loadingEl.hidden = true;
      canvas.style.opacity = "1";
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(loop);
      setOutfit(pendingOutfit); } catch (e) {
      if (token === loadToken) {
        console.warn("[RoeiaTryOn] load failed for " + product.id + "; product photo fallback stays.", e);
        showFail();
      }
    }
  }

  function setColor(colorId) {
    pendingColor = colorId;
    if (pendingProduct) setPieceColor(pendingProduct.cat, colorId);
  }

  function setMeasurements(m, snap) {
    if (!m) return;
    state.target = {
      heightCm: m.heightCm != null ? m.heightCm : state.target.heightCm,
      weightKg: m.weightKg != null ? m.weightKg : state.target.weightKg,
      chestCm: m.chestCm != null ? m.chestCm : null,
      waistCm: m.waistCm != null ? m.waistCm : null
    };
    if (snap) {
      state.current = {
        heightCm: state.target.heightCm, weightKg: state.target.weightKg,
        chestCm: state.target.chestCm, waistCm: state.target.waistCm
      };
    }
    state.morphDirty = true;
  }

  function hide() {
    if (!els()) return;
    loadToken++; // invalidate any in-flight load
    visible = false;
    cancelAnimationFrame(rafId);
    wrap.hidden = true;
    moveCanvas(false);
    var S = sharedApi();
    if (S) S.setTryOnActive(false);
    // Shared renderer + GL context + human stay alive for the next open;
    // only garment GPU resources are released.
    disposeGarments();
  }

  window.addEventListener("resize", function () { if (visible) resize(); });
  window.RoeiaTryOn = {
    show: show, setColor: setColor, setPieceColor: setPieceColor,
    setOutfit: setOutfit, setMeasurements: setMeasurements, hide: hide
  };
  if (typeof window.__roeiaOnTryOnReady === "function") window.__roeiaOnTryOnReady();
})();
