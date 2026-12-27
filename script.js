/* Navigation, project filters, and three depth effects:
   the hero swarm (Three.js), the featured project art and the skills globe. */
{
  const root = document.documentElement;
  root.classList.add('js');
  const $ = s => document.querySelector(s);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = matchMedia('(pointer: coarse)').matches;
  const dpr = () => Math.min(devicePixelRatio || 1, touch ? 1.5 : 2);

  // Menu
  const btn = $('#menu-btn'), menu = $('#menu');
  const setMenu = open => {
    menu.classList.toggle('open', open);
    btn.setAttribute('aria-expanded', open);
    btn.textContent = open ? 'Close' : 'Menu';
  };
  btn.addEventListener('click', () => setMenu(!menu.classList.contains('open')));
  menu.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && menu.classList.contains('open')) { setMenu(false); btn.focus(); }
  });

  // Current section in the header
  const spy = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      const id = /features|more-projects/.test(target.id) ? 'projects' : target.id;
      for (const a of menu.children) a.hash === '#' + id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current');
    }
  }, { rootMargin: '-45% 0px -54% 0px' });
  document.querySelectorAll('main section[id], #features').forEach(s => spy.observe(s));

  // Project filters
  const filters = $('#filters');
  filters.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    for (const x of filters.children) x.setAttribute('aria-pressed', x === b);
    for (const li of $('#list').children) li.hidden = b.dataset.show !== 'all' && li.dataset.kind !== b.dataset.show;
  });

  // Featured art follows the mouse
  if (!calm && !touch) document.querySelectorAll('.art').forEach(art => {
    art.addEventListener('pointermove', e => {
      const r = art.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1;
      art.style.cssText = `--ry:${x * 16}deg;--rx:${-y * 12}deg;--px:${x};--py:${y}`;
    });
    art.addEventListener('pointerleave', () => { art.style.cssText = ''; });
  });

  // Looping pictures run only while visible
  const playing = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('on', e.isIntersecting)));
  document.querySelectorAll('.art').forEach(el => playing.observe(el));

  // Runs draw(seconds) only while el is on screen and the tab is visible.
  // With reduced motion it draws on request instead of continuously.
  const loop = (el, draw) => {
    let id = 0, seen = false, last = 0, t = 0;
    const tick = now => {
      t += Math.min((now - last) / 1000, .2); last = now;
      draw(t);
      id = requestAnimationFrame(tick);
    };
    const update = () => {
      cancelAnimationFrame(id); id = 0;
      if (!seen || document.hidden) return;
      if (calm) draw(0); else { last = performance.now(); id = requestAnimationFrame(tick); }
    };
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; update(); }).observe(el);
    document.addEventListener('visibilitychange', update);
    return () => { if (seen && !id) draw(t); };
  };

  // Drag to rotate; vertical swipes still scroll the page.
  const drag = (el, turn) => {
    let p = null;
    el.addEventListener('pointerdown', e => { p = [e.clientX, e.clientY]; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', e => {
      if (!p) return;
      turn((e.clientX - p[0]) * .008, (e.clientY - p[1]) * .008);
      p = [e.clientX, e.clientY];
    });
    const end = () => { p = null; };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    return () => !!p;
  };

  // Header is see-through while it sits on the dark hero
  const bar = $('.bar'), heroEl = $('.hero');
  let doorOpen = false;
  const tone = () => bar.classList.toggle('over',
    heroEl.getBoundingClientRect().bottom > 64 && !doorOpen && !menu.classList.contains('open'));
  addEventListener('scroll', tone, { passive: true });
  btn.addEventListener('click', tone);
  menu.addEventListener('click', tone);
  tone();

  /* Hero: a swarm of small diamonds forms the V from the logo. Scrolling turns it into
     a network, then a tick, and finally moves the camera through the frame. */
  const hero = async () => {
    const stage = $('#stage'), door = $('#door'), said = door.firstElementChild;
    const beats = [...document.querySelectorAll('.beat')];
    const T = await import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js');
    const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
    renderer.toneMapping = T.ACESFilmicToneMapping;
    const scene = new T.Scene(), FOV = 35, tan = Math.tan(FOV / 2 * Math.PI / 180);
    const camera = new T.PerspectiveCamera(FOV, 1, .1, 60);

    // A small studio of light strips gives the chrome frame its reflections
    const studio = new T.Scene();
    studio.background = new T.Color(0x5a5468);
    // position, size, colour (values above 1 are brighter than white)
    [[-5, 3, 3, 1.4, 8, [7, 15, 11]], [5, 1, 4, 1, 9, [16, 8, 11]], [0, 6, 0, 9, 1.6, [16, 15, 13]], [2, -5, 3, 7, 1, [15, 10, 4]], [-3, -4, 4, 3, .8, [10, 7, 15]],
     [-6, 3, 9, 6, 7, [.3, .82, .6]], [5, 3, 9, 6, 7, [.95, .45, .72]], [1, -6, 9, 10, 5, [1, .78, .5]]].forEach(([x, y, z, a, b, c]) => {
      const m = new T.Mesh(new T.PlaneGeometry(a, b), new T.MeshBasicMaterial({ color: new T.Color(...c), side: T.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); studio.add(m);
    });
    const pm = new T.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(studio, .02).texture;
    pm.dispose();
    const sun = new T.DirectionalLight(0xffffff, 2.4);
    sun.position.set(-4, 5, 7);
    scene.add(sun);
    const torch = new T.PointLight(0xffffff, touch ? 0 : 60, 14);
    scene.add(torch);

    const poly = pts => new T.Shape(pts.map(p => new T.Vector2(...p)));
    const ring = r => [[0, r], [r, 0], [0, -r], [-r, 0]];
    const shape = poly(ring(1.95));
    shape.holes.push(new T.Path(ring(1.7).reverse().map(p => new T.Vector2(...p))));
    const fg = new T.ExtrudeGeometry(shape, { depth: .42, bevelSize: .035, bevelThickness: .045, bevelSegments: 4 });
    fg.translate(0, 0, -.21);
    const frame = new T.Mesh(fg, new T.MeshPhysicalMaterial({ color: 0xffffff, metalness: 1, roughness: .12, iridescence: .45, iridescenceIOR: 1.3, iridescenceThicknessRange: [260, 260] }));
    scene.add(frame);

    // Swarm
    const N = touch ? 1500 : 2800, rnd = (a = 1) => (Math.random() * 2 - 1) * a;
    const swarm = new T.InstancedMesh(new T.OctahedronGeometry(1), new T.MeshStandardMaterial({ roughness: .3, metalness: .1, flatShading: true }), N);
    swarm.frustumCulled = false;
    scene.add(swarm);
    const fill = (pts, depth) => {   // random points inside an outline
      const inside = (x, y) => {
        let c = false;
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
          const [a, b] = pts[i], [p, q] = pts[j];
          if (b > y !== q > y && x < (p - a) * (y - b) / (q - b) + a) c = !c;
        }
        return c;
      };
      return () => { for (;;) { const x = rnd(1.4), y = rnd(1.4); if (inside(x, y)) return [x, y, rnd(depth)]; } };
    };
    const inV = fill([[-.72, .82], [-.34, .82], [.02, -.34], [.46, 1.04], [.78, 1.04], [.16, -.98], [-.18, -.98]], .2);
    const inTick = fill([[-1.02, .02], [-.72, .32], [-.3, -.12], [.72, .92], [1.02, .62], [-.3, -.72]], .2);
    const layers = [3, 5, 5, 2].map((n, i) => Array.from({ length: n }, (_, k) => [(i - 1.5) * .92, (k - (n - 1) / 2) * .58, (k % 2 - .5) * .7]));
    const all = layers.flat(), links = layers.slice(1).flatMap((l, i) => l.flatMap(b => layers[i].map(a => [a, b])));
    const bits = Array.from({ length: N }, (_, i) => {
      const knot = i % 2 === 0, d = new T.Vector3().randomDirection();
      const c = all[i / 2 % all.length | 0];
      return {
        v: inV(), k: inTick(), d, s: Math.random(), size: .018 + Math.random() ** 2 * .026,
        net: knot ? [c[0] + d.x * .13, c[1] + d.y * .13, c[2] + d.z * .13] : null,
        link: links[i % links.length], u: Math.random(),
        m: new T.Matrix4().makeRotationFromEuler(new T.Euler(rnd(3), rnd(3), rnd(3))).elements
      };
    });
    const tones = [0xffffff, 0xffffff, 0x9fe8c8, 0xffffff, 0xffffff, 0xffb9d2, 0xffffff, 0xffd79a, 0xffffff].map(c => new T.Color(c));
    bits.forEach((b, i) => swarm.setColorAt(i, tones[i % 9]));

    // A tunnel of thin diamonds behind the frame
    const loopGeo = new T.BufferGeometry().setFromPoints(ring(1.95).map(p => new T.Vector3(...p, 0)));
    const tunnel = Array.from({ length: 9 }, (_, i) => {
      const l = new T.LineLoop(loopGeo, new T.LineBasicMaterial({ color: 0xffffff, transparent: true }));
      scene.add(l);
      return l;
    });

    const clamp = x => Math.min(1, Math.max(0, x));
    const ease = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
    const mix = (a, b, k) => a + (b - a) * k;
    let w = 1, h = 1, wide = true, base = 9, p = 0, last = 0, px = 0, py = 0, mx = 99, my = 99, yaw = 0, lift = 0;
    let frames = 0, spent = 0, sharp = dpr();

    const draw = t => {
      const dt = Math.max(0, t - last); last = t;
      // Slow device: once start-up has settled, render softer and with fewer diamonds
      if (t < 3) frames = spent = 0;
      spent += dt;
      if (++frames === 40) {
        if (spent / 40 > .03 && sharp > .75) {
          sharp = Math.max(.75, sharp * .7);
          renderer.setPixelRatio(sharp);
          renderer.setSize(w, h, false);
          swarm.count = Math.max(700, swarm.count * .7 | 0);
        }
        frames = spent = 0;
      }
      const goal = clamp(-heroEl.getBoundingClientRect().top / (heroEl.offsetHeight - h));
      p += (goal - p) * (1 - Math.exp(-dt * 8));
      const net = ease(.12, .3, p), tick = ease(.4, .56, p), fly = ease(.68, .98, p), centre = ease(.64, .78, p);
      if (!held()) yaw *= .96;

      // Camera: slides to the middle, then through the frame
      const dist = base * Math.pow(.35 / base, fly);
      const ox = wide ? w * .245 * (1 - centre) : 0, oy = lift * (1 - centre);
      camera.setViewOffset(w, h, -ox, -oy, w, h);
      camera.position.set(0, 0, dist);
      const calmDown = 1 - centre;
      frame.rotation.set((Math.sin(t * .5) * .08 + py * .12) * calmDown, ease(.08, .74, p) * Math.PI * 2 + (-.42 + Math.sin(t * .4) * .22 + px * .3 + yaw) * calmDown, 0);
      frame.visible = dist > .55;
      tunnel.forEach((l, i) => {
        const d = (i + 1 - t * .35 % 1 + 9) % 9;   // drifts slowly towards the viewer
        l.position.z = -.4 - d * 1.1;
        l.rotation.set(frame.rotation.x * .6, frame.rotation.y > 1 ? 0 : (-.42 + Math.sin(t * .4) * .22 + px * .3 + yaw) * calmDown * .7, d * .06);
        l.scale.setScalar(1 + d * .16);
        l.material.opacity = (1 - d / 9) * Math.min(1, d) * .38 * (1 - ease(.66, .74, p)) * ease(.3, 1.6, t);
        l.visible = l.material.opacity > .01;
      });
      swarm.rotation.set(py * .1 * calmDown, (-.3 + Math.sin(t * .4) * .22 + px * .35 + yaw) * calmDown + net * (1 - tick) * .25, 0);

      // Swarm
      const out = swarm.instanceMatrix.array, unit = 2 * tan * base / h;
      const hx = (mx - w / 2 - ox) * unit, hy = -(my - h / 2 - oy) * unit;
      if (mx < w) torch.position.set(hx, hy, 2.4);
      const burst = ease(.66, .86, p);
      bits.forEach((b, i) => {
        const born = ease(b.s * .7, b.s * .7 + 1.3, t);
        const stag = k => ease(b.s * .45, b.s * .45 + .55, k);
        const a = stag(net), c = stag(tick);
        let [nx, ny, nz] = b.net || [0, 0, 0];
        if (!b.net) {
          const [q, r] = b.link, u = (b.u + t * .09) % 1;
          nx = mix(q[0], r[0], u); ny = mix(q[1], r[1], u); nz = mix(q[2], r[2], u);
        }
        let x = mix(mix(b.v[0], nx, a), b.k[0], c), y = mix(mix(b.v[1], ny, a), b.k[1], c), z = mix(mix(b.v[2], nz, a), b.k[2], c);
        // Loose in flight, and scattered at the start and end
        const loose = Math.sin(a * Math.PI) * .7 + Math.sin(c * Math.PI) * .7 + (1 - born) * 5 + burst * (1 + b.s * 4);
        const hum = Math.sin(t * 1.3 + b.s * 40) * .012;
        x += b.d.x * (loose + hum); y += b.d.y * (loose + hum); z += b.d.z * (loose + hum);
        // The pointer pushes the swarm aside
        const dx = x - hx, dy = y - hy, q = dx * dx + dy * dy;
        if (q < .3) { const f = (1 - q / .3) * .28 / Math.sqrt(q + .01); x += dx * f; y += dy * f; z += f * .25; }
        const s = b.size * (b.net ? 1 : mix(1, .62, a * (1 - c))) * born * (1 - burst), e = b.m, o = i * 16;
        for (let k = 0; k < 11; k++) out[o + k] = e[k] * s;
        out[o + 12] = x; out[o + 13] = y; out[o + 14] = z; out[o + 15] = 1;
      });
      swarm.instanceMatrix.needsUpdate = true;
      renderer.render(scene, camera);

      // Text beats, and the page beyond the frame seen through its opening
      const show = [1 - ease(.05, .13, p), ease(.2, .27, p) * (1 - ease(.4, .46, p)), ease(.5, .56, p) * (1 - ease(.65, .7, p))];
      beats.forEach((el, i) => { el.style.opacity = show[i]; el.style.visibility = show[i] < .01 && i ? 'hidden' : ''; });
      const r = 1.7 * h / 2 / (tan * dist) * ease(.7, .8, p), X = w / 2 + ox, Y = h / 2 + oy;
      door.style.clipPath = `polygon(${X}px ${Y - r}px,${X + r}px ${Y}px,${X}px ${Y + r}px,${X - r}px ${Y}px)`;
      said.style.transform = `scale(${mix(.72, 1, fly)})`;
      const open = r > h / 2 + w / 2;
      if (open !== doorOpen) { doorOpen = open; tone(); }
    };
    const held = drag(stage, x => { yaw += x; });
    if (!touch) {
      stage.parentElement.addEventListener('pointermove', e => {
        const r = stage.getBoundingClientRect();
        mx = e.clientX - r.left; my = e.clientY - r.top;
        px = mx / w * 2 - 1; py = my / h * 2 - 1;
      });
      stage.parentElement.addEventListener('pointerleave', () => { mx = my = 99999; });
    }
    // Keyboard users who tab back to the hero buttons are taken to them
    $('#intro').addEventListener('focusin', () => { if (p > .06) scrollTo({ top: 0 }); });
    new ResizeObserver(() => {
      w = stage.clientWidth; h = stage.clientHeight; wide = innerWidth > 820;
      camera.aspect = w / h;
      // On phones the frame takes the space between the header and the name
      const top = $('#intro').offsetTop, room = top - 72;
      lift = wide ? -h * .085 : 64 + room / 2 - h / 2;
      const share = Math.min(wide ? .66 : room / h, (wide ? .46 : .82) * w / h);
      base = 3.9 / (2 * tan * share);
      renderer.setPixelRatio(sharp);
      renderer.setSize(w, h, false);
    }).observe(stage);
    stage.prepend(renderer.domElement);
    stage.classList.add('live');
    loop(stage, draw);
  };
  // Reduced motion and browsers without WebGL get the plain hero with the drawn logo.
  const gl = !calm && document.createElement('canvas').getContext('webgl2');
  if (gl) {
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    root.classList.add('pin');
    hero().catch(err => { root.classList.remove('pin'); tone(); console.warn('3D hero unavailable:', err.message); });
  }

  // Skills globe
  const globe = $('#globe'), g = globe.getContext('2d');
  const words = ['Python', 'LangGraph', 'LangChain', 'RAG', 'MCP', 'FastAPI', 'PyTorch', 'Docker', 'PostgreSQL', 'Databricks', 'Azure', 'AWS', 'GCP', 'Kubernetes', 'Redis', 'MongoDB', 'TensorFlow', 'Hugging Face', 'C++', 'SQL', 'Django', 'Fine-tuning', 'LLM evaluation', 'Multi-agent', 'scikit-learn', 'CI/CD'];
  const pts = words.map((word, i) => {
    const y = 1 - (i + .5) / words.length * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996;
    return { word, x: Math.cos(a) * r, y, z: Math.sin(a) * r};
  });
  // Pointing at a skill group lights up its words on the globe
  let lit = '';
  document.querySelectorAll('.skills dl div').forEach(d => {
    d.addEventListener('pointerenter', () => { lit = d.textContent.toLowerCase(); repaint(); });
    d.addEventListener('pointerleave', () => { lit = ''; repaint(); });
  });
  let size = 0, ay = 0, ax = -.25;
  const paint = t => {
    const R = size * .43, a = ay + t * .18, cy = Math.cos(a), sy = Math.sin(a), cx = Math.cos(ax), sx = Math.sin(ax);
    g.setTransform(dpr(), 0, 0, dpr(), 0, 0);
    g.clearRect(0, 0, size, size);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    pts.map(p => {
      const x = p.x * cy + p.z * sy, z0 = p.z * cy - p.x * sy;
      return { p, x, y: p.y * cx - z0 * sx, z: z0 * cx + p.y * sx };
    }).sort((m, n) => m.z - n.z).forEach(({ p, x, y, z }) => {
      const k = 1 / (1.55 - z * .45);
      const hit = lit && lit.includes(p.word.toLowerCase());
      g.globalAlpha = hit ? 1 : (.1 + ((z + 1) / 2) ** 1.6 * .9) * (lit ? .3 : 1);
      g.fillStyle = hit ? '#ffd79a' : '#ffffff';
      g.font = `750 ${Math.max(11, size * .05 * k)}px Archivo, Arial, sans-serif`;
      g.fillText(p.word, size / 2 + x * R * k * 1.25, size / 2 + y * R * k * 1.25);
    });
    g.globalAlpha = 1;
  };
  const repaint = loop(globe, paint);
  drag(globe, (x, y) => { ay += x; ax = Math.max(-1, Math.min(1, ax - y)); repaint(); });
  new ResizeObserver(() => {
    size = globe.clientWidth;
    globe.width = globe.height = Math.round(size * dpr());
    paint(0);
  }).observe(globe);
  document.fonts?.ready.then(repaint);

  // Contact: the swarm comes back as an @ sign, drawn from the site's own typeface
  const at = $('#at'), c2 = at.getContext('2d');
  let dots = [], side = 0, spin = 0, ex = -1e4, ey = -1e4;
  const sample = () => {
    const S = 240, o = Object.assign(document.createElement('canvas'), { width: S, height: S }), q = o.getContext('2d', { willReadFrequently: true });
    q.font = '800 230px Archivo, Arial, sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle';
    q.fillText('@', S / 2, S / 2, S);
    const px = q.getImageData(0, 0, S, S).data, step = touch ? 7 : 6, out = [];
    let x0 = S, x1 = 0, y0 = S, y1 = 0;
    for (let y = 0; y < S; y += step) for (let x = 0; x < S; x += step) if (px[(y * S + x) * 4 + 3] > 120) {
      out.push([x, y]); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    const f = 2 / Math.max(x1 - x0, y1 - y0, 1), a = () => Math.random() - .5;
    dots = out.flatMap(([x, y], i) => [-1, 1].map(z => ({
      x: (x - (x0 + x1) / 2) * f + a() * .03, y: (y - (y0 + y1) / 2) * f + a() * .03, z: z * .13 + a() * .06,
      dx: a() * 5, dy: a() * 5, dz: a() * 5, s: Math.random(), tone: i % 6 === 0 ? 1 : i % 9 === 0 ? 2 : 0
    })));
  };
  const tint = ['#0a0a0a', '#4a4a4a', '#ffffff'];
  const drawAt = t => {
    if (calm) t = 9;
    const a = Math.sin(t * .5) * .55 + spin, ca = Math.cos(a), sa = Math.sin(a), R = side * .4;
    c2.setTransform(dpr(), 0, 0, dpr(), 0, 0);
    c2.clearRect(0, 0, side, side);
    dots.map(d => {
      const k = Math.min(1, Math.max(0, (t - d.s * .8) / 1.3)), away = (1 - k) ** 3;
      const x = d.x + d.dx * away, y = d.y + d.dy * away + Math.sin(t * 1.4 + d.s * 30) * .008, z = d.z + d.dz * away;
      const Z = z * ca - x * sa, v = 1 / (1 - Z * .28);
      return { d, k, Z, v, X: side / 2 + (x * ca + z * sa) * R * v, Y: side / 2 + y * R * v };
    }).sort((m, n) => m.Z - n.Z).forEach(({ d, k, Z, v, X, Y }) => {
      const mx = X - ex, my = Y - ey, q = Math.hypot(mx, my), reach = side * .13;
      if (q < reach) { const f = (reach - q) / (q + 1) * .7; X += mx * f; Y += my * f; }
      const r = side * (.008 + d.s * .006) * v * k;
      c2.globalAlpha = Math.min(1, Math.max(.35, .75 + Z * .5));
      c2.fillStyle = tint[d.tone];
      c2.beginPath(); c2.moveTo(X, Y - r); c2.lineTo(X + r, Y); c2.lineTo(X, Y + r); c2.lineTo(X - r, Y); c2.fill();
    });
  };
  const reAt = loop(at, drawAt);
  drag(at, x => { spin += x; reAt(); });
  if (!touch && !calm) {
    at.addEventListener('pointermove', e => { ex = e.offsetX; ey = e.offsetY; });
    at.addEventListener('pointerleave', () => { ex = ey = -1e4; });
  }
  new ResizeObserver(() => { side = at.clientWidth; at.width = at.height = Math.round(side * dpr()); reAt(); }).observe(at);
  (document.fonts?.load('800 230px Archivo') ?? Promise.resolve()).catch(() => {}).then(() => { sample(); reAt(); });
}
