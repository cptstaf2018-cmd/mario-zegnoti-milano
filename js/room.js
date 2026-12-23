/* The walk-in store: ahead is formal, left is casual, right is shoes.
   openRoom(canvas, options) returns { go, pay, ring, ... } or throws when WebGL is missing. Units are metres. */
// tees are photographed twice: flat for the hanger, and filled by a body for an outfit
const worn = id => /^(tee|heart|skull)-/.test(id) ? 'worn-' + id : id;
function openRoom(canvas, { label, sign, looks, picture, onPick, onLook, onTurn, onHover, still }) {
  const T = THREE, HX = 4.5, BACK = -5, DOOR = 5, TOP = 4.2, MID = -.5;
  const renderer = new T.WebGLRenderer({ canvas, antialias: true });
  renderer.setClearColor('#2b231c');
  const scene = new T.Scene(), world = new T.Group(), camera = new T.PerspectiveCamera(50, 1, .05, 60);
  scene.add(world);
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const smooth = t => { t.colorSpace = T.SRGBColorSpace; t.anisotropy = aniso; return t; };
  const basic = o => new T.MeshBasicMaterial(o);
  const paint = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return smooth(new T.CanvasTexture(c)); };
  const add = (geo, mat, x, y, z, ry = 0, to = world) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; to.add(m); return m; };
  const box = (w, h, d, color, x, y, z, to) => add(new T.BoxGeometry(w, h, d), basic({ color }), x, y, z, 0, to);

  const front = new T.Group(), gapW = 3.4, gapH = 2.75; scene.add(front);
  const words = (text, font, color, w, h, x, y, z, ry, to = world) => {
    const tex = paint(1024, Math.round(1024 * h / w), (g, W, H) => { g.fillStyle = color; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; if ('letterSpacing' in g && /Jost/.test(font)) g.letterSpacing = '10px'; if (color === '#fbeed6') { g.shadowColor = 'rgba(255,205,130,.75)'; g.shadowBlur = 36; } g.fillText(text, W / 2, H / 2, W * .96); });
    return add(new T.PlaneGeometry(w, h), basic({ map: tex, transparent: true, depthWrite: false }), x, y, z, ry, to);
  };
  // the logo: the MK mark over the full name
  const logo = (color, glow, w, x, y, z, to) => {
    const tex = paint(1400, 1000, (g, W) => {
      g.strokeStyle = g.fillStyle = color; g.lineWidth = 62; g.lineJoin = 'miter'; g.miterLimit = 3;
      if (glow) { g.shadowColor = glow; g.shadowBlur = 46; }
      g.save(); g.translate(W / 2 - 372, 90);
      g.beginPath(); g.moveTo(31, 520); g.lineTo(31, 60); g.lineTo(215, 330); g.lineTo(399, 60); g.lineTo(399, 520); g.stroke();
      g.beginPath(); g.moveTo(716, 10); g.lineTo(478, 268); g.lineTo(728, 520); g.stroke();
      g.restore();
      g.font = '600 176px Jost, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
      if ('letterSpacing' in g) g.letterSpacing = '34px';
      g.fillText(sign, W / 2 + 17, 800, W * .96);
    });
    const m = add(new T.PlaneGeometry(w, w / 1.4), basic({ map: tex, transparent: true, depthWrite: false }), x, y, z, 0, to);
    m.renderOrder = 60; return m;
  };

  /* ---- Walls: each has its own axis system, u along the wall and out of it ---- */
  const WALLS = {
    formal: { o: [0, BACK], u: [1, 0], n: [0, 1], ry: 0, yaw: 0 },
    casual: { o: [-HX, MID], u: [0, -1], n: [1, 0], ry: Math.PI / 2, yaw: Math.PI / 2 },
    shoes: { o: [HX, MID], u: [0, 1], n: [-1, 0], ry: -Math.PI / 2, yaw: -Math.PI / 2 },
  };
  const at = (w, u, out) => [w.o[0] + w.u[0] * u + w.n[0] * out, w.o[1] + w.u[1] * u + w.n[1] * out];
  const put = (w, geo, mat, u, y, out) => { const [x, z] = at(w, u, out); return add(geo, mat, x, y, z, w.ry); };
  const soft = basic({ transparent: true, depthWrite: false, map: paint(128, 128, (g, w) => { const r = g.createRadialGradient(64, 64, 4, 64, 64, 64); r.addColorStop(0, 'rgba(38,30,22,.5)'); r.addColorStop(1, 'rgba(38,30,22,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); }) });
  /* ---- Things that can be picked ---- */
  const items = [], owner = new Map(), look = new T.Vector3();
  // soft edges need painting back to front: every piece gets its own place in the order
  const solid = tex => basic({ map: tex, transparent: true, alphaTest: .04, side: T.DoubleSide });
  const cloth = (tex, h) => { // hanging cloth: the hem trails behind the hanger and ripples run down it
    const m = solid(tex); m.vertexColors = true;
    const u = m.userData.u = { uH: { value: h }, uSway: { value: 0 }, uRip: { value: 0 }, uT: { value: 0 } };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u);
      s.vertexShader = 'uniform float uH,uSway,uRip,uT; varying float vS;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        float k = .5 - position.y / uH, w = k * 9. - uT * 9. + position.x * 7.;
        transformed.x += uSway * k * k + uRip * .012 * k * sin(w * .7);
        transformed.z += uRip * .03 * k * sin(w);
        vS = 1. + uRip * .12 * k * cos(w);`);
      s.fragmentShader = 'varying float vS;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb *= vS;');
    };
    return m;
  };
  const reach = () => camera.aspect < 1 ? 3.3 : 1.7;
  // pictures arrive in the order the shopper meets them: 0 the windows, 1 the formal wall, 2 everything else
  const lanes = [0, 1, 2].map(() => { const l = { jobs: [], left: 0 }; l.done = new Promise(r => l.end = r); return l; }), pics = new Map();
  let lane = 2;
  const pic = name => { if (!pics.has(name)) pics.set(name, new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = picture.file(name); })); return pics.get(name); };
  function texture(files, w, h) { // several cut-outs drawn into one picture, keeping a small alpha map for picking
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const tex = smooth(new T.CanvasTexture(c)), my = lanes[lane]; my.left++;
    const job = () => Promise.all(files.map(f => pic(f.name))).then(ims => {
      const g = c.getContext('2d');
      ims.forEach((im, k) => { if (!im) return; const f = files[k], ih = f.h || f.w * im.height / im.width, iw = f.w || f.h * im.width / im.height; g.drawImage(im, f.x === undefined ? (w - iw) / 2 : f.x, f.bottom ? h - ih : f.y || 0, iw, ih); });
      if (files[0].tint) { // folded cloth is one grey photo for every colour
        const v = parseInt(files[0].tint.slice(1), 16), C = [v >> 16, v >> 8 & 255, v & 255], D = g.getImageData(0, 0, w, h), a = D.data;
        for (let i = 0; i < a.length; i += 4) { const s = a[i + 1] / 215; for (let n = 0; n < 3; n++) a[i + n] = C[n] * s + Math.max(0, s - .72) * 20; }
        g.putImageData(D, 0, 0);
      }
      tex.needsUpdate = true;
      const s = document.createElement('canvas'); s.width = 48; s.height = 64;
      const q = s.getContext('2d', { willReadFrequently: true }); q.drawImage(c, 0, 0, 48, 64);
      try { tex.userData.a = q.getImageData(0, 0, 48, 64).data; (tex.userData.wait || []).forEach(f => f(tex.userData.a)); } catch {}
      wake();
    }).catch(() => {}).then(() => { if (!--my.left) my.end(); });
    if (my.going) job(); else my.jobs.push(job);
    return tex;
  }
  /* ---- The interior: modelled and lit in Blender, light baked into its pictures. js/shop.js holds the shapes ---- */
  const b64 = (s, A) => new A(Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer), small = Math.min(innerWidth, innerHeight) < 700;
  lane = 0;
  for (const [name, g] of Object.entries(SHOP)) {
    const p = b64(g.p, Int16Array), t = b64(g.t, Uint16Array), geo = new T.BufferGeometry(), img = new Image(), tex = smooth(new T.CanvasTexture(img)), my = lanes[0];
    geo.setAttribute('position', new T.BufferAttribute(Float32Array.from(p, v => v / 5000), 3)); geo.setAttribute('uv', new T.BufferAttribute(Float32Array.from(t, v => v / 65535), 2));
    geo.setIndex(new T.BufferAttribute(b64(g.i, g.w ? Uint32Array : Uint16Array), 1));
    const m = name === 'floor' ? add(geo, basic({ map: tex, transparent: true, opacity: .9 }), 0, 0, 0, 0, scene) : add(geo, basic(name === 'soft' || name === 'till' ? { map: tex, side: T.DoubleSide } : { map: tex }), 0, 0, 0);
    if (name === 'floor') m.renderOrder = 50;
    m.visible = false; my.left++;
    my.jobs.push(() => new Promise(res => { img.onload = () => { tex.needsUpdate = true; for (const [a, b] of pairs) if (a === m) b.visible = true; m.visible = true; wake(); res(); }; img.onerror = res; img.src = picture.file('room-' + name + (small && g.s ? '-s' : '')); }).then(() => { if (!--my.left) my.end(); }));
  }
  const shade = (geo, mw, turn) => { // on a rail the neighbour takes some light
    const P = geo.attributes.position, S = geo.attributes.color;
    for (let i = 0; i < P.count; i++) { const u = P.getX(i) / mw + .5, v = turn ? 1 - .34 * Math.max(0, turn > 0 ? u - .4 : .6 - u) : 1; S.setXYZ(i, v, v * .985, v * .965); }
  };
  function item(w, data, u, y, out, mw, mh, tex, turn) {
    const g = new T.Group(), [x, z] = at(w, u, out);
    g.position.set(x, y, z); world.add(g);
    const flat = mh < .6, geo = new T.PlaneGeometry(mw, mh, flat ? 1 : 16, flat ? 1 : 24);
    if (!flat) geo.setAttribute('color', new T.BufferAttribute(new Float32Array(geo.attributes.position.count * 3).fill(1), 3));
    const m = add(geo, flat ? solid(tex) : cloth(tex, mh), 0, 0, 0, 0, g);
    if (!flat) shade(geo, mw, turn);
    const it = { ...data, w, u, y, out, g, m, h: mh, turn, row: null, du: 0, on: 0, tex, mw, a: 0, av: 0, s: 0, sv: 0, r: 0, ph: 0, rank: 100 + items.length * 2 };
    owner.set(m, it); items.push(it);
    return it;
  }
  const wire = basic({ color: '#77777a' }), U = .84 / 640, PAD = 140; // metres in one picture pixel; room for the hanger above a collar
  const hookGeo = (() => { // hooks over the bar and runs down to the neck
    const p = [[.026, -.012], [.03, .012], [.014, .033], [-.012, .03], [-.024, .008], [-.012, -.016], [0, -.034], [0, -.155]].map(([x, y]) => new T.Vector3(x, y, 0));
    return new T.TubeGeometry(new T.CatmullRomCurve3(p), 16, .0035, 4);
  })();
  const clipGeo = new T.CylinderGeometry(.007, .007, .34, 8).rotateZ(Math.PI / 2);
  function clips(g, drop) {
    const own = (...a) => { add(...a).userData.real = true; };
    own(hookGeo, wire, 0, 0, 0, 0, g);
    own(clipGeo, wire, 0, -drop - .004, 0, 0, g);
    for (const x of [-.12, .12]) box(.028, .05, .05, '#2a2a2c', x, -drop - .012, 0, g);
  }
  function hung(id) { // a piece as it hangs: its size, where the bar meets it and its picture
    const k = id.split('-')[0], kind = k === 'suit' ? 'suit' : k === 'jeans' || k === 'trousers' ? 'pants' : 'top';
    // every top is its photo, flat, with the wooden hanger inside the collar: hang-* is cut to the neck opening. Second value: where its hook starts
    const [cut, hook] = { polo: ['polo', 91], hoodie: ['hoodie', 108], shirt: ['shirt', 92], suit: ['suit', 117] }[k] || ['tee', 79], hanger = { name: 'hang-' + cut, w: 640, y: 0 };
    const [mw, mh, drop, tex] = kind === 'pants' ? [.44, 1.06, .09, texture([{ name: id, h: 840, y: 8 }], 352, 848)]
      : kind === 'suit' ? [.84, 1380 * U, -.024 - hook * U, texture([{ name: 'suitpants-' + id.split('-')[1], h: 840, y: 420 + PAD }, { name: id, w: 640, y: PAD }, hanger], 640, 1380)]
      : [.84, 840 * U, -.024 - hook * U, texture([{ name: id, w: 640, y: PAD }, hanger], 640, 840)];
    return { kind, mw, mh, drop, tex };
  }
  function rail(w, u, y, gap, ids) {
    lane = w === F ? 1 : 2;
    const row = ids.map((id, i) => {
      const uu = u + (i - (ids.length - 1) / 2) * gap, { kind, mw, mh, drop, tex } = hung(id);
      const side = u > 1 ? -1 : 1, it = item(w, { id }, uu, y, .43, mw, mh, tex, side * .38 - Math.atan2(u, 6.2)); // the same angle to the shopper in every bay
      it.m.position.y = -drop - mh / 2;
      if (kind === 'pants') clips(it.g, drop);
      return it;
    });
    row.forEach((it, i) => { it.row = row; it.rank = 100 + (it.turn > 0 ? i : row.length - i) * 2; }); // nearer pieces are painted last
  }
  const F = WALLS.formal, C = WALLS.casual, S = WALLS.shoes, { ids } = picture;
  logo('#fbeed6', 'rgba(255,205,130,.8)', 1.02, 0, 3.6, BACK + .47, world);
  // names on the walls, in lit letters: large for the department, small for what each bay holds
  const lit = (w, text, u, y, out, tall = .2) => {
    const tex = paint(1024, 192, (g, W, H) => {
      g.font = '500 118px Jost, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; if ('letterSpacing' in g) g.letterSpacing = '26px';
      g.fillStyle = '#fff1d8'; g.shadowColor = 'rgba(255,196,112,.85)'; g.shadowBlur = 30; g.fillText(text, W / 2 + 13, H / 2 + 6, W * .95);
    });
    put(w, new T.PlaneGeometry(tall * 1024 / 192, tall), basic({ map: tex, transparent: true, depthWrite: false }), u, y, out);
  };
  lit(F, label.formal, 0, 3.02, .47, .36); lit(F, 'SUITS', 0, 2.8, .47, .15); lit(F, 'SHIRTS', -3.1, 2.92, .41); lit(F, 'TROUSERS', 3.1, 2.92, .41);
  lit(C, label.casual, 0, 3.42, .47, .44); lit(C, 'T-SHIRTS', 0, 2.92, .47); lit(C, 'HOODIES', -2.76, 2.92, .41); lit(C, 'POLO', 2.45, 2.92, .41); lit(C, 'DENIM', -2.76, 1.335, .462, .1);
  lit(S, label.shoes, 0, 3.1, .49, .5); [['SNEAKERS', 1.785], ['LOAFERS', .785], ['OXFORD', .285]].forEach(([t, y]) => lit(S, t, 0, y, .462, .1));
  const half = (k, n) => { const l = ids(k), m = Math.ceil(l.length / 2); return n ? l.slice(m) : l.slice(0, m); };
  rail(F, 0, 2.5, .36, ids('suit'));
  // colours run from light to dark, as a shop lays them out
  const tone = id => { const v = parseInt(picture.tint(id).slice(1), 16); return -(v >> 16) * .3 - (v >> 8 & 255) * .59 - (v & 255) * .11; }, laid = k => ids(k).sort((a, b) => tone(a) - tone(b)), every = (l, n) => l.filter((_, i) => i % 2 === n);
  [2.5, 1.36].forEach((y, n) => {
    rail(F, -3.1, y, .3, half('shirt', n)); rail(F, 3.1, y, .42, half('trousers', n));
  });
  const shelf = (w, u, y, list, gap, fold) => {
    lane = w === F ? 1 : 2;
    list.forEach((id, i) => {
      const uu = u + (i - (list.length - 1) / 2) * gap, it = item(w, { id }, uu, y + .02, .28, .46, fold ? .318 : .312, fold ? texture([{ name: 'fold-' + id.split('-')[0], w: 420, bottom: true, tint: picture.tint(id) }], 420, 290) : texture([{ name: id, w: 420, bottom: true }], 420, 285), 0);
      it.m.position.y = fold ? .158 : .152;
      const sh = put(w, new T.PlaneGeometry(.48, .16), soft, uu, y + .021, .28); sh.rotation.order = 'YXZ'; sh.rotation.x = -Math.PI / 2;
    });
  };
  // casual: the season's pieces hang, their other colours are folded below, sneakers stand at the foot
  const tee = laid('tee'), polo = laid('polo'), denim = laid('jeans'), run = laid('sneaker');
  rail(C, -2.76, 2.5, .27, laid('hoodie')); rail(C, 0, 2.5, .3, [...every(tee, 0).slice(0, 2), ...ids('skull'), ...ids('heart'), ...every(tee, 0).slice(4)]); rail(C, 2.45, 2.5, .31, every(polo, 0));
  const pile = [...every(tee, 0).slice(2, 4), ...every(tee, 1)].sort((a, b) => tone(a) - tone(b));
  [0, 1].forEach(n => {
    const y = 1.34 - n * .5;
    shelf(C, -2.76, y, n ? denim.slice(5) : denim.slice(0, 5), .53, true); shelf(C, 0, y, pile.slice(n * 4, n * 4 + 4), .55, true); shelf(C, 2.45, y, every(polo, 1).slice(n * 3, n * 3 + 3), .62, true);
  });
  shelf(C, -2.76, .1, run.slice(0, 4), .62); shelf(C, 0, .1, run.slice(4, 7), .66); shelf(C, 2.45, .1, run.slice(7), .62);
  [run.slice(0, 5), run.slice(5), laid('loafer'), laid('oxford')].forEach((list, i) => shelf(S, 0, 1.79 - i * .5, list, .54));
  // a row of shoes under the suits as well
  shelf(F, 0, .22, [...ids('oxford').slice(0, 3), ...ids('loafer').slice(0, 3)], .54);
  // dressed outfits stand on plinths either side of the shoes
  lane = 2;
  [[0, -2.22], [1, 2.2], [3, 3.35]].forEach(([i, u]) => {
    const l = looks[i], suit = l.top.startsWith('suit-');
    const tex = texture([{ name: l.shoes, w: 255, x: 192, y: 1225 }, suit ? { name: 'suitpants-' + l.top.split('-')[1], h: 840, y: 420 } : { name: l.pants, h: 840, y: 420 }, { name: worn(l.top), w: 640, y: 30 }], 640, 1400);
    const it = item(S, { look: i }, u, .16, .75, .84, 1.84, tex, 0);
    it.m.position.y = .92;
    const sh = put(S, new T.PlaneGeometry(.95, .5), soft, u, .163, .75); sh.rotation.order = 'YXZ'; sh.rotation.x = -Math.PI / 2;
  });

  /* ---- Storefront: a deep bronze doorway between two lit windows, set in limestone ---- */
  const FACE = DOOR + .9, OUT = FACE + .14, brass = '#b08d57';
  const stoneTex = paint(1024, 1024, (g, W, H) => { // two metres by two, in courses of half a metre
    for (let r = 0; r < 4; r++) for (let c = -1; c < 2; c++) {
      const x = c * W / 2 * 1 + (r % 2 ? W / 4 : 0), y = r * H / 4, t = [214, 208, 218, 211, 205, 215][(r * 2 + ((c + 2) % 2) * 3) % 6];
      for (const X of [x, x + W]) { g.fillStyle = `rgb(${t},${t - 10},${t - 25})`; g.fillRect(X, y, W / 2, H / 4); }
    }
    for (let i = 0; i < 1500; i++) { const y = (i * 379) % H, x = (i * 617) % W, l = 20 + (i * 53) % 150; g.fillStyle = `rgba(${i % 3 ? '120,98,70' : '255,250,238'},${.03 + (i % 5) * .008})`; g.fillRect(x, y, l, 1 + i % 3); if (x + l > W) g.fillRect(x - W, y, l, 1 + i % 3); }
    for (let r = 0; r < 4; r++) {
      g.fillStyle = 'rgba(70,56,40,.5)'; g.fillRect(0, r * H / 4, W, 3); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(0, r * H / 4 + 3, W, 2);
      for (const c of [0, 1]) { const x = (c * W / 2 + (r % 2 ? W / 4 : 0)) % W; g.fillStyle = 'rgba(70,56,40,.45)'; g.fillRect(x, r * H / 4, 3, H / 4); }
    }
  });
  stoneTex.wrapS = stoneTex.wrapT = T.RepeatWrapping;
  const fluteTex = paint(512, 1024, (g, W, H) => {
    for (let i = 0; i < 8; i++) { const x = i * W / 8, l = g.createLinearGradient(x, 0, x + W / 8, 0); [[0, '#17120d'], [.12, '#3a2f23'], [.4, '#5a4936'], [.7, '#3b3024'], [1, '#17120d']].forEach(s => l.addColorStop(...s)); g.fillStyle = l; g.fillRect(x, 0, W / 8, H); }
  });
  fluteTex.wrapS = fluteTex.wrapT = T.RepeatWrapping;
  const stone = basic({ map: stoneTex }), flute = basic({ map: fluteTex });
  const slab = (mat, x0, x1, y0, y1, z, size) => { // a flat piece whose pattern runs on from its neighbours
    const g = new T.PlaneGeometry(x1 - x0, y1 - y0), P = g.attributes.position, U = g.attributes.uv, x = (x0 + x1) / 2, y = (y0 + y1) / 2;
    for (let i = 0; i < 4; i++) U.setXY(i, (P.getX(i) + x) / size, (P.getY(i) + y) / size);
    return add(g, mat, x, y, z, 0, front);
  };
  const fade = (w, h, x, y, z, stops, round) => { // light and shade, painted
    const m = add(new T.PlaneGeometry(w, h), basic({ transparent: true, depthWrite: false, map: paint(128, 128, (g, W, H) => {
      const l = round ? g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W / 2) : g.createLinearGradient(0, 0, 0, H);
      stops.forEach(s => l.addColorStop(...s)); g.fillStyle = l; g.fillRect(0, 0, W, H);
    }) }), x, y, z, 0, front);
    m.renderOrder = 55; return m;
  };
  const metal = (w, h, d, x, y, z, color = brass) => box(w, h, d, color, x, y, z, front);
  for (const s of [-1, 1]) box(8, 9, .03, '#e9e6e0', s * (gapW / 2 + 4), 4.5, DOOR + .015, front);
  box(gapW, 9 - gapH, .03, '#e9e6e0', 0, gapH + (9 - gapH) / 2, DOOR + .015, front);
  const PX = 2.3, WX = 2.75, WW = 2.7, SILL = .42, HEAD = 2.95;
  const pane = paint(512, 512, (g, W, H) => {
    g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(0, 0, W, H);
    for (const [x, w, a] of [[60, 90, .16], [170, 26, .12], [330, 130, .1]]) { g.fillStyle = `rgba(255,255,255,${a})`; g.beginPath(); g.moveTo(x + 150, 0); g.lineTo(x + 150 + w, 0); g.lineTo(x - 90 + w, H); g.lineTo(x - 90, H); g.fill(); }
  });
  const frost = () => { const m = basic({ color: '#f6ecd9', transparent: true, opacity: still ? 0 : .97, depthWrite: false }); m.userData.clear = still; return m; };
  const milk = [frost(), frost()]; // the windows' glass and the doors' glass clear once what is behind them has arrived
  const glaze = (w, h, to, x, y, z, m) => { add(new T.PlaneGeometry(w, h), basic({ map: pane, transparent: true, depthWrite: false }), x, y, z, 0, to).renderOrder = 400; add(new T.PlaneGeometry(w, h), m, x, y, z + .002, 0, to).renderOrder = 401; };
  // doorway
  for (const s of [-1, 1]) {
    slab(flute, ...(s < 0 ? [-PX, -gapW / 2] : [gapW / 2, PX]), 0, gapH, OUT, .8);
    const side = add(new T.PlaneGeometry(OUT - DOOR, gapH), basic({ map: paint(256, 256, (g, W, H) => { const l = g.createLinearGradient(0, 0, W, H); l.addColorStop(0, '#8a6d48'); l.addColorStop(.5, '#6b5236'); l.addColorStop(1, '#3a2c1d'); g.fillStyle = l; g.fillRect(0, 0, W, H); g.fillStyle = 'rgba(0,0,0,.28)'; for (const x of [W / 3, W * 2 / 3]) g.fillRect(x, 0, 2, H); }) }), s * gapW / 2, gapH / 2, (OUT + DOOR) / 2, -s * Math.PI / 2, front);
    side.material.side = T.DoubleSide;
    const cheek = add(new T.PlaneGeometry(OUT - FACE, 9), basic({ color: '#1d1711', side: T.DoubleSide }), s * PX, 4.5, (OUT + FACE) / 2, Math.PI / 2, front); cheek.renderOrder = 1;
    metal(.05, gapH, .05, s * (gapW / 2 + .02), gapH / 2, OUT + .02);
  }
  slab(flute, -PX, PX, gapH, 9, OUT, .8);
  metal(gapW + .09, .05, .05, 0, gapH + .02, OUT + .02);
  const under = add(new T.PlaneGeometry(gapW, OUT - DOOR), basic({ color: '#4a3a28' }), 0, gapH - .001, (OUT + DOOR) / 2, 0, front); under.rotation.x = Math.PI / 2;
  metal(gapW - .5, .02, .05, 0, gapH - .012, DOOR + .55, '#fff6e2');
  metal(2 * PX + .1, .07, .62, 0, gapH + .24, OUT + .31, '#2a2119'); metal(2 * PX + .12, .02, .02, 0, gapH + .28, OUT + .625); metal(2 * PX - .5, .012, .04, 0, gapH + .2, OUT + .45, '#fff6e2');
  fade(2 * PX, 1.1, 0, gapH - .36, OUT + .004, [[0, 'rgba(255,220,165,.34)'], [1, 'rgba(255,220,165,0)']]).position.y = gapH + .2 - .55;
  fade(6.4, 4.4, 0, 3.95, OUT + .006, [[0, 'rgba(255,205,140,.3)'], [.55, 'rgba(255,205,140,.08)'], [1, 'rgba(255,205,140,0)']], true).scale.set(.71, 1, 1);
  logo('#fffdf8', 'rgba(255,226,178,.85)', 2.9, 0, 4.12, OUT + .02, front);
  // windows
  const cream = paint(256, 256, (g, W, H) => { const l = g.createRadialGradient(W / 2, H * .2, 10, W / 2, H * .4, W * .8); l.addColorStop(0, '#fffaf0'); l.addColorStop(.6, '#efe3cf'); l.addColorStop(1, '#cdb997'); g.fillStyle = l; g.fillRect(0, 0, W, H); });
  lane = 0;
  const flat = looks.map(l => () => { const suit = l.top.startsWith('suit-'); return texture([{ name: l.shoes, w: 255, x: 192, y: 1225 }, { name: suit ? 'suitpants-' + l.top.split('-')[1] : l.pants, h: 840, y: 420 }, { name: worn(l.top), w: 640, y: 30 }], 640, 1400); });
  for (const s of [-1, 1]) {
    const a = s < 0 ? -WX - WW : WX, b = a + WW, mid = (a + b) / 2, hi = HEAD - SILL, back = DOOR + .1;
    slab(stone, ...(s < 0 ? [-WX, -PX] : [PX, WX]), 0, 9, FACE, 2); slab(stone, a, b, 0, SILL, FACE, 2); slab(stone, a, b, HEAD, 9, FACE, 2);
    slab(stone, ...(s < 0 ? [-16, a] : [b, 16]), 0, 9, FACE, 2);
    add(new T.PlaneGeometry(WW, hi), basic({ map: cream }), mid, SILL + hi / 2, back, 0, front);
    for (const x of [a, b]) add(new T.PlaneGeometry(FACE - back, hi), basic({ color: '#d9c8aa', side: T.DoubleSide }), x, SILL + hi / 2, (FACE + back) / 2, Math.PI / 2, front);
    metal(WW, .04, FACE - back, mid, SILL, (FACE + back) / 2, '#f3e9d6'); metal(WW, .04, FACE - back, mid, HEAD, (FACE + back) / 2, '#cbb893');
    for (const [w, h, x, y] of [[WW + .1, .06, mid, SILL - .01], [WW + .1, .06, mid, HEAD + .01], [.06, hi, a - .02, SILL + hi / 2], [.06, hi, b + .02, SILL + hi / 2]]) metal(w, h, .08, x, y, FACE + .02, '#2a2119');
    metal(WW + .22, .06, .16, mid, SILL - .07, FACE + .06, '#c9bda8');
    (s < 0 ? [0, 5] : [3, 2]).forEach((n, k) => {
      const x = mid + (k ? .64 : -.64), geo = new T.PlaneGeometry(.92, 2.0125, 20, 34), tex = flat[n]();
      geo.setAttribute('color', new T.BufferAttribute(new Float32Array(geo.attributes.position.count * 3).fill(1), 3));
      add(geo, cloth(tex, 2.0125), x, SILL + .13 + 1.0, back + .32, 0, front).renderOrder = 150 + k;
      add(new T.CylinderGeometry(.36, .36, .1, 40), basic({ color: '#fffaf0' }), x, SILL + .07, back + .36, 0, front);
      fade(1.1, 2.2, x + .07, SILL + 1.15, back + .004, [[0, 'rgba(90,66,36,.3)'], [.6, 'rgba(90,66,36,.12)'], [1, 'rgba(90,66,36,0)']], true);
    });
    glaze(WW, hi, front, mid, SILL + hi / 2, FACE - .01, milk[0]);
    fade(4.6, 3, mid, HEAD + .15, FACE + .004, [[0, 'rgba(255,224,170,.5)'], [.5, 'rgba(255,224,170,.18)'], [1, 'rgba(255,224,170,0)']], true);
    const lx = s * (PX + WX) / 2; // wall lights
    metal(.09, 1.02, .05, lx, 2.02, FACE + .03, '#2a2119'); metal(.045, .92, .05, lx, 2.02, FACE + .045, '#fff3d8');
    fade(.44, 2.6, lx, 2.02, FACE + .008, [[0, 'rgba(255,214,150,0)'], [.5, 'rgba(255,214,150,.6)'], [1, 'rgba(255,214,150,0)']]);
    fade(12, .7, s * (PX + 6), .35, FACE + .006, [[0, 'rgba(60,46,30,0)'], [1, 'rgba(60,46,30,.42)']]);
  }
  // doors
  const glass = [-1, 1].map(s => {
    const g = new T.Group(); front.add(g); g.position.set(s * gapW / 4, gapH / 2, DOOR + .08); g.userData.s = s;
    glaze(gapW / 2, gapH, g, 0, 0, 0, milk[1]);
    for (const x of [-1, 1]) box(.035, gapH, .05, '#2a2119', x * (gapW / 4 - .018), 0, 0, g);
    for (const y of [-1, 1]) box(gapW / 2, y < 0 ? .16 : .05, .05, '#2a2119', 0, y * (gapH / 2 - (y < 0 ? .08 : .025)), 0, g);
    box(.035, 1.5, .035, brass, -s * (gapW / 4 - .13), -.05, .09, g);
    for (const y of [-.7, .6]) box(.03, .03, .08, brass, -s * (gapW / 4 - .13), y, .05, g);
    return g;
  });

  /* ---- Polished floor: the room mirrored under a nearly solid surface ---- */
  const twin = world.clone(true);
  const spare = []; twin.traverse(m => { if (m.userData.real) spare.push(m); }); spare.forEach(m => m.removeFromParent()); // too small to notice in the floor
  twin.scale.y = -1; scene.add(twin);
  items.forEach(it => { it.m.renderOrder = it.rank; }); // the reflection stays below the floor's order
  const pairs = [], collect = (a, b) => a.children.filter(c => !c.userData.real).forEach((c, i) => { pairs.push([c, b.children[i]]); collect(c, b.children[i]); });
  collect(world, twin);
  const live = pairs.filter(([a]) => a.isGroup);
  /* ---- The till: beside the doors. Its fittings are in the baked shapes; the signs, the screen and what was bought are live ---- */
  const TILL = [-3.05, 4.57];
  logo('#fbeed6', 'rgba(255,205,130,.8)', .78, TILL[0], 3.02, DOOR - .436, world).rotation.y = Math.PI;
  const bagLogo = logo('#1b1a18', '', .2, -2.308, 1.23, 3.95 - .068, world); bagLogo.rotation.y = Math.PI + .12;
  const sc = document.createElement('canvas'); sc.width = 1376; sc.height = 864; // the bill is read across the counter, so it is drawn large
  const screen = smooth(new T.CanvasTexture(sc)), bought = [];
  add(new T.PlaneGeometry(.43, .27), basic({ map: screen }), -3.55, 1.32, 3.9075, Math.PI);
  let bill = { total: 0, text: v => v, n: 0, lines: [] }, shown = 0;
  /* The screen beside the counter is the shop's bill: its name at the head, then the
     pieces in columns — what it is, its size, how many, what it costs — a rule, the
     total, and a line of thanks. A long order keeps its last line for what is left over. */
  const AR = '"IBM Plex Sans Arabic", Tahoma';
  let ordered = Math.floor(Math.random() * 4000 + 1000); // the shop and the paper bill carry the same order number
  function display() {
    const g = sc.getContext('2d'), W = 1376, H = 864, v = Math.round(shown / 250) * 250, L = bill.lines;
    const R = 1230, Lx = 146; // the right and left margins: Arabic reads from R
    g.fillStyle = '#100f0d'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#17150f'; g.fillRect(0, 0, W, 150);
    g.textBaseline = 'middle'; g.direction = 'rtl';

    g.textAlign = 'center';
    g.fillStyle = '#e0c391'; g.font = '600 62px Jost, Arial';
    g.letterSpacing = '10px'; g.fillText(sign, W / 2, 62); g.letterSpacing = '0px';
    g.fillStyle = '#7d766a'; g.font = `400 26px ${AR}`;
    g.fillText(label.bill || 'فاتورة', W / 2, 114);

    if (!L.length) {
      g.fillStyle = '#6f6a60'; g.font = `400 34px ${AR}`;
      g.fillText(label.empty || 'السلة فارغة', W / 2, H / 2 - 30);
      g.fillStyle = '#b9b4aa'; g.font = `500 40px ${AR}`; g.fillText(label.total, W / 2, H / 2 + 64);
      g.fillStyle = '#fff'; g.font = `700 86px ${AR}`; g.fillText(bill.text(v), W / 2, H / 2 + 148, 900);
      screen.needsUpdate = true;
      return;
    }

    // the order's number and the date it was rung up
    const d = new Date(), two = n => String(n).padStart(2, '0');
    g.font = `400 24px ${AR}`; g.fillStyle = '#6d675d';
    g.textAlign = 'right'; g.fillText(`${label.order || 'طلب'} ${ordered}`, R, 190);
    g.textAlign = 'left'; g.fillText(`${two(d.getDate())}/${two(d.getMonth() + 1)}/${d.getFullYear()}`, Lx, 190);

    // the columns
    const Sx = R - 540, Qx = R - 660, head = 238;
    g.font = `500 24px ${AR}`; g.fillStyle = '#857e72';
    g.textAlign = 'right'; g.fillText(label.piece || 'القطعة', R, head);
    g.textAlign = 'center'; g.fillText(label.size || 'المقاس', Sx, head); g.fillText(label.qty || 'الكمية', Qx, head);
    g.textAlign = 'left'; g.fillText(label.price || 'السعر', Lx, head);
    g.fillStyle = 'rgba(224,195,145,.3)'; g.fillRect(Lx, head + 26, R - Lx, 2);

    const room = 376, show = Math.min(L.length, 7), step = Math.min(58, room / Math.max(show, 1)), y0 = head + 26 + step / 2 + 10;
    L.slice(0, show).forEach((it, i) => {
      const y = y0 + i * step;
      if (i % 2) { g.fillStyle = 'rgba(255,255,255,.028)'; g.fillRect(Lx, y - step / 2 + 2, R - Lx, step - 4); }
      g.font = `500 32px ${AR}`; g.fillStyle = '#f2eee6';
      g.textAlign = 'right'; g.fillText(it.name, R, y, 440);
      g.font = `400 28px ${AR}`; g.fillStyle = '#9a9388';
      g.textAlign = 'center'; g.fillText(it.size || '—', Sx, y, 150); g.fillText(String(it.qty), Qx, y);
      g.font = `500 32px ${AR}`; g.fillStyle = '#ded8cd';
      g.textAlign = 'left'; g.fillText(bill.text(it.price * it.qty), Lx, y, 330);
    });
    if (L.length > show) {
      g.textAlign = 'center'; g.fillStyle = '#7d766a'; g.font = `400 26px ${AR}`;
      g.fillText(`+${L.length - show} ${label.more || 'قطعة أخرى'}`, W / 2, y0 + show * step - step / 2 + 36);
    }

    const rule = Math.min(700, y0 + show * step + (L.length > show ? 62 : 26)); // the total follows the pieces, as on a till roll
    g.fillStyle = 'rgba(224,195,145,.3)'; g.fillRect(Lx, rule, R - Lx, 2);
    g.fillStyle = '#b9b4aa'; g.font = `500 42px ${AR}`;
    g.textAlign = 'right'; g.fillText(label.total, R, rule + 58);
    g.fillStyle = '#fff'; g.font = `700 68px ${AR}`;
    g.textAlign = 'left'; g.fillText(bill.text(v), Lx, rule + 58, 560);
    g.textAlign = 'center'; g.fillStyle = '#6d675d'; g.font = `400 24px ${AR}`;
    g.fillText(label.thanks || 'شكراً لتسوّقك معنا', W / 2, 826);
    screen.needsUpdate = true;
  }
  display();
  // from the till the glass doors are seen shut, with the shop's lights in them
  const doors = add(new T.PlaneGeometry(3.4, 2.75), basic({ map: paint(1024, 828, (g, W, H) => {
    let l = g.createLinearGradient(0, 0, 0, H); l.addColorStop(0, '#2a221b'); l.addColorStop(.55, '#1a1613'); l.addColorStop(1, '#3a2e24'); g.fillStyle = l; g.fillRect(0, 0, W, H);
    g.filter = 'blur(9px)';
    for (const [x, y, w, a] of [[90, 120, 250, .5], [390, 100, 240, .42], [690, 120, 250, .5]]) { l = g.createLinearGradient(0, y, 0, y + 430); l.addColorStop(0, `rgba(255,222,170,${a})`); l.addColorStop(.25, `rgba(214,176,128,${a * .45})`); l.addColorStop(1, 'rgba(120,92,64,.05)'); g.fillStyle = l; g.fillRect(x, y, w, 430); }
    for (const x of [170, 512, 850]) { g.fillStyle = 'rgba(255,240,214,.8)'; g.fillRect(x, 40, 34, 12); }
    g.filter = 'none'; g.fillStyle = 'rgba(255,255,255,.035)'; g.beginPath(); g.moveTo(560, 0); g.lineTo(760, 0); g.lineTo(460, H); g.lineTo(260, H); g.fill();
    g.fillStyle = '#17120e'; g.fillRect(0, 0, W, 16); g.fillRect(0, H - 34, W, 34); for (const x of [0, W / 2 - 9, W - 14]) g.fillRect(x, 0, x === W / 2 - 9 ? 18 : 14, H);
    for (const x of [W / 2 - 46, W / 2 + 34]) { l = g.createLinearGradient(x, 0, x + 12, 0); l.addColorStop(0, '#6d4f2a'); l.addColorStop(.4, '#e3bd84'); l.addColorStop(1, '#7a5a32'); g.fillStyle = l; g.fillRect(x, 330, 12, 250); }
  }) }), 0, 1.375, DOOR - .03, Math.PI);
  doors.visible = false;
  // what is in the bag hangs behind the counter; shoes stand on it
  function ring(list, total, text, lines = [], order) {
    if (order) ordered = order;
    bill = { total, text, n: list.length, lines };
    const left = list.slice(), keep = [];
    for (const it of bought.splice(0)) { const i = left.indexOf(it.id); if (i < 0) { world.remove(it.g); it.m.geometry.dispose(); it.m.material.dispose(); it.tex.dispose(); } else { left.splice(i, 1); keep.push(it); } }
    for (const id of left) {
      const shoe = /^(oxford|loafer|sneaker)/.test(id);
      if (keep.filter(k => k.shoe === shoe).length >= (shoe ? 2 : 9)) continue;
      const g = new T.Group(), { kind, mw, mh, drop, tex } = shoe ? { mw: .4, mh: .271, drop: -.271, tex: texture([{ name: id, w: 420, bottom: true }], 420, 285) } : hung(id);
      const geo = new T.PlaneGeometry(mw, mh, shoe ? 1 : 16, shoe ? 1 : 24);
      if (!shoe) { geo.setAttribute('color', new T.BufferAttribute(new Float32Array(geo.attributes.position.count * 3).fill(1), 3)); shade(geo, mw, .3); }
      const m = add(geo, shoe ? solid(tex) : cloth(tex, mh), 0, -drop - mh / 2, 0, 0, g);
      if (kind === 'pants') clips(g, drop);
      g.visible = false; world.add(g);
      keep.push({ id, shoe, g, m, tex, h: mh, row: bought, a: 0, av: 0, s: 0, sv: 0, r: 0, ph: 0, inn: 0 });
    }
    bought.push(...keep);
    for (const shoe of [false, true]) {
      const l = bought.filter(b => b.shoe === shoe), gap = shoe ? .34 : Math.min(.27, 1.1 / Math.max(1, l.length - 1));
      l.forEach((b, i) => { b.to = (shoe ? -2.9 : TILL[0]) - (i - (l.length - 1) / 2) * gap; b.wait = i * .14; b.m.renderOrder = 100 + i * 2; });
    }
    wake();
  }
  const paving = paint(1024, 1024, (g, W, H) => {
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const t = 146 + (x * 7 + y * 5) % 4 * 5; g.fillStyle = `rgb(${t},${t - 5},${t - 13})`; g.fillRect(x * W / 4, y * H / 4, W / 4, H / 4); }
    for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(${i % 2 ? '255,250,240' : '50,42,34'},.07)`; g.fillRect((i * 619) % W, (i * 367 + (i >> 5)) % H, 3, 2); }
    g.strokeStyle = 'rgba(52,44,36,.6)'; g.lineWidth = 4; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(0, i * H / 4); g.lineTo(W, i * H / 4); g.moveTo(i * W / 4, 0); g.lineTo(i * W / 4, H); g.stroke(); }
  });
  paving.wrapS = paving.wrapT = T.RepeatWrapping; paving.repeat.set(12.5, 4.5);
  const street = add(new T.PlaneGeometry(40, 14), basic({ map: paving }), 0, -.002, DOOR + 7, 0, scene); street.rotation.x = -Math.PI / 2;
  for (const [w, h, x, z, a, round] of [[40, .9, 0, FACE + .45, 'rgba(30,24,18,.5)'], [6, 4.4, 0, OUT + 1.3, 'rgba(255,228,180,.6)', 1], [4, 2.6, 4.1, FACE + .9, 'rgba(255,228,180,.42)', 1], [4, 2.6, -4.1, FACE + .9, 'rgba(255,228,180,.42)', 1]]) fade(w, h, x, .003 + (round ? .002 : 0), z, [[0, a], [1, a.replace(/[.\d]+\)$/, '0)')]], round).rotation.x = -Math.PI / 2;
  metal(gapW, .03, OUT - DOOR + .5, 0, .012, (OUT + DOOR) / 2 + .25, '#e8dfcf');
  metal(1.9, .012, .8, 0, .034, OUT - .15, '#2b2620');

  /* ---- Walking and turning ---- */
  let yaw = 0, want = 0, walk = still ? 1 : 0, walking = false, hot = null, drag = null, raf = 0, last = 0, seen = true, facing = 'formal', turned = false, spun = 0, px = 0, lx = 0, ly = 0;
  const later = [];
  const mouse = new T.Vector2(9, 9), ray = new T.Raycaster(), ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  // at the till: how far along the way there, which way round, and the part of the screen the bill leaves free
  let paying = 0, till = 0, there = 0, side = 1, free = [0, 0];
  function pay(on, cover) {
    if (on) { enter(true); free = cover || [0, 0]; side = yaw < -.2 ? -1 : 1; }
    paying = on ? 1 : 0; there = on ? there : 0; mouse.set(9, 9); drag = null; if (still) till = paying; wake();
  }
  let lag = .016, seenFrames = 0, lighter = 0;
  const ratio = () => lighter ? 1 : Math.min(2, Math.max(1.5, devicePixelRatio || 1));
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(ratio());
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = camera.aspect < 1 ? 56 : 48;
    camera.updateProjectionMatrix();
    wake();
  }
  const spot = a => { const r = reach(); return [Math.sin(a) * r, MID + Math.cos(a) * r]; }; // step back from the wall being looked at
  function frame(t) {
    raf = 0;
    const gone = last ? Math.max(.001, (t - last) / 1000) : .016, dt = Math.min(.05, gone), step = Math.min(.25, gone), k = still ? 1 : 1 - Math.exp(-dt * 7);
    let busy = false; // `gone` is never 0: browsers may give two frames the same time, and speeds are divided by it
    if (last && gone < .5) { // a weak device gets a lighter picture instead of a slow one
      lag += (gone - lag) * .15;
      if (++seenFrames > 14 && lag > .045 && lighter < 2) { lighter++; seenFrames = 0; if (lighter === 1) renderer.setPixelRatio(ratio()); else twin.visible = false; }
    }
    const was = yaw;
    if (walking) { walk = Math.min(1, walk + step / 3.6); busy = true; if (walk === 1) { walking = false; onTurn(facing, true); } }
    if (Math.abs(want - yaw) > .0005) { yaw += (want - yaw) * k; busy = true; } else yaw = want;
    last = t;
    const spin = (yaw - was) / dt, kick = Math.max(-.6, Math.min(.6, (spin - spun) * .025)); // clothes lag when the shopper turns
    spun = busy ? spin : 0;
    for (let i = later.length; i--;) if (later[i].t <= t) { later[i].it.av += later[i].v; later.splice(i, 1); }
    const e = ease(walk), [sx, sz] = spot(yaw), z0 = DOOR + (camera.aspect < 1 ? 9.6 : 7.6);
    // the view leans with the pointer, which gives the room its depth
    const near = !still && walk === 1 && !till && Math.abs(mouse.x) <= 1, gx = near ? mouse.x : 0, gy = near ? mouse.y : 0;
    if (Math.abs(gx - lx) + Math.abs(gy - ly) > .004) { lx += (gx - lx) * k * .5; ly += (gy - ly) * k * .5; busy = true; }
    if (till !== paying) { till = paying > till ? Math.min(1, till + step / 1.9) : Math.max(0, till - step / 1.5); busy = true; }
    const c = ease(till);
    camera.position.set(sx * e, 1.6 - .05 * e + (walking ? Math.sin(walk * 26) * .012 * (1 - e) : 0), z0 + (sz - z0) * e);
    camera.position.x += Math.cos(yaw) * lx * .16; camera.position.z -= Math.sin(yaw) * lx * .16; camera.position.y += ly * .05;
    camera.rotation.set((1 - e) * .125, yaw, 0, 'YXZ');
    if (c) { // walk over to the till while turning round to it, then stand so that all of it is in view
      const h = canvas.clientHeight, w = canvas.clientWidth, tan = Math.tan(camera.fov * Math.PI / 360);
      const far = Math.min(5.3, Math.max((free[1] ? 1.3 : 1.56) / tan * h / (h - free[1]), 1.42 / tan * h / (w - free[0]))), P = camera.position, turn = ease(Math.min(1, till * 1.12));
      P.x += (TILL[0] - P.x) * c; P.z += (TILL[1] - far - P.z) * c; P.y += (1.6 - P.y) * c + (till < 1 ? Math.sin(till * 21) * .014 * Math.sin(till * Math.PI) : 0);
      camera.rotation.set(Math.atan2((free[1] ? 2.02 : 1.86) - P.y, far) * c, yaw + (side * Math.PI - yaw) * turn, 0, 'YXZ');
      camera.setViewOffset(w, h, -free[0] / 2 * c, free[1] * .46 * c, w, h);
    } else if (camera.view?.enabled) camera.clearViewOffset();
    const d = Math.min(1, Math.max(0, (walk - .08) / .32));
    glass.forEach(g => g.position.x = g.userData.s * (gapW / 4 + ease(d) * gapW / 2 * .98));
    for (const m of milk) if (m.userData.clear && m.opacity > 0) { m.opacity = Math.max(0, m.opacity - step * 1.6); busy = true; }
    front.visible = camera.position.z > DOOR - 2 || Math.abs(yaw) > 1;
    doors.visible = c > 0; if (c) front.visible = false;
    camera.updateMatrixWorld();
    pick();
    for (const it of items) {
      const tgt = it === hot ? 1 : 0, i = it.row ? it.row.indexOf(it) : 0, j = hot && hot.row && hot.row === it.row ? it.row.indexOf(hot) : -1;
      const push = j >= 0 && i !== j ? Math.sign(i - j) * .13 : 0;
      if (Math.abs(tgt - it.on) > .002 || Math.abs(push - it.du) > .001) { it.on += (tgt - it.on) * k; it.du += (push - it.du) * k; busy = true; } else { it.on = tgt; it.du = push; }
      if (!still) busy = move(it, dt, kick) || busy;
      const [x, z] = at(it.w, it.u + it.du, it.out + it.on * (it.row ? .36 : .12));
      it.g.position.x = x; it.g.position.z = z;
      it.m.renderOrder = it === hot ? 190 : it.rank;
      const [cx, cz] = spot(it.w.yaw), face = Math.atan2(cx - x, cz - z) - it.w.ry;
      // neighbours stay parallel on the rail so they never cut through each other
      it.g.rotation.y = it.w.ry + (it.row ? face * it.on : face) + it.turn * (1 - it.on);
      it.g.rotation.z = it.a;
      it.m.material.color.setScalar(it.row ? .93 + .07 * it.on : 1);
    }
    if (till > .72 && paying) there += step;
    for (const b of bought) {
      const now = still ? 1 : Math.min(1, Math.max(0, (there - b.wait) / .55)), was = b.inn;
      if (paying && now > b.inn) { b.inn = now; busy = true; if (was < .6 && b.inn >= .6 && !b.shoe) b.av += .75; } else if (paying && b.inn < 1) busy = true;
      if (!till) b.inn = 0;
      const o = 1 - Math.pow(1 - b.inn, 3); b.g.visible = o > 0; b.m.material.opacity = o;
      if (b.x === undefined || !b.inn) b.x = b.to; else if (Math.abs(b.to - b.x) > .001) { b.x += (b.to - b.x) * k; busy = true; }
      b.g.position.set(b.x - (b.shoe ? 0 : (1 - o) * .55), b.shoe ? 1.046 + (1 - o) * .16 : 2.28, b.shoe ? 3.86 : TILL[1]);
      b.g.rotation.set(0, Math.PI + (b.shoe ? 0 : .3), b.a, 'YXZ');
      if (!still && !b.shoe) busy = move(b, dt, 0) || busy;
    }
    if (till > .6 || still) { const aimAt = bill.total, d = aimAt - shown; if (Math.abs(d) > 200) { shown += still ? d : d * Math.min(1, step * 6); busy = true; display(); } else if (shown !== aimAt) { shown = aimAt; display(); } }
    for (const [a, b] of live) { b.position.copy(a.position); b.rotation.copy(a.rotation); b.visible = a.visible; }
    renderer.render(scene, camera);
    onHover(hot && walk === 1 && !drag ? { it: hot, ...project(hot) } : null);
    if (busy || later.length) wake(); else last = 0;
  }
  /* ---- Cloth: every hanger is a pendulum, its hem a second one that trails it ---- */
  function move(it, dt, kick) {
    if (it.row) it.av += kick;
    if (!Number.isFinite(it.a + it.av + it.s + it.sv + it.r)) it.a = it.av = it.s = it.sv = it.r = 0; // one bad number would hide the piece for good
    if (Math.abs(it.a) + Math.abs(it.av) * .1 + Math.abs(it.s) + it.r < .003) { it.a = it.av = it.s = it.sv = it.r = 0; setCloth(it); return false; }
    for (let n = 0, h = dt / 4; n < 4; n++) {
      const acc = (it.row ? -58 : -190) * it.a - (it.row ? 3.4 : 9) * it.av;
      it.av += acc * h; it.a += it.av * h;
      if (Math.abs(it.a) > .1) { it.a = Math.sign(it.a) * .1; it.av *= -.3; }
      it.sv += (-95 * it.s - 3.4 * it.sv - .55 * it.h * acc) * h; it.s += it.sv * h;
    }
    it.r += (Math.min(1, Math.abs(it.av) * .5 + Math.abs(it.sv) * .7) - it.r) * Math.min(1, dt * 5);
    it.ph += dt;
    setCloth(it);
    return true;
  }
  function setCloth({ m, s, r, ph }) { const u = m.material.userData.u; if (u) { u.uSway.value = Math.max(-.3, Math.min(.3, s)); u.uRip.value = r; u.uT.value = ph; } }
  function nudge(it, v, spread) { // pushing one piece knocks into the ones beside it
    if (still) return;
    it.av += v;
    if (spread && it.row) { const i = it.row.indexOf(it), now = performance.now(); for (const d of [-3, -2, -1, 1, 2, 3]) if (it.row[i + d]) later.push({ it: it.row[i + d], v: v * Math.pow(.45, Math.abs(d)), t: now + Math.abs(d) * 70 }); }
    wake();
  }
  function wake() { if (!raf && seen) raf = requestAnimationFrame(frame); }
  function project(it) {
    it.g.updateMatrixWorld();
    look.set(0, it.m.position.y - it.h / 2, 0).applyMatrix4(it.g.matrixWorld).project(camera);
    return { x: (look.x + 1) / 2 * canvas.clientWidth, y: (1 - look.y) / 2 * canvas.clientHeight };
  }
  function hit() {
    ray.setFromCamera(mouse, camera);
    const hits = ray.intersectObjects(items.map(i => i.m), false);
    for (const h of hits) {
      const a = h.object.material.map.userData.a;
      if (!a || a[(Math.min(63, Math.floor((1 - h.uv.y) * 64)) * 48 + Math.min(47, Math.floor(h.uv.x * 48))) * 4 + 3] > 60) return owner.get(h.object);
    }
    return hits.length ? owner.get(hits[0].object) : null; // between two trouser legs still means the trousers
  }
  function pick() {
    const old = hot;
    hot = walk === 1 && !till && !drag?.on && Math.abs(mouse.x) <= 1 ? hit() : null;
    if (hot && hot !== old) nudge(hot, hot.row ? (px < 0 ? .42 : -.42) : .25, true);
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
    if (e.pointerType === 'mouse') { aim(e); px = e.movementX || px; if (hot && hot.row && !drag) nudge(hot, Math.max(-.08, Math.min(.08, -e.movementX * .004))); }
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
    nudge(it, .5, true);
    setTimeout(() => onPick(it.id), still ? 0 : 160);
  });
  canvas.addEventListener('pointercancel', () => { drag = null; wake(); });
  canvas.addEventListener('pointerleave', () => { if (!drag) { mouse.set(9, 9); wake(); } });
  canvas.addEventListener('webglcontextlost', e => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', wake);
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; last = 0; wake(); }, { rootMargin: '-72px 0px 0px' }).observe(canvas); // the header hides the top strip
  resize();
  const soon = (i, ms) => Promise.race([lanes[i].done, new Promise(r => setTimeout(r, ms))]).then(() => { milk[i].userData.clear = true; wake(); }); // never keep the shopper at the door for a slow line
  (async () => { for (const l of lanes) { if (!l.left) l.end(); l.going = true; l.jobs.forEach(j => j()); await l.done; } })();
  soon(0, 2500); soon(1, 3500).then(() => still ? enter(true) : setTimeout(enter, 900));
  if (still) { walk = 1; onTurn(facing, true); }
  // where a product is on screen, used by the tests
  const find = id => { const it = items.find(i => i.id === id || i.look === id); look.set(0, it.m.position.y, 0); it.g.updateMatrixWorld(); look.applyMatrix4(it.g.matrixWorld).project(camera); return [(look.x + 1) / 2 * canvas.clientWidth, (1 - look.y) / 2 * canvas.clientHeight]; };
  return { go, find, pay, ring, get till() { return till; } };
}

/* A cut-out becomes a body: thick in the middle and closing at its outline, open at the hem.
   Takes an RGBA grid and returns a function giving the depth at a grid position. */
function relief(a, X, Y, mw, mh, round, depth, openTop, soften = 0) {
  const sx = mw / X, sy = mh / Y, d = new Float32Array(X * Y);
  for (let x = 0; x < X; x++) {
    let lo = -1, hi = -1;
    for (let y = 0; y < Y; y++) if (a[(y * X + x) * 4 + 3] > 110) { if (hi < 0) hi = y; lo = y; const v = a[(y * X + x) * 4 + 3]; d[y * X + x] = v > 250 ? 9 : (v - 110) / 145 * sx; }
    if (lo > Y * .55) for (let y = Math.max(0, lo - 4); y < Y; y++) d[y * X + x] = 9;
    if (openTop && hi >= 0 && hi < Y * .1) for (let y = 0; y < hi; y++) d[y * X + x] = 9;
  }
  const see = (x, y, p, q) => { const i = y * X + x, xx = x + p, yy = y + q, out = xx < 0 || xx >= X || (yy < 0 && !openTop); if (yy >= Y || (yy < 0 && openTop)) return; d[i] = Math.min(d[i], (out ? 0 : d[yy * X + xx]) + Math.hypot(p * sx, q * sy)); };
  for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++) if (d[y * X + x]) for (const [p, q] of [[-1, 0], [0, -1], [-1, -1], [1, -1]]) see(x, y, p, q);
  for (let y = Y; y--;) for (let x = X; x--;) if (d[y * X + x]) for (const [p, q] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) see(x, y, p, q);
  let z = d.map(v => { const t = 1 - Math.min(1, v / round); return depth * Math.sqrt(1 - t * t); });
  for (let n = 0; n < (X > 60 ? 5 + soften : 2); n++) z = z.map((v, i) => { if (!v) return 0; const x = i % X, y = i / X | 0; let s = 0, c = 0; for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) if (x + p >= 0 && x + p < X && y + q >= 0 && y + q < Y) { s += z[(y + q) * X + x + p]; c++; } return s / c; });
  return [(x, y) => { x = Math.max(0, Math.min(X - 1.001, x)); y = Math.max(0, Math.min(Y - 1.001, y)); const i = x | 0, j = y | 0, p = x - i, q = y - j; return (z[j * X + i] * (1 - p) + z[j * X + i + 1] * p) * (1 - q) + (z[(j + 1) * X + i] * (1 - p) + z[(j + 1) * X + i + 1] * p) * q; }];
}

/* The outfit on a turntable. Drag to turn it all the way round.
   The shop has front photos only, so the back is made from the same cloth, without buttons or prints. */
function openFigure(canvas, { file, tint, still }) {
  const T = THREE, renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(24, 1, .1, 40), body = new T.Group();
  const sun = new T.DirectionalLight('#fff8ec', .8), side = new T.DirectionalLight('#dfe8ff', .3);
  sun.position.set(-1.6, 2.2, 3); side.position.set(3, 1, -2);
  renderer.localClippingEnabled = true;
  scene.add(body, sun, side, new T.HemisphereLight('#ffffff', '#ece6dd', 2.6));
  const base = new T.Mesh(new T.CylinderGeometry(.56, .58, .07, 72), new T.MeshLambertMaterial({ color: '#f3f0ea' }));
  base.position.y = -.035; scene.add(base);
  const sc = document.createElement('canvas'); sc.width = sc.height = 128;
  const sg = sc.getContext('2d'), rg = sg.createRadialGradient(64, 64, 4, 64, 64, 64);
  rg.addColorStop(0, 'rgba(30,24,18,.5)'); rg.addColorStop(1, 'rgba(30,24,18,0)'); sg.fillStyle = rg; sg.fillRect(0, 0, 128, 128);
  const shadow = new T.Mesh(new T.PlaneGeometry(.86, .5), new T.MeshBasicMaterial({ map: new T.CanvasTexture(sc), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = .002; scene.add(shadow);

  const made = new Map(), U = .84 / 640; // metres in one picture pixel
  const image = name => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = file(worn(name)); });
  // a suit is named with what is worn under it: suit-navy|shirt colour|tie type|tie colour
  const load = name => {
    if (!made.has(name)) {
      const [id, ...worn] = name.split('|');
      made.set(name, (worn.length ? Promise.all([image(id), image(id === 'suit-black' ? 'parts-b' : 'parts-a')]).then(([im, parts]) => underSuit(im, parts, ...worn)) : image(id)).then(im => build(name, im)));
      made.get(name).catch(() => made.delete(name));
    }
    return made.get(name);
  };
  const texture = c => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
  function build(name, im) {
    const kind = /^(jeans|trousers|suitpants)/.test(name) ? 'pants' : /^(oxford|loafer|sneaker)/.test(name) ? 'shoes' : 'top';
    const jacket = name.startsWith('suit-'); // a jacket is the one piece whose shape the photo cannot carry on its own
    const w = im.width, h = im.height, k = kind === 'shoes' ? 255 / w : kind === 'pants' ? 840 / h : 640 / w * (/^hoodie/.test(name) ? .87 : /^shirt/.test(name) ? .88 : 1), mw = w * k * U, mh = h * k * U;
    const X = Math.round(w / 3), Y = Math.round(h / 3), small = document.createElement('canvas'); small.width = X; small.height = Y;
    const q = small.getContext('2d', { willReadFrequently: true }); q.drawImage(im, 0, 0, X, Y);
    const data = q.getImageData(0, 0, X, Y).data;
    // The mesh follows the outline exactly: points just outside are pulled onto it, where front and back meet
    const mesh = (data, solidData = data) => {
    const [z] = relief(solidData, X, Y, mw, mh, kind === 'top' ? (jacket ? .235 : .15) : .085, kind === 'top' ? (jacket ? .142 : .125) : kind === 'pants' ? .076 : .05, kind === 'pants', jacket ? 7 : 0);
    const A = (x, y) => { x = x * X - .5; y = y * Y - .5; const i = Math.floor(x), j = Math.floor(y), p = x - i, t = y - j, v = (m, n) => m < 0 || n < 0 || m >= X || n >= Y ? 0 : data[(n * X + m) * 4 + 3]; return (v(i, j) * (1 - p) + v(i + 1, j) * p) * (1 - t) + (v(i, j + 1) * (1 - p) + v(i + 1, j + 1) * p) * t; };
    const cell = kind === 'shoes' ? 4 : 3, NX = Math.round(w / cell) + 2, NY = Math.round(h / cell) + 2, row = NX + 1, V = row * (NY + 1), pos = new Float32Array(V * 3), uv = new Float32Array(V * 2), rim = new Float32Array(V * 2), inside = new Uint8Array(V), idx = [];
    const way = (x, y) => { // which way the cloth lies from a point on the outline, read over a wide patch so a small step in the photo cannot turn it
      let ex = 0, ey = 0; for (const r of [7, 14]) for (let k = 0; k < 16; k++) { const c = Math.cos(k * Math.PI / 8), s = Math.sin(k * Math.PI / 8), a = A(x + c * r / w, y + s * r / h); ex += c * a; ey += s * a; }
      const l = Math.hypot(ex, ey) || 1; return [ex / l, ey / l];
    };
    const gx = i => (i - 1) / (NX - 2), gy = j => (j - 1) / (NY - 2);
    for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) inside[j * row + i] = A(gx(i), gy(j)) > 140 ? 1 : 0;
    for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
      const n = j * row + i; let x = gx(i), y = gy(j), tx = x, ty = y, d = 0;
      if (inside[n]) d = z(x * X - .5, y * Y - .5);
      else {
        let sx = 0, sy = 0, c = 0;
        for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) {
          const a = i + p, b = j + q; if (a < 0 || b < 0 || a > NX || b > NY || !inside[b * row + a]) continue;
          let lo = 0, hi = 1; for (let k = 0; k < 7; k++) { const m = (lo + hi) / 2; A(x + (gx(a) - x) * m, y + (gy(b) - y) * m) > 140 ? hi = m : lo = m; }
          sx += x + (gx(a) - x) * hi; sy += y + (gy(b) - y) * hi; c++;
        }
        if (c) {
          x = sx / c; y = sy / c; const [ex, ey] = way(x, y);
          tx = x + ex * 5 / w; ty = y + ey * 5 / h; rim[n * 2] = -ex; rim[n * 2 + 1] = ey; // colour comes from just inside the edge
          if (kind !== 'shoes' && ey < 0 && y > .6) { const t = Math.max(0, Math.min(1, (Math.abs(ey) - .45) / .4)); const near = Math.min(A(x - 14 / w, ty), A(x + 14 / w, ty)) / 255; const o = t * t * (3 - 2 * t) * near; d = z(x * X - .5, ty * Y - .5) * (jacket ? .42 + o * .58 : o); } // hems and waist stay open; a jacket's hem and cuffs keep some roll, or they read as cut off
          if (solidData !== data && x > .3 && x < .7 && y > .4) d = z(tx * X - .5, ty * Y - .5); // a jacket's front edges hang clear of the trousers
        }
      }
      pos[n * 3] = (x - .5) * mw; pos[n * 3 + 1] = (.5 - y) * mh; pos[n * 3 + 2] = d; uv[n * 2] = tx; uv[n * 2 + 1] = 1 - ty;
    }
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = j * row + i, b = a + 1, c = a + row, d = c + 1; for (const t of [[a, c, b], [c, d, b]]) if (t.some(n => inside[n])) idx.push(...t); }
    if (kind === 'top') { // even out the outline and the swell, so a turned sleeve has no steps
      const live = new Uint8Array(V); for (const n of idx) live[n] = 1;
      for (let k = 0; k < (jacket ? 11 : 6); k++) {
        const P = pos.slice();
        for (let j = 1; j < NY; j++) for (let i = 1; i < NX; i++) {
          const n = j * row + i; if (!live[n]) continue; const edge = !inside[n]; let a = 0, b = 0, c = 0, s = 0;
          for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const m = n + q * row + p; if (!live[m] || (edge && inside[m])) continue; a += P[m * 3]; b += P[m * 3 + 1]; c += P[m * 3 + 2]; s++; }
          if (edge) { if (s < 3) continue; pos[n * 3] = (P[n * 3] + a / s) / 2; pos[n * 3 + 1] = (P[n * 3 + 1] + b / s) / 2; }
          pos[n * 3 + 2] = (P[n * 3 + 2] + c / s) / 2;
        }
      }
    }
    return { pos, uv, rim, idx, V, A };
    };
    // Trousers are two smooth legs that run together at the hips, so their sides stay clean from every angle
    const legs = () => {
      const full = document.createElement('canvas'); full.width = w; full.height = h; const f = full.getContext('2d', { willReadFrequently: true }); f.drawImage(im, 0, 0);
      const px = f.getImageData(0, 0, w, h).data, a = (x, y) => px[(y * w + x) * 4 + 3];
      const cut = (x, y, s) => { const p = a(x, y), o = x - s < 0 || x - s >= w ? 0 : a(x - s, y); return x + .5 - s * .5 - s * Math.max(0, Math.min(1, (p - 128) / Math.max(1, p - o) )) ; }; // the edge between two pixels
      const E = [];
      for (let y = 0; y < h; y++) {
        let l = 0, m = w - 1; while (l < w && a(l, y) < 128) l++; while (m > 0 && a(m, y) < 128) m--;
        if (l >= m) { E.push(null); continue; }
        let best = 0, i0 = 0, i1 = 0, s = -1; for (let x = w * .25 | 0; x < w * .75; x++) { if (a(x, y) < 128) { if (s < 0) s = x; if (x - s + 1 > best) { best = x - s + 1; i0 = s; i1 = x; } } else s = -1; }
        E.push([cut(l, y, 1), y > h * .2 && best > 1 ? cut(i0 - 1, y, -1) : null, y > h * .2 && best > 1 ? cut(i1 + 1, y, 1) : null, cut(m, y, -1)]);
      }
      let y0 = E.findIndex(e => e), fork = E.findIndex(e => e && e[1] !== null), bot = [0, 1].map(k => { let v = h - 1; while (v > fork && !(E[v] && E[v][1] !== null && E[v][k * 2 + 1] - E[v][k * 2] > w * .2)) v--; return v; });
      const px1 = 840 / h, mid = (E[fork][1] + E[fork][2]) / 2, N = 24, M = 150, pos = [], uv = [], idx = [], rim = [];
      const arc = (t, p) => Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), p)), 1 / p);
      for (const leg of [0, 1]) {
        const from = pos.length / 3;
        for (let j = 0; j <= M; j++) {
          const y = y0 + (bot[leg] - y0) * j / M, e = E[Math.round(y)] || E[Math.min(...bot)], two = e[1] !== null && y >= fork, lo = leg ? (two ? e[2] : mid) : e[0], hi = leg ? e[3] : (two ? e[1] : mid);
          const near = Math.max(0, Math.min(1, (y - fork + h * .16) / (h * .2))), k = near * near * (3 - 2 * near), hw = (e[3] - e[0]) / 2, hc = (e[3] + e[0]) / 2;
          for (let i = 0; i <= N; i++) {
            const s = -Math.cos(Math.PI * i / N), x = (lo + hi) / 2 + (hi - lo) / 2 * s;
            const hip = arc((x - hc) / hw, 2.3) * .076, one = arc(s, 2) * Math.min(.076, (hi - lo) / 2 * px1 * U * 1.02);
            pos.push((x / w - .5) * mw, (.5 - y / h) * mh, hip * (1 - k) + one * k);
            const inset = Math.max(lo + (leg && !two ? 0 : 3), Math.min(hi - (!leg && !two ? 0 : 3), x)); uv.push(inset / w, 1 - Math.min(y, bot[leg] - 3) / h);
            const side = i === 0 && (two || !leg) ? -1 : i === N && (two || leg) ? 1 : 0; rim.push(side, 0);
          }
        }
        for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const p = from + j * (N + 1) + i, q = p + N + 1; idx.push(p, q, p + 1, q, q + 1, p + 1); }
      }
      return { pos: new Float32Array(pos), uv: new Float32Array(uv), rim, idx, V: pos.length / 3, A: null };
    };
    let full = data;
    if (name.startsWith('suit-')) { // the jacket's fronts are cut away, its back is not
      full = data.slice(); let low = 0;
      for (let y = 0; y < Y; y++) for (let x = X * .3 | 0; x < X * .7; x++) if (data[(y * X + x) * 4 + 3] > 200) low = y;
      for (let y = Y * .4 | 0; y < low - 3; y++) for (let x = X * .3 | 0; x < X * .7; x++) full[(y * X + x) * 4 + 3] = 255;
    }
    const front = kind === 'pants' ? legs() : mesh(data, full), back = full === data ? front : mesh(full), { A } = front;
    const g = new T.Group();
    const shell = (map, dir) => {
      const { pos, uv, rim, idx, V } = dir > 0 ? front : back;
      const geo = new T.BufferGeometry(), P = pos.slice();
      if (dir < 0) for (let i = 2; i < P.length; i += 3) P[i] *= -.85;
      geo.setAttribute('position', new T.BufferAttribute(P, 3)); geo.setAttribute('uv', new T.BufferAttribute(uv, 2));
      geo.setIndex(dir > 0 ? idx : idx.map((v, k) => idx[k % 3 === 1 ? k + 1 : k % 3 === 2 ? k - 1 : k]));
      geo.computeVertexNormals();
      const n = geo.attributes.normal;
      for (let i = 0; i < V; i++) if ((rim[i * 2] || rim[i * 2 + 1]) && !P[i * 3 + 2]) {
        if (!jacket) { n.setXYZ(i, rim[i * 2], rim[i * 2 + 1], 0); continue; }
        const x = rim[i * 2] * .72 + n.getX(i) * .28, y = rim[i * 2 + 1] * .72 + n.getY(i) * .28, z = n.getZ(i) * .28;
        const l = Math.hypot(x, y, z) || 1; n.setXYZ(i, x / l, y / l, z / l);
      }
      g.add(new T.Mesh(geo, new T.MeshLambertMaterial({ map, side: T.DoubleSide })));
    };
    const face = texture(im); shell(face, 1); shell(kind === 'shoes' ? face : texture(plain(im, kind, name.startsWith('suit-'))), -1);
    g.position.y = kind === 'top' ? 1370 * U - mh / 2 + (/^(hoodie|shirt)/.test(name) ? .012 : 0) : kind === 'pants' ? (1370 - 390) * U - mh / 2 : .012 + mh / 2;
    let hem = 0; if (kind === 'top') for (let y = 0; y < Y; y++) if (A(.4, y / Y) > 140) hem = g.position.y + mh / 2 - y / Y * mh;
    return { g, y: g.position.y, name, kind, puff: 0, hem, suit: name.startsWith('suit') };
  }
  function plain(im, kind, suit) { // the back: the garment's own cloth and sleeve folds, without what only the front has
    const c = document.createElement('canvas'), w = c.width = im.width, h = c.height = im.height, g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(im, 0, 0);
    const D = g.getImageData(0, 0, w, h), a = D.data, pick = [[], [], []];
    const lum = i => a[i] * .3 + a[i + 1] * .59 + a[i + 2] * .11;
    for (let y = h * .45 | 0; y < h * .75; y += 3) for (const f of kind === 'pants' ? [.25, .3, .7, .75] : [.3, .33, .67, .7]) { const i = (y * w + (w * f | 0)) * 4; if (a[i + 3] > 240) for (let n = 0; n < 3; n++) pick[n].push(a[i + n]); }
    const col = pick.map(v => v.sort((p, q) => p - q)[v.length >> 1] || 128), L = Math.max(8, col[0] * .3 + col[1] * .59 + col[2] * .11);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, bare = a[i + 3] < 200;
      a[i + 3] = 255;
      const u = Math.abs(x / w - .5), far = kind === 'pants' ? (y < h * .3 ? Math.min(1, Math.max(0, (u - .3) / .1)) : 1) : y < h * .3 ? 0 : Math.min(1, Math.max(0, (u - .27) / .07));
      const s = 1 + (Math.max(.7, Math.min(1.12, bare ? 1 : lum(i) / L)) - 1) * far + Math.sin(x * .9) * Math.sin(y * 1.1) * .008;
      const seam = suit && u < .0016 ? .86 : 1; // only a jacket has a seam down its back
      for (let n = 0; n < 3; n++) a[i + n] = Math.min(255, col[n] * s * seam);
    }
    g.putImageData(D, 0, 0);
    return c;
  }
  let parts = [], turn = 0, speed = 0, drag = null, on = false, raf = 0, last = 0, ask = 0, intro = 0, home = false, lift = 0, up = 0, waist = null;
  // `piece` is what was just chosen: for trousers the top rides up to the waistband, so all of them are seen
  async function show(l, fresh, piece) {
    const my = ++ask, suit = l.top.startsWith('suit-');
    const top = suit ? [l.top, tint(l.shirt), l.tie ? l.tie.split('-')[0] : 'none', l.tie ? tint(l.tie) : ''].join('|') : l.top;
    const list = await Promise.all([suit ? 'suitpants-' + l.top.split('-')[1] : l.pants, l.shoes, top].map(load)).catch(() => null);
    if (!list || my !== ask) return; // a newer choice has replaced this one
    const had = parts; parts = list;
    had.forEach(p => {
      if (list.includes(p)) return;
      body.remove(p.g);
      if (p.name.includes('|')) { made.delete(p.name); p.g.traverse(m => { if (m.isMesh) { m.material.map.dispose(); m.material.dispose(); m.geometry.dispose(); } }); } // too many shirt and tie pairs to keep
    });
    list.forEach(p => body.add(p.g));
    list.forEach(p => { if (p.kind !== 'shoes' && (fresh || !had.includes(p))) p.puff = 0; });
    waist = suit ? null : new T.Plane(new T.Vector3(0, -1, 0), 0); waist && (waist.hem = list[2].hem + (l.top.startsWith('shirt') ? .07 : .02));
    up = piece === 'pants' && !suit ? Math.max(0, (1370 - 390) * U - .012 - list[2].hem) : 0;
    list[0].g.traverse(m => { if (m.material) m.material.clippingPlanes = waist && [waist]; }); // no waistband showing between shirt and sleeve
    if (fresh || !had.length) { intro = 1; turn = speed = 0; }
    else if (had.some(p => !list.includes(p)) && Math.cos(turn) < .5) { home = true; speed = 0; } // turn back so the new piece is seen
    wake();
  }
  function frame(t) {
    raf = 0;
    const dt = Math.min(.05, last ? (t - last) / 1000 : .016); last = t;
    if (!drag) { turn += speed * dt; speed *= Math.exp(-dt * 3.2); if (Math.abs(speed) < .02) speed = 0; }
    if (home) { const to = Math.round(turn / 6.2832) * 6.2832; turn = still || Math.abs(to - turn) < .01 ? to : turn + (to - turn) * (1 - Math.exp(-dt * 5)); if (turn === to) home = false; }
    if (intro) intro = still ? 0 : Math.max(0, intro - dt / 1.3);
    const a = turn - intro * intro * intro * 1.1 - .22;
    body.rotation.y = a;
    if (lift !== up) { lift = still || Math.abs(up - lift) < .001 ? up : lift + (up - lift) * (1 - Math.exp(-dt * 6)); fit(true); }
    if (waist) waist.constant = waist.hem + lift;
    for (const p of parts) if (p.kind === 'top') p.g.position.y = p.y + lift;
    let filling = false;
    for (const p of parts) if (p.kind !== 'shoes') { // cloth arrives flat, as it hung on the rail, and fills out as if a body stepped into it
      if (p.puff < 1) { p.puff = still ? 1 : Math.min(1, p.puff + dt / .95); filling ||= p.puff < 1; }
      const v = p.puff, e = 1 - Math.pow(1 - v, 3) * Math.cos(v * 7.5);
      p.g.scale.set(1 + .035 * (1 - e), 1, .05 + .95 * e);
    }
    for (const p of parts) if (p.kind === 'shoes') p.g.rotation.y = -a + Math.sin(a) * .5; // photographed from one angle, so they follow only a little
    renderer.render(scene, camera);
    if (on && (speed || intro || drag || home || filling || lift !== up)) wake(); else last = 0;
  }
  function wake() { if (on && !raf) raf = requestAnimationFrame(frame); }
  function fit(only) {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    if (only !== true) renderer.setPixelRatio(Math.min(2, Math.max(1.5, devicePixelRatio || 1))), renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const d = Math.max(2.02 + lift, 1.24 / camera.aspect) / (2 * Math.tan(Math.PI / 15));
    camera.position.set(0, 1.12 + lift / 2, d); camera.lookAt(0, .89 + lift / 2, 0); camera.updateProjectionMatrix(); wake();
  }
  canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, t: e.timeStamp }; speed = 0; home = false; canvas.setPointerCapture(e.pointerId); wake(); });
  canvas.addEventListener('pointermove', e => {
    if (!drag) return;
    const by = (e.clientX - drag.x) * .011, ms = Math.max(8, e.timeStamp - drag.t);
    turn += by; speed = speed * .6 + Math.max(-7, Math.min(7, by / ms * 1000)) * .4; drag = { x: e.clientX, t: e.timeStamp };
  });
  const drop = e => { if (drag && (still || e.timeStamp - drag.t > 90)) speed = 0; drag = null; wake(); };
  canvas.addEventListener('pointerup', drop); canvas.addEventListener('pointercancel', drop);
  canvas.addEventListener('keydown', e => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { if (still) turn += d * .5; else speed = d * 2; wake(); } });
  new ResizeObserver(fit).observe(canvas);
  return { show, puff() { parts.forEach(p => { if (p.kind !== 'shoes') p.puff = 0; }); wake(); }, play(v) { on = v; last = 0; wake(); }, set turn(v) { turn = v; wake(); }, get turn() { return turn; } };
}

/* Paints a shirt and a tie into a suit's photo. `parts` holds two pictures side by side, for the area that starts at (150, 20):
   left: tie area, shirt area, shirt shading without the tie. Right: tie shading, pocket square area. */
/* The shirt shows again at the wrists, below the area the mask traces, so the cuffs are
   found by their own whiteness and taken to the shirt's colour, keeping their light and shade. */
function cuffs(g, W, H, S) {
  const y0 = Math.round(H * .82), D = g.getImageData(0, y0, W, H - y0), a = D.data;
  for (let i = 0; i < a.length; i += 4) {
    if (a[i + 3] < 170) continue;
    const r = a[i], gr = a[i + 1], b = a[i + 2], lo = Math.min(r, gr, b), hi = Math.max(r, gr, b);
    if (lo < 150 || hi - lo > 42) continue; // only cloth that is near white and near grey
    const k = Math.min(1.25, lo / 205);
    for (let j = 0; j < 3; j++) a[i + j] = Math.min(255, S[j] * k + (255 - S[j]) * (hi - lo) / 255 * .5);
  }
  g.putImageData(D, 0, y0);
}

function underSuit(im, parts, shirt, kind, tie) {
  const X = 150, Y = 20, W = parts.width / 2, H = parts.height, c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
  const g = c.getContext('2d', { willReadFrequently: true }), k = document.createElement('canvas'); k.width = parts.width; k.height = H;
  const q = k.getContext('2d', { willReadFrequently: true }); q.drawImage(parts, 0, 0); g.drawImage(im, 0, 0);
  const M = q.getImageData(0, 0, parts.width, H).data, D = g.getImageData(X, Y, W, H), a = D.data;
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), S = rgb(shirt), N = kind === 'none' ? S : rgb(tie), long = kind !== 'none' && kind !== 'bow';
  const light = N[0] * .3 + N[1] * .59 + N[2] * .11 > 120, F = N.map(v => light ? v * .35 : v + (255 - v) * .72); // stripes and dots
  let kx = 0, ky = 0, n = 0, y0 = H;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (M[(y * W * 2 + x) * 4] > 200 && y < y0 + 26) { if (y < y0) y0 = y; kx += x; ky += y; n++; }
  kx /= n || 1; ky /= n || 1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4, m = (y * W * 2 + x) * 4, ms = M[m + 1] / 255, mt = long ? M[m] / 255 : 0, mp = M[m + W * 4 + 1] / 255;
    if (!ms && !mt && !mp) continue;
    const s = M[m + 2] / 250, t = Math.min(1.5, M[m + W * 4] / 127), weave = 1 + (((x >> 1) + (y >> 1)) % 2 ? .05 : -.05);
    let C = N;
    if (mt && kind === 'tiestripe' && (x + y * .8) % 24 < 6) C = F;
    if (mt && kind === 'tiedot') { const v = Math.floor(y / 11), dx = (x + (v % 2) * 7) % 14 - 7, dy = y % 11 - 5; if (dx * dx + dy * dy < 5) C = F; }
    for (let j = 0; j < 3; j++) {
      let v = a[i + j];
      v += (S[j] * s + 26 * (s - .72) - v) * ms;
      v += (C[j] * (.3 + .7 * t) * weave + 8 * t - v) * mt;
      v += (N[j] * (.3 + .7 * t) - v) * mp;
      a[i + j] = v;
    }
  }
  g.putImageData(D, X, Y);
  cuffs(g, c.width, c.height, S); // the cuffs show below the sleeves, past the traced area
  if (long) return c;
  // no long tie: the shirt's button line shows
  const dark = S[0] + S[1] + S[2] < 240, line = dark ? 'rgba(255,255,255,.16)' : 'rgba(40,46,60,.26)', bx = X + kx, by = Y + ky, end = Y + 296;
  const at = y => bx + (y - by) * .062;
  g.save(); g.lineWidth = 1; g.strokeStyle = line;
  for (const o of [-6, 6]) { g.beginPath(); g.moveTo(at(by) + o, by - 2); const stop = end - 22 - Math.abs(o); g.lineTo(at(stop) + o * .7, stop); g.stroke(); }
  for (let y = by + (kind === 'bow' ? 42 : 2); y < end - 24; y += 46) {
    g.fillStyle = dark ? '#55565c' : '#fdfdfb'; g.strokeStyle = 'rgba(40,46,60,.5)';
    g.beginPath(); g.arc(at(y), y, 3, 0, 7); g.fill(); g.stroke();
  }
  if (kind === 'bow') {
    const css = f => `rgb(${N.map(v => Math.round(Math.min(255, v * f + (f > 1 ? 16 : 0)))).join()})`;
    g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 5; g.shadowOffsetY = 3;
    for (const d of [-1, 1]) {
      const l = g.createLinearGradient(bx, 0, bx + d * 50, 0); l.addColorStop(0, css(.45)); l.addColorStop(.3, css(.95)); l.addColorStop(.7, css(1.12)); l.addColorStop(1, css(.8));
      g.fillStyle = l; g.beginPath(); g.moveTo(bx + d * 4, by - 6);
      g.bezierCurveTo(bx + d * 18, by - 13, bx + d * 34, by - 20, bx + d * 47, by - 17); g.quadraticCurveTo(bx + d * 52, by, bx + d * 47, by + 19);
      g.bezierCurveTo(bx + d * 34, by + 20, bx + d * 18, by + 13, bx + d * 4, by + 7); g.fill();
    }
    g.shadowBlur = 0; g.shadowOffsetY = 0; g.strokeStyle = 'rgba(0,0,0,.28)';
    for (const d of [-1, 1]) for (const o of [-4, 4]) { g.beginPath(); g.moveTo(bx + d * 9, by + o * .6); g.quadraticCurveTo(bx + d * 20, by + o, bx + d * 29, by + o * 1.9); g.stroke(); }
    const l = g.createLinearGradient(bx - 8, 0, bx + 8, 0); l.addColorStop(0, css(.7)); l.addColorStop(.45, css(1.15)); l.addColorStop(1, css(.65));
    g.fillStyle = l; g.beginPath(); g.roundRect ? g.roundRect(bx - 8, by - 10, 16, 21, 4) : g.rect(bx - 8, by - 10, 16, 21); g.fill();
  }
  g.restore();
  return c;
}
