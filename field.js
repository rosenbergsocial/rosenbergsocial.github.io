/* Rosenberg — das Netz im Einstieg.
   Jeder Punkt ist eine Person. Dating: Paare und Tische zu sechst.
   Networking: Gruppen nach Studiengang und Branche, mit Brücken dazwischen. */
(function () {
  "use strict";

  var canvas = document.getElementById("field");
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext("2d");
  var root = document.documentElement;
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var COLORS = {
    dating: { dot: [255, 92, 140], line: [255, 155, 189] },
    networking: { dot: [52, 226, 200], line: [159, 245, 232] }
  };

  var W = 0, H = 0, DPR = 1;
  var nodes = [], edges = [], pulses = [];
  var mode = root.getAttribute("data-mode") === "networking" ? "networking" : "dating";
  var color = { dot: COLORS[mode].dot.slice(), line: COLORS[mode].line.slice() };
  var mouse = { x: -9999, y: -9999, active: false, px: 0, py: 0 };
  var running = false, visible = true, raf = 0, t0 = performance.now(), dashOffset = 0;

  // Leuchtpunkt einmal vorzeichnen, dann nur noch kopieren
  var sprite = document.createElement("canvas");
  function paintSprite() {
    var s = 64;
    sprite.width = sprite.height = s;
    var g = sprite.getContext("2d");
    var grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    var c = color.dot;
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.18, "rgba(" + c[0] + "," + c[1] + "," + c[2] + ",0.95)");
    grad.addColorStop(0.45, "rgba(" + c[0] + "," + c[1] + "," + c[2] + ",0.25)");
    grad.addColorStop(1, "rgba(" + c[0] + "," + c[1] + "," + c[2] + ",0)");
    g.clearRect(0, 0, s, s);
    g.fillStyle = grad;
    g.fillRect(0, 0, s, s);
  }

  function rand(a, b) { return a + Math.random() * (b - a); }

  // Zentren verteilen, ohne dass sie sich überlappen
  function scatter(count, minDist, pad) {
    var pts = [], tries = 0;
    while (pts.length < count && tries < count * 60) {
      tries++;
      var p = { x: rand(pad, W - pad), y: rand(pad, H - pad) };
      var ok = true;
      for (var i = 0; i < pts.length; i++) {
        var dx = pts[i].x - p.x, dy = pts[i].y - p.y;
        if (dx * dx + dy * dy < minDist * minDist) { ok = false; break; }
      }
      if (ok) pts.push(p);
    }
    return pts;
  }

  function build() {
    var area = W * H;
    var n = Math.max(90, Math.min(340, Math.round(area / 5200)));
    while (nodes.length < n) {
      nodes.push({ x: rand(0, W), y: rand(0, H), z: rand(0.35, 1), vx: 0, vy: 0, tx: 0, ty: 0, ox: 0, oy: 0, spin: 0, cx: 0, cy: 0, r: 0, a: 0 });
    }
    nodes.length = n;
    layout(mode, false);
  }

  function layout(m, burst) {
    edges = [];
    pulses = [];
    var s = Math.min(W, H) / 900 + 0.55;
    var i, k;

    if (m === "dating") {
      // Tische zu sechst und einzelne Paare (Match der Woche)
      var tableR = 30 * s, pairD = 26 * s;
      var tables = Math.max(4, Math.round(nodes.length / 16));
      var seated = tables * 6;
      var pairs = Math.floor((nodes.length - seated) / 2);
      var centers = scatter(tables + pairs, 92 * s, 40 * s);
      var idx = 0, c = 0;
      for (k = 0; k < tables && c < centers.length; k++, c++) {
        var base = idx, rot = rand(0, Math.PI * 2), spin = rand(-0.12, 0.12);
        for (i = 0; i < 6 && idx < nodes.length; i++, idx++) {
          var nd = nodes[idx];
          nd.cx = centers[c].x; nd.cy = centers[c].y; nd.r = tableR; nd.a = rot + i * Math.PI / 3; nd.spin = spin;
          if (i > 0) edges.push([idx - 1, idx, 0.16, false]);
        }
        edges.push([base + 5, base, 0.16, false]);
        var a = base + Math.floor(rand(0, 6)), b = base + ((a - base + 3) % 6);
        edges.push([a, b, 0.9, true]);
      }
      for (; c < centers.length && idx + 1 < nodes.length; c++) {
        var r2 = rand(0, Math.PI * 2), sp = rand(-0.2, 0.2);
        for (i = 0; i < 2; i++, idx++) {
          var p = nodes[idx];
          p.cx = centers[c].x; p.cy = centers[c].y; p.r = pairD / 2; p.a = r2 + i * Math.PI; p.spin = sp;
        }
        edges.push([idx - 2, idx - 1, 0.75, true]);
      }
      for (; idx < nodes.length; idx++) {
        var f = nodes[idx];
        f.cx = rand(0, W); f.cy = rand(0, H); f.r = rand(4, 14) * s; f.a = rand(0, 6.3); f.spin = rand(-0.3, 0.3);
      }
    } else {
      // Gruppen nach Studiengang und Branche, mit Brücken
      var groups = W < 700 ? 4 : 6;
      var gc = scatter(groups, Math.min(W, H) * 0.32, Math.min(W, H) * 0.14);
      while (gc.length < groups) gc.push({ x: rand(0.15, 0.85) * W, y: rand(0.15, 0.85) * H });
      var spread = Math.min(W, H) * 0.11;
      var members = [];
      for (k = 0; k < groups; k++) members.push([]);
      for (i = 0; i < nodes.length; i++) {
        var g = i % groups, q = nodes[i];
        var ang = rand(0, Math.PI * 2), rr = Math.sqrt(Math.random()) * spread;
        q.cx = gc[g].x; q.cy = gc[g].y; q.r = rr; q.a = ang; q.spin = rand(-0.05, 0.05);
        members[g].push(i);
      }
      // innerhalb der Gruppe: je zu den zwei nächsten Nachbarn
      for (k = 0; k < groups; k++) {
        var list = members[k];
        for (i = 0; i < list.length; i++) {
          var me = nodes[list[i]], mx = me.cx + Math.cos(me.a) * me.r, my = me.cy + Math.sin(me.a) * me.r;
          var best = [], bestD = [];
          for (var j = 0; j < list.length; j++) {
            if (j === i) continue;
            var o = nodes[list[j]], d = Math.pow(o.cx + Math.cos(o.a) * o.r - mx, 2) + Math.pow(o.cy + Math.sin(o.a) * o.r - my, 2);
            if (best.length < 2) { best.push(list[j]); bestD.push(d); }
            else if (d < Math.max(bestD[0], bestD[1])) { var w = bestD[0] > bestD[1] ? 0 : 1; best[w] = list[j]; bestD[w] = d; }
          }
          for (var e = 0; e < best.length; e++) if (list[i] < best[e]) edges.push([list[i], best[e], 0.14, false]);
        }
      }
      // Brücken zwischen Gruppen
      var bridges = groups * 2;
      for (k = 0; k < bridges; k++) {
        var ga = k % groups, gb = (ga + 1 + Math.floor(rand(0, groups - 1))) % groups;
        if (ga === gb) continue;
        var na = members[ga][Math.floor(rand(0, members[ga].length))], nb = members[gb][Math.floor(rand(0, members[gb].length))];
        edges.push([na, nb, 0.7, true]);
      }
    }

    for (i = 0; i < edges.length; i++) {
      if (edges[i][3]) pulses.push({ e: i, t: Math.random(), v: rand(0.12, 0.28) });
    }
    if (burst) {
      for (i = 0; i < nodes.length; i++) { nodes[i].vx += rand(-9, 9); nodes[i].vy += rand(-9, 9); }
    }
  }

  function targetOf(nd, time) {
    var a = nd.a + nd.spin * time;
    return [nd.cx + Math.cos(a) * nd.r, nd.cy + Math.sin(a) * nd.r];
  }

  function lerp(a, b, t) { return a + (b - a) * t; }

  function frame(now) {
    raf = 0;
    var time = (now - t0) / 1000;

    // Farbe weich zum Modus hin
    var goal = COLORS[mode], changed = false;
    ["dot", "line"].forEach(function (key) {
      for (var i = 0; i < 3; i++) {
        var v = lerp(color[key][i], goal[key][i], 0.08);
        if (Math.abs(v - color[key][i]) > 0.3) changed = true;
        color[key][i] = Math.abs(v - goal[key][i]) < 0.5 ? goal[key][i] : v;
      }
    });
    if (changed || !sprite.width) paintSprite();

    // Maus: leichte Parallaxe
    mouse.px = lerp(mouse.px, mouse.active ? (mouse.x - W / 2) / W : 0, 0.05);
    mouse.py = lerp(mouse.py, mouse.active ? (mouse.y - H / 2) / H : 0, 0.05);

    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i], tg = targetOf(n, time);
      n.vx += (tg[0] - n.x) * 0.012;
      n.vy += (tg[1] - n.y) * 0.012;
      if (mouse.active) {
        var dx = n.x - mouse.x, dy = n.y - mouse.y, d2 = dx * dx + dy * dy;
        if (d2 < 14400 && d2 > 1) {
          var f = (1 - d2 / 14400) * 0.9;
          n.vx += dx / Math.sqrt(d2) * f;
          n.vy += dy / Math.sqrt(d2) * f;
        }
      }
      n.vx *= 0.88; n.vy *= 0.88;
      n.x += n.vx; n.y += n.vy;
      n.ox = n.x - mouse.px * 46 * n.z;
      n.oy = n.y - mouse.py * 32 * n.z;
    }

    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);

    var lc = color.line, dc = color.dot;
    dashOffset -= 0.35;

    // Fäden: schwache durchgehend, starke als laufende Naht
    ctx.lineCap = "round";
    for (var e = 0; e < edges.length; e++) {
      var ed = edges[e], A = nodes[ed[0]], B = nodes[ed[1]];
      if (!A || !B) continue;
      var alpha = ed[2] * Math.min(A.z, B.z) * 1.1;
      ctx.strokeStyle = "rgba(" + (lc[0] | 0) + "," + (lc[1] | 0) + "," + (lc[2] | 0) + "," + alpha.toFixed(3) + ")";
      ctx.lineWidth = ed[3] ? 1.6 : 1;
      if (ed[3]) { ctx.setLineDash([5, 5]); ctx.lineDashOffset = dashOffset; } else ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(A.ox, A.oy);
      ctx.lineTo(B.ox, B.oy);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Linien zur Maus: du bist auch ein Punkt
    if (mouse.active) {
      for (var m = 0; m < nodes.length; m++) {
        var nm = nodes[m], ddx = nm.ox - mouse.x, ddy = nm.oy - mouse.y, dd = ddx * ddx + ddy * ddy;
        if (dd < 32400) {
          ctx.strokeStyle = "rgba(255,255,255," + ((1 - dd / 32400) * 0.35).toFixed(3) + ")";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(mouse.x, mouse.y);
          ctx.lineTo(nm.ox, nm.oy);
          ctx.stroke();
        }
      }
    }

    // Punkte
    ctx.globalCompositeOperation = "lighter";
    for (var k = 0; k < nodes.length; k++) {
      var p = nodes[k], size = 10 + p.z * 16;
      ctx.globalAlpha = 0.35 + p.z * 0.65;
      ctx.drawImage(sprite, p.ox - size / 2, p.oy - size / 2, size, size);
    }

    // Impulse, die über die starken Fäden laufen
    for (var q = 0; q < pulses.length; q++) {
      var pu = pulses[q], pe = edges[pu.e];
      if (!pe) continue;
      pu.t += pu.v / 60;
      if (pu.t > 1) pu.t -= 1;
      var P = nodes[pe[0]], Q = nodes[pe[1]];
      var px = lerp(P.ox, Q.ox, pu.t), py = lerp(P.oy, Q.oy, pu.t);
      ctx.globalAlpha = 0.9;
      ctx.drawImage(sprite, px - 7, py - 7, 14, 14);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";

    if (running) raf = requestAnimationFrame(frame);
  }

  function start() {
    if (reduce) { frame(performance.now()); return; }
    if (running || !visible || document.hidden) return;
    running = true;
    raf = requestAnimationFrame(frame);
  }
  function stop() {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }

  function resize() {
    var rect = canvas.getBoundingClientRect();
    W = Math.max(1, rect.width);
    H = Math.max(1, rect.height);
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    build();
    if (reduce) {
      // ohne Bewegung: Punkte direkt an ihren Platz
      for (var i = 0; i < nodes.length; i++) { var tg = targetOf(nodes[i], 0); nodes[i].x = tg[0]; nodes[i].y = tg[1]; }
      frame(performance.now());
    }
  }

  var host = canvas.parentElement;
  host.addEventListener("pointermove", function (ev) {
    var r = canvas.getBoundingClientRect();
    mouse.x = ev.clientX - r.left;
    mouse.y = ev.clientY - r.top;
    mouse.active = ev.pointerType === "mouse";
  });
  host.addEventListener("pointerleave", function () { mouse.active = false; mouse.x = mouse.y = -9999; });

  var resizeTimer = 0;
  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resize, 150);
  });

  document.addEventListener("visibilitychange", function () { if (document.hidden) stop(); else start(); });
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
      if (visible) start(); else stop();
    });
    io.observe(canvas);
  }

  // Moduswechsel kommt aus app.js
  document.addEventListener("rosenberg:mode", function (ev) {
    if (ev.detail === mode) return;
    mode = ev.detail;
    layout(mode, !reduce);
    if (reduce) {
      color = { dot: COLORS[mode].dot.slice(), line: COLORS[mode].line.slice() };
      paintSprite();
      for (var i = 0; i < nodes.length; i++) { var tg = targetOf(nodes[i], 0); nodes[i].x = tg[0]; nodes[i].y = tg[1]; }
      frame(performance.now());
    }
  });

  paintSprite();
  resize();
  start();
})();
