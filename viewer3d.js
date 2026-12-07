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
  var pendingProduct = null, pendingColor = null, loadToken = 0;
  var lc = { rendererAlive: false, modelLoaded: false, visible: false, contextLost: false, wantVisible: false, productId: null };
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

  function hexToHSL(hex) {
    var n = parseInt(hex.slice(1), 16);
    var r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
    var max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
    var h = 0, s = 0;
    if (max !== min) {
      var d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
      else if (max === g) h = ((b - r) / d + 2) * 60;
      else h = ((r - g) / d + 4) * 60;
    }
    return { h: h, s: s, l: l, r: r, g: g, b: b };
  }

  /* Recolor shader: mode "hue" rotates the hue of saturated texels toward the
     target (neutrals like white soles/laces barely move); mode "recolor"
     rebuilds color from luminance x target (for near-black leathers). */
  function applyTintShader(mat) {
    mat.onBeforeCompile = function (shader) {
      shader.uniforms.uHueShift = { value: 0 };
      shader.uniforms.uSatMul = { value: 1 };
      shader.uniforms.uValMul = { value: 1 };
      shader.uniforms.uTarget = { value: new THREE.Color(1, 1, 1) };
      shader.uniforms.uMode = { value: 0 }; // 0 = native, 1 = hue, 2 = recolor
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform float uHueShift; uniform float uSatMul; uniform float uValMul; uniform vec3 uTarget; uniform float uMode;\nvec3 rgb2hsv(vec3 c){vec4 K=vec4(0.,-1./3.,2./3.,-1.);vec4 p=mix(vec4(c.bg,K.wz),vec4(c.gb,K.xy),step(c.b,c.g));vec4 q=mix(vec4(p.xyw,c.r),vec4(c.r,p.yzx),step(p.x,c.r));float d=q.x-min(q.w,q.y);float e=1e-10;return vec3(abs(q.z+(q.w-q.y)/(6.*d+e)),d/(q.x+e),q.x);}\nvec3 hsv2rgb(vec3 c){vec4 K=vec4(1.,2./3.,1./3.,3.);vec3 p=abs(fract(c.xxx+K.xyz)*6.-K.www);return c.z*mix(K.xxx,clamp(p-K.xxx,0.,1.),c.y);}")
        .replace("#include <map_fragment>", "#include <map_fragment>\nif(uMode>0.5&&uMode<1.5){vec3 hsv=rgb2hsv(diffuseColor.rgb);hsv.x=fract(hsv.x+uHueShift);hsv.y=clamp(hsv.y*uSatMul,0.,1.);hsv.z=clamp(hsv.z*uValMul,0.,1.);diffuseColor.rgb=hsv2rgb(hsv);}else if(uMode>1.5){float lum=dot(diffuseColor.rgb,vec3(.299,.587,.114));float lifted=.32+pow(lum,.5)*1.08;diffuseColor.rgb=mix(diffuseColor.rgb,uTarget*lifted,.9);}");
      mat.userData.shader = shader;
    };
    mat.customProgramCacheKey = function () { return "roeia-recolor"; };
  }

  function applyColor(colorId) {
    if (!modelRoot || !pendingProduct) return;
    var p = pendingProduct;
    var colors = window.ROEIA_COLORS || {};
    var hex = colors[colorId] ? colors[colorId][0] : "#999999";
    var target = hexToHSL(hex);
    var native = colorId === (p.modelNative || p.colors[0]);
    materials.forEach(function (mat) {
      var sh = mat.userData.shader;
      if (!sh) return;
      if (native) { sh.uniforms.uMode.value = 0; return; }
      if (p.tintMode === "hue") {
        var dh = ((target.h - (p.modelHue || 0)) % 360 + 360) % 360;
        if (dh > 180) dh -= 360;
        sh.uniforms.uMode.value = 1;
        sh.uniforms.uHueShift.value = dh / 360;
        sh.uniforms.uSatMul.value = target.s < 0.12 ? 0.18 : Math.max(0.55, Math.min(1.25, target.s / 0.75));
        sh.uniforms.uValMul.value = target.l > 0.8 ? 1.45 : (target.l < 0.12 ? 0.4 : 1.0);
      } else {
        sh.uniforms.uMode.value = 2;
        sh.uniforms.uTarget.value.setRGB(target.r, target.g, target.b);
      }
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

  function createRenderer() {
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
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
        case "setColor": applyColor(pendingColor); break;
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
  // app.js may have queued a show() before this module finished loading.
  if (typeof window.__roeiaOnViewerReady === "function") window.__roeiaOnViewerReady();
})();
