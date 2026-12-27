/* Navigation, project filters, and three depth effects:
   the hero logo (Three.js), the featured project art and the skills globe. */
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
      const a = menu.querySelector(`a[href="#${target.id}"]`);
      if (isIntersecting) a?.setAttribute('aria-current', 'true'); else a?.removeAttribute('aria-current');
    }
  }, { rootMargin: '-45% 0px -54% 0px' });
  document.querySelectorAll('main section[id]').forEach(s => spy.observe(s));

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

  // Runs draw(seconds) only while el is on screen and the tab is visible.
  // With reduced motion it draws on request instead of continuously.
  const loop = (el, draw) => {
    let id = 0, seen = false, last = 0, t = 0;
    const tick = now => {
      t += Math.min((now - last) / 1000, .05); last = now;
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

  // Hero: the logo in 3D with a team of agents passing messages around it
  const hero = async () => {
    const stage = $('#stage');
    const T = await import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js');
    const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(35, 1, .1, 60);
    scene.add(new T.HemisphereLight(0xffffff, 0xb9aeb4, 2.2));
    const sun = new T.DirectionalLight(0xffffff, 3.2);
    sun.position.set(-4, 6, 7);
    scene.add(sun);
    const red = new T.MeshStandardMaterial({ color: 0xd81e2a, roughness: .38 });
    const ink = new T.MeshStandardMaterial({ color: 0x17171b, roughness: .3, metalness: .15 });

    const poly = pts => new T.Shape(pts.map(p => new T.Vector2(...p)));
    const solid = (shape, depth, mat) => {
      const g = new T.ExtrudeGeometry(shape, { depth, bevelSize: .04, bevelThickness: .05, bevelSegments: 3 });
      g.translate(0, 0, -depth / 2);
      return new T.Mesh(g, mat);
    };
    const ring = r => [[0, r], [r, 0], [0, -r], [-r, 0]];
    const frame = poly(ring(1.95));
    frame.holes.push(new T.Path(ring(1.68).reverse().map(p => new T.Vector2(...p))));
    const logo = new T.Group();
    logo.add(solid(frame, .5, red));
    logo.add(solid(poly([[-.62, .75], [-.28, .75], [.02, -.3], [.42, .95], [.7, .95], [.14, -.85], [-.16, -.85]]), .34, ink));
    scene.add(logo);

    const names = ['Plan', 'Retrieve', 'Use tools', 'Evaluate', 'Approve'], n = names.length;
    const team = new T.Group();
    scene.add(team);
    const gem = new T.OctahedronGeometry(.24);
    const nodes = names.map((name, i) => {
      const mesh = new T.Mesh(gem, i === n - 1 ? red : ink), label = document.createElement('span');
      label.textContent = name;
      stage.append(label);
      team.add(mesh);
      return { mesh, label };
    });
    // Edges: each agent to the next one, and to the centre
    const pairs = nodes.flatMap((_, i) => [[i, (i + 1) % n], [i, -1]]);
    const line = new T.BufferGeometry();
    line.setAttribute('position', new T.BufferAttribute(new Float32Array(pairs.length * 6), 3));
    const lines = new T.LineSegments(line, new T.LineBasicMaterial({ color: 0x111114, transparent: true, opacity: .35 }));
    lines.frustumCulled = false;
    team.add(lines);
    const dot = new T.SphereGeometry(.065, 12, 8);
    const pulses = pairs.map(() => { const m = new T.Mesh(dot, red); team.add(m); return m; });

    let w = 1, h = 1, yaw = 0, pitch = 0, px = 0, py = 0;
    const zero = new T.Vector3(), v = new T.Vector3();
    const draw = t => {
      if (!held()) { yaw *= .97; pitch *= .97; }
      logo.rotation.set(Math.sin(t * .5) * .1 + pitch + py * .15, -.45 + Math.sin(t * .6) * .4 + yaw + px * .3, 0);
      team.rotation.set(.32 + pitch * .5 + py * .08, yaw * .6 + px * .12, -.14);
      nodes.forEach(({ mesh }, i) => {
        const a = i / n * Math.PI * 2 + t * .16 + .5;
        mesh.position.set(Math.cos(a) * 2.75, Math.sin(a * 2 + t * .3) * .75, Math.sin(a) * 2.75);
        mesh.rotation.y = t + i;
      });
      const at = i => i < 0 ? zero : nodes[i].mesh.position, pos = line.attributes.position;
      pairs.forEach(([a, b], i) => {
        pos.setXYZ(i * 2, ...at(a)); pos.setXYZ(i * 2 + 1, ...at(b));
        pulses[i].position.lerpVectors(at(a), at(b), (t * .4 + i * .37) % 1);
      });
      pos.needsUpdate = true;
      renderer.render(scene, camera);
      for (const { mesh, label } of nodes) {
        mesh.getWorldPosition(v);
        const front = v.z > -.6;
        v.project(camera);
        const x = (v.x + 1) / 2 * w, y = (1 - v.y) / 2 * h;
        label.style.transform = `translate(${x}px,${y + 18}px) translateX(-50%)`;
        label.style.opacity = front ? 1 : 0;
      }
    };
    const held = drag(stage, (x, y) => {
      yaw += x; pitch = Math.max(-.7, Math.min(.7, pitch + y)); redraw();
    });
    if (!touch && !calm) $('.hero').addEventListener('pointermove', e => {
      px = e.clientX / innerWidth * 2 - 1; py = e.clientY / innerHeight * 2 - 1;
    });
    const redraw = loop(stage, draw);
    new ResizeObserver(() => {
      w = stage.clientWidth; h = stage.clientHeight;
      camera.aspect = w / h;
      camera.position.z = Math.max(9.6, 10.4 / camera.aspect + 1.8);
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(dpr());
      renderer.setSize(w, h, false);
      draw(0);
    }).observe(stage);
    stage.prepend(renderer.domElement);
    stage.classList.add('live');
  };
  // If WebGL or the library is unavailable, the drawn logo stays in place.
  hero().catch(err => console.warn('3D hero unavailable:', err.message));

  // Skills globe
  const globe = $('#globe'), g = globe.getContext('2d');
  const words = ['Python', 'LangGraph', 'LangChain', 'RAG', 'MCP', 'FastAPI', 'PyTorch', 'Docker', 'PostgreSQL', 'Databricks', 'Azure', 'AWS', 'GCP', 'Kubernetes', 'Redis', 'MongoDB', 'TensorFlow', 'Hugging Face', 'C++', 'SQL', 'Django', 'Fine-tuning', 'LLM evaluation', 'Multi-agent', 'scikit-learn', 'CI/CD'];
  const pts = words.map((word, i) => {
    const y = 1 - (i + .5) / words.length * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996;
    return { word, x: Math.cos(a) * r, y, z: Math.sin(a) * r, red: i % 5 === 1 };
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
      g.globalAlpha = .16 + (z + 1) / 2 * .84;
      g.fillStyle = p.red ? '#d81e2a' : '#111114';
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
}
