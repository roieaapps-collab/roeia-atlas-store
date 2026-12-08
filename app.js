// Roeia VR Store — interactive 3D-room store showcase (front-end simulation, no backend).
(function () {
  "use strict";

  /* ---------------- i18n ---------------- */
  var T = {
    ar: {
      loading: "بنجهز المتجر…", storeWord: "متجر",
      trustShip: "شحن سريع", trustPay: "دفع آمن", trustReturn: "إرجاع خلال ١٤ يوم",
      heroEyebrow: "شتاء ٢٠٢٦ · متجر رؤية VR", heroTitle: "ادخل. اتفرج. جرّب.",
      heroText: "اسحب عشان تلف في الغرفة، أو اختار جدار. كل قطعة تقدر تفتحها، تختار مقاسها، وتضيفها للسلة.",
      heroCta: "ابدأ بالملابس", dragHint: "اسحب للتدوير",
      navStore: "المتجر", navClothing: "ملابس", navCaps: "كابات", navBags: "شنط", navShoes: "أحذية",
      filterColor: "اللون", filterSize: "المقاس", filterSort: "ترتيب",
      sortFeatured: "الأبرز", sortPriceAsc: "السعر: من الأقل", sortPriceDesc: "السعر: من الأعلى", sortRating: "الأعلى تقييمًا",
      filterReset: "إعادة تعيين", filterEmpty: "ما فيش قطع مطابقة للفلاتر دي. جرّب توسع الاختيار.", comingSoon: "قريبًا",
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
      shipFreeMsg: "شحنك مجاني (طلبك فوق ٣٠٠ ر.س)", shipLeftMsg: "باقي {x} على الشحن المجاني (فوق ٣٠٠ ر.س)", suggestTitle: "قد تعجبك أيضًا",
      checkoutTitle: "إتمام الطلب", fName: "الاسم الكامل", fPhone: "رقم الجوال",
      fCity: "المدينة", cityPick: "اختر المدينة", fAddress: "العنوان", fPayment: "طريقة الدفع",
      payMada: "مدى", payCard: "بطاقة ائتمانية", payCod: "عند الاستلام",
      confirmOrder: "تأكيد الطلب", processing: "بنأكد طلبك…",
      successTitle: "تم استلام طلبك", orderNumber: "رقم الطلب",
      successNote: "هنبعتلك تأكيد وتتبع للشحنة على جوالك.", continueShopping: "متابعة التسوق",
      errName: "اكتب الاسم الكامل", errPhone: "رقم جوال سعودي صحيح يبدأ بـ ٠٥",
      errCity: "اختر المدينة", errAddress: "اكتب عنوان واضح (٨ أحرف على الأقل)",
      searchPlaceholder: "دوّر على جاكيت، كاب، حذاء…", searchAll: "الكل",
      searchEmpty: "ما لقينا نتائج لـ «{q}». جرّب كلمة تانية.",
      newsletterLabel: "اشترك ليصلك جديد الشتاء", newsletterBtn: "اشترك",
      newsletterTitle: "النشرة البريدية",
      newsletterOk: "تمام، اشتراكك وصل. أهلًا بيك في متجر رؤية VR.",
      newsletterErr: "اكتب بريد إلكتروني صحيح.",
      prevLabel: "السابق", nextLabel: "التالي", closeLabel: "إغلاق",
      footerNote: "متجر رؤية VR — متجر استعراضي من أعمال شركة رؤية",
      pieces: "قطعة", brandName: "رؤية", brandFull: "متجر رؤية VR", searchLabel: "بحث", cartLabel: "السلة", wishlistLabel: "المفضلة",
      view3dHint: "اسحب للتدوير · قرّب بإصبعين أو العجلة", loading3d: "بنجهز العرض ثلاثي الأبعاد…",
      productTab: "المنتج", tryOnTab: "جرّب على مقاسك",
      tryOnLoading: "بنجهز الموديل على مقاسك…",
      tryOnFail: "العرض ثلاثي الأبعاد مش متاح على جهازك — دي صورة المنتج",
      recTitle: "المقاس المناسب لك", recBadge: "المقترح",
      heightLabel: "الطول (سم)", weightLabel: "الوزن (كجم)",
      chestLabel: "محيط الصدر (سم)", waistLabel: "محيط الخصر (سم)",
      chestOpt: "عندي قياس الصدر", waistOpt: "عندي قياس الخصر",
      presetSlim: "نحيف", presetAvg: "متوسط", presetFull: "ممتلئ",
      resetMeas: "إعادة تعيين القياسات",
      recJacket: "مقاس {x}", recShoe: "{x} EU", recBag: "حجم {x}", recCap: "مقاس واحد قابل للتعديل",
      bagSmall: "صغير", bagMedium: "متوسط", bagLarge: "كبير",
      recSub: "الصدر {c} سم · الخصر {w} سم · مؤشر الكتلة {b}",
      outfitJacket: "الجاكيت", outfitCap: "الكاب", outfitShoe: "الحذاء", outfitBag: "الحقيبة",
      outfitHint: "مرّر أو دوس على قطعة عشان تلبسها",
      addOutfit: "أضف الإطلالة إلى السلة", outfitAdded: "تمت إضافة الإطلالة إلى السلة", outfitAddedPartial: "تمت إضافة الإطلالة — قطعة نفدت من المخزون ولم تُضف",
      outfitTotal: "الإطلالة كاملة: {x}", pickPiece: "اختر قطعة", removePiece: "شيل القطعة",
      recWhyMeasured: "بناءً على محيط صدرك {c} سم", recWhyEst: "تقدير من الطول والوزن",
      cmUnit: "سم", kgUnit: "كجم", capOverHood: "القبعة تنزل لما تلبس الكاب"
    },
    en: {
      loading: "Preparing the store…", storeWord: "STORE",
      trustShip: "Fast shipping", trustPay: "Secure payment", trustReturn: "14-day returns",
      heroEyebrow: "WINTER 2026 · ROEIA VR STORE", heroTitle: "Walk in. Look around. Try it on.",
      heroText: "Drag to turn around the room, or pick a wall. Everything can be opened, sized, and added to your cart.",
      heroCta: "Start with clothing", dragHint: "Drag to turn",
      navStore: "Store", navClothing: "Clothing", navCaps: "Caps", navBags: "Bags", navShoes: "Shoes",
      filterColor: "Color", filterSize: "Size", filterSort: "Sort",
      sortFeatured: "Featured", sortPriceAsc: "Price: low to high", sortPriceDesc: "Price: high to low", sortRating: "Top rated",
      filterReset: "Reset", filterEmpty: "No pieces match these filters. Try widening your choices.", comingSoon: "Coming soon",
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
      shipFreeMsg: "Your shipping is free (orders over SAR 300)", shipLeftMsg: "{x} away from free shipping (over SAR 300)", suggestTitle: "You may also like",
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
      newsletterTitle: "Newsletter",
      newsletterOk: "Done — welcome to Roeia VR Store.",
      newsletterErr: "Enter a valid email address.",
      prevLabel: "Previous", nextLabel: "Next", closeLabel: "Close",
      footerNote: "Roeia VR Store — a showcase store by Roeia",
      pieces: "pieces", brandName: "ROEIA", brandFull: "Roeia VR Store", searchLabel: "Search", cartLabel: "Cart", wishlistLabel: "Wishlist",
      view3dHint: "Drag to rotate · Pinch or scroll to zoom", loading3d: "Preparing the 3D view…",
      productTab: "Product", tryOnTab: "Try on your size",
      tryOnLoading: "Preparing your fit model…",
      tryOnFail: "3D isn't available on this device — here's the product photo",
      recTitle: "Your recommended size", recBadge: "Recommended",
      heightLabel: "Height (cm)", weightLabel: "Weight (kg)",
      chestLabel: "Chest (cm)", waistLabel: "Waist (cm)",
      chestOpt: "I know my chest size", waistOpt: "I know my waist size",
      presetSlim: "Slim", presetAvg: "Average", presetFull: "Full",
      resetMeas: "Reset measurements",
      recJacket: "Size {x}", recShoe: "{x} EU", recBag: "{x} size", recCap: "One size, adjustable",
      bagSmall: "Small", bagMedium: "Medium", bagLarge: "Large",
      recSub: "Chest {c} cm · Waist {w} cm · BMI {b}",
      outfitJacket: "Jacket", outfitCap: "Cap", outfitShoe: "Shoes", outfitBag: "Bag",
      outfitHint: "Hover or tap a piece to dress him",
      addOutfit: "Add outfit to cart", outfitAdded: "Outfit added to cart", outfitAddedPartial: "Outfit added — one piece is sold out and was not added",
      outfitTotal: "Full outfit: {x}", pickPiece: "Pick a piece", removePiece: "Remove piece",
      recWhyMeasured: "Based on your chest {c} cm", recWhyEst: "Estimated from height and weight",
      cmUnit: "cm", kgUnit: "kg", capOverHood: "Hood folds down with a cap"
    }
  };

  var state = {
    lang: localStorage.getItem("roeia_vr_lang") || localStorage.getItem("atlas_lang") || "ar",
    view: "overview",
    targetWall: null,
    cart: [],
    wishlist: [],
    filters: { color: null, size: null, sort: "featured" },
    detail: { list: [], index: 0, color: null, size: null, qty: 1, viewMode: "product" },
    selections: {}, // per-product color/size kept for the session (modal next/prev)
    cfPos: 0,
    searchCat: "all"
  };
  /* «جرّب على مقاسك» measurements: persisted so the size recommendation
     follows the visitor across products and visits. measKnown gates the
     recommendation (chip highlight + preselected size): it turns true
     once measurements were saved or try-on was opened. */
  var TRYON_DEFAULT = { heightCm: 175, weightKg: 78, chestCm: null, waistCm: null };
  state.tryon = { meas: Object.assign({}, TRYON_DEFAULT), measKnown: false };
  try {
    var savedMeas = JSON.parse(localStorage.getItem("roeia_vr_tryon") || "null");
    if (savedMeas && typeof savedMeas.heightCm === "number" && typeof savedMeas.weightKg === "number") {
      state.tryon.meas = {
        heightCm: savedMeas.heightCm, weightKg: savedMeas.weightKg,
        chestCm: typeof savedMeas.chestCm === "number" ? savedMeas.chestCm : null,
        waistCm: typeof savedMeas.waistCm === "number" ? savedMeas.waistCm : null
      };
      state.tryon.measKnown = true;
    }
  } catch (e) { /* keep defaults */ }
  function saveTryon() {
    try { localStorage.setItem("roeia_vr_tryon", JSON.stringify(state.tryon.meas)); } catch (e) { /* storage unavailable */ }
  }
  /* FITTING ROOM outfit: one committed piece per section, kept for the
     session; hover previews derive a temporary outfit from it. */
  state.outfit = { clothing: null, caps: null, shoes: null, bags: null };
  state.outfitPreview = null;
  try { state.cart = JSON.parse(localStorage.getItem("roeia_vr_cart") || localStorage.getItem("atlas_cart") || "[]"); } catch (e) { state.cart = []; }
  try { state.wishlist = JSON.parse(localStorage.getItem("roeia_vr_wishlist") || localStorage.getItem("atlas_wishlist") || "[]"); } catch (e) { state.wishlist = []; }

  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var PRODUCTS = window.ROEIA_PRODUCTS;
  var COLORS = window.ROEIA_COLORS;
  var CATS = window.ROEIA_CATEGORIES;
  var FREE_SHIP = 300, SHIP_FEE = 29;

  function t(key) { return (T[state.lang] && T[state.lang][key]) || T.ar[key] || key; }
  function $(id) { return document.getElementById(id); }
  function byId(id) { return PRODUCTS.find(function (p) { return p.id === id; }); }
  function catProducts(cat) { return PRODUCTS.filter(function (p) { return p.cat === cat; }); }
  function pName(p) { return state.lang === "ar" ? p.nameAr : p.nameEn; }
  function pDesc(p) { return state.lang === "ar" ? p.descAr : p.descEn; }
  function colorName(c) { var v = COLORS[c]; return v ? (state.lang === "ar" ? v[1] : v[2]) : c; }
  function colorHex(c) { return COLORS[c] ? COLORS[c][0] : "#999"; }
  /* Product title follows the selected variant: the color word embedded in
     the default-variant title is swapped for the chosen color (Arabic
     masculine/feminine forms by noun, English by color name). */
  var COLOR_WORDS_AR = {
    orange: { m: "برتقالي", f: "برتقالية" }, forest: { m: "أخضر غابات", f: "خضراء" },
    royal: { m: "أزرق ملكي", f: "زرقاء ملكية" }, navy: { m: "كحلي", f: "كحلية" },
    white: { m: "أبيض", f: "بيضاء" }, sage: { m: "مريمي", f: "مريمية" },
    black: { m: "أسود", f: "سوداء" }, burgundy: { m: "عنابي", f: "عنابية" },
    camel: { m: "جملي", f: "جملية" }, grey: { m: "رمادي", f: "رمادية" },
    red: { m: "أحمر", f: "حمراء" }
  };
  function displayName(p, colorId) {
    var def = p.colors[0];
    if (!colorId || colorId === def) return pName(p);
    if (state.lang === "ar") {
      var fem = /حقيبة|قبعة/.test(p.nameAr);
      var from = COLOR_WORDS_AR[def], to = COLOR_WORDS_AR[colorId];
      if (!from || !to) return p.nameAr;
      var name = p.nameAr;
      if (def === "white" && name.indexOf("أبيض عاجي") >= 0) return name.replace("أبيض عاجي", fem ? to.f : to.m);
      var forms = [from.f, from.m].sort(function (a, b) { return b.length - a.length; }); // longest first: feminine forms contain the masculine stem
      if (def === "royal") forms.push("زرقاء", "أزرق"); // bare forms: «حذاء جري أزرق» carries only the stem
      for (var i = 0; i < forms.length; i++) {
        if (name.indexOf(forms[i]) >= 0) return name.replace(forms[i], fem ? to.f : to.m);
      }
      return name;
    }
    var defEn = COLORS[def] ? COLORS[def][2] : "", selEn = COLORS[colorId] ? COLORS[colorId][2] : "";
    if (!defEn || !selEn) return p.nameEn;
    if (p.nameEn.indexOf(defEn) >= 0) return p.nameEn.replace(defEn, selEn);
    var lastWord = defEn.split(" ").pop();
    if (p.nameEn.indexOf(lastWord) >= 0) return p.nameEn.replace(lastWord, selEn);
    return p.nameEn;
  }
  function sizeLabel(s) { return s === "مقاس واحد" ? t("oneSize") : fmtNum(s); }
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
      localStorage.setItem("roeia_vr_cart", JSON.stringify(state.cart));
      localStorage.setItem("roeia_vr_wishlist", JSON.stringify(state.wishlist));
      localStorage.setItem("roeia_vr_lang", state.lang);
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
      // Baseball cap, front view: domed crown + curved front brim.
      s = '<path d="M44 112 Q48 54 100 50 Q152 54 156 112 Z" fill="' + c + '"/>' +
        '<path d="M100 50 L100 112 M68 58 Q62 84 64 112 M132 58 Q138 84 136 112" stroke="' + d + '" stroke-width="3" fill="none" opacity=".55"/>' +
        '<ellipse cx="100" cy="48" rx="10" ry="5.5" fill="' + d + '"/>' +
        '<path d="M26 112 Q100 129 174 112 Q183 124 165 133 Q100 147 35 133 Q17 124 26 112 Z" fill="' + d + '"/>' +
        '<path d="M42 119 Q100 133 158 119" stroke="' + l + '" stroke-width="3" fill="none" opacity=".7"/>' +
        '<circle cx="100" cy="88" r="9" fill="' + l + '"/>';
    } else if (kind === "beanie") {
      s = '<circle cx="100" cy="38" r="14" fill="' + l + '"/>' +
        '<path d="M42 118 Q46 58 100 54 Q154 58 158 118 Z" fill="' + c + '"/>' +
        '<path d="M62 66 Q58 92 60 118 M84 60 Q82 90 83 118 M116 60 Q118 90 117 118 M138 66 Q142 92 140 118" stroke="' + d + '" stroke-width="3" fill="none" opacity=".55"/>' +
        '<rect x="38" y="114" width="124" height="26" rx="8" fill="' + d + '"/>' +
        '<path d="M52 118 v18 M72 118 v18 M92 118 v18 M112 118 v18 M132 118 v18 M148 118 v18" stroke="' + c + '" stroke-width="3" opacity=".7"/>';
    } else if (kind === "boot") {
      s = '<path d="M58 30 L58 118 Q58 130 44 136 Q30 142 30 152 L30 160 L172 160 Q172 146 158 140 L120 128 Q106 122 104 104 L102 30 Z" fill="' + c + '"/>' +
        '<rect x="30" y="158" width="142" height="14" rx="5" fill="' + ink + '"/>' +
        '<path d="M64 50 L96 50 M64 68 L97 68 M64 86 L99 86" stroke="' + l + '" stroke-width="4" stroke-linecap="round"/>' +
        '<circle cx="62" cy="50" r="2.6" fill="' + d + '"/><circle cx="98" cy="50" r="2.6" fill="' + d + '"/>' +
        '<circle cx="62" cy="68" r="2.6" fill="' + d + '"/><circle cx="99" cy="68" r="2.6" fill="' + d + '"/>' +
        '<circle cx="62" cy="86" r="2.6" fill="' + d + '"/><circle cx="100" cy="86" r="2.6" fill="' + d + '"/>' +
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
  /* Roeia VR logo: VR headset mark (symbol #roeia-mark in index.html)
     + wordmark. Mark body uses currentColor, pupils the burnt-orange accent. */
  function logoMarkSVG(cls) {
    return '<svg class="logo-svg ' + (cls || "") + '" viewBox="0 0 72 48" aria-hidden="true"><use href="#roeia-mark" width="72" height="48"/></svg>';
  }
  function logoLockupHTML() {
    return logoMarkSVG("sign-logo") +
      '<span class="sign-name">' + t("brandName") + '</span>' +
      '<span class="vr-pill sign-pill" aria-hidden="true">VR</span>';
  }
  function heartSVG() {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5C6 16.5 3 13.3 3 9.6 3 7 5 5 7.5 5c1.7 0 3.4 1 4.5 2.6C13.1 6 14.8 5 16.5 5 19 5 21 7 21 9.6c0 3.7-3 6.9-9 10.9z" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>';
  }

  /* ---------------- Room engine ---------------- */
  var world = $("world"), scene = $("scene"), hero = $("hero");
  var filterBar = $("filterBar"), filterEmpty = $("filterEmpty");
  var HALF = 1600;
  /* Yaw convention (applyCam rotates the world by -yaw): yaw 0 faces the
     clothing wall (north, -z), -90 faces caps (east, +x), +90 faces bags
     (west, -x), 180 faces shoes (south, +z). Overview stands north of the
     room center looking SSW (yaw 168): shoes center, caps left, bags right,
     and the corner pillars frame the view instead of bisecting it. */
  var WALK_ORDER = ["caps", "clothing", "bags", "overview", "shoes"];
  var STATION_YAW = { overview: 168, caps: -90, clothing: 0, bags: 90, shoes: 180 };
  var cam = { x: 900, y: 0, z: -900, yaw: -160, pitch: 0 };
  var roomP = 1100; // current CSS perspective (set by layoutRoom)
  var lookYaw = 0, lookPitch = 0, bobY = 0;
  var stations = {};
  var walking = false, walkAnim = null, settleAnim = null;
  var dragActive = false, dragMoved = false, startX = null, startY = 0, lastX = 0, lastY = 0, lastT = 0;
  var downT = 0, downId = null;
  var yawVel = 0, overshoot = 0;
  var DRAG_THRESHOLD = 6, LOOK_LIMIT = 35;

  function normAngle(a) { a = ((a % 360) + 360) % 360; return a > 180 ? a - 360 : a; }
  function easeInOut(x) { return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function layoutRoom() {
    var vw = scene.clientWidth || window.innerWidth;
    var vh = scene.clientHeight || window.innerHeight;
    var WW = Math.round(clamp(vw * 1.9, 880, 1900));
    // Wall height follows the viewport aspect (bounded) so the wall fills
    // >=88% of the limiting dimension at a station. Phones get a taller wall
    // (height-limited fill ~90%, width overfills and look-drag reveals edges).
    var WH = Math.round(WW * clamp((vh / vw) * 0.94, 0.46, vw < 640 ? 1.35 : 0.72));
    var P = Math.round(clamp(vw * 0.7, vw < 640 ? 300 : 420, 1100));
    var root = document.documentElement.style;
    root.setProperty("--wall-w", WW + "px");
    root.setProperty("--wall-vis-w", (WW + 120) + "px"); // visual wall overlaps corners (no seam/bleed)
    root.setProperty("--wall-h", WH + "px");
    root.setProperty("--half", HALF + "px");
    root.setProperty("--u", (WW / 100) + "px");
    scene.style.perspective = P + "px";
    // CSS perspective: rendered fraction f = W*P / ((P + d) * vw), where d is
    // the camera-to-wall distance. (The old formula omitted the +P term, so
    // stations rendered at roughly half the intended size.)
    function distFor(fw, fh) { return Math.max(WW * P / (vw * fw) - P, WH * P / (vh * fh) - P); }
    var phone = vw < 640;
    // Phones: grid stations fit all 4 columns inside the screen width
    // (content ≈ 96% of vw); the clothing station stands closer so the
    // coverflow center jacket fills the screen and side jackets peek.
    var d = phone ? distFor(0.98, 0.62) : distFor(0.95, 0.92);
    d = clamp(d, 40, HALF * 1.3);
    var dCloth = phone ? clamp(WW * P / (vw * 2.0) - P, 40, HALF * 1.3) : d;
    roomP = P;
    stations = {
      // Measured with a CSS-3D projection simulator: at 1920x1000 shoes 100%,
      // caps 84%, bags 75% visible; corner pillars at 24%/70% of width
      // (off-center); at 390x844 shoes fill the view, pillar at 94%.
      overview: phone
        ? { x: 360, y: 40, z: -950, yaw: 166, pitch: -15 }
        : { x: 500, y: 0, z: -1200, yaw: STATION_YAW.overview, pitch: -6.5 },
      clothing: { x: 0, y: 0, z: -HALF + dCloth, yaw: STATION_YAW.clothing, pitch: 0 },
      caps: { x: HALF - d, y: 0, z: 0, yaw: STATION_YAW.caps, pitch: 0 },
      shoes: { x: 0, y: 0, z: HALF - d, yaw: STATION_YAW.shoes, pitch: 0 },
      bags: { x: -HALF + d, y: 0, z: 0, yaw: STATION_YAW.bags, pitch: 0 }
    };
    if (!walking) {
      var st = stations[state.view] || stations.overview;
      cam.x = st.x; cam.y = st.y; cam.z = st.z; cam.yaw = st.yaw;
    }
    applyCam();
  }
  function applyCam() {
    world.style.transform =
      "rotateX(" + (cam.pitch + lookPitch).toFixed(2) + "deg) " +
      "rotateY(" + (-(cam.yaw + lookYaw)).toFixed(2) + "deg) " +
      "translate3d(" + (-cam.x).toFixed(1) + "px," + (-(cam.y + bobY)).toFixed(1) + "px," + (-cam.z).toFixed(1) + "px)";
  }
  function setCamToStation(name) {
    var st = stations[name]; if (!st) return;
    cam.x = st.x; cam.y = st.y; cam.z = st.z; cam.yaw = st.yaw; cam.pitch = st.pitch || 0;
    lookYaw = 0; lookPitch = 0; bobY = 0;
    applyCam();
  }

  function walkTo(name, done) {
    var target = stations[name]; if (!target) return;
    if (walkAnim) cancelAnimationFrame(walkAnim);
    if (settleAnim) cancelAnimationFrame(settleAnim);
    state.view = name;
    if (name !== "overview") hero.classList.add("hidden-hero");
    filterBar.hidden = true; filterEmpty.hidden = true;
    updateNav();
    if (reducedMotion) {
      walking = false; setCamToStation(name); settleView();
      if (done) done();
      return;
    }
    walking = true;
    var from = { x: cam.x, y: cam.y, z: cam.z, yaw: cam.yaw + lookYaw, pitch: cam.pitch + lookPitch };
    lookYaw = 0; lookPitch = 0;
    // Path control point: midpoint pulled toward room center so the walk arcs through the room.
    var mx = (from.x + target.x) / 2 * 0.55, mz = (from.z + target.z) / 2 * 0.55;
    var dist = Math.hypot(target.x - from.x, target.z - from.z);
    var dur = clamp(900 + dist * 0.24, 900, 1750);
    var yawDelta = normAngle(target.yaw - from.yaw);
    var start = performance.now(), faded = false;
    $("sceneShimmer").classList.remove("on"); void $("sceneShimmer").offsetWidth;
    $("sceneShimmer").classList.add("on");
    function step(now) {
      var p = Math.min(1, (now - start) / dur);
      var e = easeInOut(p);
      var q = 1 - e;
      cam.x = q * q * from.x + 2 * q * e * mx + e * e * target.x;
      cam.z = q * q * from.z + 2 * q * e * mz + e * e * target.z;
      cam.yaw = normAngle(from.yaw + yawDelta * e);
      cam.pitch = from.pitch + ((target.pitch || 0) - from.pitch) * e;
      bobY = Math.sin(p * Math.PI * 3) * 5 * (1 - p * 0.35);
      applyCam();
      if (p > 0.42 && !faded) { faded = true; $("sceneFade").classList.add("on"); }
      if (p > 0.62 && faded) { faded = false; $("sceneFade").classList.remove("on"); }
      if (p < 1) { walkAnim = requestAnimationFrame(step); }
      else {
        walking = false; bobY = 0;
        setCamToStation(name);
        $("sceneFade").classList.remove("on");
        settleView();
        if (done) done();
      }
    }
    walkAnim = requestAnimationFrame(step);
  }
  function goToWall(wall) { walkTo(wall); }
  function goOverview() { walkTo("overview"); }
  function walkStep(dir) {
    var i = WALK_ORDER.indexOf(state.view);
    if (i < 0) i = 0;
    var n = WALK_ORDER.length;
    walkTo(WALK_ORDER[((i + dir) % n + n) % n]);
  }

  function settleView() {
    if (state.view === "overview") {
      hero.classList.remove("hidden-hero");
      filterBar.hidden = true; filterEmpty.hidden = true;
    } else {
      hero.classList.add("hidden-hero");
      renderFilters();
    }
    updateNav();
  }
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

  /* Drag = look around from the current station (yaw ±35°, pitch ±8°).
     A long drag past the look limit walks to the adjacent station.
     Taps are handled explicitly on pointerup (movement ≤6px): native click
     delivery through CSS-3D transformed layers proved unreliable for mouse
     and touch, so the tap handler is authoritative and resolves its target
     via the event target chain, then document.elementFromPoint, then a
     geometric rect fallback. Native click handlers stay as the keyboard
     path (Enter/Space produce detail===0 clicks, never suppressed) and as
     a fallback when tap resolution finds nothing. No pointer capture is
     taken: capture retargets events to the scene and breaks hit targets. */

  /* TAP-RESOLVER-BEGIN */
  /* Wall planes in room coordinates (x east+, z south+): inward normal and
     wall center. A wall counts as facing when the CSS perspective plane
     test passes: the viewer (persp px behind the camera along the view
     axis) is on the normal side of the wall plane AND the wall center is
     in front of the viewer plane. Tap resolution is scoped to facing
     walls so a back-facing wall's projected rects can never win a tap
     meant for the wall on screen (the caps<->bags crossed-click bug). */
  var WALL_PLANES = {
    clothing: { n: [0, 1], c: [0, -1600] },
    caps: { n: [-1, 0], c: [1600, 0] },
    shoes: { n: [0, -1], c: [0, 1600] },
    bags: { n: [1, 0], c: [-1600, 0] }
  };
  function facingWalls(yawDeg, camX, camZ, persp) {
    var r = yawDeg * Math.PI / 180;
    var vx = camX + persp * Math.sin(r), vz = camZ + persp * Math.cos(r);
    var out = [];
    for (var w in WALL_PLANES) {
      var pl = WALL_PLANES[w];
      var dot = pl.n[0] * (vx - pl.c[0]) + pl.n[1] * (vz - pl.c[1]);
      var rx = pl.c[0] - camX, rz = pl.c[1] - camZ;
      var cz = rx * Math.sin(r) + rz * Math.cos(r); // center depth in camera space
      if (dot > 30 && cz < persp - 50) out.push(w);
    }
    return out;
  }
  /* Pick the winning geometric candidate: only walls in okWalls (or wall-less
     candidates) qualify; the active station's wall outranks other facing
     walls; then smallest rect, then highest z. */
  function pickTapCandidate(cands, okWalls, activeWall) {
    var pool = (cands || []).filter(function (c) {
      return c && (!c.wall || !okWalls || okWalls.indexOf(c.wall) >= 0);
    });
    pool.sort(function (a, b) {
      var pa = activeWall && a.wall === activeWall ? 0 : 1;
      var pb = activeWall && b.wall === activeWall ? 0 : 1;
      if (pa !== pb) return pa - pb;
      if (a.area !== b.area) return a.area - b.area;
      return (b.z || 0) - (a.z || 0);
    });
    return pool.length ? pool[0] : null;
  }
  function resolveTapAction(chain, movePx, durMs, okWalls) {
    if (!chain || movePx > 6 || durMs > 800) return null;
    for (var i = 0; i < chain.length; i++) {
      var d = chain[i]; if (!d) continue;
      if (d.overlay) return null;
      if (d.wall && okWalls && okWalls.indexOf(d.wall) < 0) continue; // back-facing wall: never wins
      if (d.heart) return { type: "heart", id: d.heart };
      if (d.arrow) return { type: "arrow", dir: d.arrow === "next" ? 1 : -1 };
      if (d.caption) return { type: "caption" };
      if (d.chip) return { type: "chip", wall: d.chip };
      if (d.open) return { type: "open", id: d.open, cf: (d.cf === undefined || d.cf === null || d.cf === "") ? null : +d.cf, wall: d.wall || null };
    }
    return null;
  }
  /* TAP-RESOLVER-END */
  window.__roeiaTap = { resolveTapAction: resolveTapAction, facingWalls: facingWalls, pickTapCandidate: pickTapCandidate };

  /* Walls a tap may legitimately hit right now: geometrically facing walls
     plus the current station's wall (always acceptable at its station). */
  function acceptableWalls() {
    var ok = facingWalls(cam.yaw + lookYaw, cam.x, cam.z, roomP);
    if (state.view !== "overview" && ok.indexOf(state.view) < 0) ok.push(state.view);
    return ok;
  }
  /* Native-click guard mirroring the tap scoping (keyboard clicks pass). */
  function wallClickAllowed(el, e) {
    if (e && e.detail === 0) return true;
    var w = el && el.closest ? el.closest(".wall") : null;
    if (!w) return true;
    return acceptableWalls().indexOf(w.dataset.wall) >= 0;
  }

  function tapDescriptor(el) {
    if (!el || el === scene || !el.dataset) return null;
    var d = {};
    if (el.dataset.open) d.open = el.dataset.open;
    if (el.dataset.cf !== undefined) d.cf = el.dataset.cf;
    if (el.dataset.heart) d.heart = el.dataset.heart;
    if (el.dataset.chip) d.chip = el.dataset.chip;
    if (el.id === "cfPrev") d.arrow = "prev";
    if (el.id === "cfNext") d.arrow = "next";
    if (el.id === "cfCaptionBtn") d.caption = true;
    if (el.classList && (el.classList.contains("filter-bar") || el.classList.contains("pill-nav") || el.classList.contains("hero"))) d.overlay = true;
    var wallEl = el.closest ? el.closest(".wall") : null;
    if (wallEl) d.wall = wallEl.dataset.wall;
    return d;
  }
  function tapChainFrom(el) {
    var chain = [], node = el;
    while (node && node !== scene && node !== document.body) {
      var d = tapDescriptor(node);
      if (d && (d.open || d.heart || d.chip || d.arrow || d.caption || d.overlay)) chain.push(d);
      node = node.parentElement;
    }
    return chain;
  }
  function tapChainGeometric(x, y, okWalls, activeWall) {
    var els = scene.querySelectorAll("[data-open],[data-heart],[data-chip],#cfPrev,#cfNext,#cfCaptionBtn");
    var cands = [];
    els.forEach(function (el) {
      if (el.style && el.style.pointerEvents === "none") return;
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      if (x < r.left - 2 || x > r.right + 2 || y < r.top - 2 || y > r.bottom + 2) return;
      var wallEl = el.closest ? el.closest(".wall") : null;
      cands.push({
        ref: el,
        wall: wallEl ? wallEl.dataset.wall : null,
        area: r.width * r.height,
        z: parseInt(el.style.zIndex || "0", 10) || 0
      });
    });
    var best = pickTapCandidate(cands, okWalls, activeWall);
    return best ? tapChainFrom(best.ref) : [];
  }
  function resolveTapAt(x, y, target, movePx, durMs, scoped) {
    var okWalls = scoped ? acceptableWalls() : null;
    var activeWall = state.view !== "overview" ? state.view : null;
    var action = resolveTapAction(tapChainFrom(target), movePx, durMs, okWalls);
    if (action) return action;
    var hit = document.elementFromPoint(x, y);
    if (hit && hit !== target) {
      action = resolveTapAction(tapChainFrom(hit), movePx, durMs, okWalls);
      if (action) return action;
    }
    return resolveTapAction(tapChainGeometric(x, y, okWalls, activeWall), movePx, durMs, okWalls);
  }
  function executeTapAction(action) {
    if (!action) return false;
    if (action.type === "heart") { toggleWishlist(action.id); return true; }
    if (action.type === "arrow") { cfStep(action.dir); return true; }
    if (action.type === "caption") {
      var cur = cfList[Math.round(state.cfPos)];
      if (cur) { openDetail(cur.id, cfList); return true; }
      return false;
    }
    if (action.type === "chip") { goToWall(action.wall); return true; }
    if (action.type === "open") {
      if (action.cf !== null && action.wall === "clothing") {
        if (action.cf === Math.round(state.cfPos)) openDetail(action.id, cfList);
        else { state.cfPos = action.cf; layoutCoverflow(true); }
        return true;
      }
      openDetail(action.id, filteredProducts(action.wall || state.view));
      return true;
    }
    return false;
  }

  var suppressNextClick = false, suppressTimer = null;
  function armClickSuppressor() {
    suppressNextClick = true;
    if (suppressTimer) clearTimeout(suppressTimer);
    suppressTimer = setTimeout(function () { suppressNextClick = false; }, 600);
  }
  /* The suppressor lives on document, not scene: the tap's native click is
     hit-tested after the tap action runs, so when the action opens the
     product sheet the click can land on the sheet's own buttons (outside
     .scene) and must still be swallowed. */
  document.addEventListener("click", function (e) {
    if (!suppressNextClick) return;
    if (e.detail === 0) return; // keyboard-generated click: always honor
    suppressNextClick = false;
    e.preventDefault(); e.stopPropagation();
  }, true);
  var lastPointerType = "mouse";
  scene.addEventListener("pointerdown", function (e) {
    if (walking) return;
    if (e.isPrimary === false) return;
    if (e.button !== undefined && e.button !== 0) return;
    if (e.target.closest(".pill-nav,.filter-bar,.hero")) return;
    lastPointerType = e.pointerType || "mouse";
    startX = e.clientX; startY = e.clientY; lastX = e.clientX; lastY = e.clientY;
    lastT = performance.now(); downT = lastT; downId = e.pointerId;
    dragActive = false; dragMoved = false; yawVel = 0; overshoot = 0;
    if (settleAnim) cancelAnimationFrame(settleAnim);
  });
  scene.addEventListener("pointermove", function (e) {
    if (startX === null || e.buttons === 0 || walking) return;
    if (downId !== null && e.pointerId !== downId) return;
    var dx = e.clientX - lastX, dy = e.clientY - lastY;
    var totalDx = e.clientX - startX, totalDy = e.clientY - startY;
    if (!dragActive) {
      if (Math.abs(totalDx) <= DRAG_THRESHOLD && Math.abs(totalDy) <= DRAG_THRESHOLD) return;
      dragActive = true; dragMoved = true;
      scene.classList.add("dragging");
    }
    var now = performance.now(), dt = Math.max(1, now - lastT);
    var dYaw = -dx * 0.07;
    var newLook = lookYaw + dYaw;
    if (newLook > LOOK_LIMIT) { overshoot += (newLook - LOOK_LIMIT) / 0.07; newLook = LOOK_LIMIT; }
    else if (newLook < -LOOK_LIMIT) { overshoot += (-LOOK_LIMIT - newLook) / 0.07; newLook = -LOOK_LIMIT; }
    else overshoot = Math.max(0, overshoot - Math.abs(dx));
    yawVel = dYaw / dt;
    lookYaw = newLook;
    lookPitch = clamp(lookPitch + dy * 0.04, -8, 8);
    lastX = e.clientX; lastY = e.clientY; lastT = now;
    applyCam();
    // Touch swipes are short (screen width), so the walk triggers sit lower
    // for touch: a brisk flick or a shorter push past the look edge walks.
    if (overshoot > (lastPointerType === "touch" ? 60 : 130)) {
      var dir = lookYaw > 0 ? 1 : -1;
      startX = null; dragActive = false;
      scene.classList.remove("dragging");
      walkStep(dir);
    }
  });
  function endDrag(e) {
    if (startX === null) return;
    if (e && e.pointerId !== undefined && downId !== null && e.pointerId !== downId) return;
    var wasDrag = dragActive;
    var sx = startX, sy = startY;
    startX = null; dragActive = false; downId = null;
    scene.classList.remove("dragging");
    if (!wasDrag) {
      // Tap (≤6px, sane duration): the tap handler is authoritative. The
      // native click that follows is suppressed only when an action ran;
      // otherwise it proceeds as a fallback.
      if (e && e.type === "pointerup" && !walking) {
        var movePx = Math.hypot(e.clientX - sx, e.clientY - sy);
        var durMs = performance.now() - downT;
        var action = resolveTapAt(e.clientX, e.clientY, e.target, movePx, durMs, true);
        if (executeTapAction(action)) armClickSuppressor();
        else if (resolveTapAt(e.clientX, e.clientY, e.target, movePx, durMs, false)) {
          // Only a back-facing wall matched: swallow the native click so it
          // cannot open the opposite wall's product.
          armClickSuppressor();
        }
      }
      return;
    }
    armClickSuppressor();
    if (walking) return;
    // A fast flick toward a look edge walks to the adjacent station.
    var flickVel = lastPointerType === "touch" ? 0.12 : 0.22;
    var flickLook = lastPointerType === "touch" ? 16 : 20;
    if (Math.abs(yawVel) > flickVel && Math.abs(lookYaw) > flickLook) {
      walkStep(lookYaw > 0 ? 1 : -1);
      return;
    }
    settleLook();
  }
  function settleLook() {
    if (reducedMotion) { lookYaw = 0; lookPitch = 0; applyCam(); return; }
    var fromYaw = lookYaw, fromPitch = lookPitch, start = performance.now(), dur = 420;
    function step(now) {
      var p = Math.min(1, (now - start) / dur);
      var e = 1 - Math.pow(1 - p, 3);
      lookYaw = fromYaw * (1 - e); lookPitch = fromPitch * (1 - e);
      applyCam();
      if (p < 1) settleAnim = requestAnimationFrame(step);
    }
    settleAnim = requestAnimationFrame(step);
  }
  scene.addEventListener("pointerup", endDrag);
  scene.addEventListener("pointercancel", endDrag);
  window.addEventListener("pointerup", endDrag);
  window.addEventListener("pointercancel", endDrag);

  var wheelLock = false;
  scene.addEventListener("wheel", function (e) {
    e.preventDefault();
    if (walking) return;
    var d = e.deltaY + e.deltaX;
    if (Math.abs(d) < 8) return;
    // Wheel over the clothing coverflow steps jackets; elsewhere it walks.
    if (state.view === "clothing" && e.target.closest && e.target.closest(".coverflow")) {
      if (wheelLock) return;
      wheelLock = true; setTimeout(function () { wheelLock = false; }, 320);
      cfStep(d > 0 ? 1 : -1);
      return;
    }
    if (wheelLock) return;
    wheelLock = true; setTimeout(function () { wheelLock = false; }, 500);
    walkStep(d > 0 ? 1 : -1);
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
  /* ---------------- Product visuals: model renders on tiles, stock photo
     only as the modal's under-3D fallback (SVG art behind both) ---------------- */
  function photoURL(base, w) {
    if (!base) return "";
    if (base.indexOf("thumbs/") === 0) return base; // local model render, no CDN params
    if (base.indexOf("unsplash") >= 0) return base + "?auto=format&fit=crop&w=" + w + "&h=" + w + "&q=70";
    return base + "?auto=compress&cs=tinysrgb&w=" + w + "&h=" + w + "&fit=crop";
  }
  /* Stock-photo base for the modal fallback only (never used on tiles). */
  function stockBaseFor(p, colorId) {
    if (p.photoColors && p.photoColors[colorId]) return p.photoColors[colorId];
    return p.photoFallback || p.photo || "";
  }
  /* Color treatment when the selected variant has no photo of its own:
     a soft-light overlay in the variant color + a matching filter shift. */
  function tintFor(p, colorId) {
    if (p.photoColors && p.photoColors[colorId]) return null;
    if (colorId === p.colors[0]) return p.photoTint ? p.photoTint : null;
    return colorId;
  }
  function tintFilter(colorId) {
    if (colorId === "black") return "brightness(.5) contrast(1.06) saturate(.35)";
    if (colorId === "white") return "brightness(1.28) saturate(.3) contrast(.96)";
    if (colorId === "grey") return "saturate(.22) brightness(1.03)";
    if (colorId === "navy") return "brightness(.82) saturate(1.05)";
    if (colorId === "burgundy") return "brightness(.86) saturate(1.08)";
    if (colorId === "sage") return "brightness(1.06) saturate(.8)";
    return "saturate(1.08)";
  }
  function visualHTML(p, colorId, mode) {
    /* Tiles/coverflow/thumbs show ONLY the model render (p.photo, already
       in the default color — no tint/filter/pos treatment). The modal
       ("detail") keeps the stock photo underneath the 3D layer with its
       full tint treatment, visible only until the model renders or if
       WebGL fails. A missing render falls back to the stock photo. */
    var detail = mode === "detail";
    /* Cart lines show the CHOSEN variant's own render; wall tiles,
       coverflow, search and suggestions keep the default-color render. */
    var base = detail ? stockBaseFor(p, colorId)
      : mode === "cart" ? "thumbs/variants/" + p.id + "-" + colorId + ".png"
      : (p.photo || "");
    var svg = art(p.kind, colorId);
    if (!base) return svg;
    var w = mode === "thumb" ? 400 : 700;
    var tint = detail ? tintFor(p, colorId) : null;
    /* Products whose base photo sits far from the default variant color get
       a stronger tint overlay so the fallback reads the right color. */
    var tintStrong = tint && tint === p.photoTint && p.photoTintStrong;
    var loadAttrs = detail ? 'loading="eager" fetchpriority="high"' : 'loading="lazy"';
    var styleParts = [];
    if (detail && p.photoPos) styleParts.push("object-position:" + p.photoPos);
    if (tint) {
      /* photoFilter overrides the generic tint filter for bases whose own
         saturation/hue sit too far from the default variant color. */
      var filter = tint === p.photoTint && p.photoFilter ? p.photoFilter : tintFilter(tint);
      styleParts.push("filter:" + filter);
    }
    /* Fallback chain: cart variant render -> default render -> stock photo. */
    var fbTarget = mode === "cart" ? (p.photo || p.photoFallback) : p.photoFallback;
    var fbAttrs = (!detail && fbTarget)
      ? ' data-fb="' + photoURL(fbTarget, w) + '" onerror="if(this.dataset.fb){this.src=this.dataset.fb;this.removeAttribute(\'data-fb\')}else{this.classList.add(\'ph-failed\')}"'
      : ' onerror="this.classList.add(\'ph-failed\')"';
    return '<span class="ph-wrap"><span class="ph-fallback">' + svg + "</span>" +
      '<img class="ph-img' + (detail ? "" : " ph-render") + '" src="' + photoURL(base, w) + '" alt="" ' + loadAttrs + ' decoding="async" draggable="false"' +
      (styleParts.length ? ' style="' + styleParts.join(";") + '"' : "") +
      fbAttrs + ">" +
      (tint ? '<span class="ph-tint" style="background:' + colorHex(tint) + (tintStrong ? ";opacity:.85" : "") + '"></span>' : "") +
      "</span>";
  }
  function tileHTML(p) {
    var dot = p.stock === "ok" ? "" : (p.stock === "low" ? " low" : " out");
    return '<div class="tile-wrap' + (p.stock === "out" ? " soldout" : "") + '">' +
      '<button class="tile" type="button" data-open="' + p.id + '" aria-label="' + pName(p) + '">' +
      '<span class="stock-dot' + dot + '"></span>' +
      (p.model ? '<span class="badge-3d" aria-hidden="true">3D</span>' : "") +
      '<span class="tile-art">' + visualHTML(p, p.colors[0], "tile") + "</span>" +
      '<span class="tile-meta"><span class="tile-name">' + pName(p) + '</span>' +
      '<span class="tile-price">' + fmtPrice(p.price) + "</span></span></button>" +
      heartBtnHTML(p) + "</div>";
  }
  function chevSVG() {
    return '<svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }
  function wallChipHTML(cat) {
    var c = CATS.find(function (x) { return x.id === cat; });
    var n = catProducts(cat).length;
    return '<button class="wall-chip" type="button" data-chip="' + cat + '">' +
      (state.lang === "ar" ? c.ar : c.en) +
      ' <span class="count">' + fmtNum(n) + " " + t("pieces") + '</span><span aria-hidden="true">' + (state.lang === "ar" ? "←" : "→") + "</span></button>";
  }
  function bindChips(wall) {
    wall.querySelectorAll("[data-chip]").forEach(function (b) {
      b.addEventListener("click", function (e) { if (wallClickAllowed(b, e)) goToWall(b.dataset.chip); });
    });
  }
  function renderGridWall(cat) {
    var wall = document.querySelector('.wall[data-wall="' + cat + '"]');
    var list = filteredProducts(cat);
    var boardClass = cat === "caps" ? "pegboard" : (cat === "shoes" ? "metal-grid" : "cubbies");
    var cells = list.slice(0, 12).map(tileHTML);
    while (cells.length < 12) cells.push('<div class="tile-empty" aria-hidden="true"><span class="empty-mark">' + logoMarkSVG("empty-logo") + '</span><span class="empty-soon">' + t("comingSoon") + "</span></div>");
    wall.innerHTML = '<div class="wall-sign" aria-hidden="true">' + logoLockupHTML() + "</div>" +
      wallChipHTML(cat) +
      '<div class="grid-wall ' + boardClass + '">' + cells.join("") + "</div>";
    bindWallEvents(wall);
    bindChips(wall);
  }

  /* Clothing coverflow */
  var cfList = [];
  function renderClothing() {
    var wall = document.querySelector('.wall[data-wall="clothing"]');
    cfList = filteredProducts("clothing");
    state.cfPos = Math.min(state.cfPos, Math.max(0, cfList.length - 1));
    var items = cfList.map(function (p, i) {
      return '<button class="cf-item" type="button" data-cf="' + i + '" data-open="' + p.id + '" aria-label="' + pName(p) + '">' +
        '<svg class="hanger" viewBox="0 0 44 20" aria-hidden="true"><path d="M22 1 a3.2 3.2 0 1 1 3.2 3.2 L41 18 L3 18 Z" fill="none" stroke="#3A3A40" stroke-width="2.2"/></svg>' +
        '<span class="cf-art">' + visualHTML(p, p.colors[0], "cf") + "</span></button>";
    }).join("");
    wall.innerHTML = '<div class="wall-sign big" aria-hidden="true">' + logoLockupHTML() + "</div>" +
      wallChipHTML("clothing") +
      '<div class="coverflow-wrap"><div class="rail"></div>' +
      '<div class="coverflow" id="coverflow">' + items + "</div>" +
      '<div class="cf-caption"><button type="button" id="cfCaptionBtn"><span class="cf-name" id="cfName"></span><br><span class="cf-price" id="cfPrice"></span></button></div>' +
      '<div class="cf-arrows"><button class="cf-arrow prev" id="cfPrev" type="button" aria-label="prev">' + chevSVG() + '</button>' +
      '<button class="cf-arrow next" id="cfNext" type="button" aria-label="next">' + chevSVG() + '</button></div></div>';
    layoutCoverflow(false);
    bindCoverflow();
  }
  function cfStepPx() {
    var el = document.querySelector(".cf-item");
    var w = el ? el.offsetWidth : 200;
    return Math.max(92, Math.round(w * 0.72));
  }
  function layoutCoverflow(animate) {
    var items = document.querySelectorAll(".cf-item");
    var step = cfStepPx();
    var n = items.length;
    items.forEach(function (el, i) {
      var d = i - state.cfPos;
      if (n > 1) { d = ((d % n) + n) % n; if (d > n / 2) d -= n; } // loop: neighbors wrap on both sides
      var ad = Math.abs(d);
      var tx = d * step, ry = Math.max(-52, Math.min(52, -d * 36)), tz = -ad * 110;
      var sc = 1 - Math.min(0.3, ad * 0.08);
      el.classList.toggle("no-trans", !animate);
      el.style.transform = "translateX(calc(-50% + " + tx + "px)) translateZ(" + tz + "px) rotateY(" + ry + "deg) scale(" + sc + ")";
      el.style.opacity = ad > 3.4 ? "0" : String(1 - Math.min(0.42, ad * 0.13));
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
    // No coverflow drag: drags anywhere (including on jackets) bubble to the
    // scene drag-look. Jackets change via arrows, side clicks, wheel, keys.
    cf.querySelectorAll(".cf-item").forEach(function (item) {
      item.addEventListener("click", function (e) {
        if (!wallClickAllowed(item, e)) return;
        var i = +item.dataset.cf;
        if (i === Math.round(state.cfPos)) { openDetail(item.dataset.open, cfList); }
        else { state.cfPos = i; layoutCoverflow(true); }
      });
    });
    var capBtn = $("cfCaptionBtn");
    if (capBtn) capBtn.addEventListener("click", function (e) {
      if (!wallClickAllowed(capBtn, e)) return;
      var cur = cfList[Math.round(state.cfPos)];
      if (cur) openDetail(cur.id, cfList);
    });
    $("cfPrev").addEventListener("click", function (e) { if (wallClickAllowed($("cfPrev"), e)) cfStep(-1); });
    $("cfNext").addEventListener("click", function (e) { if (wallClickAllowed($("cfNext"), e)) cfStep(1); });
    // Chevron direction is handled in CSS (SVG flipped by dir + prev/next role).
  }
  function cfStep(d) {
    var n = cfList.length; if (!n) return;
    state.cfPos = ((Math.round(state.cfPos) + d) % n + n) % n; // wraps around
    layoutCoverflow(true);
  }

  function bindWallEvents(wall) {
    wall.querySelectorAll("[data-open]:not(.cf-item)").forEach(function (el) {
      el.addEventListener("click", function (e) {
        if (!wallClickAllowed(el, e)) return;
        openDetail(el.dataset.open, filteredProducts(wall.dataset.wall));
      });
    });
    wall.querySelectorAll("[data-heart]").forEach(function (b) {
      b.addEventListener("click", function (e) {
        if (!wallClickAllowed(b, e)) return;
        e.stopPropagation(); toggleWishlist(b.dataset.heart);
      });
    });
  }
  function renderAllWalls() {
    renderClothing();
    renderGridWall("caps"); renderGridWall("bags"); renderGridWall("shoes");
    if (state.view !== "overview") {
      var list = filteredProducts(state.view);
      filterEmpty.hidden = list.length > 0;
      filterEmpty.textContent = t("filterEmpty");
    }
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

  /* ---------------- Try-on («جرّب على مقاسك») ---------------- */
  var pendingTryOnShow = null;
  function outfitPayload(outfit) {
    var out = {};
    (window.RoeiaTryOnLogic ? window.RoeiaTryOnLogic.SECTIONS : ["clothing", "caps", "shoes", "bags"]).forEach(function (s) {
      var piece = outfit && outfit[s];
      out[s] = piece ? { product: byId(piece.id), color: piece.color } : null;
      if (out[s] && !out[s].product) out[s] = null;
    });
    return out;
  }
  function shownOutfit() { return state.outfitPreview || state.outfit; }
  function requestTryOnShow(p, color) {
    var payload = outfitPayload(shownOutfit());
    if (window.RoeiaTryOn) { pendingTryOnShow = null; window.RoeiaTryOn.show(p, color, state.tryon.meas, payload); }
    else pendingTryOnShow = { product: p, color: color };
  }
  window.__roeiaOnTryOnReady = function () {
    if (pendingTryOnShow && !$("detailOverlay").hidden && state.detail.viewMode === "tryon") {
      var q = pendingTryOnShow; pendingTryOnShow = null;
      window.RoeiaTryOn.show(q.product, q.color, state.tryon.meas, outfitPayload(shownOutfit()));
    }
  };
  /* The main product is always the committed piece of its section —
     unless the visitor explicitly removed it (v17 × button). */
  state.outfitSuppressed = {};
  function syncMainToOutfit() {
    var p = detailProduct(); if (!p) return;
    if (state.outfitSuppressed[p.cat] === p.id) return;
    state.outfit[p.cat] = { id: p.id, color: state.detail.color };
  }
  function removePiece(section) {
    var cur = state.outfit[section];
    if (cur) state.outfitSuppressed[section] = cur.id;
    state.outfitPreview = null;
    state.outfit = window.RoeiaTryOnLogic.dressPiece(state.outfit, section, null);
    dressOutfit(state.outfit);
  }
  function setOutfitPieceColor(section, color) {
    state.outfit = window.RoeiaTryOnLogic.dressPieceColor(state.outfit, section, color);
    var piece = state.outfit[section];
    var p = detailProduct();
    if (piece && p && piece.id === p.id) {
      state.detail.color = color; saveSelection();
      renderDetail(); return;
    }
    if (window.RoeiaTryOn) window.RoeiaTryOn.setPieceColor(section, color);
    renderOutfitUI();
  }
  function pieceColorFor(p) {
    var sel = state.selections[p.id];
    return sel && p.colors.indexOf(sel.color) >= 0 ? sel.color : p.colors[0];
  }
  function dressOutfit(outfit) {
    if (window.RoeiaTryOn) window.RoeiaTryOn.setOutfit(outfitPayload(outfit));
    renderOutfitUI();
  }
  function previewPiece(section, p) {
    if (!window.matchMedia("(pointer:fine)").matches) return; // touch: tap commits
    var cur = state.outfitPreview && state.outfitPreview[section];
    if (cur && cur.id === p.id) return; // strips rebuild under the cursor; don't loop
    state.outfitPreview = window.RoeiaTryOnLogic.dressPiece(state.outfit, section, { id: p.id, color: pieceColorFor(p) });
    dressOutfit(state.outfitPreview);
  }
  function revertPreview() {
    if (!state.outfitPreview) return;
    state.outfitPreview = null;
    dressOutfit(state.outfit);
  }
  function commitPiece(section, p) {
    state.outfitPreview = null;
    delete state.outfitSuppressed[section];
    state.outfit = window.RoeiaTryOnLogic.dressPiece(state.outfit, section, { id: p.id, color: pieceColorFor(p) });
    dressOutfit(state.outfit);
  }
  var SECTION_LABEL = { clothing: "outfitJacket", caps: "outfitCap", shoes: "outfitShoe", bags: "outfitBag" };
  function renderOutfitUI() { var shown = shownOutfit();
    // v17 outfit chips: name + color dots + × remove, plus total price.
    var chips = [];
    ["clothing", "caps", "shoes", "bags"].forEach(function (s) {
      var piece = shown[s];
      if (!piece) return;
      var prod = byId(piece.id); if (!prod) return;
      var dots = prod.colors.map(function (c) {
        return '<button class="odot' + (c === piece.color ? " active" : "") + '" type="button" data-odot="' + s + ":" + c + '" style="background:' + colorHex(c) + '" aria-label="' + colorName(c) + '" title="' + colorName(c) + '"></button>';
      }).join("");
      chips.push('<span class="ochip' + (prod.stock === "out" ? " soldout" : "") + '"><span class="ochip-name">' + t(SECTION_LABEL[s]) + ": " + displayName(prod, piece.color) + (prod.stock === "out" ? ' <span class="ochip-out">' + t("stockOut") + "</span>" : "") + '</span>' +
        '<span class="odots">' + dots + '</span>' +
        '<button class="oremove" type="button" data-oremove="' + s + '" aria-label="' + t("removePiece") + '" title="' + t("removePiece") + '">×</button></span>');
    });
    $("outfitLine").innerHTML = chips.join("");
    var tot = window.RoeiaTryOnLogic ? window.RoeiaTryOnLogic.outfitTotal(state.outfit, byId) : { total: 0, count: 0 };
    $("outfitTotal").textContent = tot.count ? t("outfitTotal").replace("{x}", fmtPrice(tot.total)) : "";
    $("outfitLine").querySelectorAll("[data-oremove]").forEach(function (b) {
      b.addEventListener("click", function () { removePiece(b.dataset.oremove); });
    });
    $("outfitLine").querySelectorAll("[data-odot]").forEach(function (b) {
      b.addEventListener("click", function () {
        var parts = b.dataset.odot.split(":");
        setOutfitPieceColor(parts[0], parts[1]);
      });
    });
    var fine = window.matchMedia("(pointer:fine)").matches;
    // v19: build the strips ONCE and update classes in place after
    // that. Rebuilding innerHTML on every hover preview removed the
    // hovered button mid-press — Chrome then dropped the pointerdown
    // entirely, so cross-section adds showed a preview chip but never
    // committed (total excluded the piece, it flew back on leave).
    // Stable buttons keep pointerdown/up, arrows and scroll intact.
    var stripsEl = $("outfitStrips");
    var needBuild = !stripsEl.dataset.built || stripsEl.dataset.lang !== state.lang;
    if (!needBuild) {
      stripsEl.querySelectorAll("[data-piece]").forEach(function (b) {
        var sl = b.dataset.slot, id = b.dataset.piece;
        b.classList.toggle("worn", !!(shown[sl] && shown[sl].id === id));
        b.classList.toggle("committed", !!(state.outfit[sl] && state.outfit[sl].id === id));
        b.classList.toggle("previewing", !!(state.outfitPreview && state.outfitPreview[sl] && state.outfitPreview[sl].id === id && !(state.outfit[sl] && state.outfit[sl].id === id)));
      });
      stripsEl.querySelectorAll("[data-ghost]").forEach(function (g) {
        g.style.display = shown[g.dataset.ghost] ? "none" : "";
      });
    }
    var savedScroll = {};
    if (needBuild) {
    stripsEl.querySelectorAll(".slot-strip").forEach(function (st) { savedScroll[st.dataset.strip] = st.scrollLeft; });
    stripsEl.innerHTML = ["clothing", "caps", "shoes", "bags"].map(function (s) {
      var btns = catProducts(s).map(function (p) {
        var wornPiece = shown[s] && shown[s].id === p.id;
        var committed = state.outfit[s] && state.outfit[s].id === p.id;
        // v18: sold-out pieces stay dressable for preview but are
        // badged — the cart payload skips them, so say so up front.
        var soldOut = p.stock === "out";
        return '<button class="slot-piece' + (wornPiece ? " worn" : "") + (committed ? " committed" : "") + (soldOut ? " soldout" : "") + '" type="button" data-slot="' + s + '" data-piece="' + p.id + '" title="' + pName(p) + (soldOut ? " — " + t("stockOut") : "") + '" aria-label="' + pName(p) + '">' +
          '<img src="' + p.photo + '" alt="" loading="lazy" draggable="false">' + (soldOut ? '<span class="slot-soldout">' + t("stockOut") + "</span>" : "") + "</button>";
      }).join("");
      var ghost = '<span class="slot-ghost" data-ghost="' + s + '"' + (shown[s] ? ' style="display:none"' : "") + ">" + t("pickPiece") + "</span>";
      return '<div class="slot-row"><span class="slot-label">' + t(SECTION_LABEL[s]) + '</span><div class="slot-wrap">' +
        '<button class="slot-arrow prev" type="button" data-strip-prev="' + s + '" aria-label="' + t("prevLabel") + '"><svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button>' +
        '<div class="slot-strip" data-strip="' + s + '">' + ghost + btns + "</div>" +
        '<button class="slot-arrow next" type="button" data-strip-next="' + s + '" aria-label="' + t("nextLabel") + '"><svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button>' +
        "</div></div>";
    }).join("");
    stripsEl.dataset.built = "1"; stripsEl.dataset.lang = state.lang;
    stripsEl.querySelectorAll(".slot-strip").forEach(function (st) {
      if (savedScroll[st.dataset.strip]) st.scrollLeft = savedScroll[st.dataset.strip];
    });
    }
    $("outfitStrips").querySelectorAll("[data-piece]").forEach(function (b) {
      var p = byId(b.dataset.piece);
      // v19: commit is DELEGATED (below), not per-button. Hover
      // previews rebuild the strips between pointerdown and
      // pointerup, replacing the pressed button — a per-button click
      // then never fires, so cross-section adds (e.g. jacket from the
      // boot dialog) showed a preview chip but never committed: the
      // outfit total excluded the piece and it flew back to its slot
      // on mouseleave.
      if (fine && !b.dataset.hoverBound) { b.dataset.hoverBound = "1"; b.addEventListener("mouseenter", function () {
        $("outfitStrips").querySelectorAll(".slot-piece.previewing").forEach(function (x) { x.classList.remove("previewing"); });
        b.classList.add("previewing");
        previewPiece(b.dataset.slot, p);
      }); }
    });
    // v19 delegated piece commit: record the pressed piece on
    // pointerdown (stable container), commit on pointerup by piece
    // id — immune to strip rebuilds mid-gesture. Keyboard clicks
    // (detail 0) commit directly; a timestamp guard prevents the
    // pointerup+click pair from double-committing.
    if (!$("outfitStrips").dataset.commitBound) {
      $("outfitStrips").dataset.commitBound = "1";
      var downPiece = null, lastCommitAt = 0, lastCommitId = null;
      var doCommit = function (slot, id) {
        var now = Date.now();
        if (id === lastCommitId && now - lastCommitAt < 400) return;
        lastCommitAt = now; lastCommitId = id;
        var p = byId(id);
        if (p) commitPiece(slot, p);
      };
      $("outfitStrips").addEventListener("pointerdown", function (e) {
        var b = e.target.closest && e.target.closest("[data-piece]");
        downPiece = b ? { slot: b.dataset.slot, id: b.dataset.piece, x: e.clientX, y: e.clientY } : null;
      });
      // pointerup on window: a layout shift between down and up
      // (preview chip growth) must not lose the commit.
      window.addEventListener("pointerup", function (e) {
        if (!downPiece) return;
        var d = downPiece; downPiece = null;
        if (Math.hypot(e.clientX - d.x, e.clientY - d.y) >= 6) return; // drag-scroll, not a tap
        var b = e.target.closest && e.target.closest("[data-piece]");
        if (b && b.dataset.piece !== d.id) return; // slid onto another piece
        doCommit(d.slot, d.id);
      });
      $("outfitStrips").addEventListener("pointercancel", function () { downPiece = null; });
      $("outfitStrips").addEventListener("click", function (e) {
        if (e.detail !== 0) return; // pointer path handled above
        var b = e.target.closest && e.target.closest("[data-piece]");
        if (b) doCommit(b.dataset.slot, b.dataset.piece);
      });
    }
    // v17 strip scroll affordances: edge arrows + drag-scroll. Arrow
    // handling is DELEGATED from the stable container on pointerdown:
    // hover previews rebuild the strips mid-gesture, which orphaned
    // per-button click handlers (down/up on different elements never
    // produce a button click) — that is why far thumbnails were hard
    // to reach. Paging is by thumbnail index via scrollIntoView,
    // immune to RTL scrollLeft sign conventions.
    if (!$("outfitStrips").dataset.arrowsBound) {
      $("outfitStrips").dataset.arrowsBound = "1";
      var pageStrip = function (b) {
        var s = b.dataset.stripPrev || b.dataset.stripNext;
        var strip = $("outfitStrips").querySelector('[data-strip="' + s + '"]');
        if (!strip) return;
        var dir = b.dataset.stripPrev ? -1 : 1;
        var btns = Array.prototype.slice.call(strip.querySelectorAll("[data-piece]"));
        if (!btns.length) return;
        var sr = strip.getBoundingClientRect();
        var vis = btns.filter(function (x) {
          var r = x.getBoundingClientRect();
          return r.left >= sr.left - 2 && r.right <= sr.right + 2;
        });
        // Instant paging computed from rects (smooth scrolling is
        // cancelled by strip rebuilds on hover previews; rect math is
        // also immune to RTL scrollLeft sign conventions).
        var target, tr, shift;
        if (dir > 0) {
          var lastVis = vis.length ? vis[vis.length - 1] : btns[0];
          target = btns[Math.min(btns.length - 1, btns.indexOf(lastVis) + 3)];
          tr = target.getBoundingClientRect();
          shift = (sr.right - 4) - tr.right;
        } else {
          var firstVis = vis.length ? vis[0] : btns[btns.length - 1];
          target = btns[Math.max(0, btns.indexOf(firstVis) - 3)];
          tr = target.getBoundingClientRect();
          shift = (sr.left + 4) - tr.left;
        }
        strip.scrollLeft = strip.scrollLeft - shift;
      };
      var lastArrowAt = 0;
      $("outfitStrips").addEventListener("pointerdown", function (e) {
        var b = e.target.closest && e.target.closest("[data-strip-prev],[data-strip-next]");
        if (!b) return;
        lastArrowAt = Date.now();
        pageStrip(b);
      });
      $("outfitStrips").addEventListener("click", function (e) {
        var b = e.target.closest && e.target.closest("[data-strip-prev],[data-strip-next]");
        if (!b || Date.now() - lastArrowAt < 400) return; // keyboard path only
        pageStrip(b);
      });
    }
    $("outfitStrips").querySelectorAll(".slot-strip").forEach(function (strip) {
      if (strip.dataset.dragBound) return;
      strip.dataset.dragBound = "1";
      var drag = null;
      strip.addEventListener("pointerdown", function (e) {
        if (e.pointerType !== "mouse") return;
        drag = { x: e.clientX, left: strip.scrollLeft, moved: false };
      });
      strip.addEventListener("pointermove", function (e) {
        if (!drag) return;
        var dx = e.clientX - drag.x;
        if (Math.abs(dx) > 6) {
          drag.moved = true;
          var rtl = document.documentElement.dir === "rtl";
          strip.scrollLeft = drag.left + (rtl ? dx : -dx);
        }
      });
      strip.addEventListener("pointerup", function () {
        if (drag && drag.moved) {
          var suppress = function (ev) { ev.stopPropagation(); ev.preventDefault(); strip.removeEventListener("click", suppress, true); };
          strip.addEventListener("click", suppress, true);
          setTimeout(function () { strip.removeEventListener("click", suppress, true); }, 250);
        }
        drag = null;
      });
      strip.addEventListener("pointercancel", function () { drag = null; });
    });
    // Revert listener lives on the stable container (strips are rebuilt
    // on every dress, which would orphan per-strip listeners).
    if (fine && !$("outfitStrips").dataset.revertBound) {
      $("outfitStrips").dataset.revertBound = "1";
      $("outfitStrips").addEventListener("mouseleave", revertPreview);
    }
    var any = ["clothing", "caps", "shoes", "bags"].some(function (s) { return state.outfit[s]; });
    $("addOutfitBtn").disabled = !any;
  }
  $("addOutfitBtn").addEventListener("click", function () {
    var payload = window.RoeiaTryOnLogic.outfitCartPayload(state.outfit, byId, function (p) {
      var r = recommendedFor(p);
      return (r && r.available) || firstAvailableSize(p);
    });
    if (!payload.lines.length) return;
    payload.lines.forEach(function (line) { addToCart(byId(line.id), line.color, line.size, line.qty); });
    // v18: never drop a piece silently (sold-out k12 vanished from the
    // cart while the total counted it).
    toast(payload.skipped.length ? t("outfitAddedPartial") : t("outfitAdded"));
    $("cartBtn").click();
  });
  var SIZE_ORDER = ["S", "M", "L", "XL", "XXL"];
  function sizeIndex(p, s) {
    if (p.cat === "shoes") return parseInt(s, 10) || 0;
    var i = SIZE_ORDER.indexOf(s);
    return i >= 0 ? i : 0;
  }
  function nearestSize(p, targetIdx, availableOnly) {
    var best = null, bestD = Infinity;
    p.sizes.forEach(function (s) {
      if (availableOnly && p.soldOut.indexOf(s) >= 0) return;
      var d = Math.abs(sizeIndex(p, s) - targetIdx);
      if (d < bestD) { bestD = d; best = s; }
    });
    return best;
  }
  /* Recommended size for a product from the visitor's measurements:
     { size: nearest size the product offers, available: nearest in stock,
       rec: raw recommendation } or null when measurements are unknown. */
  function recommendedFor(p) {
    if (!state.tryon.measKnown || !window.RoeiaTryOnLogic) return null;
    var rec = window.RoeiaTryOnLogic.recommendSizes(window.RoeiaTryOnLogic.computeBodyParams(state.tryon.meas));
    var targetIdx;
    if (p.cat === "clothing") targetIdx = SIZE_ORDER.indexOf(rec.jacket);
    else if (p.cat === "shoes") targetIdx = rec.shoeEU;
    else return { size: p.sizes[0], available: p.sizes[0], rec: rec };
    return { size: nearestSize(p, targetIdx, false), available: nearestSize(p, targetIdx, true), rec: rec };
  }
  function setViewMode(mode) { state.detail.viewMode = mode;
    if (mode === "tryon") {
      state.tryon.measKnown = true; saveTryon();
      // Entering try-on activates the size recommendation right away
      // (unless the visitor already picked a size manually).
      var p = detailProduct();
      var sel = p && state.selections[p.id];
      if (p && !(sel && sel.manual)) {
        var r = recommendedFor(p);
        if (r && r.available) state.detail.size = r.available;
      }
    }
    renderDetail();
  }
  function fmtDec(n) {
    var s = String(n);
    return fmtNum(state.lang === "ar" ? s.replace(".", "٫") : s);
  }
  function renderTryonPanel() {
    var p = detailProduct(); if (!p) return;
    var tryonMode = state.detail.viewMode === "tryon";
    document.querySelector(".detail-sheet").classList.toggle("tryon-mode", tryonMode);
    $("tryonPanel").hidden = !tryonMode;
    var tabP = $("viewTabProduct"), tabT = $("viewTabTryOn");
    tabP.classList.toggle("active", !tryonMode); tabP.setAttribute("aria-selected", tryonMode ? "false" : "true");
    tabT.classList.toggle("active", tryonMode); tabT.setAttribute("aria-selected", tryonMode ? "true" : "false");
    if (!tryonMode) return;
    renderOutfitUI();
    var m = state.tryon.meas;
    // Presets
    var presets = [
      { label: t("presetSlim"), heightCm: 172, weightKg: 58 },
      { label: t("presetAvg"), heightCm: 175, weightKg: 78 },
      { label: t("presetFull"), heightCm: 175, weightKg: 112 }
    ];
    $("measPresets").innerHTML = presets.map(function (pr, i) {
      var on = m.heightCm === pr.heightCm && m.weightKg === pr.weightKg;
      return '<button class="preset-chip' + (on ? " active" : "") + '" type="button" data-preset="' + i + '">' + pr.label + "</button>";
    }).join("");
    $("measPresets").querySelectorAll("[data-preset]").forEach(function (b) {
      b.addEventListener("click", function () {
        var pr = presets[+b.dataset.preset];
        state.tryon.meas.heightCm = pr.heightCm;
        state.tryon.meas.weightKg = pr.weightKg;
        onMeasChange();
      });
    });
    // Sliders + live value bubbles with units (v17)
    $("tryHRange").value = m.heightCm; $("tryHVal").textContent = fmtNum(m.heightCm) + " " + t("cmUnit");
    $("tryWRange").value = m.weightKg; $("tryWVal").textContent = fmtNum(m.weightKg) + " " + t("kgUnit");
    $("tryChestOn").checked = m.chestCm != null;
    $("tryChestField").hidden = m.chestCm == null;
    if (m.chestCm != null) { $("tryCRange").value = m.chestCm; $("tryCVal").textContent = fmtNum(m.chestCm) + " " + t("cmUnit"); }
    $("tryWaistOn").checked = m.waistCm != null;
    $("tryWaistField").hidden = m.waistCm == null;
    if (m.waistCm != null) { $("tryWaRange").value = m.waistCm; $("tryWaVal").textContent = fmtNum(m.waistCm) + " " + t("cmUnit"); }
    // Recommendation card
    var r = recommendedFor(p);
    var big = "";
    if (r) {
      if (p.cat === "clothing") big = t("recJacket").replace("{x}", r.size);
      else if (p.cat === "shoes") big = t("recShoe").replace("{x}", fmtNum(r.size));
      else if (p.cat === "bags") big = t("recBag").replace("{x}", t(r.rec.bagSize === "small" ? "bagSmall" : r.rec.bagSize === "large" ? "bagLarge" : "bagMedium"));
      else big = t("recCap");
      $("recSub").textContent = t("recSub")
        .replace("{c}", fmtNum(r.rec.chestCm)).replace("{w}", fmtNum(r.rec.waistCm)).replace("{b}", fmtDec(r.rec.bmi));
      $("recWhy").textContent = m.chestCm != null
        ? t("recWhyMeasured").replace("{c}", fmtNum(m.chestCm))
        : t("recWhyEst");
    }
    $("recBig").textContent = big;
  }
  function onMeasChange() {
    state.tryon.measKnown = true;
    saveTryon();
    if (window.RoeiaTryOn) window.RoeiaTryOn.setMeasurements(state.tryon.meas);
    var p = detailProduct();
    if (p) {
      var sel = state.selections[p.id];
      if (!sel || !sel.manual) {
        var r = recommendedFor(p);
        if (r && r.available) { state.detail.size = r.available; saveSelection(); }
      }
    }
    renderDetail();
  }
  $("viewTabProduct").addEventListener("click", function () { setViewMode("product"); });
  $("viewTabTryOn").addEventListener("click", function () { setViewMode("tryon"); });
  $("tryHRange").addEventListener("input", function () { state.tryon.meas.heightCm = +this.value; onMeasChange(); });
  $("tryWRange").addEventListener("input", function () { state.tryon.meas.weightKg = +this.value; onMeasChange(); });
  $("tryCRange").addEventListener("input", function () { state.tryon.meas.chestCm = +this.value; onMeasChange(); });
  $("tryWaRange").addEventListener("input", function () { state.tryon.meas.waistCm = +this.value; onMeasChange(); });
  $("tryChestOn").addEventListener("change", function () {
    state.tryon.meas.chestCm = this.checked ? (+$("tryCRange").value || 102) : null;
    onMeasChange();
  });
  $("tryWaistOn").addEventListener("change", function () {
    state.tryon.meas.waistCm = this.checked ? (+$("tryWaRange").value || 88) : null;
    onMeasChange();
  });
  $("tryReset").addEventListener("click", function () {
    state.tryon.meas = Object.assign({}, TRYON_DEFAULT);
    onMeasChange();
  });

  /* ---------------- Detail modal ---------------- */
  /* The 3D viewer module loads async; a show() requested before it registers
     is queued and executed on registration (viewer3d.js calls
     window.__roeiaOnViewerReady). Closing the modal clears the queue. */
  var pendingViewerShow = null;
  function requestViewerShow(p, color) {
    if (window.RoeiaViewer) { pendingViewerShow = null; window.RoeiaViewer.show(p, color); }
    else pendingViewerShow = { product: p, color: color };
  }
  window.__roeiaOnViewerReady = function () {
    if (pendingViewerShow && !$("detailOverlay").hidden) {
      var q = pendingViewerShow; pendingViewerShow = null;
      window.RoeiaViewer.show(q.product, q.color);
    }
  };
  /* Color/size choices are kept per product for the session: stepping
     next/prev (or reopening) restores the last choice instead of resetting
     to the default variant. */
  function applySelection(p) {
    var sel = state.selections[p.id];
    state.detail.color = sel && p.colors.indexOf(sel.color) >= 0 ? sel.color : p.colors[0];
    if (sel && p.sizes.indexOf(sel.size) >= 0 && p.soldOut.indexOf(sel.size) < 0) {
      state.detail.size = sel.size;
    } else {
      // No session choice yet: the try-on recommendation wins when known.
      var r = recommendedFor(p);
      state.detail.size = (r && r.available) || firstAvailableSize(p);
    }
    state.detail.qty = 1;
  }
  function saveSelection(manual) {
    var p = detailProduct(); if (!p) return;
    var prev = state.selections[p.id];
    state.selections[p.id] = {
      color: state.detail.color, size: state.detail.size,
      manual: manual != null ? manual : !!(prev && prev.manual)
    };
  }
  function openDetail(id, list) {
    var p = byId(id); if (!p) return;
    state.detail.list = (list && list.length ? list : catProducts(p.cat)).slice();
    state.detail.index = Math.max(0, state.detail.list.findIndex(function (x) { return x.id === id; }));
    state.detail.viewMode = "product"; // every open starts on the product view
    applySelection(p);
    $("sizeError").hidden = true;
    renderDetail();
    syncCoverflowToDetail();
    $("detailOverlay").hidden = false;
    syncOverlayChrome();
    document.body.style.overflow = "hidden";
  }
  function closeDetail() {
    $("detailOverlay").hidden = true;
    document.body.style.overflow = "";
    pendingViewerShow = null;
    pendingTryOnShow = null;
    state.outfitPreview = null;
    if (window.RoeiaViewer) window.RoeiaViewer.hide();
    if (window.RoeiaTryOn) window.RoeiaTryOn.hide(); else $("detailTryOn").hidden = true;
    syncOverlayChrome();
    if (!walking) setCamToStation(state.view); // stay exactly where we were
  }
  function detailProduct() { return state.detail.list[state.detail.index]; }
  function firstAvailableSize(p) {
    for (var i = 0; i < p.sizes.length; i++) {
      if (p.soldOut.indexOf(p.sizes[i]) < 0) return p.sizes[i];
    }
    return null;
  }
  function syncOverlayChrome() {
    var anyOpen = !$("detailOverlay").hidden || !$("cartOverlay").hidden ||
      !$("checkoutOverlay").hidden || !$("searchOverlay").hidden || !$("sizeGuideOverlay").hidden ||
      !$("newsletterOverlay").hidden;
    document.body.classList.toggle("overlay-open", anyOpen);
  }
  function renderDetail() {
    var p = detailProduct(); if (!p) return;
    $("detailArt").innerHTML = visualHTML(p, state.detail.color, "detail");
    // Real 3D model layer (every product): photo stays underneath as the
    // loading backdrop and as the silent fallback if WebGL/model fails.
    // In try-on mode the human viewer owns the visual instead; the two
    // viewers share the selected color through state.detail.color.
    if (state.detail.viewMode === "tryon") {
      pendingViewerShow = null;
      if (window.RoeiaViewer) window.RoeiaViewer.hide(); else $("detail3d").hidden = true;
      syncMainToOutfit(); requestTryOnShow(p, state.detail.color); } else {
      pendingTryOnShow = null;
      if (window.RoeiaTryOn) window.RoeiaTryOn.hide(); else $("detailTryOn").hidden = true;
      if (p.model) {
        requestViewerShow(p, state.detail.color);
      } else {
        pendingViewerShow = null;
        if (window.RoeiaViewer) window.RoeiaViewer.hide();
        else $("detail3d").hidden = true;
      }
    }
    $("detailName").textContent = displayName(p, state.detail.color);
    syncDetailNav();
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
      b.addEventListener("click", function () { state.detail.color = b.dataset.swatch; saveSelection(); renderDetail(); });
    });
    var rec = recommendedFor(p);
    $("detailSizes").innerHTML = p.sizes.map(function (s) {
      var out = p.soldOut.indexOf(s) >= 0;
      var isRec = rec && s === rec.size;
      return '<button class="size-pill' + (s === state.detail.size ? " active" : "") + (isRec ? " recommended" : "") + '" type="button" data-size="' + s + '"' + (out ? " disabled" : "") + ">" + sizeLabel(s) + (isRec ? '<span class="rec-badge">' + t("recBadge") + "</span>" : "") + "</button>";
    }).join("");
    $("detailSizes").querySelectorAll("[data-size]").forEach(function (b) {
      b.addEventListener("click", function () {
        state.detail.size = b.dataset.size; saveSelection(true); $("sizeError").hidden = true; renderDetail();
      });
    });
    renderTryonPanel();
    $("qtyValue").textContent = fmtNum(state.detail.qty);
    $("detailCounter").textContent = fmtNum(String(state.detail.index + 1).padStart(2, "0")) + " / " + fmtNum(String(state.detail.list.length).padStart(2, "0"));
    var heart = $("detailHeart");
    heart.innerHTML = heartSVG();
    heart.classList.toggle("active", state.wishlist.indexOf(p.id) >= 0);
    var addBtn = $("addToCartBtn");
    if (p.stock === "out") { addBtn.disabled = true; addBtn.textContent = t("soldOutBtn"); }
    else { addBtn.disabled = false; addBtn.textContent = t("addToCart"); }
  }
  /* Keep the clothing coverflow centered on the product shown in the modal. */
  function syncCoverflowToDetail() {
    var p = detailProduct(); if (!p || p.cat !== "clothing") return;
    var i = cfList.findIndex(function (x) { return x.id === p.id; });
    if (i >= 0 && Math.round(state.cfPos) !== i) { state.cfPos = i; layoutCoverflow(false); }
  }
  function detailStep(d) {
    var n = state.detail.list.length; if (!n) return;
    state.detail.index = (state.detail.index + d + n) % n;
    applySelection(detailProduct());
    $("sizeError").hidden = true;
    renderDetail();
    syncCoverflowToDetail();
  }
  $("detailClose").addEventListener("click", closeDetail);
  $("detailOverlay").addEventListener("click", function (e) { if (e.target === $("detailOverlay")) closeDetail(); });
  /* Next always advances in the wall's order (counter increments) and
     Previous always goes back, in both languages. Only the glyphs and
     labels follow reading direction. */
  function syncDetailNav() {
    // Chevron direction is handled in CSS (SVG flipped by dir + prev/next role).
    $("detailPrev").setAttribute("aria-label", t("prevLabel"));
    $("detailNext").setAttribute("aria-label", t("nextLabel"));
  }
  $("detailPrev").addEventListener("click", function () { detailStep(-1); });
  $("detailNext").addEventListener("click", function () { detailStep(1); });
  $("detailHeart").addEventListener("click", function () { toggleWishlist(detailProduct().id); renderDetail(); });
  $("qtyMinus").addEventListener("click", function () { state.detail.qty = Math.max(1, state.detail.qty - 1); $("qtyValue").textContent = fmtNum(state.detail.qty); });
  $("qtyPlus").addEventListener("click", function () { state.detail.qty = Math.min(9, state.detail.qty + 1); $("qtyValue").textContent = fmtNum(state.detail.qty); });
  $("sizeGuideLink").addEventListener("click", function () { $("sizeGuideOverlay").hidden = false; syncOverlayChrome(); });
  $("sizeGuideClose").addEventListener("click", function () { $("sizeGuideOverlay").hidden = true; syncOverlayChrome(); });
  $("sizeGuideOverlay").addEventListener("click", function (e) { if (e.target === $("sizeGuideOverlay")) $("sizeGuideOverlay").hidden = true; });

  /* Detail art drag-rotate */
  (function () {
    var artEl = $("detailArt"), sx = 0, draggingArt = false;
    artEl.addEventListener("pointerdown", function (e) {
      if (!$("detail3d").hidden) return; // 3D canvas owns dragging while visible
      draggingArt = true; sx = e.clientX; artEl.setPointerCapture(e.pointerId);
    });
    artEl.addEventListener("pointermove", function (e) {
      if (!draggingArt) return;
      var vis = artEl.querySelector(".ph-wrap") || artEl.querySelector("svg"); if (!vis) return;
      var r = Math.max(-26, Math.min(26, (e.clientX - sx) * 0.18));
      vis.style.transform = "perspective(600px) rotateY(" + r + "deg)";
    });
    function endArt() {
      draggingArt = false;
      var vis = artEl.querySelector(".ph-wrap") || artEl.querySelector("svg"); if (vis) vis.style.transform = "";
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
    var vis = artEl.querySelector(".ph-wrap") || artEl.querySelector("svg"); if (!vis) return;
    var a = artEl.getBoundingClientRect(), b = cartBtn.getBoundingClientRect();
    var fly = document.createElement("div");
    fly.className = "fly-item"; fly.innerHTML = vis.outerHTML;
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
      return '<div class="cart-item"><div class="cart-thumb">' + visualHTML(p, i.color, "cart") + "</div>" +
        '<div class="cart-info"><p class="ci-name">' + displayName(p, i.color) + '</p>' +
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
    renderSuggestions();
    var sub = cartSubtotal();
    var ship = sub === 0 || sub >= FREE_SHIP ? 0 : SHIP_FEE;
    $("subtotalValue").textContent = fmtPrice(sub);
    $("shippingValue").textContent = ship === 0 ? t("free") : fmtPrice(ship);
    $("totalValue").textContent = fmtPrice(sub + ship);
    $("shipBarFill").style.width = Math.min(100, sub / FREE_SHIP * 100) + "%";
    $("shipMsg").textContent = sub >= FREE_SHIP ? t("shipFreeMsg") : t("shipLeftMsg").replace("{x}", fmtPrice(FREE_SHIP - sub));
  }
  function renderSuggestions() {
    var box = $("cartSuggest"), row = $("suggestRow");
    if (!box || !row) return;
    var inCart = {};
    state.cart.forEach(function (i) { inCart[i.id] = true; });
    var picks = PRODUCTS.filter(function (p) { return !inCart[p.id] && p.stock !== "out"; })
      .sort(function (a, b) { return b.rating - a.rating; }).slice(0, 3);
    box.hidden = state.cart.length === 0 || picks.length === 0;
    row.innerHTML = picks.map(function (p) {
      return '<button class="suggest-card" type="button" data-suggest="' + p.id + '">' +
        '<span class="cart-thumb">' + visualHTML(p, p.colors[0], "thumb") + "</span>" +
        '<span class="ci-name">' + pName(p) + '</span><span class="ci-price">' + fmtPrice(p.price) + "</span></button>";
    }).join("");
    row.querySelectorAll("[data-suggest]").forEach(function (b) {
      b.addEventListener("click", function () {
        closeCart();
        openDetail(b.dataset.suggest, catProducts(byId(b.dataset.suggest).cat));
      });
    });
  }
  function renderWishlist() {
    var wrap = $("wishlistItems");
    $("wishlistEmpty").hidden = state.wishlist.length > 0;
    wrap.innerHTML = state.wishlist.map(function (id) {
      var p = byId(id); if (!p) return "";
      return '<div class="cart-item"><div class="cart-thumb">' + visualHTML(p, p.colors[0], "thumb") + "</div>" +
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
    syncOverlayChrome();
    document.body.style.overflow = "hidden";
    switchTab(tab || "cart");
  }
  function closeCart() {
    $("cartOverlay").hidden = true;
    syncOverlayChrome();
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
    syncOverlayChrome();
    document.body.style.overflow = "hidden";
  }
  function closeCheckout() {
    $("checkoutOverlay").hidden = true;
    syncOverlayChrome();
    document.body.style.overflow = "";
  }
  $("checkoutBtn").addEventListener("click", openCheckout);
  $("checkoutClose").addEventListener("click", closeCheckout);
  $("checkoutOverlay").addEventListener("click", function (e) { if (e.target === $("checkoutOverlay")) closeCheckout(); });

  function normalizePhone(v) {
    return v.replace(/[٠-٩]/g, function (ch) { return "٠١٢٣٤٥٦٧٨٩".indexOf(ch); })
      .replace(/[\s-]/g, "").replace(/^\+966/, "0").replace(/^966/, "0");
  }
  function validateField(which) {
    if (which === "name") return setErr("coName", "errName", $("coName").value.trim().length < 3, t("errName"));
    if (which === "phone") {
      var phone = normalizePhone($("coPhone").value);
      return setErr("coPhone", "errPhone", !/^05\d{8}$/.test(phone), t("errPhone"));
    }
    if (which === "city") return setErr("coCity", "errCity", !$("coCity").value, t("errCity"));
    if (which === "address") return setErr("coAddress", "errAddress", $("coAddress").value.trim().length < 8, t("errAddress"));
    return true;
  }
  [["coName", "name"], ["coPhone", "phone"], ["coCity", "city"], ["coAddress", "address"]].forEach(function (pair) {
    var el = $(pair[0]);
    el.addEventListener("input", function () { if (el.classList.contains("invalid")) validateField(pair[1]); });
    el.addEventListener("change", function () { if (el.classList.contains("invalid")) validateField(pair[1]); });
    el.addEventListener("blur", function () { validateField(pair[1]); });
  });
  function setErr(inputId, errId, bad, msg) {
    $(inputId).classList.toggle("invalid", bad);
    var e = $(errId); e.hidden = !bad; e.textContent = bad ? msg : "";
    return !bad;
  }
  $("checkoutForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var name = $("coName").value.trim();
    var phone = normalizePhone($("coPhone").value);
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
      $("orderNumber").textContent = "ROEIA-2026-" + Math.floor(1000 + Math.random() * 9000);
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
      el.style.left = (i % 2 === 0 ? Math.random() * 16 : 84 + Math.random() * 16) + "vw";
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
    syncOverlayChrome();
    document.body.style.overflow = "hidden";
    renderSearchChips(); renderSearch();
    setTimeout(function () { $("searchInput").focus(); }, 60);
  }
  function closeSearch() {
    $("searchOverlay").hidden = true;
    syncOverlayChrome();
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
  var KIND_KEYWORDS = {
    jacket: "جاكيت معطف jacket coat",
    cap: "كاب قبعة cap",
    beanie: "قبعة صوف beanie",
    boot: "بوت حذاء boot",
    sneaker: "سنيكر حذاء sneaker",
    backpack: "حقيبة ظهر backpack",
    duffel: "حقيبة سفر duffel",
    tote: "حقيبة يد tote"
  };
  function searchHaystack(p) {
    var cat = CATS.find(function (c) { return c.id === p.cat; }) || {};
    return (p.nameAr + " " + p.nameEn + " " + (cat.ar || "") + " " + (cat.en || "") + " " +
      (KIND_KEYWORDS[p.kind] || "")).toLowerCase();
  }
  function renderSearch() {
    var tokens = $("searchInput").value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    var list = PRODUCTS.filter(function (p) {
      if (state.searchCat !== "all" && p.cat !== state.searchCat) return false;
      if (!tokens.length) return true;
      var hay = searchHaystack(p);
      return tokens.every(function (tok) { return hay.indexOf(tok) >= 0; });
    });
    $("searchResults").innerHTML = list.map(function (p) {
      var cat = CATS.find(function (c) { return c.id === p.cat; }) || {};
      var stockCls = p.stock === "low" ? "low" : p.stock === "out" ? "out" : "";
      return '<button class="search-item" type="button" data-result="' + p.id + '"><span class="cart-thumb">' + visualHTML(p, p.colors[0], "thumb") + "</span>" +
        '<span class="si-info"><span class="si-name">' + pName(p) + '</span><span class="si-meta">' +
        (state.lang === "ar" ? cat.ar : cat.en) +
        " · ★ " + fmtNum(String(p.rating).replace(".", state.lang === "ar" ? "٫" : ".")) +
        " (" + fmtNum(p.reviews) + ')</span></span>' +
        '<span class="si-price">' + fmtPrice(p.price) + '</span><span class="si-stock ' + stockCls + '"></span></button>';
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
  function handleNewsletter(emailEl, msgEl) {
    var v = emailEl.value.trim();
    if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) {
      msgEl.textContent = t("newsletterOk"); msgEl.className = "newsletter-msg ok";
      emailEl.value = "";
      return true;
    }
    msgEl.textContent = t("newsletterErr"); msgEl.className = "newsletter-msg err";
    return false;
  }
  $("newsletterForm").addEventListener("submit", function (e) {
    e.preventDefault();
    handleNewsletter($("newsletterEmail"), $("newsletterMsg"));
  });
  /* The footer sits below the 100svh stage and the wheel walks the room,
     so the newsletter also opens from a header button in a modal. */
  function openNewsletter() {
    $("newsletterOverlay").hidden = false;
    syncOverlayChrome();
    document.body.style.overflow = "hidden";
    setTimeout(function () { $("newsletterModalEmail").focus(); }, 60);
  }
  function closeNewsletter() {
    $("newsletterOverlay").hidden = true;
    syncOverlayChrome();
    document.body.style.overflow = "";
  }
  $("newsletterBtn").addEventListener("click", openNewsletter);
  $("newsletterClose").addEventListener("click", closeNewsletter);
  $("newsletterOverlay").addEventListener("click", function (e) { if (e.target === $("newsletterOverlay")) closeNewsletter(); });
  $("newsletterModalForm").addEventListener("submit", function (e) {
    e.preventDefault();
    if (handleNewsletter($("newsletterModalEmail"), $("newsletterModalMsg"))) {
      setTimeout(closeNewsletter, reducedMotion ? 60 : 900);
    }
  });

  /* ---------------- Keyboard ---------------- */
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      if (!$("searchOverlay").hidden) closeSearch();
      else if (!$("newsletterOverlay").hidden) closeNewsletter();
      else if (!$("sizeGuideOverlay").hidden) { $("sizeGuideOverlay").hidden = true; syncOverlayChrome(); }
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
    $("coPhone").placeholder = state.lang === "ar" ? "٠٥xxxxxxxx" : "05xxxxxxxx";
    $("searchBtn").setAttribute("aria-label", t("searchLabel"));
    $("cartBtn").setAttribute("aria-label", t("cartLabel"));
    $("wishlistBtn").setAttribute("aria-label", t("wishlistLabel"));
    $("newsletterBtn").setAttribute("aria-label", t("newsletterTitle"));
    $("newsletterBtn").setAttribute("title", t("newsletterTitle"));
    syncDetailNav();
    document.title = state.lang === "ar" ? "متجر رؤية VR — متجر شتاء ٢٠٢٦ ثلاثي الأبعاد" : "Roeia VR Store — Winter 2026 3D Store";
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
  window.addEventListener("resize", function () { layoutRoom(); updateNav(); layoutCoverflow(false); });

  /* ---------------- Init ---------------- */
  $("propA").innerHTML = visualHTML(byId("b02"), "orange", "thumb");
  $("propB").innerHTML = visualHTML(byId("s08"), "royal", "thumb");
  layoutRoom();
  setCamToStation("overview");
  // Intro: start slightly off the overview station and glide in.
  cam.x -= 130; cam.z += 130; cam.yaw = 154; applyCam();
  applyI18n();
  window.__roeiaInitDone = true;

  (function loader() {
    var bar = $("loaderBar"), p = 0;
    var iv = setInterval(function () {
      p = Math.min(100, p + 8 + Math.random() * 14);
      if (bar) bar.style.width = p + "%";
      if (p >= 100) {
        clearInterval(iv);
        setTimeout(function () {
          if (window.__roeiaDismissLoader) window.__roeiaDismissLoader(false);
          else {
            var l = $("loader");
            if (l) { l.classList.add("done"); setTimeout(function () { l.remove(); }, 600); }
          }
          if (!reducedMotion) walkTo("overview");
          else settleView();
        }, 160);
      }
    }, reducedMotion ? 30 : 85);
  })();
})();
