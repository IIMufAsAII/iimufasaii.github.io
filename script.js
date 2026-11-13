(function () {
  var root = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var loadedAt = Date.now();

  // ---------- Theme toggle ----------
  // Flips data-theme on <html> and remembers the choice.
  // localStorage can throw in private windows, so failures are ignored.
  document.getElementById('themeBtn').addEventListener('click', function () {
    var next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
    root.setAttribute('data-theme', next);
    try { localStorage.setItem('theme', next); } catch (e) {}
  });

  // ---------- Scramble / decode effect ----------
  // WHAT: makes text look like it is being decoded: random symbols that settle
  //       into the real letters from left to right.
  // HOW:  only the text nodes are rewritten, so markup inside the element (like the
  //       <br> in the name) is untouched, and the real text is restored at the end.
  var GLYPHS = '01<>/\\[]{}#$%&*+=-_';
  function scramble(el, duration) {
    if (reduce || !el) return;
    var nodes = [];
    var total = 0;
    var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      var value = walker.currentNode.nodeValue;
      if (value.trim()) { nodes.push({ node: walker.currentNode, text: value }); total += value.length; }
    }
    var began = null;
    function step(now) {
      if (began === null) began = now;
      var t = Math.min(1, (now - began) / duration);
      var settled = Math.floor(t * total); // how many characters show their real letter so far
      var k = 0;
      nodes.forEach(function (o) {
        var out = '';
        for (var i = 0; i < o.text.length; i++, k++) {
          var ch = o.text.charAt(i);
          out += (k < settled || ch === ' ' || ch === '\n') ? ch : GLYPHS.charAt((Math.random() * GLYPHS.length) | 0);
        }
        o.node.nodeValue = out;
      });
      if (t < 1) requestAnimationFrame(step);
      else nodes.forEach(function (o) { o.node.nodeValue = o.text; });
    }
    requestAnimationFrame(step);
  }
  scramble(document.querySelector('h1'), 1000);

  // ---------- Typed commands ----------
  // Types out the text after the "$" prompt of a .kcmd line, one character at a time.
  function typeLine(el) {
    if (reduce) return;
    var node = el.lastChild;
    if (!node || node.nodeType !== 3) return; // expects the command text to be the last text node
    var full = node.nodeValue, i = 0;
    node.nodeValue = '';
    el.classList.add('typing');
    (function tick() {
      node.nodeValue = full.slice(0, ++i);
      if (i < full.length) setTimeout(tick, 26);
      else el.classList.remove('typing');
    })();
  }

  // ---------- Stagger order for list items ----------
  // Gives every tag/bullet/check item its position (--i) so the CSS can delay each one a
  // little more than the last. Rows of the skills table add an offset so they start in turn.
  document.querySelectorAll('.tags, .bullets, .cert ul').forEach(function (list) {
    var base = 0;
    var row = list.closest('.krow');
    if (row) base = Array.prototype.indexOf.call(row.parentNode.children, row) * 3;
    Array.prototype.forEach.call(list.children, function (li, i) {
      li.style.setProperty('--i', base + i);
    });
  });

  // ---------- Cursor spotlight on panes ----------
  // Tells the pane under the pointer where the pointer is, for the CSS radial highlight.
  document.addEventListener('pointermove', function (e) {
    var pane = e.target.closest ? e.target.closest('.pane') : null;
    if (!pane) return;
    var r = pane.getBoundingClientRect();
    pane.style.setProperty('--mx', (e.clientX - r.left) + 'px');
    pane.style.setProperty('--my', (e.clientY - r.top) + 'px');
  }, { passive: true });

  // ---------- Scroll reveal + active tmux window ----------
  var navLinks = document.getElementById('navLinks');
  var revealEls = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    // Fade panes in the first time they enter the viewport.
    var revealObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
          // Any command line inside the pane types itself out as the pane appears.
          var cmd = entry.target.querySelector('.kcmd');
          if (cmd) typeLine(cmd);
          revealObserver.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    revealEls.forEach(function (el) { revealObserver.observe(el); });

    // Mark the window whose section is crossing the middle of the screen.
    var links = {};
    navLinks.querySelectorAll('a[href^="#"]').forEach(function (a) {
      links[a.getAttribute('href').slice(1)] = a;
    });
    var navObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        Object.keys(links).forEach(function (id) { links[id].classList.remove('active'); });
        var a = links[entry.target.id];
        if (!a) return;
        a.classList.add('active');
        // On narrow screens the window list scrolls sideways: keep the active one in view.
        // scrollLeft is set directly (not scrollIntoView) so the page itself never jumps.
        navLinks.scrollLeft = a.offsetLeft - navLinks.clientWidth / 2 + a.offsetWidth / 2;
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    document.querySelectorAll('main section[id]').forEach(function (s) { navObserver.observe(s); });
  } else {
    revealEls.forEach(function (el) { el.classList.add('in'); });
  }

  document.getElementById('year').textContent = new Date().getFullYear();

  // ---------- Email button ----------
  // Joins the two stored pieces (name + domain) into a working mail link and shows the
  // address as the button text. Example: data-u="jane", data-d="mail.com" -> jane@mail.com
  var mailBtn = document.getElementById('mailBtn');
  if (mailBtn) {
    var address = mailBtn.getAttribute('data-u') + '@' + mailBtn.getAttribute('data-d');
    mailBtn.href = 'mailto:' + address;
    mailBtn.textContent = address;
  }

  // ---------- Career uptime ----------
  // Time elapsed since May 2022.
  var uptimeEl = document.getElementById('uptime');
  function pad(n) { return n < 10 ? '0' + n : String(n); }
  function tickUptime() {
    var start = new Date(2022, 4, 1); // month is 0-based: 4 = May
    var now = new Date();
    var y = now.getFullYear() - start.getFullYear();
    var m = now.getMonth() - start.getMonth();
    var d = now.getDate() - start.getDate();
    // Borrow from the month/year column when a smaller unit goes negative, like long subtraction.
    if (d < 0) { m--; d += new Date(now.getFullYear(), now.getMonth(), 0).getDate(); }
    if (m < 0) { y--; m += 12; }
    uptimeEl.textContent = y + 'y ' + m + 'm ' + d + 'd ' +
      pad(now.getHours()) + ':' + pad(now.getMinutes()) + ':' + pad(now.getSeconds());
  }
  tickUptime();
  setInterval(tickUptime, 1000);

  // ---------- Typed traceroute ----------
  // Reveals the terminal lines one after another, like real command output arriving.
  var traceLines = document.querySelectorAll('#trace .tr');
  if (reduce) {
    traceLines.forEach(function (el) { el.classList.add('show'); });
  } else {
    traceLines.forEach(function (el, i) {
      // The first two lines (command + header) come quickly; hops arrive at a steady beat.
      var delay = i < 2 ? 250 + i * 350 : 900 + (i - 2) * 260;
      setTimeout(function () { el.classList.add('show'); }, delay);
    });
  }

  // ---------- Count-up metrics ----------
  // Each [data-count] number runs from 0 to its value the first time it is seen.
  var counters = document.querySelectorAll('[data-count]');
  function countUp(el) {
    var target = parseInt(el.getAttribute('data-count'), 10);
    var began = null;
    function step(now) {
      if (began === null) began = now;
      var t = Math.min(1, (now - began) / 1300);
      var eased = 1 - Math.pow(1 - t, 3); // fast start, gentle finish
      el.textContent = Math.round(target * eased);
      if (t < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  if (!reduce && 'IntersectionObserver' in window) {
    var countObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) { countUp(entry.target); countObserver.unobserve(entry.target); }
      });
    }, { threshold: 0.6 });
    counters.forEach(function (el) { countObserver.observe(el); });
  }

  // ---------- Route rail ----------
  // WHAT: moves the packet down the rail as the page scrolls and brings hops online.
  // HOW:  the packet sits where a line 45% down the screen crosses the route. A hop is
  //       "up" once the packet has passed its marker. The first time that happens the
  //       hop is stamped with the real time since the page loaded.
  var route = document.getElementById('route');
  var hops = Array.prototype.slice.call(document.querySelectorAll('.hop'));
  var slHop = document.getElementById('slHop');
  var slBar = document.getElementById('slBar');
  var slPct = document.getElementById('slPct');
  var ticking = false;

  function updateRoute() {
    ticking = false;
    var rect = route.getBoundingClientRect();
    var p = Math.max(0, Math.min(rect.height, window.innerHeight * 0.45 - rect.top));
    route.style.setProperty('--p', p + 'px');

    var reached = 0;
    hops.forEach(function (hop, i) {
      var up = p >= hop.offsetTop + 11; // 11px = centre of the hop marker
      if (up) reached = i + 1;
      if (up && !hop.dataset.stamped) {
        hop.dataset.stamped = '1';
        var secs = ((Date.now() - loadedAt) / 1000).toFixed(1);
        hop.querySelector('.hop-t').textContent = 'reached at t+' + secs + 's ✓';
        scramble(hop.querySelector('h2'), 650); // title decodes on first arrival
      }
      // Coming online (first time or after scrolling back up): send a ping through the
      // mesh from the hop marker. The mesh code below listens for this event.
      if (up && !hop.classList.contains('up')) {
        var nr = hop.querySelector('.hop-node').getBoundingClientRect();
        window.dispatchEvent(new CustomEvent('hop-up', {
          detail: { x: nr.left + nr.width / 2, y: nr.top + nr.height / 2 }
        }));
      }
      hop.classList.toggle('up', up);
    });

    var label = 'hop ' + reached + '/' + hops.length + ' · ' +
      (reached ? hops[reached - 1].getAttribute('data-name') : 'home');
    if (slHop.textContent !== label) {
      slHop.textContent = label;
      // Restart the flash animation: remove the class, force a layout read, add it back.
      slHop.classList.remove('flash');
      void slHop.offsetWidth;
      slHop.classList.add('flash');
    }

    var max = document.documentElement.scrollHeight - window.innerHeight;
    var pct = max > 0 ? Math.round(Math.min(1, Math.max(0, window.scrollY / max)) * 100) : 0;
    slBar.style.width = pct + '%';
    slPct.textContent = pct + '%';
  }
  // Scroll events fire very often; this runs the update at most once per frame.
  function requestUpdate() {
    if (!ticking) { ticking = true; requestAnimationFrame(updateRoute); }
  }
  window.addEventListener('scroll', requestUpdate, { passive: true });
  window.addEventListener('resize', requestUpdate);
  updateRoute();

  // ---------- Number keys jump between windows (like tmux) ----------
  var order = ['top', 'about', 'experience', 'projects', 'skills', 'certifications', 'contact'];
  window.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;              // leave browser shortcuts alone
    var tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
    var n = parseInt(e.key, 10);
    if (isNaN(n) || n < 0 || n >= order.length) return;
    var el = document.getElementById(order[n]);
    if (el) el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  });
})();

// ------------------------------------------------------------
// Network mesh background.
// A lattice of nodes joined by faint links, with packets hopping from node
// to node. The lattice is endless: node positions come from a formula of
// their grid coordinates, so nothing is stored and it scrolls forever.
// Reactions:
//   - Scrolling: the mesh drifts (parallax) and traffic surges with scroll speed.
//   - Cursor: nodes near the pointer light up.
//   - Click: sends a "ping" ring that lights nodes as it passes.
// ------------------------------------------------------------
(function () {
  var canvas = document.getElementById('bg');
  if (!canvas || !canvas.getContext) return;

  var ctx = canvas.getContext('2d');
  var root = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var SX = 104, SY = 86;        // lattice spacing
  var w = 0, h = 0;
  var offY = 0;                 // how far the mesh has drifted (parallax)
  var lastY = window.scrollY;
  var energy = 0;               // 0..1, raised by scrolling
  var mx = -9999, my = -9999;   // pointer; far off-screen means "no pointer"
  var packets = [];
  var pings = [];
  var flashes = [];             // brief rings on nodes where a packet has just landed

  // Repeatable pseudo-random number in 0..1 for a grid cell: same input, same output.
  function hash(c, r, k) {
    var s = Math.sin(c * 127.1 + r * 311.7 + k * 74.7) * 43758.5453;
    return s - Math.floor(s);
  }
  // Node position. Odd rows are shifted half a step (a triangular lattice), plus a little jitter.
  function nodeX(c, r) { return c * SX + ((r & 1) ? SX / 2 : 0) + (hash(c, r, 1) - 0.5) * 38; }
  function nodeY(c, r) { return r * SY + (hash(c, r, 2) - 0.5) * 30 - offY; }
  // The six neighbours of a node on that lattice.
  function neighbours(c, r) {
    var o = (r & 1) ? 0 : -1;
    return [[c - 1, r], [c + 1, r], [c + o, r - 1], [c + o + 1, r - 1], [c + o, r + 1], [c + o + 1, r + 1]];
  }

  function firstRow() { return Math.floor(offY / SY) - 1; }
  function rowCount() { return Math.ceil(h / SY) + 3; }
  function colCount() { return Math.ceil(w / SX) + 2; }

  function spawn() {
    var c = Math.floor(Math.random() * colCount()) - 1;
    var r = firstRow() + Math.floor(Math.random() * rowCount());
    var n = neighbours(c, r);
    return {
      c: c, r: r, to: n[(Math.random() * 6) | 0], t: 0,
      speed: 0.012 + Math.random() * 0.02,
      life: 5 + ((Math.random() * 10) | 0),   // how many links it will cross before retiring
      alt: Math.random() < 0.3                // a third of packets use the amber colour
    };
  }

  function resize() {
    // Pixel ratio capped at 2: sharper than that costs a lot for no visible gain.
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (reduce) draw();
  }

  function onScroll() {
    var y = window.scrollY;
    energy = Math.min(1, energy + Math.abs(y - lastY) / 500);
    lastY = y;
    offY = y * 0.22; // the mesh moves slower than the page, so it feels further away
    if (reduce) draw();
  }

  function draw() {
    var light = root.getAttribute('data-theme') === 'light';
    var cLink = light ? 'rgba(90,105,135,0.22)' : 'rgba(120,140,180,0.13)';
    var cNode = light ? 'rgba(90,105,135,0.55)' : 'rgba(140,160,200,0.42)';
    var cA = light ? '#0f766e' : '#5eead4';
    var cB = light ? '#b45309' : '#fbbf24';

    ctx.clearRect(0, 0, w, h);

    var r0 = firstRow(), rows = rowCount(), cols = colCount();
    var hot = []; // nodes lit by the pointer or a ping, drawn brighter in a second pass

    // Pass 1: all links in one path (cheap), collecting plain nodes as we go.
    ctx.beginPath();
    for (var r = r0; r < r0 + rows; r++) {
      var o = (r & 1) ? 0 : -1;
      for (var c = -1; c < cols; c++) {
        var x = nodeX(c, r), y = nodeY(c, r);
        // Each node draws only its right and two lower links, so no link is drawn twice.
        ctx.moveTo(x, y); ctx.lineTo(nodeX(c + 1, r), nodeY(c + 1, r));
        ctx.moveTo(x, y); ctx.lineTo(nodeX(c + o, r + 1), nodeY(c + o, r + 1));
        ctx.moveTo(x, y); ctx.lineTo(nodeX(c + o + 1, r + 1), nodeY(c + o + 1, r + 1));

        // How "lit" is this node? Pointer proximity, or a ping ring passing over it.
        var glow = 0;
        var dx = x - mx, dy = y - my, d = Math.sqrt(dx * dx + dy * dy);
        if (d < 170) glow = 1 - d / 170;
        for (var k = 0; k < pings.length; k++) {
          var pg = pings[k];
          var pd = Math.sqrt((x - pg.x) * (x - pg.x) + (y - (pg.y - offY)) * (y - (pg.y - offY)));
          var band = 1 - Math.abs(pd - pg.r) / 34;
          if (band > 0) glow = Math.max(glow, band * (1 - pg.r / pg.max));
        }
        if (glow > 0.02) hot.push(x, y, glow);
      }
    }
    ctx.strokeStyle = cLink;
    ctx.lineWidth = 1;
    ctx.stroke();

    // Pass 2: plain nodes.
    ctx.fillStyle = cNode;
    for (var r2 = r0; r2 < r0 + rows; r2++) {
      for (var c2 = -1; c2 < cols; c2++) {
        ctx.fillRect(nodeX(c2, r2) - 1.5, nodeY(c2, r2) - 1.5, 3, 3);
      }
    }

    // Pass 3: lit nodes.
    ctx.fillStyle = cA;
    for (var i = 0; i < hot.length; i += 3) {
      ctx.globalAlpha = Math.min(1, hot[i + 2] * 1.2);
      ctx.beginPath();
      ctx.arc(hot[i], hot[i + 1], 2 + hot[i + 2] * 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ping rings.
    ctx.strokeStyle = cA;
    for (var q = 0; q < pings.length; q++) {
      ctx.globalAlpha = (1 - pings[q].r / pings[q].max) * 0.5;
      ctx.beginPath();
      ctx.arc(pings[q].x, pings[q].y - offY, pings[q].r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Landing flashes: a small ring that grows and fades on the node a packet just reached.
    ctx.lineWidth = 1.2;
    for (var f = 0; f < flashes.length; f++) {
      var fl = flashes[f];
      ctx.strokeStyle = fl.alt ? cB : cA;
      ctx.globalAlpha = fl.a * 0.7;
      ctx.beginPath();
      ctx.arc(nodeX(fl.c, fl.r), nodeY(fl.c, fl.r), 3 + (1 - fl.a) * 11, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Packets: a bright head with a short tail back along the link it is crossing.
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    for (var j = 0; j < packets.length; j++) {
      var p = packets[j];
      var ax = nodeX(p.c, p.r), ay = nodeY(p.c, p.r);
      var bx = nodeX(p.to[0], p.to[1]), by = nodeY(p.to[0], p.to[1]);
      var hx = ax + (bx - ax) * p.t, hy = ay + (by - ay) * p.t;
      var tt = Math.max(0, p.t - 0.35);
      ctx.strokeStyle = ctx.fillStyle = p.alt ? cB : cA;
      ctx.globalAlpha = 0.75;
      ctx.beginPath();
      ctx.moveTo(ax + (bx - ax) * tt, ay + (by - ay) * tt);
      ctx.lineTo(hx, hy);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(hx, hy, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function frame() {
    energy *= 0.95; // the surge fades over a second or two

    // Keep a baseline of traffic, plus extra while scrolling.
    var want = Math.round((w * h) / 70000) + Math.round(energy * 28);
    while (packets.length < want) packets.push(spawn());

    var r0 = firstRow(), r1 = r0 + rowCount();
    var boost = 1 + energy * 3;
    for (var i = packets.length - 1; i >= 0; i--) {
      var p = packets[i];
      p.t += p.speed * boost;
      if (p.t >= 1) {
        // Arrived at the next node: step onto it and pick an onward link.
        p.c = p.to[0]; p.r = p.to[1]; p.t = 0; p.life--;
        if (flashes.length < 90) flashes.push({ c: p.c, r: p.r, a: 1, alt: p.alt });
        p.to = neighbours(p.c, p.r)[(Math.random() * 6) | 0];
        var gone = p.life <= 0 || p.r < r0 || p.r > r1 || p.c < -2 || p.c > colCount() + 1;
        if (gone) {
          if (packets.length > want) packets.splice(i, 1); // surge is over: let it retire
          else packets[i] = spawn();
        }
      }
    }

    for (var f = flashes.length - 1; f >= 0; f--) {
      flashes[f].a -= 0.035;
      if (flashes[f].a <= 0) flashes.splice(f, 1);
    }

    for (var k = pings.length - 1; k >= 0; k--) {
      pings[k].r += 7;
      if (pings[k].r > pings[k].max) pings.splice(k, 1);
    }

    draw();
    requestAnimationFrame(frame); // the browser pauses this automatically in hidden tabs
  }

  window.addEventListener('resize', resize);
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('pointermove', function (e) { mx = e.clientX; my = e.clientY; }, { passive: true });
  document.addEventListener('mouseleave', function () { mx = -9999; my = -9999; });
  // Click anywhere: send a ping ring out from that point (stored in mesh space so it scrolls with the mesh).
  window.addEventListener('click', function (e) {
    if (reduce) return;
    pings.push({ x: e.clientX, y: e.clientY + offY, r: 0, max: 520 });
  });
  // A hop coming online (event sent by the route code above) also pings the mesh.
  window.addEventListener('hop-up', function (e) {
    if (reduce) return;
    pings.push({ x: e.detail.x, y: e.detail.y + offY, r: 0, max: 460 });
  });
  // In reduced-motion mode nothing redraws on its own, so repaint when the theme flips.
  document.getElementById('themeBtn').addEventListener('click', function () {
    if (reduce) requestAnimationFrame(draw);
  });

  resize();
  onScroll();
  if (reduce) draw(); else requestAnimationFrame(frame);
})();

// ------------------------------------------------------------
// Section illustrations: play while on screen, reset when they leave,
// so each one starts fresh every time the visitor arrives at a section.
// ------------------------------------------------------------
(function () {
  var anims = document.querySelectorAll('.sec-anim');
  if (!('IntersectionObserver' in window)) {
    // Old browsers: just let them all run.
    anims.forEach(function (el) { el.classList.add('live'); });
    return;
  }
  var observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      entry.target.classList.toggle('live', entry.isIntersecting);
    });
  }, { threshold: 0.6 }); // wait until most of the drawing is visible
  anims.forEach(function (el) { observer.observe(el); });
})();
