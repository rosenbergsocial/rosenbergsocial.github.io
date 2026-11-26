/* Rosenberg — Modus, Sprachwahl, Warteliste und die kleinen Demos */
(function () {
  "use strict";

  // Supabase-Projekt «rosenberg» (Zürich). Tabelle waitlist: Besucher dürfen nur eintragen.
  var SUPABASE_URL = "https://dbcwipktomusyebusufs.supabase.co";
  var SUPABASE_KEY = "sb_publishable_kn6SHDLWrh_FWTv6aDM9LA_TYlz11Ts"; // öffentlicher Schlüssel, nur Eintragen erlaubt

  var ALLOWED = /^[^\s@]+@student\.unisg\.ch$/i;
  var root = document.documentElement;
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Sprache ---------- */
  var langLinks = document.querySelectorAll("[data-set-lang]");
  langLinks.forEach(function (link) {
    link.setAttribute("data-href", link.getAttribute("href"));
    link.addEventListener("click", function () {
      try { localStorage.setItem("rb-lang", link.getAttribute("data-set-lang")); } catch (e) {}
    });
  });

  /* ---------- Kopfzeile beim Scrollen ---------- */
  var header = document.querySelector(".site-header");
  function onScroll() { if (header) header.classList.toggle("is-scrolled", window.scrollY > 24); }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ---------- Titel: Buchstaben laufen durch ---------- */
  var GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
  var scrambleTimer = 0;
  function scramble(el, text) {
    if (!el) return;
    cancelAnimationFrame(scrambleTimer);
    if (reduce) { el.textContent = text; return; }
    var from = el.textContent, len = Math.max(from.length, text.length), start = performance.now(), dur = 650;
    function step(now) {
      var p = Math.min(1, (now - start) / dur), out = "";
      for (var i = 0; i < len; i++) {
        var target = text.charAt(i);
        if (i / len < p * 1.15 - 0.15) out += target;
        else if (target === " " || target === "") out += target;
        else out += GLYPHS.charAt((Math.random() * GLYPHS.length) | 0);
      }
      el.textContent = out;
      if (p < 1) scrambleTimer = requestAnimationFrame(step);
      else el.textContent = text;
    }
    scrambleTimer = requestAnimationFrame(step);
  }

  function swapLead(el, text) {
    if (!el) return;
    if (reduce) { el.textContent = text; return; }
    el.classList.add("is-fading");
    setTimeout(function () { el.textContent = text; el.classList.remove("is-fading"); }, 220);
  }

  /* ---------- Modus: Dating oder Networking ---------- */
  var radios = document.querySelectorAll("input[name=mode]");
  var title = document.getElementById("hero-title");
  var lead = document.getElementById("hero-lead");
  var current = root.getAttribute("data-mode") === "networking" ? "networking" : "dating";

  function setMode(mode, updateUrl) {
    if (mode !== "networking") mode = "dating";
    var changed = mode !== current;
    current = mode;
    root.setAttribute("data-mode", mode);
    radios.forEach(function (r) { r.checked = r.value === mode; });
    langLinks.forEach(function (link) {
      link.setAttribute("href", link.getAttribute("data-href") + (mode === "networking" ? "#networking" : ""));
    });
    if (title) { if (changed) scramble(title, title.getAttribute("data-" + mode)); else title.textContent = title.getAttribute("data-" + mode); }
    if (lead) { if (changed) swapLead(lead, lead.getAttribute("data-" + mode)); else lead.textContent = lead.getAttribute("data-" + mode); }
    if (updateUrl && history.replaceState) {
      history.replaceState(null, "", mode === "networking" ? "#networking" : location.pathname + location.search);
    }
    if (changed) document.dispatchEvent(new CustomEvent("rosenberg:mode", { detail: mode }));
    observeCards();
  }

  radios.forEach(function (r) {
    r.addEventListener("change", function () { if (r.checked) setMode(r.value, true); });
  });

  document.querySelectorAll("[data-switch-mode]").forEach(function (button) {
    button.addEventListener("click", function () {
      var mode = button.getAttribute("data-switch-mode");
      setMode(mode, true);
      var heading = document.getElementById("events-" + mode);
      if (heading) { heading.setAttribute("tabindex", "-1"); heading.focus({ preventScroll: true }); }
    });
  });

  window.addEventListener("hashchange", function () {
    if (location.hash === "#networking" || location.hash === "#dating") setMode(location.hash.slice(1), false);
  });

  /* ---------- Sichtbar werden: Schrittlinie und Karten ---------- */
  var io = "IntersectionObserver" in window ? new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (en.isIntersecting) { en.target.classList.add("is-in"); io.unobserve(en.target); }
    });
  }, { threshold: 0.35 }) : null;

  function observeCards() {
    document.querySelectorAll(".steps, .card, .algo-visual").forEach(function (el) {
      if (el.classList.contains("is-in")) return;
      if (io && el.offsetParent !== null) io.observe(el);
      else if (!io) el.classList.add("is-in");
    });
  }

  /* ---------- Karten: Licht folgt der Maus ---------- */
  document.querySelectorAll(".card").forEach(function (card) {
    card.addEventListener("pointermove", function (ev) {
      var r = card.getBoundingClientRect();
      card.style.setProperty("--mx", (ev.clientX - r.left) + "px");
      card.style.setProperty("--my", (ev.clientY - r.top) + "px");
    });
  });

  /* ---------- Demo: Dinner zu sechst ---------- */
  document.querySelectorAll("[data-dinner]").forEach(function (box) {
    var seats = box.querySelectorAll(".seat");
    var thread = box.querySelector(".match-thread");
    var text = box.querySelector(".dinner-side p");
    var button = box.querySelector("button");
    var MATCH = 3, done = false, busy = false;

    function reset() {
      seats.forEach(function (s) { s.classList.remove("is-lit", "is-scan"); });
      thread.classList.remove("is-on");
      text.textContent = box.getAttribute("data-before");
      text.classList.remove("is-result");
      button.textContent = box.getAttribute("data-button");
      done = false;
    }

    function reveal() {
      seats[0].classList.add("is-lit");
      seats[MATCH].classList.add("is-lit");
      thread.classList.add("is-on");
      text.textContent = box.getAttribute("data-after");
      text.classList.add("is-result");
      button.textContent = box.getAttribute("data-again");
      done = true;
      busy = false;
    }

    button.addEventListener("click", function () {
      if (busy) return;
      if (done) { reset(); return; }
      if (reduce) { reveal(); return; }
      busy = true;
      var order = [1, 2, 3, 4, 5, 1, 2, 4, 5, 1, 3], i = 0;
      (function tick() {
        seats.forEach(function (s) { s.classList.remove("is-scan"); });
        if (i < order.length) {
          seats[order[i]].classList.add("is-scan");
          i++;
          setTimeout(tick, 90 + i * 12);
        } else {
          reveal();
        }
      })();
    });
  });

  /* ---------- Demo: Auswahl verbindet (Networking) ---------- */
  document.querySelectorAll("[data-picker]").forEach(function (box) {
    var chips = box.querySelectorAll(".chip");
    var slot = box.querySelector("[data-slot]");
    var result = box.querySelector(".picker-result");
    var bridges = box.querySelectorAll(".bridge");
    chips.forEach(function (chip) {
      chip.addEventListener("click", function () {
        chips.forEach(function (c) { c.setAttribute("aria-pressed", c === chip ? "true" : "false"); });
        var value = chip.getAttribute("data-value");
        if (slot) slot.textContent = value;
        result.textContent = box.getAttribute("data-result").replace("{x}", value);
        if (!reduce) bridges.forEach(function (b) {
          b.animate([{ opacity: 0.1 }, { opacity: 1 }], { duration: 500, easing: "ease-out" });
        });
      });
    });
  });

  setMode(current, false);

  /* ---------- Warteliste ---------- */
  var form = document.getElementById("waitlist-form");
  if (!form) return;

  var t = JSON.parse(document.getElementById("waitlist-text").textContent);
  var input = form.querySelector("input[type=email]");
  var consent = form.querySelector("input[name=consent]");
  var honeypot = form.querySelector("input[name=website]");
  var submit = form.querySelector("button");
  var message = document.getElementById("waitlist-message");
  // Echte Einträge nur von der richtigen Website; Vorschauen zeigen nur den Ablauf.
  var LIVE_HOSTS = ["rosenberg.social", "www.rosenberg.social", "rosenbergsocial.github.io", "localhost"];
  var demo = /[?&#]demo\b/.test(location.search + location.hash) || LIVE_HOSTS.indexOf(location.hostname) === -1;

  function show(text, isError) {
    message.textContent = text;
    message.classList.toggle("is-error", !!isError);
  }

  function done(email) {
    var box = document.createElement("div");
    box.className = "waitlist-done";
    box.setAttribute("tabindex", "-1");
    var h = document.createElement("h2");
    h.textContent = t.doneTitle;
    var p = document.createElement("p");
    p.textContent = t.doneText.replace("{email}", email);
    box.appendChild(h);
    box.appendChild(p);
    form.replaceWith(box);
    box.focus();
  }

  input.addEventListener("input", function () {
    input.removeAttribute("aria-invalid");
    if (message.classList.contains("is-error")) show("");
  });

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    var email = input.value.trim().toLowerCase();

    if (!ALLOWED.test(email)) {
      input.setAttribute("aria-invalid", "true");
      show(t.errDomain, true);
      input.focus();
      return;
    }
    if (!consent.checked) { show(t.errConsent, true); consent.focus(); return; }
    if (honeypot.value || demo) { done(email); return; }
    if (!SUPABASE_URL || !SUPABASE_KEY) { show(t.errClosed, true); return; }

    submit.disabled = true;
    show(t.sending);

    var headers = { "apikey": SUPABASE_KEY, "Content-Type": "application/json", "Prefer": "return=minimal" };
    if (SUPABASE_KEY.indexOf("eyJ") === 0) headers.Authorization = "Bearer " + SUPABASE_KEY;

    fetch(SUPABASE_URL + "/rest/v1/waitlist", {
      method: "POST",
      headers: headers,
      body: JSON.stringify({ email: email, lang: root.lang, mode: current })
    }).then(function (res) {
      if (res.ok) { done(email); return; }
      if (res.status === 409) { show(t.errDuplicate, true); return; }
      throw new Error("HTTP " + res.status);
    }).catch(function () {
      show(t.errNetwork, true);
    }).then(function () {
      submit.disabled = false;
    });
  });
})();
