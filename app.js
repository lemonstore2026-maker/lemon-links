(function () {
  "use strict";

  var year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();

  /* ---------- Layout state: saved on-device only (localStorage).
     This is a static page with no server, so edits persist after refresh
     on this device/browser and do not sync to other devices. ---------- */
  var STORE_KEY = "lemon2027.linksLayout.v1";
  var SPRITE = "./icons/sprite.svg";
  var main = document.getElementById("services");
  var status = document.getElementById("dndStatus");

  function announce(msg) {
    if (!status) return;
    status.textContent = "";
    window.setTimeout(function () { status.textContent = msg; }, 30);
  }
  function iconUse(name, variant, size) {
    return '<svg class="lemon-icon lemon-icon--' + (size || 24) + '" aria-hidden="true">' +
      '<use href="' + SPRITE + "#lemon-" + name + "-" + (variant || "outline") + '"/></svg>';
  }

  var sections = Array.prototype.slice.call(main.querySelectorAll("section[data-section-id]"));
  var cards = Array.prototype.slice.call(main.querySelectorAll(".card[data-card-id]"));
  var sectionById = {}, cardById = {};
  sections.forEach(function (s) { sectionById[s.dataset.sectionId] = s; });
  cards.forEach(function (c) { cardById[c.dataset.cardId] = c; });

  function gridOf(section) { return section.querySelector(".grid"); }
  function cardTitle(card) {
    var link = card.querySelector(".card-link");
    return link ? link.textContent.trim() : card.dataset.cardId;
  }
  function sectionTitle(section) {
    var h = section.querySelector("h2");
    return h ? h.textContent.trim() : section.dataset.sectionId;
  }

  /* Defaults = the order/icons in the HTML, captured before applying saved state. */
  var defaults = { sections: [], cards: {}, hidden: [], icons: {} };
  sections.forEach(function (s) {
    defaults.sections.push(s.dataset.sectionId);
    defaults.cards[s.dataset.sectionId] = Array.prototype.map.call(
      gridOf(s).querySelectorAll(".card[data-card-id]"),
      function (c) { return c.dataset.cardId; });
  });
  cards.forEach(function (c) { defaults.icons[c.dataset.cardId] = c.dataset.icon; });

  function loadState() {
    var raw = null;
    try { raw = JSON.parse(localStorage.getItem(STORE_KEY) || "null"); } catch (e) { raw = null; }
    if (!raw || typeof raw !== "object") return JSON.parse(JSON.stringify(defaults));
    /* Validate against known ids; anything missing falls back to its default place,
       so a future card/section added to the HTML still shows up. */
    var state = { sections: [], cards: {}, hidden: [], icons: {} };
    (raw.sections || []).forEach(function (id) {
      if (sectionById[id] && state.sections.indexOf(id) === -1) state.sections.push(id);
    });
    defaults.sections.forEach(function (id) {
      if (state.sections.indexOf(id) === -1) state.sections.push(id);
    });
    var placed = {};
    state.sections.forEach(function (sid) {
      state.cards[sid] = [];
      ((raw.cards || {})[sid] || []).forEach(function (cid) {
        if (cardById[cid] && !placed[cid]) { state.cards[sid].push(cid); placed[cid] = true; }
      });
    });
    defaults.sections.forEach(function (sid) {
      defaults.cards[sid].forEach(function (cid) {
        if (!placed[cid]) { state.cards[sid].push(cid); placed[cid] = true; }
      });
    });
    (raw.hidden || []).forEach(function (cid) {
      if (cardById[cid] && state.hidden.indexOf(cid) === -1) state.hidden.push(cid);
    });
    cards.forEach(function (c) {
      var saved = (raw.icons || {})[c.dataset.cardId];
      state.icons[c.dataset.cardId] =
        (typeof saved === "string" && /^[a-z0-9-]+$/.test(saved)) ? saved : defaults.icons[c.dataset.cardId];
    });
    return state;
  }

  function refreshEmptySections() {
    sections.forEach(function (s) {
      var visible = Array.prototype.some.call(
        gridOf(s).querySelectorAll(".card[data-card-id]"),
        function (c) { return !c.classList.contains("is-hidden-card"); });
      s.classList.toggle("is-empty-section", !visible);
    });
  }

  function setCardIcon(card, name) {
    card.dataset.icon = name;
    var use = card.querySelector(".card-icon use");
    if (use) use.setAttribute("href", SPRITE + "#lemon-" + name + "-duotone");
  }

  function applyState(state) {
    state.sections.forEach(function (sid) { main.appendChild(sectionById[sid]); });
    state.sections.forEach(function (sid) {
      var grid = gridOf(sectionById[sid]);
      state.cards[sid].forEach(function (cid) { grid.appendChild(cardById[cid]); });
    });
    cards.forEach(function (c) {
      c.classList.toggle("is-hidden-card", state.hidden.indexOf(c.dataset.cardId) !== -1);
      setCardIcon(c, state.icons[c.dataset.cardId]);
      syncEyeButton(c);
    });
    refreshEmptySections();
  }

  function currentState() {
    var state = { sections: [], cards: {}, hidden: [], icons: {} };
    Array.prototype.forEach.call(main.querySelectorAll("section[data-section-id]"), function (s) {
      state.sections.push(s.dataset.sectionId);
      state.cards[s.dataset.sectionId] = Array.prototype.map.call(
        gridOf(s).querySelectorAll(".card[data-card-id]"),
        function (c) { return c.dataset.cardId; });
    });
    cards.forEach(function (c) {
      if (c.classList.contains("is-hidden-card")) state.hidden.push(c.dataset.cardId);
      state.icons[c.dataset.cardId] = c.dataset.icon;
    });
    return state;
  }

  function save() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(currentState()));
      return true;
    } catch (e) {
      announce("المتصفح منع الحفظ المحلي، فالتعديل مش هيبقى بعد تحديث الصفحة.");
      return false;
    }
  }

  /* ---------- Customize controls (injected; page is clean without JS) ---------- */
  function makeButton(className, icon, label) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "ctrl-btn " + className;
    b.innerHTML = iconUse(icon);
    b.setAttribute("aria-label", label);
    b.title = label;
    return b;
  }
  function syncEyeButton(card) {
    var btn = card.querySelector(".eye-toggle");
    if (!btn) return;
    var hidden = card.classList.contains("is-hidden-card");
    btn.setAttribute("aria-pressed", hidden ? "true" : "false");
    btn.innerHTML = iconUse(hidden ? "eye-off" : "eye");
    var label = (hidden ? "إظهار بطاقة " : "إخفاء بطاقة ") + cardTitle(card);
    btn.setAttribute("aria-label", label);
    btn.title = label;
  }

  cards.forEach(function (card) {
    var controls = document.createElement("div");
    controls.className = "card-controls";
    var handle = makeButton("drag-handle", "drag-handle",
      "اسحب لترتيب بطاقة " + cardTitle(card) + " — أو ركّز هنا واستخدم الأسهم لأعلى ولأسفل");
    var edit = makeButton("icon-edit", "edit", "تغيير أيقونة بطاقة " + cardTitle(card));
    var eye = makeButton("eye-toggle", "eye", "إخفاء بطاقة " + cardTitle(card));
    controls.appendChild(handle);
    controls.appendChild(edit);
    controls.appendChild(eye);
    card.appendChild(controls);

    handle.addEventListener("pointerdown", function (e) { startDrag(e, handle, card, "card"); });
    handle.addEventListener("keydown", function (e) { keyboardMove(e, card, "card"); });
    edit.addEventListener("click", function () { openIconPicker(card, edit); });
    eye.addEventListener("click", function () {
      var hidden = card.classList.toggle("is-hidden-card");
      syncEyeButton(card);
      refreshEmptySections();
      save();
      announce(hidden ? "اتخفت بطاقة " + cardTitle(card) + ". تقدر ترجعها من وضع التخصيص."
                      : "ظهرت بطاقة " + cardTitle(card) + " من تاني.");
    });
  });

  sections.forEach(function (section) {
    var head = section.querySelector(".section-head");
    var handle = makeButton("drag-handle section-handle", "drag-handle",
      "اسحب لترتيب قسم " + sectionTitle(section) + " — أو ركّز هنا واستخدم الأسهم لأعلى ولأسفل");
    head.appendChild(handle);
    handle.addEventListener("pointerdown", function (e) { startDrag(e, handle, section, "section"); });
    handle.addEventListener("keydown", function (e) { keyboardMove(e, section, "section"); });
  });

  /* Apply the saved layout before the reveal animation measures anything. */
  applyState(loadState());

  /* ---------- Customize mode on/off ---------- */
  var toggle = document.getElementById("customizeToggle");
  var panel = document.getElementById("customizePanel");
  function setCustomizing(on) {
    document.body.classList.toggle("customizing", on);
    toggle.setAttribute("aria-pressed", on ? "true" : "false");
    panel.hidden = !on;
    if (on) {
      document.querySelectorAll(".reveal.pre").forEach(function (el) {
        el.classList.remove("pre"); el.classList.add("in");
      });
      announce("وضع التخصيص شغّال. اسحب من مقبض السحب لترتيب البطاقات والأقسام. الروابط مقفولة أثناء التخصيص.");
    } else {
      refreshEmptySections();
      announce("خلص التخصيص. تعديلاتك محفوظة على جهازك، والروابط شغّالة من تاني.");
    }
  }
  toggle.addEventListener("click", function () {
    setCustomizing(!document.body.classList.contains("customizing"));
  });
  document.getElementById("customizeDone").addEventListener("click", function () {
    setCustomizing(false);
    toggle.focus();
  });
  document.getElementById("customizeReset").addEventListener("click", function () {
    try { localStorage.removeItem(STORE_KEY); } catch (e) {}
    applyState(JSON.parse(JSON.stringify(defaults)));
    announce("رجعنا الترتيب والأيقونات والإظهار للوضع الافتراضي.");
  });
  /* Links must not fire while customizing (mouse, touch, or keyboard Enter). */
  main.addEventListener("click", function (e) {
    if (document.body.classList.contains("customizing") && e.target.closest(".card-link")) {
      e.preventDefault();
    }
  }, true);

  /* ---------- Drag & drop (Pointer Events: mouse + touch, no libraries) ---------- */
  function startDrag(e, handle, item, kind) {
    if (e.button !== undefined && e.button !== 0) return;
    if (!document.body.classList.contains("customizing")) return;
    e.preventDefault();

    var rect = item.getBoundingClientRect();
    var offsetX = e.clientX - rect.left;
    var offsetY = e.clientY - rect.top;
    var originParent = item.parentNode;
    var originNext = item.nextSibling;

    var placeholder = document.createElement("div");
    placeholder.className = "drop-placeholder" + (kind === "section" ? " drop-placeholder-section" : "");
    placeholder.style.height = rect.height + "px";
    placeholder.textContent = "سيب هنا";
    placeholder.setAttribute("aria-hidden", "true");
    originParent.insertBefore(placeholder, item);

    var clone = item.cloneNode(true);
    clone.classList.remove("reveal", "pre");
    clone.classList.add("drag-clone");
    clone.style.width = rect.width + "px";
    clone.style.height = rect.height + "px";
    clone.style.left = rect.left + "px";
    clone.style.top = rect.top + "px";
    document.body.appendChild(clone);
    item.style.display = "none";
    document.body.classList.add("is-dragging");
    /* Move/up listen on window: the original is display:none during the drag,
       so pointer capture on its handle would be released. */

    function moveClone(x, y) {
      clone.style.left = (x - offsetX) + "px";
      clone.style.top = (y - offsetY) + "px";
    }
    function placePlaceholder(x, y) {
      var under = document.elementFromPoint(x, y);
      if (!under) return;
      if (kind === "card") {
        var overCard = under.closest ? under.closest(".card[data-card-id]") : null;
        if (overCard && overCard !== item) {
          var r = overCard.getBoundingClientRect();
          /* Side-by-side only when a sibling shares this row (multi-column grid);
             in a single-column list the vertical position decides. */
          var hasRowMate = Array.prototype.some.call(overCard.parentNode.children, function (el) {
            return el !== overCard && el.classList && el.classList.contains("card") &&
              Math.abs(el.getBoundingClientRect().top - r.top) < 4;
          });
          var inRowBand = y >= r.top && y <= r.bottom;
          /* RTL reading order: the inline-start side is the right. */
          var before = (hasRowMate && inRowBand) ? x > r.left + r.width / 2
                                                 : y < r.top + r.height / 2;
          overCard.parentNode.insertBefore(placeholder, before ? overCard : overCard.nextSibling);
          return;
        }
        var overGrid = under.closest ? under.closest(".grid") : null;
        if (!overGrid) {
          var overSection = under.closest ? under.closest("section[data-section-id]") : null;
          if (overSection) overGrid = gridOf(overSection);
        }
        if (overGrid && placeholder.parentNode !== overGrid) overGrid.appendChild(placeholder);
      } else {
        var overSection2 = under.closest ? under.closest("section[data-section-id]") : null;
        if (overSection2 && overSection2 !== item) {
          var r2 = overSection2.getBoundingClientRect();
          var before2 = y < r2.top + r2.height / 2;
          main.insertBefore(placeholder, before2 ? overSection2 : overSection2.nextSibling);
        }
      }
    }
    function onMove(ev) {
      moveClone(ev.clientX, ev.clientY);
      placePlaceholder(ev.clientX, ev.clientY);
      if (ev.clientY < 72) window.scrollBy(0, -14);
      else if (ev.clientY > window.innerHeight - 72) window.scrollBy(0, 14);
    }
    function cleanup() {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      document.removeEventListener("keydown", onKey, true);
      clone.remove();
      placeholder.remove();
      item.style.display = "";
      document.body.classList.remove("is-dragging");
    }
    function finish(drop) {
      if (drop) placeholder.parentNode.insertBefore(item, placeholder);
      else originParent.insertBefore(item, originNext);
      cleanup();
      refreshEmptySections();
      if (drop) {
        save();
        announce(kind === "card"
          ? "اتنقلت بطاقة " + cardTitle(item) + " لمكانها الجديد واتحفظ الترتيب على جهازك."
          : "اتنقل قسم " + sectionTitle(item) + " لمكانه الجديد واتحفظ الترتيب على جهازك.");
      } else {
        announce("اتلغى السحب ورجع كل حاجة مكانها.");
      }
      handle.focus();
    }
    function onUp() { finish(true); }
    function onCancel() { finish(false); }
    function onKey(ev) {
      if (ev.key === "Escape") { ev.preventDefault(); finish(false); }
    }
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    document.addEventListener("keydown", onKey, true);
  }

  /* ---------- Keyboard alternative: arrows on the drag handle ---------- */
  function keyboardMove(e, item, kind) {
    var key = e.key;
    if (["ArrowUp", "ArrowDown", "Home", "End"].indexOf(key) === -1) return;
    e.preventDefault();
    var parent = item.parentNode;
    var siblings = Array.prototype.filter.call(parent.children, function (el) {
      return kind === "card" ? el.classList.contains("card") : el.dataset && el.dataset.sectionId;
    });
    var index = siblings.indexOf(item);
    var moved = false;
    if (key === "Home" && index > 0) { parent.insertBefore(item, siblings[0]); moved = true; }
    else if (key === "End" && index < siblings.length - 1) { parent.appendChild(item); moved = true; }
    else if (key === "ArrowUp") {
      if (index > 0) { parent.insertBefore(item, siblings[index - 1]); moved = true; }
      else if (kind === "card") moved = moveCardToNeighbourGrid(item, -1);
    } else if (key === "ArrowDown") {
      if (index < siblings.length - 1) {
        parent.insertBefore(item, siblings[index + 2] || null); moved = true;
      } else if (kind === "card") moved = moveCardToNeighbourGrid(item, 1);
    }
    if (!moved) {
      announce(kind === "card" ? "بطاقة " + cardTitle(item) + " في أول/آخر مكان ممكن."
                               : "قسم " + sectionTitle(item) + " في أول/آخر مكان ممكن.");
      return;
    }
    refreshEmptySections();
    save();
    var nowSiblings = Array.prototype.filter.call(item.parentNode.children, function (el) {
      return kind === "card" ? el.classList.contains("card") : el.dataset && el.dataset.sectionId;
    });
    announce((kind === "card" ? "بطاقة " + cardTitle(item) : "قسم " + sectionTitle(item)) +
      " بقت رقم " + (nowSiblings.indexOf(item) + 1) + " من " + nowSiblings.length + "، واتحفظ الترتيب.");
    var handle = item.querySelector(".drag-handle");
    if (handle) handle.focus();
  }
  function moveCardToNeighbourGrid(card, dir) {
    var grids = Array.prototype.slice.call(main.querySelectorAll("section[data-section-id] .grid"));
    var i = grids.indexOf(card.parentNode);
    var target = grids[i + dir];
    if (!target) return false;
    if (dir > 0) target.insertBefore(card, target.firstChild);
    else target.appendChild(card);
    return true;
  }

  /* ---------- Icon picker: curated choices from the central library ---------- */
  var PICKER_ICONS = [
    ["grid", "الأقسام"], ["package", "طرد"], ["tuktuk", "توكتوك"], ["store", "محل"],
    ["motorcycle", "موتوسيكل"], ["tracking", "تتبع"], ["whatsapp", "واتساب"],
    ["cart", "سلة"], ["bag", "شنطة"], ["restaurant", "مطعم"], ["cat-food", "أكل وشرب"],
    ["cat-grocery", "سوبر ماركت"], ["cat-pharmacy", "صيدلية"], ["cat-mishwar", "مشوار"],
    ["cat-souq", "السوق"], ["truck", "شاحنة"], ["route", "مشوار/طريق"], ["location", "الموقع"],
    ["phone", "اتصال"], ["support", "الدعم"], ["home", "الرئيسية"], ["search", "بحث"],
    ["offer", "عرض"], ["wallet", "محفظة"], ["users", "فريق"], ["star", "مميز"],
    ["heart", "مفضلة"], ["bell", "تنبيهات"]
  ];
  var picker = document.getElementById("iconPicker");
  var pickerGrid = document.getElementById("iconPickerGrid");
  var pickerCard = null, pickerReturnFocus = null;
  PICKER_ICONS.forEach(function (pair) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "picker-item";
    b.dataset.iconName = pair[0];
    b.innerHTML = iconUse(pair[0], "duotone", 32) + "<span>" + pair[1] + "</span>";
    b.addEventListener("click", function () {
      if (!pickerCard) return;
      setCardIcon(pickerCard, pair[0]);
      save();
      announce("بقت أيقونة بطاقة " + cardTitle(pickerCard) + " هي «" + pair[1] + "» واتحفظت على جهازك.");
      closeIconPicker();
    });
    pickerGrid.appendChild(b);
  });
  function openIconPicker(card, returnFocus) {
    pickerCard = card;
    pickerReturnFocus = returnFocus;
    Array.prototype.forEach.call(pickerGrid.children, function (b) {
      b.setAttribute("aria-pressed", b.dataset.iconName === card.dataset.icon ? "true" : "false");
    });
    if (typeof picker.showModal === "function") picker.showModal();
    else picker.setAttribute("open", "");
    var current = pickerGrid.querySelector('[aria-pressed="true"]') || pickerGrid.firstChild;
    if (current) current.focus();
  }
  function closeIconPicker() {
    if (picker.open) picker.close();
    if (pickerReturnFocus) pickerReturnFocus.focus();
    pickerCard = null;
  }
  document.getElementById("iconPickerClose").addEventListener("click", closeIconPicker);
  picker.addEventListener("click", function (e) { if (e.target === picker) closeIconPicker(); });

  /* ---------- Reveal animation (unchanged behaviour) ---------- */
  var items = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.remove("pre");
          entry.target.classList.add("in");
          io.unobserve(entry.target);
        }
      });
    }, { threshold: .12 });
    items.forEach(function (el) {
      if (el.getBoundingClientRect().top > window.innerHeight) el.classList.add("pre");
      io.observe(el);
    });
  } else {
    items.forEach(function (el) { el.classList.add("in"); });
  }

  if ("serviceWorker" in navigator) {
    var registerSW = function () { navigator.serviceWorker.register("sw.js").catch(function () {}); };
    if (document.readyState === "complete") registerSW();
    else window.addEventListener("load", registerSW, { once: true });
  }
})();
