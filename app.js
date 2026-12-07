// ATLAS — interactive 3D-room store showcase (front-end simulation, no backend).
(function () {
  "use strict";

  /* ---------------- i18n ---------------- */
  var T = {
    ar: {
      loading: "بنجهز المتجر…", storeWord: "متجر",
      trustShip: "شحن سريع", trustPay: "دفع آمن", trustReturn: "إرجاع خلال ١٤ يوم",
      heroEyebrow: "شتاء ٢٠٢٦ · المتجر", heroTitle: "ادخل. اتفرج. جرّب.",
      heroText: "اسحب عشان تلف في الغرفة، أو اختار جدار. كل قطعة تقدر تفتحها، تختار مقاسها، وتضيفها للسلة.",
      heroCta: "ابدأ بالملابس", dragHint: "اسحب للتدوير",
      navStore: "المتجر", navClothing: "ملابس", navCaps: "كابات", navBags: "شنط", navShoes: "أحذية",
      filterColor: "اللون", filterSize: "المقاس", filterSort: "ترتيب",
      sortFeatured: "الأبرز", sortPriceAsc: "السعر: من الأقل", sortPriceDesc: "السعر: من الأعلى", sortRating: "الأعلى تقييمًا",
      filterReset: "إعادة تعيين", filterEmpty: "ما فيش قطع مطابقة للفلاتر دي. جرّب توسع الاختيار.",
      colorLabel: "اللون", sizeLabel: "المقاس", sizeGuide: "دليل المقاسات",
      sizeGuideTitle: "دليل المقاسات", sgSize: "المقاس", sgChest: "الصدر (سم)", sgWaist: "الخصر (سم)", sgShoe: "الحذاء (EU)",
      sizeGuideNote: "لو محتار بين مقاسين، اختار الأكبر لراحة الشتاء.",
      addToCart: "أضف إلى السلة", addedToast: "تمت الإضافة إلى السلة",
      pickSize: "اختار المقاس الأول", soldOutBtn: "نفدت الكمية",
      stockOk: "متوفر", stockLow: "كمية قليلة — اطلب قريب", stockOut: "نفدت الكمية",
      reviewsWord: "تقييم", currency: "ر.س", oneSize: "مقاس واحد",
      cartTitle: "سلة التسوق", tabCart: "السلة", tabWishlist: "المفضلة",
      cartEmpty: "سلتك فاضية لسه. لف في الغرفة واختار قطعة تعجبك.", backToRoom: "ارجع للغرفة",
      wishlistEmpty: "ما فيش قطع في المفضلة بعد. دوس القلب على أي قطعة تعجبك.",
      subtotal: "المجموع الفرعي", shipping: "الشحن", total: "الإجمالي", free: "مجاني",
      checkout: "إتمام الطلب", moveToCart: "انقل للسلة", remove: "حذف",
      shipFreeMsg: "شحنك مجاني", shipLeftMsg: "باقي {x} على الشحن المجاني",
      checkoutTitle: "إتمام الطلب", fName: "الاسم الكامل", fPhone: "رقم الجوال",
      fCity: "المدينة", cityPick: "اختر المدينة", fAddress: "العنوان", fPayment: "طريقة الدفع",
      payMada: "مدى", payCard: "بطاقة ائتمانية", payCod: "عند الاستلام",
      confirmOrder: "تأكيد الطلب", processing: "بنأكد طلبك…",
      successTitle: "تم استلام طلبك", orderNumber: "رقم الطلب",
      successNote: "هنبعتلك تأكيد وتتبع للشحنة على جوالك.", continueShopping: "متابعة التسوق",
      errName: "اكتب الاسم الكامل", errPhone: "رقم جوال سعودي صحيح يبدأ بـ 05",
      errCity: "اختر المدينة", errAddress: "اكتب عنوان واضح (٨ أحرف على الأقل)",
      searchPlaceholder: "دوّر على جاكيت، كاب، حذاء…", searchAll: "الكل",
      searchEmpty: "ما لقينا نتائج لـ «{q}». جرّب كلمة تانية.",
      newsletterLabel: "اشترك ليصلك جديد الشتاء", newsletterBtn: "اشترك",
      newsletterOk: "تمام، اشتراكك وصل. أهلًا بيك في أطلس.",
      newsletterErr: "اكتب بريد إلكتروني صحيح.",
      footerNote: "أطلس — متجر استعراضي من أعمال شركة رؤية",
      pieces: "قطعة", wallSign: "ATLAS", searchLabel: "بحث", cartLabel: "السلة", wishlistLabel: "المفضلة"
    },
    en: {
      loading: "Preparing the store…", storeWord: "STORE",
      trustShip: "Fast shipping", trustPay: "Secure payment", trustReturn: "14-day returns",
      heroEyebrow: "WINTER 2026 · STORE", heroTitle: "Walk in. Look around. Try it on.",
      heroText: "Drag to turn around the room, or pick a wall. Everything can be opened, sized, and added to your cart.",
      heroCta: "Start with clothing", dragHint: "Drag to turn",
      navStore: "Store", navClothing: "Clothing", navCaps: "Caps", navBags: "Bags", navShoes: "Shoes",
      filterColor: "Color", filterSize: "Size", filterSort: "Sort",
      sortFeatured: "Featured", sortPriceAsc: "Price: low to high", sortPriceDesc: "Price: high to low", sortRating: "Top rated",
      filterReset: "Reset", filterEmpty: "No pieces match these filters. Try widening your choices.",
      colorLabel: "Color", sizeLabel: "Size", sizeGuide: "Size guide",
      sizeGuideTitle: "Size Guide", sgSize: "Size", sgChest: "Chest (cm)", sgWaist: "Waist (cm)", sgShoe: "Shoe (EU)",
      sizeGuideNote: "Between sizes? Size up for winter comfort.",
      addToCart: "Add to Cart", addedToast: "Added to cart",
      pickSize: "Please pick a size first", soldOutBtn: "Sold Out",
      stockOk: "In stock", stockLow: "Low stock — order soon", stockOut: "Sold out",
      reviewsWord: "reviews", currency: "SAR", oneSize: "One size",
      cartTitle: "Your Cart", tabCart: "Cart", tabWishlist: "Wishlist",
      cartEmpty: "Your cart is empty. Turn around the room and pick a piece you like.", backToRoom: "Back to the room",
      wishlistEmpty: "Nothing in your wishlist yet. Tap the heart on any piece you like.",
      subtotal: "Subtotal", shipping: "Shipping", total: "Total", free: "Free",
      checkout: "Checkout", moveToCart: "Move to cart", remove: "Remove",
      shipFreeMsg: "Your shipping is free", shipLeftMsg: "{x} away from free shipping",
      checkoutTitle: "Checkout", fName: "Full name", fPhone: "Mobile number",
      fCity: "City", cityPick: "Choose a city", fAddress: "Address", fPayment: "Payment method",
      payMada: "mada", payCard: "Credit card", payCod: "Cash on delivery",
      confirmOrder: "Confirm Order", processing: "Confirming your order…",
      successTitle: "Order received", orderNumber: "Order number",
      successNote: "We will send confirmation and tracking to your mobile.", continueShopping: "Continue Shopping",
      errName: "Enter your full name", errPhone: "Enter a valid Saudi mobile starting with 05",
      errCity: "Choose a city", errAddress: "Enter a clear address (at least 8 characters)",
      searchPlaceholder: "Search jackets, caps, shoes…", searchAll: "All",
      searchEmpty: "No results for “{q}”. Try another word.",
      newsletterLabel: "Get the winter drop first", newsletterBtn: "Subscribe",
      newsletterOk: "Done — welcome to ATLAS.",
      newsletterErr: "Enter a valid email address.",
      footerNote: "ATLAS — a showcase store by Roeia",
      pieces: "pieces", wallSign: "ATLAS", searchLabel: "Search", cartLabel: "Cart", wishlistLabel: "Wishlist"
    }
  };

  var state = {
    lang: localStorage.getItem("atlas_lang") || "ar",
    view: "overview",
    rotation: 28,
    targetWall: null,
    cart: [],
    wishlist: [],
    filters: { color: null, size: null, sort: "featured" },
    detail: { list: [], index: 0, color: null, size: null, qty: 1 },
    cfPos: 0,
    searchCat: "all"
  };
  try { state.cart = JSON.parse(localStorage.getItem("atlas_cart") || "[]"); } catch (e) { state.cart = []; }
  try { state.wishlist = JSON.parse(localStorage.getItem("atlas_wishlist") || "[]"); } catch (e) { state.wishlist = []; }

  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var PRODUCTS = window.ATLAS_PRODUCTS;
  var COLORS = window.ATLAS_COLORS;
  var CATS = window.ATLAS_CATEGORIES;
  var FREE_SHIP = 300, SHIP_FEE = 29;
  var WALL_ANGLES = { clothing: 0, caps: -90, bags: 180, shoes: 90 };
  var OVERVIEW_ANGLE = 28;

  function t(key) { return (T[state.lang] && T[state.lang][key]) || T.ar[key] || key; }
  function $(id) { return document.getElementById(id); }
  function byId(id) { return PRODUCTS.find(function (p) { return p.id === id; }); }
  function catProducts(cat) { return PRODUCTS.filter(function (p) { return p.cat === cat; }); }
  function pName(p) { return state.lang === "ar" ? p.nameAr : p.nameEn; }
  function pDesc(p) { return state.lang === "ar" ? p.descAr : p.descEn; }
  function colorName(c) { var v = COLORS[c]; return v ? (state.lang === "ar" ? v[1] : v[2]) : c; }
  function colorHex(c) { return COLORS[c] ? COLORS[c][0] : "#999"; }
  function sizeLabel(s) { return s === "مقاس واحد" ? t("oneSize") : s; }
  function fmtNum(n) {
    var s = String(n);
    if (state.lang === "ar") {
      var d = "٠١٢٣٤٥٦٧٨٩";
      s = s.replace(/[0-9]/g, function (c) { return d[+c]; });
    }
    return s;
  }
  function fmtPrice(n) { return fmtNum(n) + " " + t("currency"); }
  function save() {
    try {
      localStorage.setItem("atlas_cart", JSON.stringify(state.cart));
      localStorage.setItem("atlas_wishlist", JSON.stringify(state.wishlist));
      localStorage.setItem("atlas_lang", state.lang);
    } catch (e) { /* storage unavailable (private mode) — session still works */ }
  }

  /* ---------------- SVG product art ---------------- */
  function shade(hex, amt) {
    var n = parseInt(hex.slice(1), 16);
    var r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    if (amt >= 0) { r += (255 - r) * amt; g += (255 - g) * amt; b += (255 - b) * amt; }
    else { r *= (1 + amt); g *= (1 + amt); b *= (1 + amt); }
    return "rgb(" + Math.round(r) + "," + Math.round(g) + "," + Math.round(b) + ")";
  }
  function art(kind, colorId) {
    var c = colorHex(colorId), d = shade(c, -0.22), l = shade(c, 0.18), ink = "#23262B";
    var s = "";
    if (kind === "jacket") {
      s = '<path d="M70 38 L46 52 L30 118 L50 124 L56 92 L56 168 L144 168 L144 92 L150 124 L170 118 L154 52 L130 38 Q100 54 70 38 Z" fill="' + c + '"/>' +
        '<path d="M70 38 Q100 54 130 38 L124 60 Q100 70 76 60 Z" fill="' + d + '"/>' +
        '<path d="M56 92 L144 92 M56 118 L144 118 M56 144 L144 144" stroke="' + d + '" stroke-width="3" fill="none" opacity=".55"/>' +
        '<rect x="97" y="60" width="6" height="108" fill="' + d + '"/>' +
        '<path d="M62 140 h22 v16 h-22 z M116 140 h22 v16 h-22 z" fill="' + d + '" opacity=".7"/>' +
        '<path d="M84 30 q16 -14 32 0 l-4 12 q-12 -8 -24 0 z" fill="' + l + '"/>';
    } else if (kind === "cap") {
      s = '<path d="M38 118 Q42 62 100 58 Q158 62 162 118 Z" fill="' + c + '"/>' +
        '<path d="M100 58 L100 118 M66 66 Q60 92 62 118 M134 66 Q140 92 138 118" stroke="' + d + '" stroke-width="3" fill="none" opacity=".6"/>' +
        '<ellipse cx="100" cy="56" rx="9" ry="5" fill="' + d + '"/>' +
        '<path d="M22 118 Q100 100 178 118 Q182 132 164 134 Q100 122 36 134 Q18 132 22 118 Z" fill="' + d + '"/>' +
        '<circle cx="100" cy="92" r="9" fill="' + l + '"/>';
    } else if (kind === "beanie") {
      s = '<circle cx="100" cy="38" r="14" fill="' + l + '"/>' +
        '<path d="M42 118 Q46 58 100 54 Q154 58 158 118 Z" fill="' + c + '"/>' +
        '<path d="M62 66 Q58 92 60 118 M84 60 Q82 90 83 118 M116 60 Q118 90 117 118 M138 66 Q142 92 140 118" stroke="' + d + '" stroke-width="3" fill="none" opacity=".55"/>' +
        '<rect x="38" y="114" width="124" height="26" rx="8" fill="' + d + '"/>' +
        '<path d="M52 118 v18 M72 118 v18 M92 118 v18 M112 118 v18 M132 118 v18 M148 118 v18" stroke="' + c + '" stroke-width="3" opacity=".7"/>';
    } else if (kind === "boot") {
      s = '<path d="M58 30 L58 118 Q58 130 44 136 Q30 142 30 152 L30 160 L172 160 Q172 146 158 140 L120 128 Q106 122 104 104 L102 30 Z" fill="' + c + '"/>' +
        '<rect x="30" y="158" width="142" height="14" rx="5" fill="' + ink + '"/>' +
        '<path d="M58 52 L102 52 M58 72 L102 72 M58 92 L103 92" stroke="' + l + '" stroke-width="4" stroke-linecap="round"/>' +
        '<path d="M104 104 Q130 118 158 132" stroke="' + d + '" stroke-width="4" fill="none"/>' +
        '<rect x="52" y="24" width="56" height="12" rx="6" fill="' + d + '"/>';
    } else if (kind === "sneaker") {
      s = '<path d="M26 138 Q26 122 48 116 L84 104 Q96 84 112 78 L140 92 Q166 104 176 122 L176 138 Z" fill="' + c + '"/>' +
        '<path d="M22 138 L180 138 Q184 152 172 154 L30 154 Q20 152 22 138 Z" fill="#FFFFFF"/>' +
        '<path d="M22 146 L180 146" stroke="' + d + '" stroke-width="3"/>' +
        '<path d="M92 96 L118 104 M100 86 L126 94 M108 78 L132 86" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round"/>' +
        '<path d="M48 116 Q70 126 96 126" stroke="' + d + '" stroke-width="3" fill="none" opacity=".6"/>';
    } else if (kind === "backpack") {
      s = '<path d="M78 34 q22 -16 44 0" stroke="' + d + '" stroke-width="7" fill="none" stroke-linecap="round"/>' +
        '<rect x="52" y="44" width="96" height="124" rx="26" fill="' + c + '"/>' +
        '<path d="M52 84 Q100 100 148 84 L148 70 Q148 44 122 44 L78 44 Q52 44 52 70 Z" fill="' + d + '"/>' +
        '<rect x="72" y="112" width="56" height="40" rx="10" fill="' + l + '"/>' +
        '<path d="M72 124 h56" stroke="' + d + '" stroke-width="3"/>' +
        '<path d="M52 96 q-10 30 0 58 M148 96 q10 30 0 58" stroke="' + d + '" stroke-width="5" fill="none"/>';
    } else if (kind === "duffel") {
      s = '<path d="M74 62 q26 -26 52 0" stroke="' + d + '" stroke-width="7" fill="none" stroke-linecap="round"/>' +
        '<rect x="26" y="78" width="148" height="74" rx="34" fill="' + c + '"/>' +
        '<path d="M26 108 h148" stroke="' + d + '" stroke-width="4" opacity=".6"/>' +
        '<rect x="64" y="78" width="12" height="74" fill="' + d + '"/><rect x="124" y="78" width="12" height="74" fill="' + d + '"/>' +
        '<rect x="88" y="98" width="24" height="16" rx="4" fill="' + l + '"/>';
    } else if (kind === "tote") {
      s = '<path d="M72 66 q0 -34 28 -34 q28 0 28 34" stroke="' + d + '" stroke-width="7" fill="none"/>' +
        '<path d="M48 70 L152 70 L142 166 Q141 174 132 174 L68 174 Q59 174 58 166 Z" fill="' + c + '"/>' +
        '<path d="M48 70 L152 70 L150 92 L50 92 Z" fill="' + d + '" opacity=".55"/>' +
        '<rect x="82" y="112" width="36" height="28" rx="5" fill="' + l + '"/>' +
        '<path d="M82 122 h36" stroke="' + d + '" stroke-width="3"/>';
    }
    return '<svg viewBox="0 0 200 200" role="img" aria-hidden="true">' + s + "</svg>";
  }
  function logoSVG() {
    return '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M8 44 L32 18 L56 44" fill="none" stroke="#141414" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><path d="M18 52 L32 36 L46 52" fill="none" stroke="#C75B2B" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }
  function heartSVG() {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5C6 16.5 3 13.3 3 9.6 3 7 5 5 7.5 5c1.7 0 3.4 1 4.5 2.6C13.1 6 14.8 5 16.5 5 19 5 21 7 21 9.6c0 3.7-3 6.9-9 10.9z" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>';
  }

  /* ---------------- Room engine ---------------- */
  var room = $("room"), scene = $("scene"), hero = $("hero"), wallLabels = $("wallLabels");
  var filterBar = $("filterBar"), filterEmpty = $("filterEmpty");
  var vel = 0, dragging = false, lastX = 0, lastT = 0, animId = null, flyAnim = null;

  function normAngle(a) { a = ((a % 360) + 360) % 360; return a > 180 ? a - 360 : a; }
  function applyRotation() {
    room.style.transform = "translateZ(calc(var(--wall-w) / -2)) rotateY(" + state.rotation + "deg)";
  }
  function nearestWall(angle) {
    var best = "clothing", bestD = 1e9;
    Object.keys(WALL_ANGLES).forEach(function (w) {
      var d = Math.abs(normAngle(angle - WALL_ANGLES[w]));
      if (d < bestD) { bestD = d; best = w; }
    });
    return best;
  }
  function easeOutCubic(x) { return 1 - Math.pow(1 - x, 3); }

  function flyTo(angle, view, done) {
    if (flyAnim) cancelAnimationFrame(flyAnim);
    state.view = view;
    updateChrome();
    if (reducedMotion) {
      state.rotation = normAngle(angle); applyRotation(); settleView();
      if (done) done();
      return;
    }
    var from = state.rotation;
    var delta = normAngle(angle - from);
    var dur = 950, start = performance.now(), faded = false;
    $("sceneShimmer").classList.remove("on"); void $("sceneShimmer").offsetWidth;
    $("sceneShimmer").classList.add("on");
    function step(now) {
      var p = Math.min(1, (now - start) / dur);
      state.rotation = normAngle(from + delta * easeOutCubic(p));
      applyRotation();
      if (p > 0.42 && !faded) { faded = true; $("sceneFade").classList.add("on"); }
      if (p > 0.62 && faded) { faded = false; $("sceneFade").classList.remove("on"); }
      if (p < 1) { flyAnim = requestAnimationFrame(step); }
      else { $("sceneFade").classList.remove("on"); settleView(); if (done) done(); }
    }
    flyAnim = requestAnimationFrame(step);
  }
  function goToWall(wall) { flyTo(WALL_ANGLES[wall], wall); }
  function goOverview() { flyTo(OVERVIEW_ANGLE, "overview"); }

  function settleView() {
    if (state.view === "overview") {
      hero.classList.remove("hidden-hero");
      wallLabels.classList.remove("labels-hidden");
      filterBar.hidden = true; filterEmpty.hidden = true;
    } else {
      hero.classList.add("hidden-hero");
      wallLabels.classList.add("labels-hidden");
      renderFilters();
    }
    updateNav();
  }
  function updateChrome() { /* immediate chrome sync during flight */ updateNav(); }

  function updateNav() {
    var active = state.view;
    document.querySelectorAll(".pill").forEach(function (p) {
      p.classList.toggle("active", p.dataset.nav === active);
    });
    var btn = document.querySelector('.pill[data-nav="' + active + '"]');
    var slider = $("pillSlider"), nav = $("pillNav");
    if (btn && slider && nav) {
      var nr = nav.getBoundingClientRect(), br = btn.getBoundingClientRect();
      slider.style.left = (br.left - nr.left) + "px";
      slider.style.width = br.width + "px";
    }
  }

  /* Drag to turn */
  scene.addEventListener("pointerdown", function (e) {
    if (e.target.closest(".cf-item,.tile,.wall-label,.pill-nav,.filter-bar,button")) return;
    dragging = true; vel = 0; lastX = e.clientX; lastT = performance.now();
    scene.classList.add("dragging"); scene.setPointerCapture(e.pointerId);
    if (flyAnim) cancelAnimationFrame(flyAnim);
    if (animId) cancelAnimationFrame(animId);
  });
  scene.addEventListener("pointermove", function (e) {
    if (!dragging) return;
    var now = performance.now(), dx = e.clientX - lastX;
    var dt = Math.max(1, now - lastT);
    var dirSign = state.lang === "ar" ? 1 : 1;
    state.rotation = normAngle(state.rotation + dx * 0.22 * dirSign);
    vel = (dx * 0.22) / dt * 16;
    lastX = e.clientX; lastT = now;
    applyRotation();
    syncViewFromRotation();
  });
  function endDrag() {
    if (!dragging) return;
    dragging = false; scene.classList.remove("dragging");
    if (reducedMotion) { snapRoom(); return; }
    function inertia() {
      if (Math.abs(vel) < 0.12) { snapRoom(); return; }
      state.rotation = normAngle(state.rotation + vel);
      vel *= 0.93; applyRotation(); syncViewFromRotation();
      animId = requestAnimationFrame(inertia);
    }
    animId = requestAnimationFrame(inertia);
  }
  scene.addEventListener("pointerup", endDrag);
  scene.addEventListener("pointercancel", endDrag);

  function snapRoom() {
    var wall = nearestWall(state.rotation);
    var dWall = Math.abs(normAngle(state.rotation - WALL_ANGLES[wall]));
    var dOver = Math.abs(normAngle(state.rotation - OVERVIEW_ANGLE));
    if (dOver < 16 && dOver <= dWall) { goOverview(); }
    else if (dWall < 42) { goToWall(wall); }
    else { state.view = wall; settleView(); }
  }
  function syncViewFromRotation() {
    var dOver = Math.abs(normAngle(state.rotation - OVERVIEW_ANGLE));
    if (dOver > 22 && state.view === "overview") {
      state.view = nearestWall(state.rotation);
      hero.classList.add("hidden-hero");
      wallLabels.classList.add("labels-hidden");
      renderFilters(); updateNav();
    } else if (dOver <= 22 && state.view !== "overview" && !dragging) {
      /* settled by snapRoom */
    }
    updateNavSoft();
  }
  function updateNavSoft() {
    var w = state.view === "overview" ? "overview" : nearestWall(state.rotation);
    document.querySelectorAll(".pill").forEach(function (p) {
      p.classList.toggle("active", p.dataset.nav === w);
    });
    var btn = document.querySelector('.pill[data-nav="' + w + '"]');
    var slider = $("pillSlider"), nav = $("pillNav");
    if (btn && slider && nav) {
      var nr = nav.getBoundingClientRect(), br = btn.getBoundingClientRect();
      slider.style.left = (br.left - nr.left) + "px";
      slider.style.width = br.width + "px";
    }
  }

  var wheelLock = false;
  scene.addEventListener("wheel", function (e) {
    e.preventDefault();
    if (wheelLock) return;
    var d = e.deltaY + e.deltaX;
    if (Math.abs(d) < 8) return;
    wheelLock = true; setTimeout(function () { wheelLock = false; }, 420);
    var order = ["clothing", "caps", "bags", "shoes"];
    var cur = state.view === "overview" ? "clothing" : state.view;
    var i = order.indexOf(cur);
    i = (i + (d > 0 ? 1 : -1) + order.length) % order.length;
    goToWall(order[i]);
  }, { passive: false });

  document.querySelectorAll(".pill").forEach(function (p) {
    p.addEventListener("click", function () {
      if (p.dataset.nav === "overview") goOverview(); else goToWall(p.dataset.nav);
    });
  });
  $("heroCta").addEventListener("click", function () { goToWall("clothing"); });
  $("brandHome").addEventListener("click", goOverview);
  $("brandHome").addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); goOverview(); } });

  /* ---------------- Walls rendering ---------------- */
  function filteredProducts(cat) {
    var list = catProducts(cat).slice();
    var f = state.filters;
    if (f.color) list = list.filter(function (p) { return p.colors.indexOf(f.color) >= 0; });
    if (f.size) list = list.filter(function (p) { return p.sizes.indexOf(f.size) >= 0 && p.soldOut.indexOf(f.size) < 0; });
    if (f.sort === "priceAsc") list.sort(function (a, b) { return a.price - b.price; });
    else if (f.sort === "priceDesc") list.sort(function (a, b) { return b.price - a.price; });
    else if (f.sort === "rating") list.sort(function (a, b) { return b.rating - a.rating; });
    return list;
  }
  function heartBtnHTML(p) {
    var active = state.wishlist.indexOf(p.id) >= 0;
    return '<button class="heart-mini' + (active ? " active" : "") + '" type="button" data-heart="' + p.id + '" aria-label="' + t("wishlistLabel") + '">' + heartSVG() + "</button>";
  }
  function tileHTML(p) {
    var dot = p.stock === "ok" ? "" : (p.stock === "low" ? " low" : " out");
    return '<div class="tile' + (p.stock === "out" ? " soldout" : "") + '" tabindex="0" role="button" data-open="' + p.id + '" aria-label="' + pName(p) + '">' +
      '<span class="stock-dot' + dot + '"></span>' + heartBtnHTML(p) +
      art(p.kind, p.colors[0]) +
      '<span class="tile-name">' + pName(p) + " · " + fmtPrice(p.price) + "</span></div>";
  }
  function renderGridWall(cat) {
    var wall = document.querySelector('.wall[data-wall="' + cat + '"]');
    var list = filteredProducts(cat);
    var boardClass = cat === "caps" ? "pegboard" : (cat === "shoes" ? "metal-grid" : "cubbies");
    var gridClass = cat === "caps" ? "grid-caps" : (cat === "shoes" ? "grid-shoes" : "grid-bags");
    var catName = CATS.find(function (c) { return c.id === cat; });
    wall.innerHTML = '<div class="wall-sign">' + t("wallSign") + '</div>' +
      '<div class="wall-title">' + (state.lang === "ar" ? catName.ar : catName.en) + "</div>" +
      '<div class="grid-wall ' + gridClass + " " + boardClass + '">' +
      list.slice(0, 12).map(tileHTML).join("") + "</div>";
    bindWallEvents(wall);
  }

  /* Clothing coverflow */
  var cfList = [];
  function renderClothing() {
    var wall = document.querySelector('.wall[data-wall="clothing"]');
    cfList = filteredProducts("clothing");
    state.cfPos = Math.min(state.cfPos, Math.max(0, cfList.length - 1));
    var items = cfList.map(function (p, i) {
      return '<div class="cf-item" data-cf="' + i + '" data-open="' + p.id + '">' +
        '<svg class="hanger" viewBox="0 0 44 16" aria-hidden="true"><path d="M22 2 a3 3 0 1 1 3 3 L40 14 L4 14 Z" fill="none" stroke="#3A3A40" stroke-width="2"/></svg>' +
        art(p.kind, p.colors[0]) + "</div>";
    }).join("");
    wall.innerHTML = '<div class="wall-sign">' + t("wallSign") + '</div>' +
      '<div class="wall-title">' + (state.lang === "ar" ? "ملابس" : "Clothing") + "</div>" +
      '<div class="coverflow-wrap"><div class="rail"></div>' +
      '<div class="coverflow" id="coverflow">' + items + "</div>" +
      '<div class="cf-caption"><div class="cf-name" id="cfName"></div><div class="cf-price" id="cfPrice"></div></div>' +
      '<div class="cf-arrows"><button class="cf-arrow" id="cfPrev" type="button" aria-label="prev">‹</button>' +
      '<button class="cf-arrow" id="cfNext" type="button" aria-label="next">›</button></div></div>';
    layoutCoverflow(false);
    bindCoverflow();
  }
  function layoutCoverflow(animate) {
    var items = document.querySelectorAll(".cf-item");
    items.forEach(function (el, i) {
      var d = i - state.cfPos;
      var ad = Math.abs(d);
      var tx = d * 148, ry = Math.max(-52, Math.min(52, -d * 36)), tz = -ad * 110;
      var sc = 1 - Math.min(0.34, ad * 0.09);
      el.classList.toggle("no-trans", !animate);
      el.style.transform = "translate(-50%,-54%) translateX(" + tx + "px) translateZ(" + tz + "px) rotateY(" + ry + "deg) scale(" + sc + ")";
      el.style.opacity = ad > 3.4 ? "0" : String(1 - Math.min(0.55, ad * 0.16));
      el.style.zIndex = String(20 - Math.round(ad * 2));
      el.style.pointerEvents = ad > 3.4 ? "none" : "auto";
      el.classList.toggle("center", Math.round(state.cfPos) === i);
    });
    var cur = cfList[Math.round(state.cfPos)];
    if (cur) {
      $("cfName").textContent = pName(cur);
      $("cfPrice").textContent = fmtPrice(cur.price);
    }
  }
  function bindCoverflow() {
    var cf = $("coverflow");
    if (!cf) return;
    var startX = 0, startPos = 0, cfDrag = false, moved = false;
    cf.addEventListener("pointerdown", function (e) {
      e.stopPropagation();
      cfDrag = true; moved = false; startX = e.clientX; startPos = state.cfPos;
      cf.classList.add("dragging"); cf.setPointerCapture(e.pointerId);
    });
    cf.addEventListener("pointermove", function (e) {
      if (!cfDrag) return;
      var dx = e.clientX - startX;
      if (Math.abs(dx) > 5) moved = true;
      var dirSign = state.lang === "ar" ? 1 : -1;
      state.cfPos = Math.max(-0.4, Math.min(cfList.length - 0.6, startPos + (dx / 148) * dirSign));
      layoutCoverflow(false);
    });
    function cfEnd(e) {
      if (!cfDrag) return;
      cfDrag = false; cf.classList.remove("dragging");
      if (!moved) {
        var item = e.target.closest(".cf-item");
        if (item) {
          var i = +item.dataset.cf;
          if (i === Math.round(state.cfPos)) { openDetail(item.dataset.open, cfList); return; }
          state.cfPos = i;
        }
      }
      state.cfPos = Math.round(Math.max(0, Math.min(cfList.length - 1, state.cfPos)));
      layoutCoverflow(true);
    }
    cf.addEventListener("pointerup", cfEnd);
    cf.addEventListener("pointercancel", cfEnd);
    $("cfPrev").addEventListener("click", function () { cfStep(-1); });
    $("cfNext").addEventListener("click", function () { cfStep(1); });
  }
  function cfStep(d) {
    var dirSign = state.lang === "ar" ? -1 : 1;
    state.cfPos = Math.max(0, Math.min(cfList.length - 1, Math.round(state.cfPos) + d * dirSign));
    layoutCoverflow(true);
  }

  function bindWallEvents(wall) {
    wall.querySelectorAll("[data-open]").forEach(function (el) {
      el.addEventListener("click", function (e) {
        if (e.target.closest("[data-heart]")) return;
        var cat = wall.dataset.wall;
        openDetail(el.dataset.open, filteredProducts(cat));
      });
      el.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openDetail(el.dataset.open, filteredProducts(wall.dataset.wall));
        }
      });
    });
    wall.querySelectorAll("[data-heart]").forEach(function (b) {
      b.addEventListener("click", function (e) { e.stopPropagation(); toggleWishlist(b.dataset.heart); });
    });
  }
  function renderAllWalls() {
    renderClothing();
    renderGridWall("caps"); renderGridWall("bags"); renderGridWall("shoes");
    renderWallLabels();
    if (state.view !== "overview") {
      var list = filteredProducts(state.view);
      filterEmpty.hidden = list.length > 0;
      filterEmpty.textContent = t("filterEmpty");
    }
  }
  function renderWallLabels() {
    var pos = {
      clothing: "inset-inline-start:5%;top:60%",
      caps: "inset-inline-end:6%;top:38%",
      shoes: "inset-inline-start:9%;top:32%",
      bags: "inset-inline-end:12%;top:66%"
    };
    wallLabels.innerHTML = CATS.map(function (c) {
      var n = catProducts(c.id).length;
      return '<button class="wall-label" type="button" data-label="' + c.id + '" style="' + pos[c.id] + '">' +
        (state.lang === "ar" ? c.ar : c.en) +
        ' <span class="count">' + fmtNum(n) + " " + t("pieces") + '</span><span aria-hidden="true">' + (state.lang === "ar" ? "←" : "→") + "</span></button>";
    }).join("");
    wallLabels.querySelectorAll("[data-label]").forEach(function (b) {
      b.addEventListener("click", function () { goToWall(b.dataset.label); });
    });
  }

  /* ---------------- Filters ---------------- */
  function renderFilters() {
    if (state.view === "overview") { filterBar.hidden = true; return; }
    filterBar.hidden = false;
    var list = catProducts(state.view);
    var colors = [], sizes = [];
    list.forEach(function (p) {
      p.colors.forEach(function (c) { if (colors.indexOf(c) < 0) colors.push(c); });
      p.sizes.forEach(function (s) { if (sizes.indexOf(s) < 0) sizes.push(s); });
    });
    $("filterColors").innerHTML = colors.map(function (c) {
      return '<button class="fcolor' + (state.filters.color === c ? " active" : "") + '" type="button" data-fcolor="' + c + '" style="background:' + colorHex(c) + '" aria-label="' + colorName(c) + '" title="' + colorName(c) + '"></button>';
    }).join("");
    $("filterSizes").innerHTML = sizes.map(function (s) {
      return '<button class="fsize' + (state.filters.size === s ? " active" : "") + '" type="button" data-fsize="' + s + '">' + sizeLabel(s) + "</button>";
    }).join("");
    $("sortSelect").value = state.filters.sort;
    $("filterColors").querySelectorAll("[data-fcolor]").forEach(function (b) {
      b.addEventListener("click", function () {
        state.filters.color = state.filters.color === b.dataset.fcolor ? null : b.dataset.fcolor;
        renderAllWalls(); renderFilters();
      });
    });
    $("filterSizes").querySelectorAll("[data-fsize]").forEach(function (b) {
      b.addEventListener("click", function () {
        state.filters.size = state.filters.size === b.dataset.fsize ? null : b.dataset.fsize;
        renderAllWalls(); renderFilters();
      });
    });
    var fl = filteredProducts(state.view);
    filterEmpty.hidden = fl.length > 0;
    filterEmpty.textContent = t("filterEmpty");
  }
  $("sortSelect").addEventListener("change", function (e) {
    state.filters.sort = e.target.value; renderAllWalls(); renderFilters();
  });
  $("filterReset").addEventListener("click", function () {
    state.filters = { color: null, size: null, sort: "featured" };
    renderAllWalls(); renderFilters();
  });

  /* ---------------- Detail modal ---------------- */
  function openDetail(id, list) {
    var p = byId(id); if (!p) return;
    state.detail.list = (list && list.length ? list : catProducts(p.cat)).slice();
    state.detail.index = Math.max(0, state.detail.list.findIndex(function (x) { return x.id === id; }));
    state.detail.color = p.colors[0];
    state.detail.size = p.sizes.length === 1 ? p.sizes[0] : null;
    state.detail.qty = 1;
    $("sizeError").hidden = true;
    renderDetail();
    $("detailOverlay").hidden = false;
    document.body.style.overflow = "hidden";
  }
  function closeDetail() {
    $("detailOverlay").hidden = true;
    document.body.style.overflow = "";
  }
  function detailProduct() { return state.detail.list[state.detail.index]; }
  function renderDetail() {
    var p = detailProduct(); if (!p) return;
    $("detailArt").innerHTML = art(p.kind, state.detail.color);
    $("detailName").textContent = pName(p);
    $("detailRating").textContent = "★ " + fmtNum(String(p.rating).replace(".", state.lang === "ar" ? "٫" : ".")) + " (" + fmtNum(p.reviews) + " " + t("reviewsWord") + ")";
    $("detailPrice").innerHTML = fmtPrice(p.price) + (p.oldPrice ? '<span class="old">' + fmtPrice(p.oldPrice) + "</span>" : "");
    $("detailDesc").textContent = pDesc(p);
    var st = $("detailStock");
    st.textContent = p.stock === "ok" ? t("stockOk") : (p.stock === "low" ? t("stockLow") : t("stockOut"));
    st.className = "detail-stock " + p.stock;
    $("detailColorName").textContent = colorName(state.detail.color);
    $("detailSwatches").innerHTML = p.colors.map(function (c) {
      return '<button class="swatch' + (c === state.detail.color ? " active" : "") + '" type="button" data-swatch="' + c + '" style="background:' + colorHex(c) + '" aria-label="' + colorName(c) + '" title="' + colorName(c) + '"></button>';
    }).join("");
    $("detailSwatches").querySelectorAll("[data-swatch]").forEach(function (b) {
      b.addEventListener("click", function () { state.detail.color = b.dataset.swatch; renderDetail(); });
    });
    $("detailSizes").innerHTML = p.sizes.map(function (s) {
      var out = p.soldOut.indexOf(s) >= 0;
      return '<button class="size-pill' + (s === state.detail.size ? " active" : "") + '" type="button" data-size="' + s + '"' + (out ? " disabled" : "") + ">" + sizeLabel(s) + "</button>";
    }).join("");
    $("detailSizes").querySelectorAll("[data-size]").forEach(function (b) {
      b.addEventListener("click", function () {
        state.detail.size = b.dataset.size; $("sizeError").hidden = true; renderDetail();
      });
    });
    $("qtyValue").textContent = fmtNum(state.detail.qty);
    $("detailCounter").textContent = fmtNum(String(state.detail.index + 1).padStart(2, "0")) + " / " + fmtNum(String(state.detail.list.length).padStart(2, "0"));
    var heart = $("detailHeart");
    heart.innerHTML = heartSVG();
    heart.classList.toggle("active", state.wishlist.indexOf(p.id) >= 0);
    var addBtn = $("addToCartBtn");
    if (p.stock === "out") { addBtn.disabled = true; addBtn.textContent = t("soldOutBtn"); }
    else { addBtn.disabled = false; addBtn.textContent = t("addToCart"); }
  }
  function detailStep(d) {
    var n = state.detail.list.length; if (!n) return;
    state.detail.index = (state.detail.index + d + n) % n;
    var p = detailProduct();
    state.detail.color = p.colors[0];
    state.detail.size = p.sizes.length === 1 ? p.sizes[0] : null;
    state.detail.qty = 1;
    $("sizeError").hidden = true;
    renderDetail();
  }
  $("detailClose").addEventListener("click", closeDetail);
  $("detailOverlay").addEventListener("click", function (e) { if (e.target === $("detailOverlay")) closeDetail(); });
  $("detailPrev").addEventListener("click", function () { detailStep(state.lang === "ar" ? 1 : -1); });
  $("detailNext").addEventListener("click", function () { detailStep(state.lang === "ar" ? -1 : 1); });
  $("detailHeart").addEventListener("click", function () { toggleWishlist(detailProduct().id); renderDetail(); });
  $("qtyMinus").addEventListener("click", function () { state.detail.qty = Math.max(1, state.detail.qty - 1); $("qtyValue").textContent = fmtNum(state.detail.qty); });
  $("qtyPlus").addEventListener("click", function () { state.detail.qty = Math.min(9, state.detail.qty + 1); $("qtyValue").textContent = fmtNum(state.detail.qty); });
  $("sizeGuideLink").addEventListener("click", function () { $("sizeGuideOverlay").hidden = false; });
  $("sizeGuideClose").addEventListener("click", function () { $("sizeGuideOverlay").hidden = true; });
  $("sizeGuideOverlay").addEventListener("click", function (e) { if (e.target === $("sizeGuideOverlay")) $("sizeGuideOverlay").hidden = true; });

  /* Detail art drag-rotate */
  (function () {
    var artEl = $("detailArt"), sx = 0, draggingArt = false;
    artEl.addEventListener("pointerdown", function (e) { draggingArt = true; sx = e.clientX; artEl.setPointerCapture(e.pointerId); });
    artEl.addEventListener("pointermove", function (e) {
      if (!draggingArt) return;
      var svg = artEl.querySelector("svg"); if (!svg) return;
      var r = Math.max(-26, Math.min(26, (e.clientX - sx) * 0.18));
      svg.style.transform = "perspective(600px) rotateY(" + r + "deg)";
    });
    function endArt() {
      draggingArt = false;
      var svg = artEl.querySelector("svg"); if (svg) svg.style.transform = "";
    }
    artEl.addEventListener("pointerup", endArt);
    artEl.addEventListener("pointercancel", endArt);
  })();

  /* ---------------- Cart / wishlist ---------------- */
  function cartCount() { return state.cart.reduce(function (a, i) { return a + i.qty; }, 0); }
  function cartSubtotal() {
    return state.cart.reduce(function (a, i) { var p = byId(i.id); return a + (p ? p.price * i.qty : 0); }, 0);
  }
  function updateBadges(bump) {
    var cb = $("cartBadge"), wb = $("wishlistBadge");
    var cc = cartCount();
    cb.hidden = cc === 0; cb.textContent = fmtNum(cc);
    wb.hidden = state.wishlist.length === 0; wb.textContent = fmtNum(state.wishlist.length);
    if (bump && !reducedMotion) {
      cb.classList.remove("bump"); void cb.offsetWidth; cb.classList.add("bump");
    }
  }
  function addToCart(p, color, size, qty) {
    var found = state.cart.find(function (i) { return i.id === p.id && i.color === color && i.size === size; });
    if (found) found.qty = Math.min(9, found.qty + qty);
    else state.cart.push({ id: p.id, color: color, size: size, qty: qty });
    save(); updateBadges(true); renderCart();
  }
  function toggleWishlist(id) {
    var i = state.wishlist.indexOf(id);
    if (i >= 0) state.wishlist.splice(i, 1); else state.wishlist.push(id);
    save(); updateBadges(false); renderAllWalls(); renderWishlist();
  }
  function toast(msg) {
    var el = document.createElement("div");
    el.className = "toast"; el.textContent = msg;
    $("toastWrap").appendChild(el);
    setTimeout(function () { el.classList.add("out"); setTimeout(function () { el.remove(); }, 320); }, 2200);
  }
  function flyToCart() {
    if (reducedMotion) return;
    var artEl = $("detailArt"), cartBtn = $("cartBtn");
    var svg = artEl.querySelector("svg"); if (!svg) return;
    var a = artEl.getBoundingClientRect(), b = cartBtn.getBoundingClientRect();
    var fly = document.createElement("div");
    fly.className = "fly-item"; fly.innerHTML = svg.outerHTML;
    fly.style.left = (a.left + a.width / 2) + "px"; fly.style.top = (a.top + a.height / 2) + "px";
    $("flyLayer").appendChild(fly);
    var x0 = a.left + a.width / 2, y0 = a.top + a.height / 2;
    var x1 = b.left + b.width / 2, y1 = b.top + b.height / 2;
    var cx = (x0 + x1) / 2, cy = Math.min(y0, y1) - 140;
    var start = performance.now(), dur = 720;
    function step(now) {
      var p = Math.min(1, (now - start) / dur);
      var e = 1 - Math.pow(1 - p, 2);
      var x = (1 - e) * (1 - e) * x0 + 2 * (1 - e) * e * cx + e * e * x1;
      var y = (1 - e) * (1 - e) * y0 + 2 * (1 - e) * e * cy + e * e * y1;
      fly.style.left = x + "px"; fly.style.top = y + "px";
      fly.style.transform = "scale(" + (1 - e * 0.72) + ") rotate(" + (e * 14) + "deg)";
      fly.style.opacity = String(1 - e * 0.25);
      if (p < 1) requestAnimationFrame(step); else fly.remove();
    }
    requestAnimationFrame(step);
  }
  $("addToCartBtn").addEventListener("click", function () {
    var p = detailProduct(); if (!p || p.stock === "out") return;
    if (!state.detail.size) {
      var err = $("sizeError"); err.textContent = t("pickSize"); err.hidden = false;
      $("detailSizes").scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "nearest" });
      return;
    }
    addToCart(p, state.detail.color, state.detail.size, state.detail.qty);
    flyToCart();
    toast(t("addedToast"));
    setTimeout(closeDetail, reducedMotion ? 60 : 380);
  });

  function renderCart() {
    var wrap = $("cartItems");
    var empty = state.cart.length === 0;
    $("cartEmpty").hidden = !empty;
    $("cartFoot").style.display = empty ? "none" : "";
    wrap.innerHTML = state.cart.map(function (i, idx) {
      var p = byId(i.id); if (!p) return "";
      return '<div class="cart-item"><div class="cart-thumb">' + art(p.kind, i.color) + "</div>" +
        '<div class="cart-info"><p class="ci-name">' + pName(p) + '</p>' +
        '<p class="ci-meta">' + colorName(i.color) + " · " + sizeLabel(i.size) + "</p>" +
        '<p class="ci-price">' + fmtPrice(p.price * i.qty) + "</p></div>" +
        '<div class="ci-controls"><div class="ci-qty"><button type="button" data-qminus="' + idx + '">−</button><span>' + fmtNum(i.qty) + '</span><button type="button" data-qplus="' + idx + '">+</button></div>' +
        '<button class="ci-remove" type="button" data-remove="' + idx + '">' + t("remove") + "</button></div></div>";
    }).join("");
    wrap.querySelectorAll("[data-qminus]").forEach(function (b) {
      b.addEventListener("click", function () {
        var i = state.cart[+b.dataset.qminus];
        i.qty -= 1; if (i.qty <= 0) state.cart.splice(+b.dataset.qminus, 1);
        save(); updateBadges(false); renderCart();
      });
    });
    wrap.querySelectorAll("[data-qplus]").forEach(function (b) {
      b.addEventListener("click", function () {
        var i = state.cart[+b.dataset.qplus]; i.qty = Math.min(9, i.qty + 1);
        save(); updateBadges(false); renderCart();
      });
    });
    wrap.querySelectorAll("[data-remove]").forEach(function (b) {
      b.addEventListener("click", function () {
        state.cart.splice(+b.dataset.remove, 1);
        save(); updateBadges(false); renderCart();
      });
    });
    var sub = cartSubtotal();
    var ship = sub === 0 || sub >= FREE_SHIP ? 0 : SHIP_FEE;
    $("subtotalValue").textContent = fmtPrice(sub);
    $("shippingValue").textContent = ship === 0 ? t("free") : fmtPrice(ship);
    $("totalValue").textContent = fmtPrice(sub + ship);
    $("shipBarFill").style.width = Math.min(100, sub / FREE_SHIP * 100) + "%";
    $("shipMsg").textContent = sub >= FREE_SHIP ? t("shipFreeMsg") : t("shipLeftMsg").replace("{x}", fmtPrice(FREE_SHIP - sub));
  }
  function renderWishlist() {
    var wrap = $("wishlistItems");
    $("wishlistEmpty").hidden = state.wishlist.length > 0;
    wrap.innerHTML = state.wishlist.map(function (id) {
      var p = byId(id); if (!p) return "";
      return '<div class="cart-item"><div class="cart-thumb">' + art(p.kind, p.colors[0]) + "</div>" +
        '<div class="cart-info"><p class="ci-name">' + pName(p) + '</p>' +
        '<p class="ci-meta">' + colorName(p.colors[0]) + "</p>" +
        '<p class="ci-price">' + fmtPrice(p.price) + "</p></div>" +
        '<div class="ci-controls"><button class="ci-move" type="button" data-move="' + p.id + '">' + t("moveToCart") + "</button>" +
        '<button class="ci-remove" type="button" data-unwish="' + p.id + '">' + t("remove") + "</button></div></div>";
    }).join("");
    wrap.querySelectorAll("[data-move]").forEach(function (b) {
      b.addEventListener("click", function () {
        closeCart();
        openDetail(b.dataset.move, catProducts(byId(b.dataset.move).cat));
      });
    });
    wrap.querySelectorAll("[data-unwish]").forEach(function (b) {
      b.addEventListener("click", function () { toggleWishlist(b.dataset.unwish); });
    });
  }
  function openCart(tab) {
    $("cartOverlay").hidden = false;
    document.body.style.overflow = "hidden";
    switchTab(tab || "cart");
  }
  function closeCart() {
    $("cartOverlay").hidden = true;
    document.body.style.overflow = "";
  }
  function switchTab(tab) {
    $("tabCart").classList.toggle("active", tab === "cart");
    $("tabWishlist").classList.toggle("active", tab === "wishlist");
    $("cartPane").hidden = tab !== "cart";
    $("wishlistPane").hidden = tab !== "wishlist";
    if (tab === "cart") renderCart(); else renderWishlist();
  }
  $("cartBtn").addEventListener("click", function () { openCart("cart"); });
  $("wishlistBtn").addEventListener("click", function () { openCart("wishlist"); });
  $("cartClose").addEventListener("click", closeCart);
  $("cartOverlay").addEventListener("click", function (e) { if (e.target === $("cartOverlay")) closeCart(); });
  $("tabCart").addEventListener("click", function () { switchTab("cart"); });
  $("tabWishlist").addEventListener("click", function () { switchTab("wishlist"); });
  $("cartEmptyCta").addEventListener("click", function () { closeCart(); goOverview(); });

  /* ---------------- Checkout ---------------- */
  function renderCheckoutSummary() {
    var sub = cartSubtotal();
    var ship = sub >= FREE_SHIP ? 0 : SHIP_FEE;
    $("checkoutSummary").innerHTML =
      '<div class="summary-row"><span>' + t("subtotal") + " (" + fmtNum(cartCount()) + ")</span><strong>" + fmtPrice(sub) + "</strong></div>" +
      '<div class="summary-row"><span>' + t("shipping") + "</span><strong>" + (ship === 0 ? t("free") : fmtPrice(ship)) + "</strong></div>" +
      '<div class="summary-row total"><span>' + t("total") + "</span><strong>" + fmtPrice(sub + ship) + "</strong></div>";
  }
  function openCheckout() {
    if (state.cart.length === 0) return;
    closeCart();
    $("checkoutFormWrap").hidden = false;
    $("checkoutProcessing").hidden = true;
    $("checkoutSuccess").hidden = true;
    renderCheckoutSummary();
    $("checkoutOverlay").hidden = false;
    document.body.style.overflow = "hidden";
  }
  function closeCheckout() {
    $("checkoutOverlay").hidden = true;
    document.body.style.overflow = "";
  }
  $("checkoutBtn").addEventListener("click", openCheckout);
  $("checkoutClose").addEventListener("click", closeCheckout);
  $("checkoutOverlay").addEventListener("click", function (e) { if (e.target === $("checkoutOverlay")) closeCheckout(); });

  function setErr(inputId, errId, bad, msg) {
    $(inputId).classList.toggle("invalid", bad);
    var e = $(errId); e.hidden = !bad; e.textContent = bad ? msg : "";
    return !bad;
  }
  $("checkoutForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var name = $("coName").value.trim();
    var phone = $("coPhone").value.replace(/[\s-]/g, "").replace(/^\+966/, "0").replace(/^966/, "0");
    var city = $("coCity").value;
    var addr = $("coAddress").value.trim();
    var ok = true;
    ok = setErr("coName", "errName", name.length < 3, t("errName")) && ok;
    ok = setErr("coPhone", "errPhone", !/^05\d{8}$/.test(phone), t("errPhone")) && ok;
    ok = setErr("coCity", "errCity", !city, t("errCity")) && ok;
    ok = setErr("coAddress", "errAddress", addr.length < 8, t("errAddress")) && ok;
    if (!ok) return;
    $("checkoutFormWrap").hidden = true;
    $("checkoutProcessing").hidden = false;
    setTimeout(function () {
      $("checkoutProcessing").hidden = true;
      $("checkoutSuccess").hidden = false;
      $("orderNumber").textContent = "ATLAS-2026-" + Math.floor(1000 + Math.random() * 9000);
      confetti();
      state.cart = []; save(); updateBadges(false); renderCart();
    }, reducedMotion ? 200 : 1400);
  });
  $("continueShoppingBtn").addEventListener("click", function () {
    closeCheckout(); goOverview();
  });
  function confetti() {
    if (reducedMotion) return;
    var wrap = $("confettiWrap");
    var colors = ["#C75B2B", "#2E5E43", "#2B4BC7", "#E0A32E", "#6E2233", "#9CAF88"];
    for (var i = 0; i < 42; i++) {
      var el = document.createElement("span");
      el.className = "confetti";
      el.style.left = Math.random() * 100 + "vw";
      el.style.background = colors[i % colors.length];
      el.style.animationDuration = (1.6 + Math.random() * 1.6) + "s";
      el.style.animationDelay = (Math.random() * 0.35) + "s";
      wrap.appendChild(el);
      setTimeout(function (n) { return function () { n.remove(); }; }(el), 3600);
    }
  }

  /* ---------------- Search ---------------- */
  function openSearch() {
    $("searchOverlay").hidden = false;
    document.body.style.overflow = "hidden";
    renderSearchChips(); renderSearch();
    setTimeout(function () { $("searchInput").focus(); }, 60);
  }
  function closeSearch() {
    $("searchOverlay").hidden = true;
    document.body.style.overflow = "";
  }
  function renderSearchChips() {
    var chips = [{ id: "all", label: t("searchAll") }].concat(CATS.map(function (c) {
      return { id: c.id, label: state.lang === "ar" ? c.ar : c.en };
    }));
    $("searchChips").innerHTML = chips.map(function (c) {
      return '<button class="search-chip' + (state.searchCat === c.id ? " active" : "") + '" type="button" data-chip="' + c.id + '">' + c.label + "</button>";
    }).join("");
    $("searchChips").querySelectorAll("[data-chip]").forEach(function (b) {
      b.addEventListener("click", function () { state.searchCat = b.dataset.chip; renderSearchChips(); renderSearch(); });
    });
  }
  function renderSearch() {
    var q = $("searchInput").value.trim().toLowerCase();
    var list = PRODUCTS.filter(function (p) {
      if (state.searchCat !== "all" && p.cat !== state.searchCat) return false;
      if (!q) return true;
      return (p.nameAr + " " + p.nameEn + " " + p.descAr + " " + p.descEn).toLowerCase().indexOf(q) >= 0;
    });
    $("searchResults").innerHTML = list.map(function (p) {
      return '<button class="search-item" type="button" data-result="' + p.id + '"><span class="cart-thumb">' + art(p.kind, p.colors[0]) + "</span>" +
        '<span class="cart-info"><span class="ci-name">' + pName(p) + '</span><br><span class="ci-meta">' +
        (state.lang === "ar" ? CATS.find(function (c) { return c.id === p.cat; }).ar : CATS.find(function (c) { return c.id === p.cat; }).en) +
        " · ★ " + fmtNum(String(p.rating).replace(".", state.lang === "ar" ? "٫" : ".")) + '</span><br><span class="ci-price">' + fmtPrice(p.price) + "</span></span></button>";
    }).join("");
    var empty = $("searchEmpty");
    empty.hidden = list.length > 0;
    empty.textContent = t("searchEmpty").replace("{q}", $("searchInput").value.trim());
    $("searchResults").querySelectorAll("[data-result]").forEach(function (b) {
      b.addEventListener("click", function () {
        closeSearch();
        openDetail(b.dataset.result, list);
      });
    });
  }
  $("searchBtn").addEventListener("click", openSearch);
  $("searchClose").addEventListener("click", closeSearch);
  $("searchOverlay").addEventListener("click", function (e) { if (e.target === $("searchOverlay")) closeSearch(); });
  $("searchInput").addEventListener("input", renderSearch);

  /* ---------------- Newsletter ---------------- */
  $("newsletterForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var v = $("newsletterEmail").value.trim();
    var msg = $("newsletterMsg");
    if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) {
      msg.textContent = t("newsletterOk"); msg.className = "newsletter-msg ok";
      $("newsletterEmail").value = "";
    } else {
      msg.textContent = t("newsletterErr"); msg.className = "newsletter-msg err";
    }
  });

  /* ---------------- Keyboard ---------------- */
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      if (!$("searchOverlay").hidden) closeSearch();
      else if (!$("sizeGuideOverlay").hidden) $("sizeGuideOverlay").hidden = true;
      else if (!$("checkoutOverlay").hidden) closeCheckout();
      else if (!$("cartOverlay").hidden) closeCart();
      else if (!$("detailOverlay").hidden) closeDetail();
      return;
    }
    if (!$("detailOverlay").hidden) {
      if (e.key === "ArrowLeft") detailStep(state.lang === "ar" ? 1 : -1);
      if (e.key === "ArrowRight") detailStep(state.lang === "ar" ? -1 : 1);
      return;
    }
    if (state.view === "clothing" && $("detailOverlay").hidden) {
      if (e.key === "ArrowLeft") cfStep(state.lang === "ar" ? 1 : -1);
      if (e.key === "ArrowRight") cfStep(state.lang === "ar" ? -1 : 1);
    }
  });

  /* ---------------- Language ---------------- */
  function applyI18n() {
    document.documentElement.lang = state.lang;
    document.documentElement.dir = state.lang === "ar" ? "rtl" : "ltr";
    document.querySelectorAll("[data-i18n]").forEach(function (el) {
      el.textContent = t(el.dataset.i18n);
    });
    $("langBtn").textContent = state.lang === "ar" ? "EN" : "عربي";
    $("searchInput").placeholder = t("searchPlaceholder");
    $("searchBtn").setAttribute("aria-label", t("searchLabel"));
    $("cartBtn").setAttribute("aria-label", t("cartLabel"));
    $("wishlistBtn").setAttribute("aria-label", t("wishlistLabel"));
    document.title = state.lang === "ar" ? "أطلس ATLAS — متجر شتاء ٢٠٢٦ ثلاثي الأبعاد" : "ATLAS — Winter 2026 3D Store";
    renderAllWalls();
    renderFilters();
    updateBadges(false);
    renderCart(); renderWishlist();
    if (!$("detailOverlay").hidden) renderDetail();
    if (!$("searchOverlay").hidden) { renderSearchChips(); renderSearch(); }
    if (!$("checkoutOverlay").hidden) renderCheckoutSummary();
    settleView();
  }
  $("langBtn").addEventListener("click", function () {
    state.lang = state.lang === "ar" ? "en" : "ar";
    save(); applyI18n();
  });
  window.addEventListener("resize", updateNav);

  /* ---------------- Init ---------------- */
  $("loaderLogo").innerHTML = logoSVG();
  $("headerLogo").innerHTML = logoSVG();
  state.rotation = reducedMotion ? OVERVIEW_ANGLE : -34;
  applyRotation();
  applyI18n();

  (function loader() {
    var bar = $("loaderBar"), p = 0;
    var iv = setInterval(function () {
      p = Math.min(100, p + 8 + Math.random() * 14);
      bar.style.width = p + "%";
      if (p >= 100) {
        clearInterval(iv);
        setTimeout(function () {
          $("loader").classList.add("done");
          if (!reducedMotion) flyTo(OVERVIEW_ANGLE, "overview");
          else settleView();
          setTimeout(function () { $("loader").remove(); }, 600);
        }, 160);
      }
    }, reducedMotion ? 30 : 85);
  })();
})();
