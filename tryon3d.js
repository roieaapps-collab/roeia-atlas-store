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
  // v25 wrap binding: body surface (reference morph) + regions.
  var humanIndex = null, vertRegions = null, refSurface = null, refParams = null, morphChecks = null;
  var garmentCache = {}; // modelKey -> { modelKey, parts:[{key,group,materials,bendParts}] }
  var worn = {};         // section -> { product, color, entry, anim } | null
  // v19 ghost fix: replaced pieces live in `returning` until their
  // flight home ends and their parts are hidden. v18 kept a single
  // `outgoing` slot on the new worn record — a second swap during the
  // return flight dropped the older outgoing from the chain, so its
  // parts were never hidden and duplicate jackets stacked at the slot.
  var returning = {};    // section -> [ { product, color, entry, anim } ]
  var outfitChain = Promise.resolve();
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

  var contactShadow = null, lastMeasAt = 0, smoothDist = 0;

  function studioBackdrop() {
    // Soft vertical studio gradient (fitting-room photo backdrop).
    var c = document.createElement("canvas"); c.width = 16; c.height = 256;
    var g = c.getContext("2d");
    var grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, "#fdfcfa"); grad.addColorStop(0.55, "#f1ede6");
    grad.addColorStop(0.78, "#e3ddd2"); grad.addColorStop(1, "#d5cec0");
    g.fillStyle = grad; g.fillRect(0, 0, 16, 256);
    var tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
  function radialShadowTexture() {
    var c = document.createElement("canvas"); c.width = 256; c.height = 256;
    var g = c.getContext("2d");
    var grad = g.createRadialGradient(128, 128, 10, 128, 128, 126);
    grad.addColorStop(0, "rgba(30,26,20,0.42)"); grad.addColorStop(0.55, "rgba(30,26,20,0.20)");
    grad.addColorStop(1, "rgba(30,26,20,0)");
    g.fillStyle = grad; g.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(c);
  }

  function createScene() {
    scene = new THREE.Scene();
    scene.background = studioBackdrop();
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
    // v17 three-point studio lighting: warm key (soft shadows), cool
    // fill, white rim — plus a gentle hemisphere so skin stays natural.
    scene.add(new THREE.HemisphereLight(0xffffff, 0xe8e0d2, 0.9));
    var key = new THREE.DirectionalLight(0xfff2e6, 2.6);
    key.position.set(2.4, 3.6, 2.8);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -1.4; key.shadow.camera.right = 1.4;
    key.shadow.camera.top = 2.6; key.shadow.camera.bottom = -0.4;
    key.shadow.bias = -0.0004;
    key.shadow.radius = 5;
    scene.add(key);
    var fill = new THREE.DirectionalLight(0xdfe9ff, 0.9);
    fill.position.set(-2.6, 1.8, 2.2);
    scene.add(fill);
    // v17 parity: soft frontal fill at chest height so forward-facing
    // panels (jacket yoke) read the same slate as the product view.
    // v18: raised (1.3, higher) — on the user's ANGLE GPU the panels
    // still read near-black and the face sat in hood shadow.
    var front = new THREE.DirectionalLight(0xfff6ec, 1.3);
    front.position.set(0.3, 1.9, 3.2);
    scene.add(front);
    // v18 yoke fill: the shoulder/chest yoke faces up-forward; a soft
    // top-front light lifts it to the product view's slate on ANGLE.
    // v21: raised to 1.7 — device still read the caps near-black.
    var topFill = new THREE.DirectionalLight(0xffffff, 1.7);
    topFill.position.set(0, 3.4, 2.4);
    scene.add(topFill);
    var rim = new THREE.DirectionalLight(0xffffff, 1.1);
    rim.position.set(-1.8, 2.6, -2.6);
    scene.add(rim);
    var ground = new THREE.Mesh(
      new THREE.CircleGeometry(1.6, 48),
      new THREE.ShadowMaterial({ opacity: 0.20 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = 0.0015;
    ground.receiveShadow = true;
    scene.add(ground);
    // Soft contact shadow under the feet (scales with body width).
    contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: radialShadowTexture(), transparent: true, depthWrite: false })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.001;
    scene.add(contactShadow);
    var disc = new THREE.Mesh(
      new THREE.CircleGeometry(1.15, 48),
      new THREE.MeshStandardMaterial({ color: 0xe7e0d2, roughness: 0.95 })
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
    returning = {};
  }

  // Rebuild a garment scene with plain float positions (source attributes
  // may be quantized/interleaved; sleeve bending writes raw positions),
  // recenter on the bbox center and normalize by the type's axis.
  // v19 material-level dark lift (try-on only): soft-knee lift for
  // dark low-saturation texels (the ski jacket's slate yoke), applied
  // in linear space before the recolor matrix. Saturation-gated so
  // the colored body is untouched; per-model so true-black garments
  // (duffel, caps) never lift.
  // v20: the lift is weighted by the per-vertex aYoke attribute
  // (L.yokeFactor): full strength on the chest/shoulder yoke band,
  // 30% on the sleeve panels (same slate texels, but they already
  // read correctly under the studio fills). v19's uniform k=0.30
  // left the visible band at ~82 vs sleeves ~125 on SwiftShader and
  // near-black on ANGLE — the band region, not the median, is the
  // acceptance surface.
  // v21: stronger lift — the device (ANGLE) still read the yoke/
  // caps near-black while SwiftShader showed slate; the lift is
  // saturation-gated so the orange body stays mathematically
  // untouched and black garments stay black.
  var DARK_LIFT = { "jacket-ski": { t: 0.42, k: 0.80 } };
  function applyDarkLift(mat, cfg) {
    var prev = mat.onBeforeCompile;
    mat.onBeforeCompile = function (shader) {
      prev(shader);
      shader.uniforms.uLiftT = { value: cfg.t };
      shader.uniforms.uLiftK = { value: cfg.k };
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nattribute float aYoke; varying float vYoke;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvYoke = aYoke;");
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform float uLiftT; uniform float uLiftK; varying float vYoke;")
        .replace("if(uMode>0.5", "float _mx=max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b));float _mn=min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b));float _sat=_mx>0.0001?(_mx-_mn)/_mx:0.0;float _lum=dot(diffuseColor.rgb,vec3(.299,.587,.114));float _gate=1.0-smoothstep(0.30,0.55,_sat);float _lift=uLiftK*max(0.0,uLiftT-_lum)*_gate*(0.30+0.70*vYoke);diffuseColor.rgb*=(_lum>0.0001?(_lum+_lift)/_lum:1.0);if(uMode>0.5");
    };
    mat.customProgramCacheKey = function () { return "roeia-recolor-lift"; };
  }

  function prepareGarment(gltf, normalizeAxis, doubleSide, modelKey) {
    var C = colorApi();
    var group = new THREE.Group();
    var materials = [];
    var meshes = [];
    gltf.scene.traverse(function (o) {
      if (!o.isMesh) return;
      o.castShadow = true;
      o.receiveShadow = false;
      var srcPos = o.geometry.attributes.position;
      var positions = new Float32Array(srcPos.count * 3);
      for (var i = 0; i < srcPos.count; i++) {
        positions[i * 3] = srcPos.getX(i);
        positions[i * 3 + 1] = srcPos.getY(i);
        positions[i * 3 + 2] = srcPos.getZ(i);
      }
      var geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      // v19: keep the model's own normals (the product viewer does).
      // Recomputing smooth normals blurred hard panel edges and the
      // yoke shaded darker than the product view.
      var srcNrm = o.geometry.attributes.normal;
      if (srcNrm) {
        var normals = new Float32Array(srcNrm.count * 3);
        for (var ni = 0; ni < srcNrm.count; ni++) {
          normals[ni * 3] = srcNrm.getX(ni);
          normals[ni * 3 + 1] = srcNrm.getY(ni);
          normals[ni * 3 + 2] = srcNrm.getZ(ni);
        }
        geo.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
      }
      if (o.geometry.attributes.uv) geo.setAttribute("uv", o.geometry.attributes.uv);
      if (o.geometry.index) geo.setIndex(o.geometry.index);
      if (!srcNrm) geo.computeVertexNormals();
      o.geometry = geo;
      meshes.push(o);
      (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (m) {
        if (C) { C.applyTintShader(m); m.userData.nativeHSV = C.measureNativeHSV(m); }
        if (DARK_LIFT[modelKey]) applyDarkLift(m, DARK_LIFT[modelKey]);
        // v17 parity: garments get full env light so neutral panels
        // (slate shoulders/soles) match the product view's tone.
        // v18: 1.6 (was 1.25) — ANGLE renders darker than SwiftShader.
        m.envMapIntensity = 2.2;
        // v20: jackets render double-sided — the sleeve bend opens
        // hairline slits on long seam triangles (parka/puffer) and
        // the human arm showed through as skin streaks; backfaces
        // close them with jacket-colored fabric instead.
        if (doubleSide || L.GARMENT_FACTS[modelKey]) m.side = THREE.DoubleSide;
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
    // Normalized-space base positions for jacket sleeve bending, plus
    // the model's ORIGINAL normals (transformed): v17 blends bent
    // normals back to the originals outside the sleeve so panel shading
    // (yoke/side slate) matches the product viewer, which never
    // recomputes normals.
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
      var origN = null;
      var srcN = mesh.geometry.attributes.normal;
      if (srcN) {
        origN = new Float32Array(pos.count * 3);
        var nm = new THREE.Matrix3().getNormalMatrix(new THREE.Matrix4().copy(inv).multiply(mesh.matrixWorld));
        var nv = new THREE.Vector3();
        for (var j = 0; j < pos.count; j++) {
          nv.set(srcN.getX(j), srcN.getY(j), srcN.getZ(j)).applyMatrix3(nm).normalize();
          origN[j * 3] = nv.x; origN[j * 3 + 1] = nv.y; origN[j * 3 + 2] = nv.z;
        }
      }
      // v20: per-vertex yoke weight for the dark-texel lift shader.
      var yoke = new Float32Array(pos.count);
      for (var yi = 0; yi < pos.count; yi++) {
        yoke[yi] = L.yokeFactor(base[yi * 3], base[yi * 3 + 1] + 0.5);
      }
      mesh.geometry.setAttribute("aYoke", new THREE.BufferAttribute(yoke, 1));
      // v20: topology-smoothed bend weights. The raw per-vertex
      // weight has cliffs at the cuff rim (adjacent verts 0.03 vs
      // 0.90) that tore the parka/puffer sleeves into spikes;
      // neighbor-averaging over triangle edges (20 x 0.6) brings
      // worst edge stretch from 12x to <1.75x. Weights are
      // body-independent (base space), so this runs once.
      var wSmooth = null;
      var partAdjacency = null;
      var bfacts = L.GARMENT_FACTS[modelKey];
      if (bfacts && mesh.geometry.index) {
        var idx = mesh.geometry.index.array;
        var adj = [];
        partAdjacency = adj;
        for (var ai = 0; ai < pos.count; ai++) adj.push([]);
        for (var ti = 0; ti < idx.length; ti += 3) {
          var ta = idx[ti], tb = idx[ti + 1], tc = idx[ti + 2];
          adj[ta].push(tb, tc); adj[tb].push(ta, tc); adj[tc].push(ta, tb);
        }
        // Weld links: UV-seam duplicate verts share a position but
        // no edges; without weld links they smooth to different
        // weights and the seam opens into pale fins (parka sleeves)
        // or zigzag tears (coat pockets, v23). Tolerance-based
        // union-find weld: rounded-key grouping missed duplicates
        // straddling a rounding boundary.
        var weldParent = new Int32Array(pos.count);
        for (var wp = 0; wp < pos.count; wp++) weldParent[wp] = wp;
        function weldFind(a) { while (weldParent[a] !== a) { weldParent[a] = weldParent[weldParent[a]]; a = weldParent[a]; } return a; }
        var cellMap = {};
        for (var wj = 0; wj < pos.count; wj++) {
          var cx = Math.floor(base[wj * 3] * 2000), cy = Math.floor(base[wj * 3 + 1] * 2000), cz = Math.floor(base[wj * 3 + 2] * 2000);
          for (var ox = -1; ox <= 1; ox++) for (var oy = -1; oy <= 1; oy++) for (var oz = -1; oz <= 1; oz++) {
            var cell = cellMap[(cx + ox) + "," + (cy + oy) + "," + (cz + oz)];
            if (!cell) continue;
            for (var ci = 0; ci < cell.length; ci++) {
              var oj = cell[ci];
              var ddx = base[wj * 3] - base[oj * 3], ddy = base[wj * 3 + 1] - base[oj * 3 + 1], ddz = base[wj * 3 + 2] - base[oj * 3 + 2];
              if (ddx * ddx + ddy * ddy + ddz * ddz < 0.0009 * 0.0009) {
                var ra = weldFind(wj), rb = weldFind(oj);
                if (ra !== rb) weldParent[ra] = rb;
              }
            }
          }
          var ownKey = cx + "," + cy + "," + cz;
          (cellMap[ownKey] = cellMap[ownKey] || []).push(wj);
        }
        var weldMap = {};
        for (var wg = 0; wg < pos.count; wg++) {
          var root = weldFind(wg);
          (weldMap[root] = weldMap[root] || []).push(wg);
        }
        Object.keys(weldMap).forEach(function (wk2) {
          var list = weldMap[wk2];
          for (var wa = 0; wa < list.length; wa++) for (var wb = wa + 1; wb < list.length; wb++) {
            adj[list[wa]].push(list[wb]); adj[list[wb]].push(list[wa]);
          }
        });
        wSmooth = new Float32Array(pos.count);
        var wCuffArr = new Float32Array(pos.count);
        var wRawArr = new Float32Array(pos.count);
        for (var wi = 0; wi < pos.count; wi++) {
          var inN = origN ? origN[wi * 3] * Math.sign(base[wi * 3] || 1) : 0;
          var bw0 = L.sleeveBendWeight(base[wi * 3], base[wi * 3 + 1], base[wi * 3 + 2], inN, bfacts, origN ? origN[wi * 3 + 2] : 0);
          wSmooth[wi] = bw0.w;
          wRawArr[wi] = bw0.w;
          wCuffArr[wi] = bw0.wCuff || 0;
        }
        for (var it = 0; it < 10; it++) {
          var w2 = Float32Array.from(wSmooth);
          for (var si = 0; si < pos.count; si++) {
            var nb = adj[si]; if (!nb.length) continue;
            var sum = 0; for (var ni2 = 0; ni2 < nb.length; ni2++) sum += wSmooth[nb[ni2]];
            w2[si] = wSmooth[si] * 0.4 + (sum / nb.length) * 0.6;
          }
          wSmooth = w2;
          // Weld-equalize: seam duplicates must move as one.
          Object.keys(weldMap).forEach(function (wk3) {
            var list = weldMap[wk3]; if (list.length < 2) return;
            var mean = 0; for (var mi = 0; mi < list.length; mi++) mean += wSmooth[list[mi]];
            mean /= list.length;
            for (var mj = 0; mj < list.length; mj++) wSmooth[list[mj]] = mean;
          });
        }
        // v22: floor the smoothed weight at the cuff boost — the
        // diffusion above averaged the coat's sparse rim verts back
        // to w 0.29, leaving the tube end 18cm off the arm axis.
        // The boost field itself ramps smoothly (proj 0.70..0.90),
        // so the floor introduces no shear step.
        for (var fi = 0; fi < pos.count; fi++) {
          if (wCuffArr[fi] > wSmooth[fi]) wSmooth[fi] = wCuffArr[fi];
        }
        // v23 gradient limiter: where torso and sleeve surfaces
        // intersect, raw gates transition within 1-2 vert rings;
        // diffusion alone left per-edge Δw≈0.5, stretching the
        // coat's sliver triangles into hip fins. Iteratively pull
        // edge endpoints together until no edge carries Δw>0.12,
        // spreading the transition over many rings. The cuff
        // floor is re-applied inside so the tube end stays full.
        for (var gi = 0; gi < 90; gi++) {
          var moved = false;
          for (var ga = 0; ga < pos.count; ga++) {
            var nb2 = adj[ga]; if (!nb2.length) continue;
            for (var gn = 0; gn < nb2.length; gn++) {
              var gb = nb2[gn]; if (gb <= ga) continue;
              var dw = wSmooth[ga] - wSmooth[gb];
              if (dw > 0.08 || dw < -0.08) {
                // asymmetric: the higher vert comes down 3x more
                // than the lower rises, so the transition widens
                // mostly on the tube side, not into the torso.
                var excess = (dw > 0 ? dw - 0.08 : dw + 0.08);
                wSmooth[ga] -= excess * 0.75;
                wSmooth[gb] += excess * 0.25;
                moved = true;
              }
            }
          }
          for (var gf = 0; gf < pos.count; gf++) {
            if (wCuffArr[gf] > wSmooth[gf]) wSmooth[gf] = wCuffArr[gf];
          }
          if (!moved) break;
        }
        // Weld-equalize after the limiter: coincident seam verts
        // must carry IDENTICAL weight (Δw 0.08 across a weld edge
        // opens a ~1cm seam gap). Equalize, re-limit, equalize.
        for (var wc = 0; wc < 3; wc++) {
          Object.keys(weldMap).forEach(function (wk4) {
            var list = weldMap[wk4]; if (list.length < 2) return;
            var mean = 0; for (var mi2 = 0; mi2 < list.length; mi2++) mean += wSmooth[list[mi2]];
            mean /= list.length;
            for (var mj2 = 0; mj2 < list.length; mj2++) wSmooth[list[mj2]] = mean;
          });
          for (var gi2 = 0; gi2 < 30; gi2++) {
            var moved2 = false;
            for (var ga2 = 0; ga2 < pos.count; ga2++) {
              var nb3 = adj[ga2]; if (!nb3.length) continue;
              for (var gn2 = 0; gn2 < nb3.length; gn2++) {
                var gb2 = nb3[gn2]; if (gb2 <= ga2) continue;
                var dw2 = wSmooth[ga2] - wSmooth[gb2];
                if (dw2 > 0.08 || dw2 < -0.08) {
                  var excess2 = (dw2 > 0 ? dw2 - 0.08 : dw2 + 0.08);
                  wSmooth[ga2] -= excess2 * 0.75;
                  wSmooth[gb2] += excess2 * 0.25;
                  moved2 = true;
                }
              }
            }
            for (var gf2 = 0; gf2 < pos.count; gf2++) {
              if (wCuffArr[gf2] > wSmooth[gf2]) wSmooth[gf2] = wCuffArr[gf2];
            }
            if (!moved2) break;
          }
        }
        Object.keys(weldMap).forEach(function (wk5) {
          var list = weldMap[wk5]; if (list.length < 2) return;
          var mean = 0; for (var mi3 = 0; mi3 < list.length; mi3++) mean += wSmooth[list[mi3]];
          mean /= list.length;
          for (var mj3 = 0; mj3 < list.length; mj3++) wSmooth[list[mj3]] = mean;
        });
      }
      return { mesh: mesh, base: base, localInv: null, origN: origN, bendW: new Float32Array(pos.count), hoodW: new Float32Array(pos.count), wSmooth: wSmooth, adjacency: partAdjacency, binds: null, boundCache: null, worldToLocal: null };
    });
    return { group: group, materials: materials, bendParts: bendParts };
  }

  /* ---------------- v25 wrap binding (renderer side) ----------------
     Clothing + caps are skinned to the body surface: bound once at
     load (reference worn pose on the reference body), then driven
     every frame by L.boundPosition through the live morph. The old
     sleeve-bend math runs ONLY here, at bind time, to establish
     sleeve<->arm correspondence. Shoes keep their absolute-profile
     shaping (already body-derived); bags keep anchor transforms. */

  function buildAdjacencyFallback(part) {
    if (part.adjacency) return part.adjacency;
    var pos = part.mesh.geometry.attributes.position;
    var adj = [];
    for (var ai = 0; ai < pos.count; ai++) adj.push([]);
    var idx = part.mesh.geometry.index ? part.mesh.geometry.index.array : null;
    if (idx) {
      for (var ti = 0; ti < idx.length; ti += 3) {
        var ta = idx[ti], tb = idx[ti + 1], tc = idx[ti + 2];
        adj[ta].push(tb, tc); adj[tb].push(ta, tc); adj[tc].push(ta, tb);
      }
    }
    // weld links + groups by rounded position (smoothing + shared
    // bind records so UV seams cannot zigzag)
    var seen = {};
    var weldGroups = [];
    for (var wi = 0; wi < pos.count; wi++) {
      var k = Math.round(part.base[wi * 3] * 1000) + "," + Math.round(part.base[wi * 3 + 1] * 1000) + "," + Math.round(part.base[wi * 3 + 2] * 1000);
      if (seen[k] != null) {
        adj[wi].push(seen[k]); adj[seen[k]].push(wi);
        if (!part._weldMap) part._weldMap = {};
        if (!part._weldMap[k]) { part._weldMap[k] = [seen[k]]; weldGroups.push(part._weldMap[k]); }
        part._weldMap[k].push(wi);
      }
      else seen[k] = wi;
    }
    part.weldGroups = weldGroups;
    part.adjacency = adj;
    return adj;
  }

  // Reference worn world positions for one part (bind-time only):
  // fitted transform at REF params + the old sleeve bend so sleeves
  // correspond to arms before closest-point binding.
  function refPlacement(g, part) {
    var facts = L.GARMENT_FACTS[g.modelKey];
    var T = L.garmentTransforms(refParams, { hooded: !!(facts && facts.hoodBaseT), hoodDown: false });
    var jt = T[g.key];
    var out = new Float32Array(part.base.length);
    var theta = 0, stretch = 1, liftN = 0;
    if (facts) {
      theta = L.sleeveBendAngle(refParams, facts, jt);
      stretch = L.sleeveStretchFor(refParams, facts, jt);
    }
    function refPointAt(bx, by, bz, vi) {
      var x = bx, y = by, z = bz;
      if (facts) {
        var inwardN = part.origN ? part.origN[vi * 3] * Math.sign(part.base[vi * 3] || 1) : 0;
        var bwRes = L.sleeveBendWeight(part.base[vi * 3], part.base[vi * 3 + 1], part.base[vi * 3 + 2], inwardN, facts, part.origN ? part.origN[vi * 3 + 2] : 0);
        var w = Math.min(1, (part.wSmooth ? part.wSmooth[vi] : bwRes.w) * 1.25);
        if (w > 0) {
          var aw = L.axisWorldAt(refParams, facts, jt, theta, stretch, bwRes.u);
          var zT = (L.armAxisZAt(aw[1], refParams) - jt.position[2]) / jt.scale[2];
          var xS = (L.armAxisXAt(aw[1], refParams) - aw[0]) / jt.scale[0];
          var tapF = facts.tubeRx ? Math.min(1.12, (0.052 * refParams.fArm + 0.042) / (facts.tubeRx * jt.scale[0])) : 0;
          var bp = L.bendSleevePoint(bx, by, bz, w, bwRes.u, theta, stretch, facts, refParams.fArm, zT, xS, tapF);
          x = bp[0]; y = bp[1]; z = bp[2];
        }
      }
      var rotY = jt.rotationY || 0, rotX = jt.rotationX || 0;
      var sx = x * jt.scale[0], sy = y * jt.scale[1], sz = z * jt.scale[2];
      var cy = Math.cos(rotY), syaw = Math.sin(rotY);
      var rx2 = sx * cy + sz * syaw, rz2 = -sx * syaw + sz * cy;
      var cxr = Math.cos(rotX), sxr = Math.sin(rotX);
      var ry2 = sy * cxr - rz2 * sxr, rz3 = sy * sxr + rz2 * cxr;
      return [rx2 + jt.position[0], ry2 + jt.position[1], rz3 + jt.position[2]];
    }
    part._refPointAt = refPointAt;
    for (var i = 0; i < part.base.length; i += 3) {
      var rp = refPointAt(part.base[i], part.base[i + 1], part.base[i + 2], i / 3);
      out[i] = rp[0]; out[i + 1] = rp[1]; out[i + 2] = rp[2];
    }
    return out;
  }

  function bindEntry(entry) {
    if (entry.bound) return;
    var bindT0 = (typeof performance !== "undefined" ? performance.now() : 0);
    var facts = L.GARMENT_FACTS[entry.modelKey];
    var isCap = !!L.CAP_FACTS[entry.modelKey];
    if (!facts && !isCap) { entry.bound = true; return; }
    entry.parts.forEach(function (g) {
      g.modelKey = entry.modelKey;
      (g.bendParts || []).forEach(function (part) {
        var refPos = refPlacement(g, part);
        part.refPos = refPos;
        // Authored normals transported to REF world (numeric
        // Jacobian through the reference placement).
        if (part.origN && part._refPointAt) {
          var rn = new Float32Array(part.base.length);
          for (var ni = 0; ni < part.base.length; ni += 3) {
            var p0 = [refPos[ni], refPos[ni + 1], refPos[ni + 2]];
            var p1 = part._refPointAt(part.base[ni] + part.origN[ni] * 0.01, part.base[ni + 1] + part.origN[ni + 1] * 0.01, part.base[ni + 2] + part.origN[ni + 2] * 0.01, ni / 3);
            var dx = p1[0] - p0[0], dy = p1[1] - p0[1], dz = p1[2] - p0[2];
            var dl = Math.hypot(dx, dy, dz) || 1;
            rn[ni] = dx / dl; rn[ni + 1] = dy / dl; rn[ni + 2] = dz / dl;
          }
          part.refN = rn;
        }
        var hoodW = new Float32Array(part.base.length / 3);
        if (facts && facts.hoodBaseT) {
          for (var hi = 0; hi < hoodW.length; hi++) {
            hoodW[hi] = L.hoodWeight(part.base[hi * 3], part.base[hi * 3 + 1] + 0.5, facts);
          }
        }
        var easeMin = L.WRAP_EASE[entry.modelKey] || 0.012;
        var easeMax = isCap ? 0.11 : L.WRAP_EASE_MAX;
        part.binds = L.bindGarment(refPos, refSurface, {
          easeMin: easeMin, easeMax: easeMax, hoodW: hoodW,
          adjacency: buildAdjacencyFallback(part),
          weldGroups: part.weldGroups || null,
          refParams: refParams, morphChecks: morphChecks,
          regionFor: function (vi, x, y, z) {
            if (isCap) return ["head"];
            var bx = part.base[vi * 3], by = part.base[vi * 3 + 1], bz = part.base[vi * 3 + 2];
            if (hoodW[vi] > 0.04) return ["head", "torso"];
            var side = bx < 0 ? "L" : "R";
            var inwardN = part.origN ? part.origN[vi * 3] * Math.sign(bx || 1) : 0;
            var bw = L.sleeveBendWeight(bx, by, bz, inwardN, facts, part.origN ? part.origN[vi * 3 + 2] : 0);
            if (bw.w > 0.30) return ["arm" + side];
            if (by + 0.5 > 0.60 && Math.abs(bx) > facts.shoulderHalf * 0.72) return ["torso", "arm" + side];
            if (by + 0.5 < 0.32) return ["torso"]; // hem binds hip/torso: hangs over thighs, never flares to legs
            return ["torso"];
          }
        });
        part.boundCache = null;
        // world->mesh-local with the group at identity
        g.group.position.set(0, 0, 0); g.group.scale.set(1, 1, 1); g.group.rotation.set(0, 0, 0);
        g.group.updateMatrixWorld(true);
        part.worldToLocal = new THREE.Matrix4().copy(part.mesh.matrixWorld).invert();
      });
    });
    entry.bound = true;
    entry.bindMs = Math.round((typeof performance !== "undefined" ? performance.now() : 0) - bindT0);
    if (typeof console !== "undefined") console.log("[bind]", entry.modelKey, entry.bindMs + "ms");
  }

  // Bound world positions for a part under current params.
  function boundPositionsFor(part, easeExtra, hoodAmt) {
    var p = state.params;
    var key = [p.heightCm, p.weightKg, p.chestEst, p.waistEst, Math.round(easeExtra * 500), Math.round(hoodAmt * 100)].join("|");
    if (part.boundCache && part.boundCache.key === key) return part.boundCache.pos;
    var hp = humanMesh.geometry.attributes.position.array;
    var out = new Float32Array(part.base.length);
    var nout = part.refN ? new Float32Array(part.base.length) : null;
    var cen = [0, 0, 0];
    for (var i = 0; i < part.binds.length; i++) {
      var bd = part.binds[i];
      if (!bd) { // unbound fallback: reference placement (never origin)
        if (part.refPos) { out[i * 3] = part.refPos[i * 3]; out[i * 3 + 1] = part.refPos[i * 3 + 1]; out[i * 3 + 2] = part.refPos[i * 3 + 2]; }
        continue;
      }
      bd.skin = null; // skin weights follow current anchors
      var bp = L.boundPosition(bd, refSurface, hp, p, easeExtra);
      if (nout) {
        var bn = L.boundNormal(bd, refSurface, hp, p, [part.refN[i * 3], part.refN[i * 3 + 1], part.refN[i * 3 + 2]]);
        if (bn) { nout[i * 3] = bn[0]; nout[i * 3 + 1] = bn[1]; nout[i * 3 + 2] = bn[2]; }
      }
      if (bd.hoodW > 0.001 && hoodAmt > 0) {
        bp = L.hoodDownWorld(bp[0], bp[1], bp[2], p, hoodAmt, bd.hoodW);
        if (nout) {
          var th = -1.85 * Math.min(1, hoodAmt) * Math.min(1, bd.hoodW);
          var cth = Math.cos(th), sth = Math.sin(th);
          var ny0 = nout[i * 3 + 1], nz0 = nout[i * 3 + 2];
          nout[i * 3 + 1] = ny0 * cth - nz0 * sth;
          nout[i * 3 + 2] = ny0 * sth + nz0 * cth;
        }
      }
      out[i * 3] = bp[0]; out[i * 3 + 1] = bp[1]; out[i * 3 + 2] = bp[2];
      cen[0] += bp[0]; cen[1] += bp[1]; cen[2] += bp[2];
    }
    var cn = Math.max(1, part.binds.length);
    part.boundCache = { key: key, pos: out, nrm: nout, centroid: [cen[0] / cn, cen[1] / cn, cen[2] / cn] };
    return out;
  }

  // Place a bound part (clothing/caps): group at identity, vertices
  // in world space. Fly-on interpolates slot->bound per vertex with
  // the ease ramping +50mm -> 0 so the garment visibly wraps.
  function placeBoundPart(g, section, anim, now) {
    var t = fittedFor(g.key);
    if (!t) { g.group.visible = false; return; }
    g.group.visible = true;
    g.group.position.set(0, 0, 0); g.group.scale.set(1, 1, 1); g.group.rotation.set(0, 0, 0);
    var hoodAmt = (section === "clothing" && worn.clothing) ? (worn.clothing.hoodAmt || 0) : 0;
    var e = 1, easeExtra = 0, arc = 0, rotZ = 0;
    var slot = null, slotPosArr = null;
    if (anim) {
      var k = Math.min(1, (now - anim.t0) / anim.dur);
      e = easeOutCubic(k);
      easeExtra = (anim.dir === "in" ? (1 - e) : e) * 0.05;
      arc = Math.sin(e * Math.PI);
      slot = L.slotAnchor(section, state.params);
      rotZ = arc * 0.10 * (slot.position[0] < 0 ? 1 : -1) * (anim.dir === "in" ? 1 : -1);
      if (k >= 1 && anim.dir === "out") g.group.visible = false;
    }
    (g.bendParts || []).forEach(function (part) {
      if (!part.binds) return;
      var bound = boundPositionsFor(part, easeExtra, hoodAmt);
      var writeKey = part.boundCache.key + "|" + (anim ? Math.round(e * 200) + anim.dir : "rest");
      if (part.lastWriteKey === writeKey) return;
      part.lastWriteKey = writeKey;
      var pos = part.mesh.geometry.attributes.position;
      var v = new THREE.Vector3();
      var cen = part.boundCache.centroid;
      for (var i = 0; i < pos.count; i++) {
        var bx = bound[i * 3], by = bound[i * 3 + 1], bz = bound[i * 3 + 2];
        var px = bx, py = by, pz = bz;
        if (anim && slot) {
          // slot world position of this vertex (normalized base
          // through the slot transform, fitted scale * scaleMul)
          var sScale = [t.scale[0] * slot.scaleMul, t.scale[1] * slot.scaleMul, t.scale[2] * slot.scaleMul];
          var lx = part.base[i * 3] * sScale[0], ly = part.base[i * 3 + 1] * sScale[1], lz = part.base[i * 3 + 2] * sScale[2];
          var cy2 = Math.cos(slot.rotationY), sy2 = Math.sin(slot.rotationY);
          var sxp = lx * cy2 + lz * sy2 + slot.position[0];
          var syp = ly + slot.position[1];
          var szp = -lx * sy2 + lz * cy2 + slot.position[2];
          var from = anim.dir === "in" ? [sxp, syp, szp] : [bx, by, bz];
          var to = anim.dir === "in" ? [bx, by, bz] : [sxp, syp, szp];
          px = from[0] + (to[0] - from[0]) * e;
          py = from[1] + (to[1] - from[1]) * e + arc * (anim.dir === "in" ? 0.14 : 0.10);
          pz = from[2] + (to[2] - from[2]) * e;
          if (anim.dir === "in" && e > 0.82) {
            var settle = Math.sin(Math.min(1, (e - 0.82) / 0.18) * Math.PI) * 0.025;
            px = cen[0] + (px - cen[0]) * (1 + settle);
            py = cen[1] + (py - cen[1]) * (1 + settle);
            pz = cen[2] + (pz - cen[2]) * (1 + settle);
          }
          if (rotZ) {
            var cz2 = Math.cos(rotZ), sz2 = Math.sin(rotZ);
            var dxr = px - cen[0], dyr = py - cen[1];
            px = cen[0] + dxr * cz2 - dyr * sz2;
            py = cen[1] + dxr * sz2 + dyr * cz2;
          }
        }
        v.set(px, py, pz).applyMatrix4(part.worldToLocal);
        pos.setXYZ(i, v.x, v.y, v.z);
      }
      pos.needsUpdate = true;
      // Authored normals transported through the bind frames
      // (recomputed per-shell normals shade as dark zigzag seams
      // on these multi-shell garment meshes).
      var bnArr = part.boundCache.nrm;
      if (bnArr) {
        var nrm = part.mesh.geometry.attributes.normal;
        var nm = new THREE.Matrix3().getNormalMatrix(part.worldToLocal);
        var nv = new THREE.Vector3();
        for (var ni2 = 0; ni2 < pos.count; ni2++) {
          var nx2 = bnArr[ni2 * 3], ny2 = bnArr[ni2 * 3 + 1], nz2 = bnArr[ni2 * 3 + 2];
          if (rotZ) {
            var cz3 = Math.cos(rotZ), sz3 = Math.sin(rotZ);
            var tx = nx2 * cz3 - ny2 * sz3;
            ny2 = nx2 * sz3 + ny2 * cz3; nx2 = tx;
          }
          nv.set(nx2, ny2, nz2).applyMatrix3(nm).normalize();
          nrm.setXYZ(ni2, nv.x, nv.y, nv.z);
        }
        nrm.needsUpdate = true;
      } else {
        part.mesh.geometry.computeVertexNormals();
      }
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
    // v17: richer base-clothing tone + natural skin under studio light.
    mat.envMapIntensity = 0.75;
    mat.roughness = 0.82;
    if (mat.color) mat.color.set(0xf3ede4);
    humanMesh = new THREE.Mesh(geo, mat);
    humanMesh.castShadow = true;
    basePositions = Float32Array.from(geo.attributes.position.array);
    // v25: body surface for wrap binding. Regions classified in
    // base space; the binding surface is built on the REFERENCE
    // morph (175/78) so binds are size-independent.
    humanIndex = srcGeo.index ? Array.from(srcGeo.index.array) : null;
    vertRegions = [];
    for (var ri = 0; ri < basePositions.length; ri += 3) {
      vertRegions.push(L.classifyBodyVertex(basePositions[ri], basePositions[ri + 1], basePositions[ri + 2]));
    }
    refParams = L.computeBodyParams(L.REF_MEAS);
    // Morph-check surfaces for multi-morph bind repair (clearance
    // must hold at size extremes, not only at REF).
    // 175/120 added 2026-12-10: parka (-64mm torso) and biker
    // (-24.6mm armL) dipped at exactly 120kg between the 112 and
    // 123 checks — clearance is not monotone in weight, so the
    // repair set must sample the dip directly.
    morphChecks = [[175, 123], [175, 120], [175, 112], [175, 100], [198, 95], [158, 55]].map(function (hw) {
      var cp = L.computeBodyParams({ heightCm: hw[0], weightKg: hw[1] });
      var cpos = new Float32Array(basePositions.length);
      for (var ci = 0; ci < basePositions.length; ci += 3) {
        var cv = L.morphVertex(basePositions[ci], basePositions[ci + 1], basePositions[ci + 2], cp);
        cpos[ci] = cv[0]; cpos[ci + 1] = cv[1]; cpos[ci + 2] = cv[2];
      }
      return { p: cp, positions: cpos, surface: L.buildBodySurface(cpos, humanIndex, vertRegions) };
    });
    var refPos = new Float32Array(basePositions.length);
    for (var rj = 0; rj < basePositions.length; rj += 3) {
      var rv = L.morphVertex(basePositions[rj], basePositions[rj + 1], basePositions[rj + 2], refParams);
      refPos[rj] = rv[0]; refPos[rj + 1] = rv[1]; refPos[rj + 2] = rv[2];
    }
    refSurface = L.buildBodySurface(refPos, humanIndex, vertRegions);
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
      var part = prepareGarment(gltf, axis, keys[i].slice(-2) === "-l", modelKey);
      part.key = keys[i];
      parts.push(part);
    }
    var entry = { modelKey: modelKey, parts: parts };
    garmentCache[modelKey] = entry;
    bindEntry(entry); // v25: skin clothing/caps to the body surface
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
    var cloth = worn.clothing;
    var hoodedJacket = !!(cloth && cloth.entry && L.GARMENT_FACTS[cloth.entry.modelKey] && L.GARMENT_FACTS[cloth.entry.modelKey].hoodBaseT);
    // v18: a worn cap folds the jacket hood down (cap seats normally).
    var capWorn = !!(worn.caps && !(worn.caps.anim && worn.caps.anim.dir === "out"));
    var T = L.garmentTransforms(state.params, { hooded: hoodedJacket, hoodDown: hoodedJacket && capWorn });
    return T[key];
  }

  // v18 shoe shaping: rewrite shoe geometry from its normalized base
  // positions through L.shapeShoeVertex (shaft hug, ankle-boot height,
  // toe taper). Re-run only when the body shape key changes.
  function applyShoeShape(g) {
    if (!g.bendParts || !state.params) return;
    var f = L.SHOE_FACTS[g.modelKey];
    if (!f) return;
    var fit = L.shoeFit(state.params, g.modelKey);
    var key = g.modelKey + "|" + Math.round(fit.sx * 200) + "|" + Math.round(fit.len * 200) + "|" + Math.round(state.params.fCalf * 60) + "|" + Math.round(state.params.heightCm) + "|" + Math.round(state.params.weightKg);
    if (g.shapeKey === key) return;
    g.shapeKey = key;
    g.bendParts.forEach(function (part) {
      var pos = part.mesh.geometry.attributes.position;
      if (!part.localInv) {
        g.group.updateMatrixWorld(true);
        var m = new THREE.Matrix4().copy(g.group.matrixWorld).invert().multiply(part.mesh.matrixWorld);
        part.localInv = new THREE.Matrix4().copy(m).invert();
      }
      var v = new THREE.Vector3();
      for (var i = 0; i < pos.count; i++) {
        var s = L.shapeShoeVertex(part.base[i * 3], part.base[i * 3 + 1], part.base[i * 3 + 2], f, fit);
        v.set(s[0], s[1], s[2]).applyMatrix4(part.localInv);
        pos.setXYZ(i, v.x, v.y, v.z);
      }
      pos.needsUpdate = true;
      part.mesh.geometry.computeVertexNormals();
      part.mesh.geometry.computeBoundingSphere();
    });
  }

  // Place one part: fitted transform, or interpolated from its slot
  // anchor while its fly-on / return animation runs.
  function placePart(g, section, anim, now) {
    // v25: clothing + caps are wrap-bound (skinned to the body
    // surface); shoes/bags keep anchor transforms.
    if (section === "clothing" || section === "caps") { placeBoundPart(g, section, anim, now); return; }
    var t = fittedFor(g.key);
    if (!t) { g.group.visible = false; return; }
    g.group.visible = true;
    var pos = t.position, scl = t.scale, rotY = t.rotationY || 0, rotX = t.rotationX || 0;
    if (anim) {
      var k = Math.min(1, (now - anim.t0) / anim.dur);
      var e = easeOutCubic(k);
      var slot = L.slotAnchor(section, state.params);
      // Shoes fly as a pair: offset each shoe's slot x by its fitted x.
      var slotPos = [slot.position[0] + (g.key.slice(-2) === "-l" ? -0.09 : g.key.slice(-2) === "-r" ? 0.06 : 0), slot.position[1], slot.position[2]];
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
      // v17 fly polish: gentle arc (rise then settle), a whisper of
      // rotation mid-flight, and a 2.5% landing settle on arrival.
      var arc = Math.sin(e * Math.PI);
      pos[1] += arc * (anim.dir === "in" ? 0.14 : 0.10);
      var rotZ = arc * 0.10 * (slot.position[0] < 0 ? 1 : -1) * (anim.dir === "in" ? 1 : -1);
      if (anim.dir === "in" && k > 0.82) {
        var settle = Math.sin(Math.min(1, (k - 0.82) / 0.18) * Math.PI) * 0.025;
        scl = scl.map(function (s) { return s * (1 + settle); });
      }
      g.group.rotation.set(rotX, rotY, rotZ);
      if (k >= 1 && anim.dir === "out") { g.group.visible = false; }
    }
    g.group.position.set(pos[0], pos[1], pos[2]);
    g.group.scale.set(scl[0], scl[1], scl[2]);
    if (!anim) g.group.rotation.set(rotX, rotY, 0);
    if (L.SHOE_FACTS[g.modelKey]) applyShoeShape(g);
  }

  function applyGarments(now) {
    if (!state.params) return;
    L.SECTIONS.forEach(function (section) {
      var w = worn[section];
      if (w) {
        if (w.anim && now - w.anim.t0 >= w.anim.dur) {
          if (w.anim.dir === "out") { worn[section] = null; w = null; }
          else w.anim = null;
        }
        if (w) w.entry.parts.forEach(function (g) { g.modelKey = w.entry.modelKey; placePart(g, section, w.anim, now); });
      }
      var ret = returning[section];
      if (ret && ret.length) {
        returning[section] = ret.filter(function (r) {
          if (now - r.anim.t0 >= r.anim.dur) {
            r.entry.parts.forEach(function (g) { g.group.visible = false; });
            return false;
          }
          r.entry.parts.forEach(function (g) { g.modelKey = r.entry.modelKey; placePart(g, section, r.anim, now); });
          return true;
        });
      }
    });
    // Visibility invariant: only worn + returning entries may show.
    var live = [];
    L.SECTIONS.forEach(function (section) {
      if (worn[section]) live.push(worn[section].entry);
      (returning[section] || []).forEach(function (r) { live.push(r.entry); });
    });
    Object.keys(garmentCache).forEach(function (k) {
      var e = garmentCache[k];
      if (live.indexOf(e) === -1) e.parts.forEach(function (g) { g.group.visible = false; });
    });
  }

  function applyMorph() {if (!humanMesh || !state.params) return;
    // v25: the body is never shrunk to fit garments — garments are
    // bound to the body surface with an ease allowance instead.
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
  // same-product color changes only recolor. Serialized (v19): rapid
  // hover previews/clicks queue instead of racing load+swap steps.
  function setOutfit(outfit) {
    pendingOutfit = outfit;
    outfitChain = outfitChain.then(function () { return applyOutfit(outfit); });
    return outfitChain;
  }

  // v23 fly-on settle watchdog: a device swap once stuck as a
  // translucent ghost shell for >5s (settled only after swapping
  // away and back). Every anim gets a timer that force-completes
  // it at dur+200ms (~720ms worst case) independent of rAF
  // hiccups: worn pieces snap to their fitted transform with
  // solid materials, returning pieces hide.
  function forceSettle(section) {
    var w = worn[section];
    if (w && w.anim) {
      if (w.anim.dir === "out") {
        w.entry.parts.forEach(function (g) { g.group.visible = false; });
        worn[section] = null;
      } else {
        w.anim = null;
        w.entry.parts.forEach(function (g) {
          g.modelKey = w.entry.modelKey;
          (g.materials || []).forEach(function (m) { if (m.opacity !== undefined && m.opacity < 1) m.opacity = 1; });
          placePart(g, section, null, performance.now());
        });
      }
    }
    var ret = returning[section];
    if (ret && ret.length) {
      ret.forEach(function (r) { r.entry.parts.forEach(function (g) { g.group.visible = false; }); });
      returning[section] = [];
    }
  }
  function armWatchdog(section, anim) {
    if (!anim) return;
    setTimeout(function () {
      var w = worn[section];
      if (w && w.anim === anim) forceSettle(section);
      else if ((returning[section] || []).some(function (r) { return r.anim === anim; })) forceSettle(section);
    }, anim.dur + 200);
  }

  async function applyOutfit(outfit) { pendingOutfit = outfit;
    if (!visible || failed || !humanLoaded) return;
    var token = loadToken;
    for (var si = 0; si < L.SECTIONS.length; si++) {
      var section = L.SECTIONS[si];
      var want = outfit ? outfit[section] : null;
      var cur = worn[section];
      var curId = cur && cur.anim && cur.anim.dir === "out" ? null : (cur ? cur.product.id : null);
      if (!want) {
        if (cur && curId) {
          cur.anim = { dir: "out", t0: performance.now(), dur: reducedMotion ? 1 : RETURN_MS };
          armWatchdog(section, cur.anim);
          (returning[section] = returning[section] || []).push(cur);
          worn[section] = null;
        }
        continue;
      }
      if (cur && curId === want.product.id) {
        if (cur.color !== want.color) {
          cur.color = want.color;
          applyColorToEntry(cur.entry, want.product, want.color);
        }
        if (cur.anim && cur.anim.dir === "out") { cur.anim = { dir: "in", t0: performance.now(), dur: reducedMotion ? 1 : FLY_MS }; armWatchdog(section, cur.anim); }
        continue;
      }
      // Swap: outgoing flies back, incoming loads then flies on.
      if (cur && curId) { cur.anim = { dir: "out", t0: performance.now(), dur: reducedMotion ? 1 : RETURN_MS }; armWatchdog(section, cur.anim); }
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
      // Re-dressing a piece still flying home cancels its return, so
      // exactly one scene instance of it exists.
      if (returning[section]) {
        returning[section] = returning[section].filter(function (r) { return r.entry !== entry; });
      }
      if (prev && prev.entry !== entry) {
        if (!prev.anim || prev.anim.dir !== "out") {
          prev.anim = { dir: "out", t0: performance.now(), dur: reducedMotion ? 1 : RETURN_MS };
          armWatchdog(section, prev.anim);
        }
        prev.entry.parts.forEach(function (g) { g.modelKey = prev.entry.modelKey; });
        (returning[section] = returning[section] || []).push(prev);
        if (prev.outgoing) { returning[section].push(prev.outgoing); prev.outgoing = null; }
      }
      worn[section] = { product: want.product, color: want.color, entry: entry, anim: { dir: "in", t0: performance.now(), dur: reducedMotion ? 1 : FLY_MS } };
      armWatchdog(section, worn[section].anim);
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

  function frameNow() {
    if (!state.params || !camera) return { dist: 3.9, targetY: 0.95 };
    return L.frameCamera(state.params, camera.aspect, camera.fov);
  }

  function loop(now) {
    if (!visible || !renderer || !scene || !camera) return;
    rafId = requestAnimationFrame(loop);
    var movedNow = lerpMeasurements();
    if (movedNow || state.morphDirty) {
      state.params = L.computeBodyParams(state.current); applyMorph(); state.morphDirty = false;
    }
    // v17 idle life: subtle breathing (±0.4% chest, 4s cycle), paused
    // while measurements move, during pointer drag, or reduced motion.
    if (humanMesh) {
      var breathing = !reducedMotion && !movedNow && pointers.size === 0 && (now - lastMeasAt > 350);
      var b = breathing ? Math.sin(now / 4000 * Math.PI * 2) * 0.004 : 0;
      humanMesh.scale.set(1 + b, 1, 1 + b * 0.8);
    }
    if (contactShadow && state.params) {
      var sw = Math.max(0.55, state.params.anchors.hipHalfW * 2 + 0.42);
      contactShadow.scale.set(sw, sw * 0.62, 1);
    }
    // v18: hood folds down/up smoothly as caps come and go.
    if (worn.clothing && worn.clothing.entry) {
      var cf = L.GARMENT_FACTS[worn.clothing.entry.modelKey];
      var capOn = !!(worn.caps && !(worn.caps.anim && worn.caps.anim.dir === "out"));
      var hoodTarget = (cf && cf.hoodBaseT && capOn) ? 1 : 0;
      var ha = worn.clothing.hoodAmt || 0;
      worn.clothing.hoodAmt = ha + (hoodTarget - ha) * (reducedMotion ? 1 : 0.09);
      if (Math.abs(worn.clothing.hoodAmt - hoodTarget) < 0.002) worn.clothing.hoodAmt = hoodTarget;
    }
    applyGarments(now);
    if (pointers.size === 0) {
      orbit.theta += orbit.tVel * 16;
      orbit.phi = Math.min(1.52, Math.max(0.55, orbit.phi + orbit.pVel * 16));
      orbit.tVel *= 0.94; orbit.pVel *= 0.94;
      if (!reducedMotion && now - orbit.last > 4000) orbit.theta -= 0.0016;
    }
    var frame = frameNow();
    if (!orbit.userZoomed) {
      // Smoothly glide to the framed distance (no jump when body resizes).
      smoothDist = smoothDist ? smoothDist + (frame.dist - smoothDist) * 0.12 : frame.dist;
      orbit.dist = smoothDist;
    } else smoothDist = orbit.dist;
    var targetY = frame.targetY;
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
      renderer.toneMappingExposure = 1.08;
      if (loadingEl) loadingEl.hidden = true;
      canvas.style.opacity = "1";
      state.morphDirty = true;
      resize();
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(loop);
      setOutfit(pendingOutfit); schedulePrebind(); return;
    }
    if (loadingEl) loadingEl.hidden = false;
    canvas.style.opacity = "0";
    if (!S) { console.warn("[RoeiaTryOn] shared renderer unavailable."); showFail(); return; }
    var shared = await S.ensure(); if (token !== loadToken) return;
    if (!shared || !colorApi()) { console.warn("[RoeiaTryOn] renderer or color pipeline unavailable."); showFail(); return; }
    renderer = shared.renderer;
    renderer.toneMappingExposure = 1.08; // v17: natural skin under studio light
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
      setOutfit(pendingOutfit); schedulePrebind(); } catch (e) {
      if (token === loadToken) {
        console.warn("[RoeiaTryOn] load failed for " + product.id + "; product photo fallback stays.", e);
        showFail();
      }
    }
  }

  // Idle pre-binding: after the try-on opens, bind the remaining
  // jackets/caps one at a time in idle slots so swaps feel instant.
  // Binding is a one-time cost per garment per session.
  var prebindTimer = null;
  function schedulePrebind() {
    if (prebindTimer) return;
    if (/[?&]noprebind=1/.test(location.search)) return; // verification harnesses
    var queue = [];
    var seen = {};
    (window.ROEIA_PRODUCTS || []).forEach(function (pr) {
      if (!pr.model || (pr.cat !== "clothing" && pr.cat !== "caps")) return;
      var mk = pr.model.replace(/^models\//, "").replace(/\.gltf.*$/, "");
      if (seen[mk]) return; seen[mk] = 1;
      queue.push(pr);
    });
    function step() {
      prebindTimer = null;
      if (!visible || !humanLoaded) return;
      var next = null;
      for (var i = 0; i < queue.length; i++) {
        var mk = queue[i].model.replace(/^models\//, "").replace(/\.gltf.*$/, "");
        if (!garmentCache[mk] || !garmentCache[mk].bound) { next = queue[i]; break; }
      }
      if (!next) return;
      loadGarmentEntry(next).then(function () { prebindTimer = setTimeout(step, 350); }).catch(function () { prebindTimer = setTimeout(step, 350); });
    }
    prebindTimer = setTimeout(step, 600);
  }

  function setColor(colorId) {
    pendingColor = colorId;
    if (pendingProduct) setPieceColor(pendingProduct.cat, colorId);
  }

  function setMeasurements(m, snap) {
    if (!m) return;
    lastMeasAt = performance.now();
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
    if (renderer) renderer.toneMappingExposure = 1.05; // restore product viewer
    if (humanMesh) humanMesh.scale.set(1, 1, 1);
    wrap.hidden = true;
    moveCanvas(false);
    var S = sharedApi();
    if (S) S.setTryOnActive(false);
    // Shared renderer + GL context + human stay alive for the next open;
    // only garment GPU resources are released.
    disposeGarments();
  }

  window.addEventListener("resize", function () { if (visible) resize(); });
  // Test hook (ghost stress): visible garment parts vs the parts
  // that should be visible (worn + returning).
  function testCounts() {
    var vis = 0, wornN = 0, retN = 0, anims = 0;
    Object.keys(garmentCache).forEach(function (k) {
      garmentCache[k].parts.forEach(function (g) { if (g.group.visible) vis++; });
    });
    L.SECTIONS.forEach(function (section) {
      if (worn[section]) { wornN += worn[section].entry.parts.length; if (worn[section].anim) anims++; }
      (returning[section] || []).forEach(function (r) { retN += r.entry.parts.length; anims++; });
    });
    return { visibleParts: vis, wornParts: wornN, returningParts: retN, animsPending: anims, cacheEntries: Object.keys(garmentCache).length };
  }

  // v25 test hooks: exact orbit control + rendered-scene wrap
  // assertion. _wrapDiag measures the LIVE scene: garment->body
  // signed clearance (must be >= 6mm everywhere sampled) and
  // body-outside-garment protrusion (must be <= 0), per region
  // class, for clothing/caps; plus leg->shoe protrusion.
  function setOrbit(theta, phi) {
    orbit.theta = theta; if (phi != null) orbit.phi = phi;
    orbit.tVel = 0; orbit.pVel = 0; orbit.last = performance.now();
    return { theta: orbit.theta, phi: orbit.phi };
  }
  function worldPositionsOf(part) {
    part.mesh.updateWorldMatrix(true, false);
    var gp = part.mesh.geometry.attributes.position.array;
    var m = part.mesh.matrixWorld.elements;
    var out = new Float32Array(gp.length);
    for (var i = 0; i < gp.length; i += 3) {
      out[i] = m[0] * gp[i] + m[4] * gp[i + 1] + m[8] * gp[i + 2] + m[12];
      out[i + 1] = m[1] * gp[i] + m[5] * gp[i + 1] + m[9] * gp[i + 2] + m[13];
      out[i + 2] = m[2] * gp[i] + m[6] * gp[i + 1] + m[10] * gp[i + 2] + m[14];
    }
    return out;
  }
  function pct(arr, f) {
    if (!arr.length) return null;
    var s = arr.slice().sort(function (a, b) { return a - b; });
    return +s[Math.min(s.length - 1, Math.floor(f * s.length))].toFixed(4);
  }
  function wrapDiag() {
    var out = { garments: {}, bodyOutside: {}, shoes: null, params: state.params ? { h: state.params.heightCm, w: state.params.weightKg } : null };
    if (!humanMesh || !state.params) return out;
    var hp = humanMesh.geometry.attributes.position.array;
    var bodySurf = L.buildBodySurface(hp, humanIndex, vertRegions);
    function signedClearance(surf, x, y, z) {
      var hit = L.closestBodyPoint(surf, x, y, z, null, 0.30);
      if (!hit) return null;
      var tri = surf.tris[hit.tri];
      return (x - hit.point[0]) * tri.nx + (y - hit.point[1]) * tri.ny + (z - hit.point[2]) * tri.nz;
    }
    ["clothing", "caps"].forEach(function (section) {
      var w = worn[section];
      if (!w) return;
      var byClass = {};
      var gTrisPos = [], gTrisIdx = [], gRegions = [];
      var vertOffset = 0;
      w.entry.parts.forEach(function (g) {
        (g.bendParts || []).forEach(function (part) {
          var wp = worldPositionsOf(part);
          var idx = part.mesh.geometry.index ? part.mesh.geometry.index.array : null;
          for (var vi = 0; vi < wp.length; vi += 3) {
            var bd = part.binds ? part.binds[vi / 3] : null;
            var cls = bd ? (bd.hoodW > 0.3 ? "hood" : bd.region) : "unbound";
            gRegions.push(cls);
            if (vi % 6 === 0) {
              var sc = signedClearance(bodySurf, wp[vi], wp[vi + 1], wp[vi + 2]);
              if (sc != null) (byClass[cls] = byClass[cls] || []).push(sc);
            }
          }
          if (idx) {
            for (var ii = 0; ii < idx.length; ii++) gTrisIdx.push(idx[ii] + vertOffset);
            for (var wi = 0; wi < wp.length; wi++) gTrisPos.push(wp[wi]);
            vertOffset += wp.length / 3;
          }
        });
      });
      var stats = {};
      Object.keys(byClass).forEach(function (cls) {
        var arr = byClass[cls];
        stats[cls] = { n: arr.length, minMm: +(Math.min.apply(null, arr) * 1000).toFixed(1), p1Mm: +(pct(arr, 0.01) * 1000).toFixed(1), medMm: +(pct(arr, 0.5) * 1000).toFixed(1) };
      });
      out.garments[section] = { modelKey: w.entry.modelKey, clearance: stats };
      // body-outside: covered body verts vs garment surface.
      // Only NEAR verts count as poke-through (outside the garment
      // but within 60mm of its surface); far-outside verts are
      // legitimately exposed body (head, shins below a hem).
      if (gTrisIdx.length) {
        var gSurf = L.buildBodySurface(new Float32Array(gTrisPos), gTrisIdx, gRegions);
        var covered = section === "caps" ? ["head"] : ["torso", "armR", "armL", "legR", "legL"];
        var worst = -9, over = 0, total = 0, nearTotal = 0, pokeWorst = -9, pokeOver = 0, pokeTotal = 0;
        for (var bi = 0; bi < hp.length; bi += 6) {
          if (covered.indexOf(vertRegions[bi / 3]) < 0) continue;
          var sc2 = signedClearance(gSurf, hp[bi], hp[bi + 1], hp[bi + 2]);
          if (sc2 == null) continue;
          total++;
          if (sc2 >= -0.015 && sc2 <= 0.015) { pokeTotal++; if (sc2 > pokeWorst) pokeWorst = sc2; if (sc2 > 0.002) pokeOver++; }
          if (sc2 < -0.06 || sc2 > 0.06) continue;
          nearTotal++;
          if (sc2 > worst) worst = sc2;
          if (sc2 > 0.002) over++;
        }
        out.bodyOutside[section] = { maxNearProtrusionMm: +(worst * 1000).toFixed(1), nearOver2mm: over, nearSampled: nearTotal, maxPokeMm: +(pokeWorst * 1000).toFixed(1), pokeOver2mm: pokeOver, pokeSampled: pokeTotal, sampled: total };
      }
    });
    // shoes: leg verts below shaft top vs shoe surface
    if (worn.shoes) {
      var sPos = [], sIdx = [], sReg = [], sOff = 0;
      worn.shoes.entry.parts.forEach(function (g) {
        (g.bendParts || []).forEach(function (part) {
          var wp = worldPositionsOf(part);
          var idx = part.mesh.geometry.index ? part.mesh.geometry.index.array : null;
          for (var vi = 0; vi < wp.length; vi += 3) sReg.push("shoe");
          if (idx) {
            for (var ii = 0; ii < idx.length; ii++) sIdx.push(idx[ii] + sOff);
            for (var wi = 0; wi < wp.length; wi++) sPos.push(wp[wi]);
            sOff += wp.length / 3;
          }
        });
      });
      if (sIdx.length) {
        var sSurf = L.buildBodySurface(new Float32Array(sPos), sIdx, sReg);
        var fit = L.shoeFit(state.params, worn.shoes.entry.modelKey);
        var topY = fit.shaftTopYw + 0.03;
        var worstS = -9, overS = 0, totS = 0;
        for (var li = 0; li < hp.length; li += 6) {
          var reg = vertRegions[li / 3];
          if ((reg !== "legR" && reg !== "legL" && reg !== "footR" && reg !== "footL") || hp[li + 1] > topY) continue;
          var sc3 = signedClearance(sSurf, hp[li], hp[li + 1], hp[li + 2]);
          if (sc3 == null) continue;
          totS++;
          if (sc3 > worstS) worstS = sc3;
          if (sc3 > 0.002) overS++;
        }
        out.shoes = { modelKey: worn.shoes.entry.modelKey, shaftTopY: +fit.shaftTopYw.toFixed(3), maxProtrusionMm: +(worstS * 1000).toFixed(1), over2mm: overS, sampled: totS };
      }
    }
    return out;
  }
  // Diagnostic: worst-clearance garment verts vs the current body
  // surface, with bind details (repair-vs-render discrepancy hunt).
  function worstVerts(limit) {
    var out = [];
    if (!humanMesh || !state.params) return out;
    var hp = humanMesh.geometry.attributes.position.array;
    var bodySurf = L.buildBodySurface(hp, humanIndex, vertRegions);
    ["clothing", "caps"].forEach(function (section) {
      var w = worn[section]; if (!w) return;
      w.entry.parts.forEach(function (g) {
        (g.bendParts || []).forEach(function (part) {
          var wp = worldPositionsOf(part);
          for (var vi = 0; vi < wp.length; vi += 3) {
            var idx = vi / 3;
            var bd = part.binds ? part.binds[idx] : null;
            var hit = L.closestBodyPoint(bodySurf, wp[vi], wp[vi + 1], wp[vi + 2], null, 0.35);
            if (!hit) { out.push({ section: section, vert: idx, signedMm: null, bound: !!bd }); continue; }
            var tri = bodySurf.tris[hit.tri];
            var signed = (wp[vi] - hit.point[0]) * tri.nx + (wp[vi + 1] - hit.point[1]) * tri.ny + (wp[vi + 2] - hit.point[2]) * tri.nz;
            out.push({
              section: section, vert: idx, signedMm: +(signed * 1000).toFixed(1),
              bound: !!bd, bindRegion: bd ? bd.region : null, offNMm: bd ? +(bd.offN * 1000).toFixed(1) : null,
              hoodW: bd ? +bd.hoodW.toFixed(2) : null, closestRegion: tri.region,
              pos: [+wp[vi].toFixed(3), +wp[vi + 1].toFixed(3), +wp[vi + 2].toFixed(3)],
              base: [+part.base[vi].toFixed(3), +part.base[vi + 1].toFixed(3), +part.base[vi + 2].toFixed(3)]
            });
          }
        });
      });
    });
    out.sort(function (a, b) { return (a.signedMm == null ? -999 : a.signedMm) - (b.signedMm == null ? -999 : b.signedMm); });
    return out.slice(0, limit || 12);
  }

  function bindInfo() {
    var out = {};
    Object.keys(garmentCache).forEach(function (k) {
      var e = garmentCache[k];
      var info = { bound: !!e.bound, bindMs: e.bindMs || null, parts: [] };
      e.parts.forEach(function (g) {
        (g.bendParts || []).forEach(function (part) {
          if (!part.binds) { info.parts.push({ binds: 0 }); return; }
          var offs = [], unbound = 0;
          part.binds.forEach(function (bd) { if (bd) offs.push(bd.offN); else unbound++; });
          info.parts.push({
            binds: offs.length, unbound: unbound,
            minOffMm: offs.length ? +(Math.min.apply(null, offs) * 1000).toFixed(1) : null,
            medOffMm: offs.length ? +(pct(offs, 0.5) * 1000).toFixed(1) : null
          });
        });
      });
      out[k] = info;
    });
    return out;
  }

  // Compare repair-space vs render-space for one vert: recompute
  // boundPosition on current hp/params and measure vs a body
  // surface built from hp (local), plus rendered world pos.
  function bindCheck(vertIdx) {
    var out = {};
    ["clothing", "caps"].forEach(function (section) {
      var w = worn[section]; if (!w) return;
      w.entry.parts.forEach(function (g) {
      (g.bendParts || []).forEach(function (part) {
        if (!part.binds || !part.binds[vertIdx]) return;
        var bd = part.binds[vertIdx];
        var hp = humanMesh.geometry.attributes.position.array;
        var savedSkin = bd.skin; bd.skin = null;
        var bp = L.boundPosition(bd, refSurface, hp, state.params, 0);
        bd.skin = savedSkin;
        var surf = L.buildBodySurface(hp, humanIndex, vertRegions);
        var hit = L.closestBodyPoint(surf, bp[0], bp[1], bp[2], null, 0.35, bd.tri);
        var tri = hit ? surf.tris[hit.tri] : null;
        var signed = hit ? (bp[0] - hit.point[0]) * tri.nx + (bp[1] - hit.point[1]) * tri.ny + (bp[2] - hit.point[2]) * tri.nz : null;
        var wp = worldPositionsOf(part);
        out[section] = {
          vert: vertIdx, bindRegion: bd.region, offNMm: +(bd.offN * 1000).toFixed(1),
          offTMm: [+(bd.offT[0] * 1000).toFixed(1), +(bd.offT[1] * 1000).toFixed(1)],
          recomputed: [+bp[0].toFixed(3), +bp[1].toFixed(3), +bp[2].toFixed(3)],
          rendered: [+wp[vertIdx * 3].toFixed(3), +wp[vertIdx * 3 + 1].toFixed(3), +wp[vertIdx * 3 + 2].toFixed(3)],
          signedLocalMm: signed == null ? null : +(signed * 1000).toFixed(1),
          closestRegion: tri ? tri.region : null,
          params: { h: state.params.heightCm, w: state.params.weightKg, chest: +state.params.chestEst.toFixed(1), waist: +state.params.waistEst.toFixed(1) }
        };
      });
      });
    });
    return out;
  }

  window.RoeiaTryOn = {
    show: show, setColor: setColor, setPieceColor: setPieceColor,
    setOutfit: setOutfit, setMeasurements: setMeasurements, hide: hide,
    _testCounts: testCounts, _wrapDiag: wrapDiag, _bindInfo: bindInfo, _worstVerts: worstVerts,
    _bindCheck: bindCheck,
    _setOrbit: setOrbit
  };
  if (typeof window.__roeiaOnTryOnReady === "function") window.__roeiaOnTryOnReady();
})();
