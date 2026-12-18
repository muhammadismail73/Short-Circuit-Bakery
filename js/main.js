/* =========================================================
   Short Circuit Bakery — vanilla JavaScript
   ========================================================= */
(function () {
  "use strict";

  const CURRENCY = "Rs. ";
  const STORE_KEY = "scb-cart";
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const money = (n) => CURRENCY + Math.round(n).toLocaleString("en-PK");

  /* ---------- Image fallback: remote -> images/<name>.jpg -> styled tile ---------- */
  function handleBrokenImage(img) {
    const local = img.dataset.local;
    if (local && !img.dataset.triedLocal) {
      img.dataset.triedLocal = "1";
      img.src = local;
      return;
    }
    if (!img.dataset.triedRemoteFallback) {
      img.dataset.triedRemoteFallback = "1";
      const alt = (img.alt || "").toLowerCase();
      const photo = alt.includes("cake") || alt.includes("cheesecake") ? "photo-1578985545062-69928b1d9587"
        : alt.includes("cookie") || alt.includes("biscuit") ? "photo-1499636136210-6f4ee915583e"
        : alt.includes("coffee") || alt.includes("latte") ? "photo-1509042239860-f550ce710b93"
        : alt.includes("pastry") || alt.includes("croissant") ? "photo-1555507036-ab1f4038808a"
        : alt.includes("ice cream") || alt.includes("sundae") ? "photo-1563805042-7684c019e1cb"
        : "photo-1509440159596-0249088772ff";
      img.src = "https://images.unsplash.com/" + photo + "?auto=format&fit=crop&w=900&q=80";
      return;
    }
    const tile = document.createElement("div");
    tile.className = "img-fallback";
    tile.setAttribute("role", "img");
    tile.setAttribute("aria-label", img.alt);
    tile.textContent = "⚡ " + img.alt;
    img.replaceWith(tile);
  }
  $$("img[data-local]").forEach((img) => {
    img.addEventListener("error", () => handleBrokenImage(img));
    if (img.complete && img.naturalWidth === 0 && img.getAttribute("loading") !== "lazy") handleBrokenImage(img);
  });

  /* ---------- Navbar ---------- */
  const navbar = $(".navbar");
  const navLinks = $(".nav-links");
  const menuToggle = $(".menu-toggle");
  const onScroll = () => navbar.classList.toggle("scrolled", window.scrollY > 30);
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
  menuToggle.addEventListener("click", () => {
    const open = navLinks.classList.toggle("open");
    menuToggle.setAttribute("aria-expanded", String(open));
  });

  /* ---------- Cart ---------- */
  let cart = [];
  let confirmation = null; // recap of the last previewed checkout
  function loadCart() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE_KEY));
      cart = Array.isArray(saved)
        ? saved.filter((i) => i && typeof i.name === "string" && i.price > 0 && i.qty > 0)
        : [];
    } catch (e) { /* storage unavailable: cart lasts for this page only */ }
  }
  function saveCart() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(cart)); } catch (e) { /* ignore */ }
  }

  const drawer = $("#cart-drawer");
  const overlay = $(".overlay");
  const toast = $(".toast");
  let lastFocus = null;
  let toastTimer;

  function showToast(message) {
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 2200);
  }

  function cartRow(item) {
    const li = document.createElement("li");
    li.className = "cart-item";
    const name = document.createElement("strong");
    name.textContent = item.name;
    const line = document.createElement("span");
    line.textContent = money(item.price * item.qty);
    const qty = document.createElement("div");
    qty.className = "qty";
    const button = (label, action, aria) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = label;
      b.dataset.action = action;
      b.dataset.name = item.name;
      b.setAttribute("aria-label", aria + " " + item.name);
      return b;
    };
    const count = document.createElement("span");
    count.textContent = item.qty;
    qty.append(button("−", "dec", "Remove one"), count, button("+", "inc", "Add one"));
    const remove = button("Remove", "remove", "Remove all");
    remove.className = "link-btn";
    li.append(name, line, qty, remove);
    return li;
  }

  function renderCart() {
    const count = cart.reduce((n, i) => n + i.qty, 0);
    const total = cart.reduce((n, i) => n + i.qty * i.price, 0);
    $$(".cart-count").forEach((el) => { el.textContent = count; });
    $$("[data-cart-list]").forEach((list) => list.replaceChildren(...cart.map(cartRow)));
    $$("[data-cart-empty]").forEach((el) => { el.hidden = count > 0 || Boolean(confirmation); });
    renderConfirmation();
    $$("[data-cart-total]").forEach((el) => { el.textContent = money(total); });
    $$("[data-checkout]").forEach((el) => { el.disabled = count === 0; });
  }

  function renderConfirmation() {
    $$("[data-checkout-message]").forEach((box) => {
      box.hidden = !confirmation;
      if (!confirmation) { box.replaceChildren(); return; }
      const title = document.createElement("strong");
      title.textContent = "\u26A1 Demo order " + confirmation.ref + " previewed";
      const list = document.createElement("ul");
      confirmation.lines.forEach((text) => {
        const li = document.createElement("li");
        li.textContent = text;
        list.append(li);
      });
      const total = document.createElement("p");
      total.className = "total";
      total.textContent = "Total: " + confirmation.total;
      const note = document.createElement("p");
      note.className = "note";
      note.textContent = "No payment was taken and nothing was sent to the bakery. To place a real order, call us or use the custom order form.";
      box.replaceChildren(title, list, total, note);
    });
  }

  function addToCart(name, price) {
    confirmation = null;
    const found = cart.find((i) => i.name === name);
    if (found) found.qty += 1;
    else cart.push({ name, price, qty: 1 });
    saveCart();
    renderCart();
    showToast(name + " added to your order");
    const badge = $(".cart-count");
    badge.classList.remove("bump");
    void badge.offsetWidth; // restart the animation
    badge.classList.add("bump");
  }

  function setDrawer(open) {
    drawer.classList.toggle("open", open);
    overlay.classList.toggle("show", open);
    document.body.classList.toggle("locked", open);
    if (open) {
      lastFocus = document.activeElement;
      $("[data-close-cart]", drawer).focus();
    } else if (lastFocus) {
      lastFocus.focus();
    }
  }

  document.addEventListener("click", (e) => {
    const add = e.target.closest("[data-add]");
    if (add) return addToCart(add.dataset.add, Number(add.dataset.price));

    if (e.target.closest("[data-open-cart]")) return setDrawer(true);
    if (e.target.closest("[data-close-cart]") || e.target === overlay) return setDrawer(false);

    const control = e.target.closest("[data-action]");
    if (control) {
      const item = cart.find((i) => i.name === control.dataset.name);
      if (!item) return;
      const action = control.dataset.action;
      if (action === "inc") item.qty += 1;
      if (action === "dec") item.qty -= 1;
      if (action === "remove") item.qty = 0;
      cart = cart.filter((i) => i.qty > 0);
      saveCart();
      renderCart();
      return;
    }

    if (e.target.closest("[data-checkout]") && cart.length) {
      const form = $("[data-checkout-form]");
      if (form) {
        form.hidden = false;
        form.querySelector("input").focus();
        form.scrollIntoView({ block: "nearest", behavior: reduceMotion ? "auto" : "smooth" });
      }
    }
  });

  const checkoutForm = $("[data-checkout-form]");
  if (checkoutForm) {
    const paymentSelect = checkoutForm.elements.paymentMethod;
    const paymentNote = $("[data-payment-note]", checkoutForm);
    paymentSelect.addEventListener("change", () => {
      paymentNote.textContent = paymentSelect.value === "Cash on delivery"
        ? "Pay cash when your order arrives."
        : "The bakery will share verified bank-transfer/payment instructions with you on WhatsApp. No card payment is processed on this website yet.";
    });
    checkoutForm.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!cart.length || !checkoutForm.reportValidity()) return;
      const ref = "SCB-" + Date.now().toString(36).toUpperCase().slice(-6);
      const data = new FormData(checkoutForm);
      const lines = cart.map((i) => `${i.qty} x ${i.name} — ${money(i.price * i.qty)}`);
      const total = money(cart.reduce((n, i) => n + i.qty * i.price, 0));
      const message = [
        `*Short Circuit Bakery order ${ref}*`,
        `Name: ${data.get("customerName")}`,
        `Email: ${data.get("customerEmail")}`,
        `Phone: ${data.get("customerPhone")}`,
        `Payment: ${data.get("paymentMethod")}`,
        "",
        ...lines,
        `*Total: ${total}*`,
        "Delivery location: Please confirm with customer."
      ].join("\\n");
      const whatsapp = "https://wa.me/92300372354?text=" + encodeURIComponent(message);
      window.open(whatsapp, "_blank", "noopener");
      confirmation = { ref, lines, total };
      cart = [];
      saveCart();
      renderCart();
      checkoutForm.reset();
      checkoutForm.hidden = true;
      showToast("Order details prepared in WhatsApp");
    });
  }

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (drawer.classList.contains("open")) setDrawer(false);
      navLinks.classList.remove("open");
      menuToggle.setAttribute("aria-expanded", "false");
    }
    if (e.key === "Tab" && drawer.classList.contains("open")) {
      const items = $$("button:not([disabled]), a[href]", drawer);
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  window.addEventListener("storage", () => { loadCart(); renderCart(); });
  loadCart();
  renderCart();

  /* ---------- Menu category filters ---------- */
  const tabs = $$(".tab");
  function applyFilter(category) {
    if (!tabs.some((t) => t.dataset.filter === category)) category = "all";
    tabs.forEach((t) => t.setAttribute("aria-pressed", String(t.dataset.filter === category)));
    $$(".menu-group").forEach((group) => {
      group.hidden = category !== "all" && group.dataset.category !== category;
      $$(".reveal", group).forEach((el) => el.classList.add("visible"));
    });
  }
  if (tabs.length) {
    tabs.forEach((tab) => tab.addEventListener("click", () => {
      applyFilter(tab.dataset.filter);
      history.replaceState(null, "", "#" + tab.dataset.filter);
      const top = $(".menu-section").getBoundingClientRect().top + window.scrollY - 150;
      if (window.scrollY > top) window.scrollTo({ top });
    }));
    applyFilter(location.hash.slice(1) || "all");
    window.addEventListener("hashchange", () => applyFilter(location.hash.slice(1)));
  }

  /* ---------- Videos: play only when visible, with a pause button ---------- */
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  $$("video").forEach((video) => {
    video.muted = true;
    const button = video.parentElement.closest("figure, .hero").querySelector(".video-toggle");
    let userPaused = reduceMotion;
    const play = () => { const p = video.play(); if (p) p.catch(() => {}); };
    const sync = () => {
      button.textContent = video.paused ? "▶" : "❚❚";
      button.setAttribute("aria-label", video.paused ? "Play video" : "Pause video");
    };
    video.addEventListener("play", sync);
    video.addEventListener("pause", sync);
    button.addEventListener("click", () => {
      userPaused = !video.paused;
      if (userPaused) video.pause(); else play();
    });
    if (reduceMotion) { video.removeAttribute("autoplay"); video.pause(); }
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) video.pause();
        else if (!userPaused) play();
      }, { threshold: 0.2 }).observe(video);
    }
    sync();
  });

  /* ---------- Reveal on scroll ---------- */
  const reveals = $$(".reveal");
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08 });
    reveals.forEach((el) => observer.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add("visible"));
  }

  /* ---------- Opening hours ---------- */
  // [open, close] in 24h time, Sunday first
  const HOURS = [[9, 22], [8, 21], [8, 21], [8, 21], [8, 21], [8, 23], [9, 23]];
  const now = new Date();
  $$(".hours li[data-days]").forEach((li) => {
    if (li.dataset.days.split(",").includes(String(now.getDay()))) li.classList.add("today");
  });
  const [open, close] = HOURS[now.getDay()];
  const isOpen = now.getHours() >= open && now.getHours() < close;
  $$(".open-status").forEach((el) => {
    el.textContent = isOpen ? "Open now" : "Closed now";
    el.classList.toggle("open", isOpen);
  });
  $$("[data-year]").forEach((el) => { el.textContent = now.getFullYear(); });

  /* ---------- Custom order form ---------- */
  const form = $("#order-form");
  if (!form) return;

  // namedItem() is required: form.elements.item is a built-in method, not our "item" field
  const control = (name) => form.elements.namedItem(name);

  const LEAD_DAYS = 2;
  const isoDate = (d) =>
    d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const earliest = new Date();
  earliest.setDate(earliest.getDate() + LEAD_DAYS);
  const latest = new Date();
  latest.setFullYear(latest.getFullYear() + 1);
  const dateInput = form.elements.date;
  dateInput.min = isoDate(earliest);
  dateInput.max = isoDate(latest);

  const rules = {
    name: (v) => (v.length >= 2 ? "" : "Please enter your name."),
    phone: (v) => {
      const digits = v.replace(/\D/g, "");
      return /^\+?[\d\s()-]+$/.test(v) && digits.length >= 7 && digits.length <= 15
        ? "" : "Enter a valid phone number (7 to 15 digits).";
    },
    item: (v) => (v ? "" : "Choose an item or flavor."),
    quantity: (v) => (v ? "" : "Tell us the weight or quantity, e.g. 2 kg or 24 cookies."),
    date: (v) => {
      if (!v) return "Pick a delivery date.";
      if (v < dateInput.min) return "We need at least " + LEAD_DAYS + " days' notice.";
      if (v > dateInput.max) return "Please choose a date within the next year.";
      return "";
    },
    message: (v) => (v.length <= 500 ? "" : "Please keep the message under 500 characters.")
  };

  function validate(name) {
    const field = control(name);
    const message = rules[name](field.value.trim());
    field.setAttribute("aria-invalid", String(Boolean(message)));
    $("#" + name + "-error").textContent = message;
    return !message;
  }

  Object.keys(rules).forEach((name) => {
    const field = control(name);
    field.addEventListener("blur", () => { if (field.value) validate(name); });
    field.addEventListener("input", () => {
      if (field.getAttribute("aria-invalid") === "true") validate(name);
    });
  });

  const preview = $("#order-preview");
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const invalid = Object.keys(rules).filter((name) => !validate(name));
    if (invalid.length) {
      preview.hidden = true;
      control(invalid[0]).focus();
      return;
    }
    const value = (n) => control(n).value.trim();
    const rows = [
      ["Reference", "SCB-" + Date.now().toString(36).toUpperCase().slice(-6)],
      ["Name", value("name")],
      ["Phone", value("phone")],
      ["Item / flavor", value("item")],
      ["Weight / quantity", value("quantity")],
      ["Delivery date", new Date(value("date") + "T00:00").toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })],
      ["Message", value("message") || "(none)"]
    ];
    const dl = $("dl", preview);
    dl.replaceChildren();
    rows.forEach(([label, text]) => {
      const dt = document.createElement("dt");
      const dd = document.createElement("dd");
      dt.textContent = label;
      dd.textContent = text;
      dl.append(dt, dd);
    });
    preview.hidden = false;
    preview.focus();
    preview.scrollIntoView({ block: "nearest" });
  });

  $("[data-reset-order]").addEventListener("click", () => {
    form.reset();
    preview.hidden = true;
    Object.keys(rules).forEach((name) => {
      control(name).removeAttribute("aria-invalid");
      $("#" + name + "-error").textContent = "";
    });
    form.elements.name.focus();
  });
})();
