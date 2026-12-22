/* The walk-in store: ahead is formal, left is casual, right is shoes.
   openRoom(canvas, options) returns { go, walls } or throws when WebGL is missing. Units are metres. */
function openRoom(canvas, { label, sign, looks, picture, onPick, onLook, onTurn, onHover, still }) {
  const T = THREE, HX = 4.5, BACK = -5, DOOR = 5, TOP = 3.7, MID = -.5;
  const renderer = new T.WebGLRenderer({ canvas, antialias: true });
  renderer.setClearColor('#dcdad6');
  const scene = new T.Scene(), world = new T.Group(), camera = new T.PerspectiveCamera(50, 1, .05, 60);
  scene.add(world);
  const loader = new T.TextureLoader(), aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const smooth = t => { t.colorSpace = T.SRGBColorSpace; t.anisotropy = aniso; return t; };
  const basic = o => new T.MeshBasicMaterial(o);
  const paint = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return smooth(new T.CanvasTexture(c)); };
  const add = (geo, mat, x, y, z, ry = 0, to = world) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; to.add(m); return m; };
  const box = (w, h, d, color, x, y, z, to) => add(new T.BoxGeometry(w, h, d), basic({ color }), x, y, z, 0, to);

  /* ---- Shell: painted light instead of real lamps, so phones stay fast ---- */
  const wallTex = paint(512, 256, (g, w, h) => {
    let l = g.createLinearGradient(0, 0, 0, h);
    l.addColorStop(0, '#ffffff'); l.addColorStop(.25, '#f4f2ee'); l.addColorStop(.85, '#e4e1db'); l.addColorStop(1, '#cbc7c0');
    g.fillStyle = l; g.fillRect(0, 0, w, h);
    for (const [a, b] of [[0, 60], [w, w - 60]]) {
      l = g.createLinearGradient(a, 0, b, 0); l.addColorStop(0, 'rgba(70,62,54,.2)'); l.addColorStop(1, 'rgba(70,62,54,0)');
      g.fillStyle = l; g.fillRect(0, 0, w, h);
    }
  });
  const wall = basic({ map: wallTex });
  add(new T.PlaneGeometry(2 * HX, TOP), wall, 0, TOP / 2, BACK);
  add(new T.PlaneGeometry(DOOR - BACK, TOP), wall, -HX, TOP / 2, 0, Math.PI / 2);
  add(new T.PlaneGeometry(DOOR - BACK, TOP), wall, HX, TOP / 2, 0, -Math.PI / 2);
  const ceil = add(new T.PlaneGeometry(2 * HX, DOOR - BACK), basic({ map: paint(256, 256, (g, w, h) => {
    const r = g.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, 190); r.addColorStop(0, '#f6f5f2'); r.addColorStop(1, '#d6d3cd');
    g.fillStyle = r; g.fillRect(0, 0, w, h);
  }) }), 0, TOP, 0);
  ceil.rotation.x = Math.PI / 2;
  for (const x of [-2.2, 0, 2.2]) box(.09, .02, 7.4, '#ffffff', x, TOP - .012, 0);
  for (const x of [-1.1, 1.1]) box(.035, .04, 7.4, '#26251f', x, TOP - .03, 0);
  for (const [w, d, x, z] of [[2 * HX, .03, 0, BACK + .015], [.03, DOOR - BACK, -HX + .015, 0], [.03, DOOR - BACK, HX - .015, 0]]) box(w, .1, d, '#bdb8b0', x, .05, z);

  /* ---- Storefront ---- */
  const front = new T.Group(); world.add(front);
  const stone = '#26241f', gapW = 3.4, gapH = 2.75;
  for (const s of [-1, 1]) box(8, 6, .2, stone, s * (gapW / 2 + 4), 3, DOOR + .1, front);
  box(gapW, 6 - gapH, .2, stone, 0, gapH + (6 - gapH) / 2, DOOR + .1, front);
  const glass = [-1, 1].map(s => {
    const g = new T.Group(); front.add(g); g.position.set(s * gapW / 4, gapH / 2, DOOR + .06); g.userData.s = s;
    add(new T.PlaneGeometry(gapW / 2, gapH), basic({ color: '#ffffff', transparent: true, opacity: .14, depthWrite: false }), 0, 0, 0, 0, g);
    for (const x of [-1, 1]) box(.045, gapH, .05, '#0f0e0c', x * (gapW / 4 - .02), 0, 0, g);
    for (const y of [-1, 1]) box(gapW / 2, .05, .05, '#0f0e0c', 0, y * (gapH / 2 - .025), 0, g);
    box(.03, .7, .06, '#d9d5cc', -s * (gapW / 4 - .13), -.1, .05, g);
    return g;
  });
  const words = (text, font, color, w, h, x, y, z, ry, to = world) => {
    const tex = paint(1024, Math.round(1024 * h / w), (g, W, H) => { g.fillStyle = color; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; if ('letterSpacing' in g && /Jost/.test(font)) g.letterSpacing = '10px'; g.fillText(text, W / 2, H / 2, W * .96); });
    return add(new T.PlaneGeometry(w, h), basic({ map: tex, transparent: true, depthWrite: false }), x, y, z, ry, to);
  };
  words(sign, '600 170px Jost, Arial', '#f5f2ec', 3, .75, 0, 3.35, DOOR + .215, 0, front);

  /* ---- Walls: each has its own axis system, u along the wall and out of it ---- */
  const WALLS = {
    formal: { o: [0, BACK], u: [1, 0], n: [0, 1], ry: 0, yaw: 0 },
    casual: { o: [-HX, MID], u: [0, -1], n: [1, 0], ry: Math.PI / 2, yaw: Math.PI / 2 },
    shoes: { o: [HX, MID], u: [0, 1], n: [-1, 0], ry: -Math.PI / 2, yaw: -Math.PI / 2 },
  };
  const at = (w, u, out) => [w.o[0] + w.u[0] * u + w.n[0] * out, w.o[1] + w.u[1] * u + w.n[1] * out];
  const put = (w, geo, mat, u, y, out) => { const [x, z] = at(w, u, out); return add(geo, mat, x, y, z, w.ry); };
  const bayTex = paint(256, 256, (g, w, h) => {
    g.fillStyle = '#d8d0c4'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 8) { g.fillStyle = 'rgba(96,78,58,.13)'; g.fillRect(x, 0, 1.6, h); }
    let l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, 'rgba(255,250,238,.95)'); l.addColorStop(.35, 'rgba(255,250,238,.25)'); l.addColorStop(1, 'rgba(70,55,40,.22)');
    g.fillStyle = l; g.fillRect(0, 0, w, h);
  });
  const soft = basic({ transparent: true, depthWrite: false, map: paint(128, 128, (g, w) => { const r = g.createRadialGradient(64, 64, 4, 64, 64, 64); r.addColorStop(0, 'rgba(38,30,22,.5)'); r.addColorStop(1, 'rgba(38,30,22,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); }) });
  const dark = '#1b1a18';
  const bay = (w, u, width, y0, y1) => {
    put(w, new T.BoxGeometry(width + .08, y1 - y0 + .08, .05), basic({ color: '#a89c8b' }), u, (y0 + y1) / 2, .02);
    put(w, new T.PlaneGeometry(width, y1 - y0), basic({ map: bayTex }), u, (y0 + y1) / 2, .05);
    put(w, new T.BoxGeometry(width, .03, .04), basic({ color: '#fffaf0' }), u, y1 - .03, .07);
  };

  /* ---- Things that can be picked ---- */
  const items = [], owner = new Map(), hangTex = smooth(loader.load(picture.file('hanger'), () => wake())), look = new T.Vector3();
  const solid = tex => basic({ map: tex, alphaTest: .35, alphaToCoverage: true, side: T.DoubleSide });
  const cloth = (tex, h) => { // hanging cloth: the hem trails behind the hanger and ripples run down it
    const m = solid(tex), u = m.userData.u = { uH: { value: h }, uSway: { value: 0 }, uRip: { value: 0 }, uT: { value: 0 } };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u);
      s.vertexShader = 'uniform float uH,uSway,uRip,uT; varying float vS;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        float k = .5 - position.y / uH, w = k * 9. - uT * 9. + position.x * 7.;
        transformed.x += uSway * k * k + uRip * .022 * k * sin(w * .7);
        transformed.z += uRip * .07 * k * sin(w);
        vS = 1. + uRip * .3 * k * cos(w);`);
      s.fragmentShader = 'varying float vS;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb *= vS;');
    };
    return m;
  };
  const reach = () => camera.aspect < 1 ? 3.3 : 1.7;
  let waiting = 0, ready;
  const loaded = new Promise(r => ready = r);
  function texture(files, w, h) { // several cut-outs drawn into one picture, keeping a small alpha map for picking
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const tex = smooth(new T.CanvasTexture(c)); waiting++;
    Promise.all(files.map(f => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = picture.file(f.name); }))).then(ims => {
      const g = c.getContext('2d');
      ims.forEach((im, k) => { if (!im) return; const f = files[k], ih = f.h || f.w * im.height / im.width, iw = f.w || f.h * im.width / im.height; g.drawImage(im, f.x === undefined ? (w - iw) / 2 : f.x, f.bottom ? h - ih : f.y || 0, iw, ih); });
      tex.needsUpdate = true;
      const s = document.createElement('canvas'); s.width = 48; s.height = 64;
      const q = s.getContext('2d', { willReadFrequently: true }); q.drawImage(c, 0, 0, 48, 64);
      try { tex.userData.a = q.getImageData(0, 0, 48, 64).data; } catch {}
      wake(); if (!--waiting) ready();
    });
    return tex;
  }
  function item(w, data, u, y, out, mw, mh, tex, turn) {
    const g = new T.Group(), [x, z] = at(w, u, out);
    g.position.set(x, y, z); world.add(g);
    const m = add(new T.PlaneGeometry(mw, mh, 8, 16), mh < .6 ? solid(tex) : cloth(tex, mh), 0, 0, 0, 0, g);
    const it = { ...data, w, u, y, out, g, m, h: mh, turn, row: null, du: 0, on: 0, tex, mw, a: 0, av: 0, s: 0, sv: 0, r: 0, ph: 0, pull: 0, held: false };
    owner.set(m, it); items.push(it);
    return it;
  }
  function rail(w, u, y, gap, ids) {
    const span = gap * (ids.length - 1), bar = put(w, new T.CylinderGeometry(.017, .017, span + .56, 12), basic({ color: dark }), u, y, .43);
    bar.rotation.z = Math.PI / 2; bar.rotation.order = 'YXZ';
    for (const s of [-1, 1]) put(w, new T.BoxGeometry(.025, .025, .42), basic({ color: dark }), u + s * (span / 2 + .24), y, .22);
    const row = ids.map((id, i) => {
      const k = id.split('-')[0], uu = u + (i - (ids.length - 1) / 2) * gap;
      const kind = k === 'suit' ? 'suit' : k === 'jeans' || k === 'trousers' ? 'pants' : 'top';
      const [mw, mh, drop, tex] = kind === 'suit' ? [.84, 1.63, .1, texture([{ name: 'suitpants-' + id.split('-')[1], h: 840, y: 390 }, { name: id, w: 640, y: 0 }], 640, 1240)]
        : kind === 'pants' ? [.44, 1.06, .09, texture([{ name: id, h: 840, y: 8 }], 352, 848)] : [.84, .92, .1, texture([{ name: id, w: 640, y: 0 }], 640, 700)];
      const it = item(w, { id }, uu, y, .43, mw, mh, tex, u > 1 ? -.72 : .72); // both sides open towards the shopper
      it.m.position.y = -drop - mh / 2;
      if (kind === 'pants') { box(.3, .02, .012, dark, 0, -drop, -.006, it.g); box(.006, drop, .006, '#8b8880', 0, -drop / 2, 0, it.g); }
      else add(new T.PlaneGeometry(.2, .167), solid(hangTex), .004, -.052, -.008, 0, it.g);
      const sh = put(w, new T.PlaneGeometry(mw * 1.05, mh * 1.05), soft, uu + .05, y - drop - mh / 2 - .06, .06); sh.renderOrder = -1;
      return it;
    });
    row.forEach(it => it.row = row);
  }
  const F = WALLS.formal, C = WALLS.casual, S = WALLS.shoes, { ids } = picture;
  words(label.formal, '700 210px "IBM Plex Sans Arabic", Tahoma', '#1b1a18', 1.7, .5, ...(p => [p[0], 3.14, p[1]])(at(F, 0, .03)), 0);
  const half = (k, n) => { const l = ids(k), m = Math.ceil(l.length / 2); return n ? l.slice(m) : l.slice(0, m); };
  bay(F, 0, 3.5, .15, 2.72); rail(F, 0, 2.5, .37, ids('suit'));
  bay(F, -3.08, 2.5, .15, 2.72); bay(F, 3.08, 2.5, .15, 2.72);
  bay(C, -2.76, 2.95, .15, 2.72); bay(C, 0, 2.45, .15, 2.72); bay(C, 2.45, 2.3, .15, 2.72);
  const tees = [...ids('tee'), ...ids('skull'), ...ids('heart')];
  [2.5, 1.36].forEach((y, n) => {
    rail(F, -3.08, y, .3, half('shirt', n)); rail(F, 3.08, y, .42, half('trousers', n));
    rail(C, 0, y, .25, tees.slice(n * 7, n * 7 + 7)); rail(C, 2.45, y, .26, half('polo', n));
  });
  rail(C, -2.76, 2.5, .24, ids('hoodie')); rail(C, -2.76, 1.36, .29, ids('jeans'));
  words(label.casual, '700 210px "IBM Plex Sans Arabic", Tahoma', '#1b1a18', 1.7, .5, ...(p => [p[0], 3.14, p[1]])(at(C, 0, .03)), C.ry);
  words(label.shoes, '700 210px "IBM Plex Sans Arabic", Tahoma', '#1b1a18', 1.7, .5, ...(p => [p[0], 3.14, p[1]])(at(S, 0, .03)), S.ry);
  const shelf = (w, u, y, width, list, gap) => {
    put(w, new T.BoxGeometry(width, .035, .42), basic({ color: '#f5efe4' }), u, y, .25);
    put(w, new T.BoxGeometry(width, .02, .02), basic({ color: '#fffaf0' }), u, y - .03, .44);
    list.forEach((id, i) => {
      const uu = u + (i - (list.length - 1) / 2) * gap, it = item(w, { id }, uu, y + .02, .3, .74, .5, texture([{ name: id, w: 420, bottom: true }], 420, 285), 0);
      it.m.position.y = .245;
      const sh = put(w, new T.PlaneGeometry(.78, .22), soft, uu, y + .021, .3); sh.rotation.order = 'YXZ'; sh.rotation.x = -Math.PI / 2;
    });
  };
  bay(S, 0, 4.2, .15, 2.72);
  [ids('oxford'), ids('loafer'), half('sneaker', 0), half('sneaker', 1)].forEach((list, i) => shelf(S, 0, 2.06 - i * .6, 4.1, list, .81));
  // a row of shoes under the suits as well
  shelf(F, 0, .22, 3.4, [...ids('oxford').slice(0, 3), 'loafer-black'], .82);
  // dressed outfits stand on plinths either side of the shoes
  [[0, -2.65], [1, 2.65], [3, 3.75]].forEach(([i, u]) => {
    const l = looks[i], suit = l.top.startsWith('suit-');
    const tex = texture([{ name: l.shoes, w: 320, x: 160, y: 1190 }, suit ? { name: 'suitpants-' + l.top.split('-')[1], h: 840, y: 390 } : { name: l.pants, h: 840, y: 390 }, { name: l.top, w: 640, y: 0 }], 640, 1400);
    const it = item(S, { look: i }, u, .16, .75, .84, 1.84, tex, 0);
    it.m.position.y = .92;
    put(S, new T.CylinderGeometry(.52, .52, .16, 48), basic({ color: '#f7f5f1' }), u, .08, .75);
    const sh = put(S, new T.PlaneGeometry(.95, .5), soft, u, .163, .75); sh.rotation.order = 'YXZ'; sh.rotation.x = -Math.PI / 2;
  });

  /* ---- Polished floor: the room mirrored under a nearly solid surface ---- */
  const twin = world.clone(true);
  twin.scale.y = -1; scene.add(twin);
  const pairs = [], collect = (a, b) => a.children.forEach((c, i) => { pairs.push([c, b.children[i]]); collect(c, b.children[i]); });
  collect(world, twin);
  const live = pairs.filter(([a]) => a.isGroup);
  const floorTex = paint(512, 512, (g, w, h) => {
    g.fillStyle = '#d9d5ce'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${i % 2 ? '255,255,255' : '90,80,70'},.012)`; const r = 6 + (i * 37) % 40; g.beginPath(); g.ellipse((i * 131) % w, (i * 197) % h, r * 2, r, i, 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(80,72,62,.28)'; g.lineWidth = 1.5; g.strokeRect(0, 0, w, h);
  });
  floorTex.wrapS = floorTex.wrapT = T.RepeatWrapping; floorTex.repeat.set(5, 5);
  const floor = add(new T.PlaneGeometry(2 * HX, DOOR - BACK), basic({ map: floorTex, transparent: true, opacity: .84 }), 0, 0, 0, 0, scene);
  floor.rotation.x = -Math.PI / 2;
  const street = add(new T.PlaneGeometry(40, 14), basic({ color: '#8f8b84' }), 0, -.002, DOOR + 7, 0, scene); street.rotation.x = -Math.PI / 2;
  const edge = basic({ transparent: true, depthWrite: false, map: paint(8, 128, (g, w, h) => { const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, 'rgba(50,42,34,.38)'); l.addColorStop(1, 'rgba(50,42,34,0)'); g.fillStyle = l; g.fillRect(0, 0, w, h); }) });
  for (const w of Object.values(WALLS)) { const [x, z] = at(w, 0, .55), m = add(new T.PlaneGeometry(w === F ? 2 * HX : 11, 1.1), edge, x, .004, z, w.ry, scene); m.rotation.order = 'YXZ'; m.rotation.x = -Math.PI / 2; }

  /* ---- Walking and turning ---- */
  let yaw = 0, want = 0, walk = still ? 1 : 0, walking = false, hot = null, drag = null, raf = 0, last = 0, seen = true, facing = 'formal', turned = false, spun = 0, px = 0, lx = 0, ly = 0, gusted = false;
  const later = [], ahead = new T.Vector3();
  const mouse = new T.Vector2(9, 9), ray = new T.Raycaster(), ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = camera.aspect < 1 ? 56 : 48;
    camera.updateProjectionMatrix();
    wake();
  }
  const spot = a => { const r = reach(); return [Math.sin(a) * r, MID + Math.cos(a) * r]; }; // step back from the wall being looked at
  function frame(t) {
    raf = 0;
    const dt = Math.min(.05, last ? (t - last) / 1000 : .016), k = still ? 1 : 1 - Math.exp(-dt * 7);
    last = t;
    let busy = false;
    const was = yaw;
    if (walking) { walk = Math.min(1, walk + dt / 3.6); busy = true; if (walk === 1) { walking = false; onTurn(facing, true); } }
    if (Math.abs(want - yaw) > .0005) { yaw += (want - yaw) * k; busy = true; } else yaw = want;
    const spin = (yaw - was) / dt, kick = Math.max(-.6, Math.min(.6, (spin - spun) * .1)); // clothes lag when the shopper turns
    spun = busy ? spin : 0;
    for (let i = later.length; i--;) if (later[i].t <= t) { later[i].it.av += later[i].v; later.splice(i, 1); }
    const e = ease(walk), [sx, sz] = spot(yaw), z0 = DOOR + (camera.aspect < 1 ? 7 : 4.6);
    // the view leans with the pointer, which gives the room its depth
    const near = !still && walk === 1 && Math.abs(mouse.x) <= 1 && !hot?.held, gx = near ? mouse.x : 0, gy = near ? mouse.y : 0;
    if (Math.abs(gx - lx) + Math.abs(gy - ly) > .004) { lx += (gx - lx) * k * .5; ly += (gy - ly) * k * .5; busy = true; }
    if (walking && !gusted && walk > .25) { // the doors let the air in
      gusted = true;
      for (const it of items) if (it.row) later.push({ it, v: 1 + Math.random() * .9, t: t + (DOOR - it.g.position.z) * 110 });
    }
    camera.position.set(sx * e, 1.6 - .05 * e + (walking ? Math.sin(walk * 26) * .012 * (1 - e) : 0), z0 + (sz - z0) * e);
    camera.position.x += Math.cos(yaw) * lx * .3; camera.position.z -= Math.sin(yaw) * lx * .3; camera.position.y += ly * .1;
    camera.rotation.set((1 - e) * .1 - ly * .012, yaw + lx * .03, 0, 'YXZ');
    const d = Math.min(1, Math.max(0, (walk - .08) / .32));
    glass.forEach(g => g.position.x = g.userData.s * (gapW / 4 + ease(d) * gapW / 2 * .98));
    front.visible = camera.position.z > DOOR - 2 || Math.abs(yaw) > 1;
    camera.updateMatrixWorld();
    pick();
    for (const it of items) {
      const tgt = it === hot ? 1 : 0, i = it.row ? it.row.indexOf(it) : 0, j = hot && hot.row && hot.row === it.row ? it.row.indexOf(hot) : -1;
      const push = j >= 0 && i !== j ? Math.sign(i - j) * .2 : 0;
      if (Math.abs(tgt - it.on) > .002 || Math.abs(push - it.du) > .001) { it.on += (tgt - it.on) * k; it.du += (push - it.du) * k; busy = true; } else { it.on = tgt; it.du = push; }
      if (!still) busy = move(it, dt, kick) || busy;
      const [x, z] = at(it.w, it.u + it.du, it.out + it.on * (it.row ? .3 : .12)), p = it.pull * it.pull * (3 - 2 * it.pull);
      ahead.set(0, it.row ? it.h * .5 - it.m.position.y - it.h * .5 : -it.h * .5, -1.9).applyMatrix4(camera.matrixWorld);
      it.g.position.set(x + (ahead.x - x) * p, it.y + (ahead.y - it.y) * p, z + (ahead.z - z) * p);
      const [cx, cz] = spot(it.w.yaw), face = Math.atan2(cx - x, cz - z) - it.w.ry;
      // neighbours stay parallel on the rail so they never cut through each other
      it.g.rotation.y = it.w.ry + (it.row ? face * it.on : face) + it.turn * (1 - Math.max(it.on, p));
      it.g.rotation.z = it.a;
      it.m.material.color.setScalar(it.row ? .93 + .07 * it.on : 1);
    }
    for (const [a, b] of live) { b.position.copy(a.position); b.rotation.copy(a.rotation); b.visible = a.visible; }
    renderer.render(scene, camera);
    onHover(hot && walk === 1 && !drag ? { it: hot, ...project(hot) } : null);
    if (busy || later.length) wake(); else last = 0;
  }
  /* ---- Cloth: every hanger is a pendulum, its hem a second one that trails it ---- */
  function move(it, dt, kick) {
    const go = it.held ? 1 : 0;
    if (it.pull !== go) { it.pull = go ? Math.min(1, it.pull + dt / .38) : Math.max(0, it.pull - dt / .5); if (!it.pull) nudge(it, 1.6, true); }
    if (it.row) it.av += kick;
    if (!it.pull && Math.abs(it.a) + Math.abs(it.av) * .1 + Math.abs(it.s) + it.r < .003) { it.a = it.av = it.s = it.sv = it.r = 0; setCloth(it); return false; }
    for (let n = 0, h = dt / 4; n < 4; n++) {
      const acc = (it.row ? -58 : -190) * it.a - (it.row ? 2 : 7) * it.av;
      it.av += acc * h; it.a += it.av * h;
      if (Math.abs(it.a) > .42) { it.a = Math.sign(it.a) * .42; it.av *= -.3; }
      it.sv += (-95 * it.s - 3.4 * it.sv - .55 * it.h * acc) * h; it.s += it.sv * h;
    }
    it.r += (Math.min(1, Math.abs(it.av) * .5 + Math.abs(it.sv) * .7 + (it.held ? .4 : 0)) - it.r) * Math.min(1, dt * 5);
    it.ph += dt;
    setCloth(it);
    return true;
  }
  function setCloth({ m, s, r, ph }) { const u = m.material.userData.u; if (u) { u.uSway.value = Math.max(-.3, Math.min(.3, s)); u.uRip.value = r; u.uT.value = ph; } }
  function nudge(it, v, spread) { // pushing one piece knocks into the ones beside it
    if (still) return;
    it.av += v;
    if (spread && it.row) { const i = it.row.indexOf(it), now = performance.now(); for (const d of [-3, -2, -1, 1, 2, 3]) if (it.row[i + d]) later.push({ it: it.row[i + d], v: (d * v > 0 ? 1 : -.7) * v * Math.pow(.62, Math.abs(d)), t: now + Math.abs(d) * 70 }); }
    wake();
  }
  function breeze() { // now and then air moves along the wall being looked at, then everything rests
    if (seen && walk === 1 && !drag && !document.hidden && !items.some(i => i.held)) {
      const now = performance.now();
      for (const it of items) if (it.row && it.w === WALLS[facing]) later.push({ it, v: .55 + Math.random() * .35, t: now + (it.u + 4) * 130 });
      wake();
    }
  }
  if (!still) setInterval(breeze, 5200);

  function wake() { if (!raf && seen) raf = requestAnimationFrame(frame); }
  function project(it) {
    it.g.updateMatrixWorld();
    look.set(0, it.m.position.y - it.h / 2, 0).applyMatrix4(it.g.matrixWorld).project(camera);
    return { x: (look.x + 1) / 2 * canvas.clientWidth, y: (1 - look.y) / 2 * canvas.clientHeight };
  }
  function hit() {
    ray.setFromCamera(mouse, camera);
    for (const h of ray.intersectObjects(items.map(i => i.m), false)) {
      const a = h.object.material.map.userData.a;
      if (!a || a[(Math.min(63, Math.floor((1 - h.uv.y) * 64)) * 48 + Math.min(47, Math.floor(h.uv.x * 48))) * 4 + 3] > 60) return owner.get(h.object);
    }
    return null;
  }
  function pick() {
    const old = hot;
    hot = walk === 1 && !drag?.on && Math.abs(mouse.x) <= 1 ? hit() : null;
    if (hot && hot !== old) nudge(hot, hot.row ? (px < 0 ? 1.7 : -1.7) : .9, true);
    canvas.style.cursor = drag?.on ? 'grabbing' : hot ? 'pointer' : 'grab'; }
  const aim = e => { const r = canvas.getBoundingClientRect(); mouse.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); };
  const clamp = a => { const m = Math.PI / 2 + (camera.aspect < 1 ? .45 : .25); return Math.max(-m, Math.min(m, a)); }; // narrow screens turn further to reach the wall's end
  function settle() { const n = Object.entries(WALLS).sort((a, b) => Math.abs(a[1].yaw - want) - Math.abs(b[1].yaw - want))[0][0]; if (n !== facing) { facing = n; onTurn(n); } }
  function go(name) { if (!WALLS[name]) return; enter(true); want = WALLS[name].yaw; mouse.set(9, 9); settle(); if (still) yaw = want; wake(); }
  function enter(now) { if (now && walk < 1) { walk = 1; walking = false; onTurn(facing, true); } else if (walk === 0) walking = true; wake(); }

  canvas.addEventListener('pointerdown', e => { if (e.button) return; drag = { id: e.pointerId, x: e.clientX, y: e.clientY, w: want, on: false }; });
  canvas.addEventListener('pointermove', e => {
    if (drag && e.pointerId === drag.id) {
      const dx = e.clientX - drag.x;
      if (!drag.on && Math.abs(dx) > 8 && walk === 1) { drag.on = true; canvas.setPointerCapture(e.pointerId); }
      if (drag.on) { want = clamp(drag.w + dx / canvas.clientWidth * (camera.aspect < 1 ? 1.5 : 2)); settle(); }
    }
    if (e.pointerType === 'mouse') { aim(e); px = e.movementX || px; if (hot && hot.row && !drag) nudge(hot, Math.max(-.5, Math.min(.5, -e.movementX * .02))); }
    wake();
  });
  canvas.addEventListener('pointerup', () => { turned = !!drag?.on; drag = null; wake(); });
  // picking waits for the click, so the same tap cannot also press what opens under the finger
  canvas.addEventListener('click', e => {
    if (turned) return;
    if (walk < 1) return enter(true);
    aim(e); camera.updateMatrixWorld();
    const it = hit();
    if (e.pointerType !== 'mouse') mouse.set(9, 9);
    if (!it) return wake();
    if (!it.id) return onLook(it.look);
    if (still) return onPick(it.id);
    if (items.some(i => i.held)) return;
    it.held = true; nudge(it, 3, true); // off the rail and towards the shopper
    setTimeout(() => onPick(it.id), 340);
    wake();
  });
  canvas.addEventListener('pointercancel', () => { drag = null; wake(); });
  canvas.addEventListener('pointerleave', () => { if (!drag) { mouse.set(9, 9); wake(); } });
  canvas.addEventListener('webglcontextlost', e => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', wake);
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; last = 0; wake(); }, { rootMargin: '-72px 0px 0px' }).observe(canvas); // the header hides the top strip
  resize();
  loaded.then(() => still ? enter(true) : setTimeout(enter, 500));
  if (still) { walk = 1; onTurn(facing, true); }
  // where a product is on screen, used by the tests
  const find = id => { const it = items.find(i => i.id === id || i.look === id); look.set(0, it.m.position.y, 0); it.g.updateMatrixWorld(); look.applyMatrix4(it.g.matrixWorld).project(camera); return [(look.x + 1) / 2 * canvas.clientWidth, (1 - look.y) / 2 * canvas.clientHeight]; };
  const back = () => { items.forEach(i => { if (i.held) { i.held = false; i.pull = 1; } }); wake(); };
  const piece = id => items.find(i => i.id === id);
  return { go, find, back, piece, hanger: hangTex };
}

/* One piece up close, as a sheet of cloth that can be touched, pulled and shaken */
function openPiece(canvas, hangTex, still) {
  const T = THREE, NX = 18, NY = 26, V = (NX + 1) * (NY + 1);
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(24, 1, .1, 40), hang = new T.Group();
  scene.add(hang);
  const geo = new T.PlaneGeometry(1, 1, NX, NY), rest = geo.attributes.position.array.slice(), P = geo.attributes.position.array;
  const shade = new Float32Array(V * 3).fill(1);
  geo.setAttribute('color', new T.BufferAttribute(shade, 3));
  const mat = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, side: T.DoubleSide }), sheet = new T.Mesh(geo, mat);
  const hanger = new T.Mesh(new T.PlaneGeometry(.2, .167), new T.MeshBasicMaterial({ map: hangTex, transparent: true }));
  sheet.frustumCulled = false; hanger.renderOrder = -1; hang.add(hanger, sheet);
  const D = new Float32Array(V * 3), S = new Float32Array(V * 3), hold = new Float32Array(V); // offset, speed, grip of the hanger
  let W = 1, H = 1, stiff = false, on = false, raf = 0, last = 0, time = 0, a = 0, av = 0, ry = 0, rv = 0, grab = null;
  function fit() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1)); renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // the canvas is wider and taller than its box, which leaves room to swing
    camera.position.z = Math.max((H + (stiff ? 0 : .2)) * 1.2 / (2 * Math.tan(.2094)), W * 1.32 / (2 * Math.tan(.2094) * camera.aspect));
    camera.updateProjectionMatrix(); kick();
  }
  function set(it, spin) {
    W = it.mw; H = it.h; stiff = !it.row; mat.map = it.tex; mat.needsUpdate = true;
    const top = it.id.split('-')[0], pants = top === 'jeans' || top === 'trousers';
    for (let i = 0; i < V; i++) {
      const x = Math.abs(rest[i * 3]), y = .5 - rest[i * 3 + 1];
      hold[i] = stiff ? 1 : pants ? Math.max(0, 1 - y / .1) : Math.max(0, 1 - Math.max(0, y * H / .2 - .25 - .2 * x)) * (x < .34 ? 1 : .35);
    }
    hang.position.y = stiff ? -H / 2 : H / 2 + .1;
    sheet.position.y = stiff ? H / 2 : -H / 2 - .1;
    hanger.visible = !stiff && !pants; hanger.position.set(.004, -.052, -.01);
    if (!spin) { D.fill(0); S.fill(0); a = 0; av = still ? 0 : 1.7; ry = still ? 0 : -.45; rv = 0; }
    else if (!still) { ry = -1.45; rv = 4; av += .5; }
    fit();
  }
  function shake(v = 2.6) { if (still) return; av += v; rv += v * .5; for (let i = 0; i < V; i++) S[i * 3 + 2] += Math.sin(rest[i * 3] * 9 + rest[i * 3 + 1] * 7) * v * .22 * (1 - hold[i]); kick(); }
  function step(h) {
    const drive = -46 * a - 2.1 * av;
    av += drive * h; a = Math.max(-.3, Math.min(.3, a + av * h));
    rv += (-30 * ry - 4.2 * rv) * h; ry += rv * h;
    if (stiff) return;
    const row = NX + 1, gust = .22 + .16 * Math.sin(time * .9);
    for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
      const n = j * row + i, free = 1 - hold[n], y = j / NY;
      if (free <= 0) { D[n * 3] = D[n * 3 + 1] = D[n * 3 + 2] = 0; continue; }
      const l = (i ? n - 1 : n) * 3, r = (i < NX ? n + 1 : n) * 3, u = (j ? n - row : n) * 3, d = (j < NY ? n + row : n) * 3;
      for (let c = 0; c < 3; c++) {
        const k = n * 3 + c;
        let f = 2100 * (D[l + c] + D[r + c] + D[u + c] + D[d + c] - 4 * D[k]) - (c === 2 ? 14 : 40) * D[k] - (c === 2 ? 2.2 : 3.2) * S[k];
        if (c === 0) f -= drive * H * y * .5;
        if (c === 2) f += gust * Math.sin(time * 2.3 + rest[n * 3] * 6 + y * 5) * y + rv * rest[n * 3] * W * 3;
        if (grab) { const dx = rest[n * 3] * W - grab.x, dy = rest[n * 3 + 1] * H - grab.y, g = Math.exp(-(dx * dx + dy * dy) / .022); f += g * (c === 2 ? grab.p * 70 : (c ? grab.vy : grab.vx) * 1500 * (grab.down ? 1 : .25)); if (grab.down && c < 2) f += g * 900 * ((c ? grab.dy : grab.dx) - D[k]); }
        S[k] += f * h * free;
      }
    }
    for (let k = 0; k < D.length; k++) { S[k] = Math.max(-6, Math.min(6, S[k])); D[k] = Math.max(-.4, Math.min(.4, D[k] + S[k] * h)); }
  }
  function draw() {
    const row = NX + 1;
    for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
      const n = j * row + i;
      P[n * 3] = rest[n * 3] * W + D[n * 3]; P[n * 3 + 1] = rest[n * 3 + 1] * H + D[n * 3 + 1]; P[n * 3 + 2] = D[n * 3 + 2];
      const gx = (D[(i < NX ? n + 1 : n) * 3 + 2] - D[(i ? n - 1 : n) * 3 + 2]) / (2 * W / NX), gy = (D[(j ? n - row : n) * 3 + 2] - D[(j < NY ? n + row : n) * 3 + 2]) / (2 * H / NY);
      shade[n * 3] = shade[n * 3 + 1] = shade[n * 3 + 2] = Math.max(.5, Math.min(1.25, 1 - gx * 1.1 + gy * .5)); // light falls from the upper left
    }
    geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true;
    hang.rotation.set(0, ry, a * (stiff ? .35 : 1));
    renderer.render(scene, camera);
  }
  function frame(t) {
    raf = 0;
    const dt = Math.min(.034, last ? (t - last) / 1000 : .016); last = t;
    if (!still) { time += dt; const n = Math.ceil(dt / .004); for (let i = 0; i < n; i++) step(dt / n); if (grab) { grab.vx *= .8; grab.vy *= .8; } }
    draw();
    if (on && !still) kick(); else last = 0;
  }
  function kick() { if (on && !raf) raf = requestAnimationFrame(frame); }
  const where = e => {
    const r = canvas.getBoundingClientRect(), h = 2 * Math.tan(.2094) * camera.position.z, s = h / r.height;
    return [(e.clientX - r.left - r.width / 2) * s, -(e.clientY - r.top - r.height / 2) * s - hang.position.y - sheet.position.y];
  };
  canvas.addEventListener('pointerdown', e => { const [x, y] = where(e); grab = { x, y, x0: x, y0: y, vx: 0, vy: 0, dx: 0, dy: 0, p: -1, down: true }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => {
    const [x, y] = where(e);
    if (grab && grab.down) { rv += (x - grab.x0 - grab.dx) * (stiff ? 9 : 2.5); av += (x - grab.x0 - grab.dx) * .7; grab.dx = Math.max(-.3, Math.min(.3, x - grab.x0)); grab.dy = Math.max(-.2, Math.min(.2, y - grab.y0)); return; }
    grab = { ...(grab || { p: -1 }), vx: grab ? x - grab.x : 0, vy: grab ? y - grab.y : 0, x, y, down: false, p: -.7 };
  });
  const drop = () => { if (grab?.down) shake(Math.max(-3, Math.min(3, grab.dx * -8)) || 1.4); grab = null; };
  canvas.addEventListener('pointerup', drop); canvas.addEventListener('pointercancel', drop); canvas.addEventListener('pointerleave', () => { if (!grab?.down) grab = null; });
  new ResizeObserver(fit).observe(canvas);
  return { set, shake, play(v) { on = v; last = 0; kick(); }, state: () => ({ a, ry, z: Math.max(...D.map(Math.abs)) }) };
}
