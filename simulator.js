// Robot Lab V23 · simulator and controls. No build or server-side code required.
"use strict";

/* V14 presentation layer: responsive drawer, touch-friendly controls and quick manual mechanism buttons. */
(() => {
  const $ = (id) => document.getElementById(id),
    body = document.body,
    workspace = $("workspace"),
    drawer = $("toolDrawer"),
    backdrop = $("drawerBackdrop");
  const sections = { Demos: "Demos", Parts: "Parts", View: "Settings" };
  let active = null,
    lastButton = null;
  const mobile = () =>
    matchMedia(
      "(max-width:760px), (pointer:coarse), (max-width:1000px) and (max-height:520px) and (orientation:landscape)",
    ).matches || body.classList.contains("portrait");
  function closeTools(restore = false) {
    const old = lastButton;
    active = null;
    drawer.hidden = true;
    backdrop.hidden = true;
    workspace.classList.remove("drawer-open");
    for (const key of Object.keys(sections)) $("open" + key).setAttribute("aria-expanded", "false");
    if (restore && old) old.focus({ preventScroll: true });
  }
  function openTools(key, force = false) {
    if (active === key) {
      if (!force) closeTools(true);
      return;
    }
    active = key;
    lastButton = $("open" + key);
    for (const k of Object.keys(sections)) {
      $("panel" + k).hidden = k !== key;
      $("open" + k).setAttribute("aria-expanded", String(k === key));
    }
    $("drawerTitle").textContent = sections[key];
    drawer.hidden = false;
    backdrop.hidden = !mobile();
    workspace.classList.add("drawer-open");
    $("drawerBody").scrollTop = 0;
  }
  for (const key of Object.keys(sections)) $("open" + key).addEventListener("click", () => openTools(key));
  $("drawerClose").addEventListener("click", () => closeTools(true));
  backdrop.addEventListener("click", () => closeTools(true));
  window.addEventListener("resize", () => {
    if (active) backdrop.hidden = !mobile();
  });
  const closeOnClick = new Set([
    "freeDemo",
    "freeDrive",
    "skillDemo",
    "skill2Demo",
    "skill3Demo",
    "armDemo",
    "shootDemo",
    "reloadDemo",
    "play",
    "showAll",
    "zoomPart",
    "soloPart",
    "isolate",
    "front",
    "side",
    "rear",
    "top",
    "reset",
    "cutaway",
    "explode",
    "wide",
    "clean",
    "portrait",
  ]);
  document.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (
      closeOnClick.has(b.id) ||
      ["studio", "field", "follow"].includes(b.id) ||
      (b.classList.contains("tab") && mobile())
    )
      closeTools();
  });
  $("maxExit").addEventListener("click", () => {
    body.classList.remove("wide");
    $("wide").setAttribute("aria-pressed", "false");
  });
  $("recordExit").addEventListener("click", () => body.classList.remove("clean"));
  $("stage").addEventListener("pointerdown", () => {
    if (body.classList.contains("clean")) {
      $("recordExit").classList.add("revealed");
      clearTimeout(window.__recordReveal);
      window.__recordReveal = setTimeout(() => $("recordExit").classList.remove("revealed"), 2200);
    }
  });
  $("refZoom").addEventListener("click", () => {
    const on = $("refBody").classList.toggle("enlarged");
    $("refZoom").setAttribute("aria-pressed", String(on));
    $("refZoom").textContent = on ? "Fit" : "Zoom";
  });
  $("refDialog").addEventListener("close", () => {
    $("refBody").classList.remove("enlarged");
    $("refZoom").setAttribute("aria-pressed", "false");
    $("refZoom").textContent = "Zoom";
  });
  window.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Escape" && active && !$("refDialog").open) {
        e.stopImmediatePropagation();
        e.preventDefault();
        closeTools(true);
      }
    },
    true,
  );
  window.robotLabUI = {
    mobile,
    closeTools,
    openTools,
    transport(on) {
      $("transport").hidden = !on;
    },
    recordExit() {
      body.classList.remove("clean");
    },
    markDemo(id, seconds) {
      const el = $(id);
      if (!el || !Number.isFinite(seconds)) return;
      const sub = el.querySelector(".demoCopy small");
      if (sub) sub.textContent = sub.textContent + " · " + seconds.toFixed(1) + "s";
    },
  };
})();

(() => {
  const loading = document.getElementById("loading");
  try {
    const THREE = window.THREE;
    if (!THREE) throw new Error("Keep three.js in the same folder as index.html.");
    const $ = (id) => document.getElementById(id),
      stage = $("stage");
    const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
      Y = V(0, 1, 0),
      Z = V(0, 0, 1),
      X = V(1, 0, 0);
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
      mix = (a, b, t) => a + (b - a) * t;
    const ease = (t) => {
      t = clamp(t, 0, 1);
      return t * t * (3 - 2 * t);
    };
    const easeOut = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#f2f3f4");
    const camera = new THREE.PerspectiveCamera(38, 1, 0.08, 1600);
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
    renderer.setPixelRatio(
      Math.min(
        window.devicePixelRatio || 1,
        matchMedia("(max-width:760px), (pointer:coarse)").matches ? 1.25 : 1.8,
      ),
    );
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.91;
    renderer.domElement.setAttribute("aria-label", "Rotate robot with drag; zoom with mouse wheel");
    stage.prepend(renderer.domElement);
    scene.add(new THREE.HemisphereLight(0xffffff, 0xb9bdc5, 1.55));
    const sun = new THREE.DirectionalLight(0xffffff, 2.7);
    sun.position.set(28, 48, 32);
    sun.castShadow = true;
    sun.shadow.mapSize.set(
      matchMedia("(max-width:760px), (pointer:coarse)").matches ? 1024 : 2048,
      matchMedia("(max-width:760px), (pointer:coarse)").matches ? 1024 : 2048,
    );
    sun.shadow.camera.left = -48;
    sun.shadow.camera.right = 48;
    sun.shadow.camera.top = 48;
    sun.shadow.camera.bottom = -48;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 140;
    sun.shadow.normalBias = 0.045;
    sun.shadow.bias = -0.0001;
    scene.add(sun);
    const fill = new THREE.DirectionalLight(0xf1f5ff, 1.05);
    fill.position.set(-32, 24, -26);
    scene.add(fill);
    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(680, 0.2, 680),
      new THREE.ShadowMaterial({ color: 0x657387, opacity: 0.18, depthWrite: false }),
    );
    floor.position.y = -0.14;
    floor.receiveShadow = true;
    scene.add(floor);
    const mat = (color, roughness = 0.55, metalness = 0.04, other = {}) =>
      new THREE.MeshStandardMaterial({ color, roughness, metalness, ...other });
    /* Procedural VEX IQ-style part library. Model coordinates are approximate pitch units.
   All robot geometry is generated by primitives, extruded part profiles and procedural meshes; no external model or image texture.
   A record is a recognizable physical component, not an exact BOM item. */
    const M = {
      red: mat(0xd61928),
      blue: mat(0x087fcb, 0.44),
      gray: mat(0x929496, 0.56),
      dark: mat(0x45484b, 0.56),
      light: mat(0xb8babb, 0.52),
      white: mat(0xe2e4e1),
      black: mat(0x202327, 0.74),
      rubber: mat(0x16191c, 0.92),
      orange: mat(0xf37820, 0.57),
      yellow: mat(0xcddd16, 0.42),
      green: mat(0x20b25f),
      steel: mat(0xbdc4c8, 0.32, 0.68),
      motor: mat(0x85898d, 0.55),
      screen: mat(0x238ed1, 0.35, 0.05, { emissive: 0x14658f, emissiveIntensity: 0.45 }),
      recess: mat(0x33383c, 0.9),
      clear: mat(0xd7e8f0, 0.22, 0, {
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
      clearEdge: mat(0xe1e7eb, 0.62, 0, { transparent: true, opacity: 0.72, depthWrite: false }),
      purple: mat(0xb431a1),
      led: mat(0xffd0e5, 0.35, 0, { emissive: 0xff4c9a, emissiveIntensity: 0.8 }),
      tan: mat(0xd6aa56, 0.82),
      cord: mat(0x24282b, 0.93),
    };
    const geomCache = new Map();
    const records = [];
    let activeModule = null;
    const qn = (n) => Math.round(n * 1000) / 1000;
    function geometry(key, make) {
      if (!geomCache.has(key)) geomCache.set(key, make());
      return geomCache.get(key);
    }
    function mesh(g, geo, m, p, q) {
      const o = new THREE.Mesh(geo, m);
      o.position.copy(p);
      if (q) o.quaternion.copy(q);
      o.castShadow = !m.transparent && m !== M.recess;
      o.receiveShadow = !m.transparent;
      g.add(o);
      return o;
    }
    function box(g, w, h, d, p, m, q) {
      w = qn(w);
      h = qn(h);
      d = qn(d);
      return mesh(
        g,
        geometry(`b:${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)),
        m,
        p,
        q,
      );
    }
    function cyl(g, r, h, p, m, axis = Y, segments = 20, rTop = r) {
      r = qn(r);
      h = qn(h);
      rTop = qn(rTop);
      const q = new THREE.Quaternion().setFromUnitVectors(Y, axis.clone().normalize());
      return mesh(
        g,
        geometry(`c:${r},${rTop},${h},${segments}`, () => new THREE.CylinderGeometry(rTop, r, h, segments)),
        m,
        p,
        q,
      );
    }
    function ring(g, r, t, p, m, axis = Z, arc = Math.PI * 2) {
      r = qn(r);
      t = qn(t);
      const q = new THREE.Quaternion().setFromUnitVectors(Z, axis.clone().normalize());
      return mesh(
        g,
        geometry(`t:${r},${t},${arc}`, () => new THREE.TorusGeometry(r, t, 8, 18, arc)),
        m,
        p,
        q,
      );
    }
    function rod(g, a, b, r, m, segments = 12) {
      const d = b.clone().sub(a);
      return cyl(g, r, d.length(), a.clone().add(b).multiplyScalar(0.5), m, d, segments);
    }
    function item(g, name, kind, description, p = V(), q) {
      const o = new THREE.Group();
      o.position.copy(p);
      if (q) o.quaternion.copy(q);
      g.add(o);
      const rec = { id: records.length + 1, name, kind, description, group: o, module: activeModule };
      o.userData.record = rec;
      rec.evidence = "Photo / drawing inference";
      records.push(rec);
      return o;
    }
    function basis(a, b, normal) {
      const z = b.clone().sub(a).normalize(),
        y = normal.clone().addScaledVector(z, -normal.dot(z));
      if (y.lengthSq() < 0.001) y.copy(Y).addScaledVector(z, -Y.dot(z));
      if (y.lengthSq() < 0.001) y.copy(X).addScaledVector(z, -X.dot(z));
      y.normalize();
      const x = y.clone().cross(z).normalize();
      return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
    }
    // V6 molded-part library. 1 pitch = 12.7 mm. All geometry is generated here, not imported.
    // Source drawing nominal sizes are stored in each record; guessed dimensions are explicitly labeled.
    const PITCH_MM = 12.7;
    function roundedPath(w, l, r, PathClass = THREE.Shape) {
      const p = new PathClass(),
        x = w / 2,
        z = l / 2;
      r = Math.min(r, x - 0.005, z - 0.005);
      p.moveTo(-x + r, -z);
      p.lineTo(x - r, -z);
      p.quadraticCurveTo(x, -z, x, -z + r);
      p.lineTo(x, z - r);
      p.quadraticCurveTo(x, z, x - r, z);
      p.lineTo(-x + r, z);
      p.quadraticCurveTo(-x, z, -x, z - r);
      p.lineTo(-x, -z + r);
      p.quadraticCurveTo(-x, -z, -x + r, -z);
      p.closePath();
      return p;
    }
    function circlePath(x, z, r) {
      const p = new THREE.Path();
      p.absarc(x, z, r, 0, Math.PI * 2, true);
      return p;
    }
    function flatShape(shape, h) {
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: h,
        steps: 1,
        bevelEnabled: false,
        curveSegments: 6,
      });
      geo.rotateX(-Math.PI / 2);
      geo.translate(0, -h / 2, 0);
      return geo;
    }
    function roundBlock(g, w, h, d, p, m, r = 0.18) {
      const geo = geometry(`round:${qn(w)},${qn(h)},${qn(d)},${qn(r)}`, () =>
        flatShape(roundedPath(w, d, r), h),
      );
      return mesh(g, geo, m, p);
    }
    function annularGeometry(outer, inner, h) {
      return geometry(`ann:${qn(outer)},${qn(inner)},${qn(h)}`, () => {
        const sh = new THREE.Shape();
        sh.absarc(0, 0, outer, 0, Math.PI * 2, false);
        sh.holes.push(circlePath(0, 0, inner));
        return flatShape(sh, h);
      });
    }
    function annular(g, outer, inner, h, p, m, axis = Y) {
      return mesh(
        g,
        annularGeometry(outer, inner, h),
        m,
        p,
        new THREE.Quaternion().setFromUnitVectors(Y, axis.clone().normalize()),
      );
    }
    function combineLocal(geometries) {
      const list = geometries.map((x) => {
        const o = new THREE.Mesh(x.geo);
        o.position.copy(x.p || V());
        if (x.q) o.quaternion.copy(x.q);
        return o;
      });
      return mergePrimitiveMeshes(list);
    }
    function beamGeometry(rows, cols, h) {
      return geometry(`iq6-beam:${rows}x${cols}:${qn(h)}`, () => {
        const w = rows - 0.035,
          l = cols - 0.035,
          outerR = 0.46,
          holes = [];
        for (let i = 0; i < rows; i++)
          for (let j = 0; j < cols; j++)
            holes.push({ x: i - (rows - 1) / 2, z: j - (cols - 1) / 2, r: 0.165, boss: 0.265 });
        // The staggered half-pitch central holes are prominent in the actual 2-wide and 4-wide parts.
        for (let i = 0; i < rows - 1; i++)
          for (let j = 0; j < cols - 1; j++)
            holes.push({ x: i - (rows - 2) / 2, z: j - (cols - 2) / 2, r: 0.151, boss: 0.232 });
        const sh = roundedPath(w, l, outerR);
        for (const o of holes) sh.holes.push(circlePath(o.x, -o.z, o.r));
        const shell = roundedPath(w, l, outerR);
        shell.holes.push(roundedPath(w - 0.13, l - 0.13, outerR - 0.065, THREE.Path));
        const meshes = [{ geo: flatShape(sh, 0.105) }, { geo: flatShape(shell, h) }];
        for (const a of holes) meshes.push({ geo: annularGeometry(a.boss, a.r, h), p: V(a.x, 0, a.z) });
        // Recessed structural web and raised injection-molded diagonal ribs, rather than disconnected torus chains.
        function rib(a, b) {
          const d = V(b.x - a.x, 0, b.z - a.z),
            dist = d.length();
          if (dist < 0.001) return;
          const ra = a.boss || 0,
            rb = b.boss || 0;
          if (dist < ra + rb + 0.04) return;
          d.normalize();
          const A = V(a.x, 0, a.z).addScaledVector(d, ra - 0.03),
            B = V(b.x, 0, b.z).addScaledVector(d, -rb + 0.03);
          const len = A.distanceTo(B);
          if (len < 0.03) return;
          const q = new THREE.Quaternion().setFromUnitVectors(Z, d);
          for (const sign of [-1, 1]) {
            const p = A.clone().add(B).multiplyScalar(0.5);
            p.y = sign * (h / 2 - 0.12);
            meshes.push({
              geo: geometry(`rib:${qn(len)}`, () => new THREE.BoxGeometry(0.092, 0.22, qn(len))),
              p,
              q,
            });
          }
        }
        for (let i = 0; i < holes.length; i++) {
          const a = holes[i];
          for (let j = i + 1; j < holes.length; j++) {
            const b = holes[j],
              d = Math.hypot(a.x - b.x, a.z - b.z);
            if (d > 0.69 && d < 1.04) rib(a, b);
          }
          if (Math.abs(a.x) > w / 2 - 0.58) {
            const side = Math.sign(a.x) || 1;
            rib(a, { x: side * (w / 2 - 0.06), z: a.z + 0.16, boss: 0 });
            rib(a, { x: side * (w / 2 - 0.06), z: a.z - 0.16, boss: 0 });
          }
          if (Math.abs(a.z) > l / 2 - 0.58) {
            const side = Math.sign(a.z) || 1;
            rib(a, { x: a.x + 0.15, z: side * (l / 2 - 0.06), boss: 0 });
            rib(a, { x: a.x - 0.15, z: side * (l / 2 - 0.06), boss: 0 });
          }
        }
        // Small perimeter break lines reproduce the molded pitch index on each side without sealing holes.
        return combineLocal(meshes);
      });
    }
    function beam(g, a, b, w, h, m, name = "Structural beam", normal = X, detail = true) {
      const L = a.distanceTo(b),
        q = basis(a, b, normal),
        rows = Math.max(1, Math.round(w)),
        cols = Math.max(1, Math.round(L)),
        p = item(
          g,
          name,
          "Molded beam / plate",
          `Nominal ${rows} × ${cols} pitch grid; source placement inferred unless a PDF page is assigned. Open through-bores, rim, staggered holes and recessed ribs.`,
          a.clone().add(b).multiplyScalar(0.5),
          q,
        );
      p.userData.record.nominal = [rows, cols];
      p.userData.record.evidence = "Reconstructed grid";
      if (!detail || L < 0.5) {
        roundBlock(p, Math.max(0.3, w), h, Math.max(0.3, L), V(), m, 0.13);
        return p;
      }
      mesh(p, beamGeometry(rows, cols, 0.5), m, V());
      return p;
    }
    const B = (g, a, b, w, m, name, normal = X, h = 0.5) =>
      beam(g, V(...a), V(...b), w, h, m, name, normal);
    function S(g, center, dir, normal, rows, cols, m, name, page) {
      const c = V(...center),
        d = V(...dir).normalize(),
        p = beam(
          g,
          c.clone().addScaledVector(d, -cols / 2),
          c.clone().addScaledVector(d, cols / 2),
          rows,
          0.5,
          m,
          name,
          V(...normal),
        );
      const r = p.userData.record;
      r.nominal = [rows, cols];
      r.page = page;
      r.evidence = "PDF nominal size; placement reconstructed";
      r.description = `${rows} × ${cols} pitch (${(rows * 12.7).toFixed(1)} × ${(cols * 12.7).toFixed(1)} mm nominal). Drawing p. ${page}. Placement/orientation reconstructed from the image; molded profile is procedural.`;
      return p;
    }
    function pin(g, p, axis = X, color = M.blue, r = 0.23, name = "Connection pin") {
      const o = item(
        g,
        name,
        "Connector pin",
        "Molded friction connector with shoulder, barrel grooves and split-end profile.",
        p,
      );
      const q = new THREE.Quaternion().setFromUnitVectors(Y, axis.clone().normalize());
      const rig = new THREE.Group();
      rig.quaternion.copy(q);
      o.add(rig);
      cyl(rig, r * 0.7, 0.54, V(), color, Y, 16);
      cyl(rig, r, 0.11, V(), color, Y, 20);
      for (const k of [-1, 1]) {
        cyl(rig, r * 0.8, 0.065, V(0, k * 0.16, 0), color, Y, 16);
        cyl(rig, r * 0.75, 0.1, V(0, k * 0.27, 0), color, Y, 16, r * 0.6);
        box(rig, 0.047, 0.08, r * 0.94, V(0, k * 0.31, 0), M.recess);
      }
      return o;
    }
    function axle(g, a, b, name = "Metal square axle", r = 0.12) {
      const p = item(g, name, "Axle", "Simplified metal drive shaft.");
      const d = b.clone().sub(a);
      box(p, r * 1.85, r * 1.85, d.length(), a.clone().add(b).multiplyScalar(0.5), M.steel, basis(a, b, Y));
      return p;
    }
    function pivot(g, p, axis = X, color = M.blue, r = 0.32, name = "Pivot joint") {
      const o = item(
        g,
        name,
        "Pivot / collar",
        "Joint pin, washer and collar represented as separate cylindrical surfaces.",
        p,
      );
      cyl(o, r, 0.28, V(), M.dark, axis);
      cyl(o, r * 0.7, 0.39, V(), color, axis, 16);
      cyl(o, r * 0.28, 0.44, V(), M.steel, axis, 8);
      return o;
    }
    function gear(g, p, r, th = 0.45, axis = X, m = M.blue, teeth = 24, name = "Spur gear") {
      const o = item(
        g,
        name,
        "Gear / sprocket",
        teeth + " teeth with a square shaft socket. Tooth profiles are reconstructed.",
        p,
        new THREE.Quaternion().setFromUnitVectors(Y, axis.clone().normalize()),
      );
      const geo = geometry("iq-gear:" + teeth + ":" + r + ":" + th, () => {
        const sh = new THREE.Shape(),
          parts = [],
          sprocket = teeth === 16,
          add = sprocket ? 0.139 : 0.08;
        for (let i = 0; i < teeth; i++)
          for (const [f, k] of [
            [0, -1.18],
            [0.18, -1.18],
            [0.32, 0.52],
            [0.38, 1],
            [0.62, 1],
            [0.68, 0.52],
            [0.82, -1.18],
          ]) {
            const a = (2 * Math.PI * (i + f)) / teeth;
            sh[i === 0 && f === 0 ? "moveTo" : "lineTo"](
              (r + add * k) * Math.cos(a),
              (r + add * k) * Math.sin(a),
            );
          }
        sh.closePath();
        sh.holes.push(roundedPath(0.247, 0.247, 0.025, THREE.Path));
        const bores = [];
        if (teeth === 36)
          for (let i = 0; i < 8; i++)
            bores.push(V(0.92 * Math.cos((i * Math.PI) / 4), 0, 0.92 * Math.sin((i * Math.PI) / 4)));
        if (teeth === 48)
          for (let x = -1.5; x <= 1.5; x++)
            for (let z = -1.5; z <= 1.5; z++) if (Math.hypot(x, z) < 1.7) bores.push(V(x, 0, z));
        if (teeth === 60)
          for (let i = -4; i <= 4; i++)
            for (let j = -4; j <= 4; j++)
              if ((i || j) && (i + j) % 2 === 0 && i * i + j * j <= 16) bores.push(V(i / 2, 0, j / 2));
        for (const p of bores) {
          sh.holes.push(circlePath(p.x, -p.z, 0.157));
          parts.push({ geo: annularGeometry(0.247, 0.157, th), p });
        }
        if (teeth === 60)
          for (let i = 0; i < bores.length; i++)
            for (const b of bores.slice(i + 1)) {
              const a = bores[i],
                d = b.clone().sub(a);
              if (d.length() > 0.72) continue;
              parts.push({
                geo: geometry("gear-rib", () => new THREE.BoxGeometry(0.083, th * 0.94, 0.25)),
                p: a.clone().lerp(b, 0.5),
                q: new THREE.Quaternion().setFromUnitVectors(Z, d.normalize()),
              });
            }
        parts.push({ geo: flatShape(sh, th * 0.72) });
        const hub = teeth === 12 ? 0.262 : 0.368;
        parts.push({ geo: annularGeometry(hub, 0.185, th + 0.032) });
        if (teeth >= 24) parts.push({ geo: annularGeometry(r - 0.121, r - 0.185, th * 0.94) });
        return combineLocal(parts);
      });
      mesh(o, geo, m, V());
      o.userData.pitchRadius = r;
      o.userData.record.teeth = teeth;
      return o;
    }

    function motor(g, p, ry = 0, rz = 0, name = "IQ Smart Motor") {
      const a = item(
        g,
        name,
        "Smart Motor",
        "IQ motor: two-tone molded housing, perforated mounting cap, square output socket and recessed Smart Port. Housing dimensions visually reconstructed.",
        p,
      );
      a.rotation.set(0, ry, rz, "YXZ");
      roundBlock(a, 2.5, 3.16, 2.04, V(), M.motor, 0.22);
      for (const sy of [-1, 1]) roundBlock(a, 2.52, 0.3, 2.07, V(0, sy * 1.43, 0), M.dark, 0.2);
      for (const side of [-1, 1]) {
        box(a, 0.035, 2.38, 1.72, V(side * 1.26, 0, 0), M.gray);
        for (const z of [-0.67, 0.67])
          for (const y of [-1.05, 1.05]) {
            annular(a, 0.17, 0.095, 0.06, V(side * 1.28, y, z), M.light, X);
            cyl(a, 0.09, 0.018, V(side * 1.33, y, z), M.recess, X, 14);
          }
      }
      roundBlock(a, 1.76, 2.56, 0.105, V(0, 0, 1.075), M.dark, 0.1);
      box(a, 1.35, 1.92, 0.04, V(0, 0.03, 1.14), M.gray);
      const mount = mesh(a, beamGeometry(2, 2, 0.38), M.dark, V(0, 1.73, 0));
      for (const x of [-0.5, 0.5])
        for (const z of [-0.5, 0.5]) annular(a, 0.23, 0.16, 0.055, V(x, 1.94, z), M.gray);
      annular(a, 0.39, 0.2, 0.16, V(0, 1.97, 0), M.dark);
      box(a, 0.27, 0.04, 0.27, V(0, 2.058, 0), M.recess);
      roundBlock(a, 0.92, 0.58, 0.16, V(0, -0.82, -1.075), M.dark, 0.07);
      box(a, 0.62, 0.34, 0.16, V(0, -0.82, -1.18), M.black);
      for (let i = 0; i < 6; i++) box(a, 0.05, 0.13, 0.025, V(-0.24 + i * 0.095, -0.82, -1.275), M.steel);
      for (const x of [-0.73, 0.73]) box(a, 0.12, 0.14, 0.09, V(x, -0.97, -1.13), M.gray);
      return a;
    }
    function wheel(g, x, z) {
      const p = item(
        g,
        `Omni wheel ${x < 0 ? "left" : "right"} ${z > 0 ? "front" : "rear"}`,
        "Omni-directional wheel",
        "200 mm nominal travel wheel (diameter ~63.66 mm). Two staggered roller banks, open molded hub and blue axle adapter; roller count reconstructed from the supplied close-up.",
        V(x, 2.506, z),
      );
      const hub = geometry("iq6-omni-hub", () => {
        const sh = new THREE.Shape();
        sh.absarc(0, 0, 1.97, 0, Math.PI * 2, false);
        const hole = new THREE.Path();
        hole.moveTo(-0.13, -0.13);
        hole.lineTo(-0.13, 0.13);
        hole.lineTo(0.13, 0.13);
        hole.lineTo(0.13, -0.13);
        hole.closePath();
        sh.holes.push(hole);
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3,
            b = a + 0.65;
          const h = new THREE.Path();
          h.moveTo(0.84 * Math.cos(a + 0.12), 0.84 * Math.sin(a + 0.12));
          h.lineTo(1.66 * Math.cos(a + 0.12), 1.66 * Math.sin(a + 0.12));
          h.quadraticCurveTo(
            1.83 * Math.cos((a + b) / 2),
            1.83 * Math.sin((a + b) / 2),
            1.66 * Math.cos(b),
            1.66 * Math.sin(b),
          );
          h.lineTo(0.84 * Math.cos(b), 0.84 * Math.sin(b));
          h.closePath();
          sh.holes.push(h);
        }
        return flatShape(sh, 0.34);
      });
      for (const side of [-1, 1]) {
        mesh(p, hub, M.light, V(side * 0.53, 0, 0), new THREE.Quaternion().setFromUnitVectors(Y, X));
        annular(p, 1.85, 1.63, 0.16, V(side * 0.73, 0, 0), M.gray, X);
        annular(p, 0.72, 0.21, 0.19, V(side * 0.75, 0, 0), M.blue, X);
        for (let j = 0; j < 4; j++) {
          const a = (j * Math.PI) / 2;
          annular(p, 0.13, 0.065, 0.055, V(side * 0.86, 0.45 * Math.cos(a), 0.45 * Math.sin(a)), M.blue, X);
        }
      }
      cyl(p, 0.65, 1.12, V(), M.light, X, 32);
      const rollerGeo = geometry(
        "iq6-omni-roller",
        () =>
          new THREE.LatheGeometry(
            [
              [-0.74, 0.06],
              [-0.73, 0.24],
              [-0.64, 0.34],
              [-0.43, 0.45],
              [-0.16, 0.48],
              [0.16, 0.48],
              [0.43, 0.45],
              [0.64, 0.34],
              [0.73, 0.24],
              [0.74, 0.06],
            ].map(([y, r]) => new THREE.Vector2(r, y)),
            24,
          ),
      );
      for (const side of [-1, 1])
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3 + (side > 0 ? Math.PI / 6 : 0),
            v = V(side * 0.48, 2.026 * Math.cos(a), 2.026 * Math.sin(a)),
            d = V(0, -Math.sin(a), Math.cos(a));
          const q = new THREE.Quaternion().setFromUnitVectors(Y, d);
          mesh(p, rollerGeo, M.rubber, v, q);
          for (const end of [-1, 1])
            cyl(p, 0.14, 0.11, v.clone().addScaledVector(d, end * 0.77), M.gray, d, 16);
        }
      return p;
    }
    function bracket(g, p, w, h, d, m = M.white, name = "Corner connector") {
      const o = item(g, name, "Connector", "Simplified angled mounting bracket.", p);
      box(o, w, h * 0.35, d, V(0, -h * 0.325, 0), m);
      box(o, w * 0.3, h, d, V(-w * 0.35, 0, 0), m);
      return o;
    }
    function elastic(g, a, b, r = 0.075, m = M.orange, name = "Elastic band") {
      const o = item(
        g,
        name,
        "Elastic / line",
        "Visual tension member; no force or stored-energy calculation.",
      );
      const v = rod(o, a, b, r, m);
      return v;
    }
    function clearPanel(g, p, w, d, normal = Y, name = "Transparent guide panel") {
      const q = new THREE.Quaternion().setFromUnitVectors(Y, normal.clone().normalize());
      const o = item(
          g,
          name,
          "Transparent PET sheet",
          "Perforated thin clear PET sheet, embossed/printed white circular grid pattern. Sheet perimeter and cut length inferred from reference photographs.",
          p,
          q,
        ),
        nx = Math.max(2, Math.round(w)),
        nz = Math.max(2, Math.round(d));
      const geo = geometry(`pet:${qn(w)}:${qn(d)}`, () => {
        const sh = roundedPath(w, d, 0.22);
        for (let i = 0; i < nx; i++)
          for (let j = 0; j < nz; j++)
            if (i === 0 || i === nx - 1 || j === 0 || j === nz - 1)
              sh.holes.push(
                circlePath(((i - (nx - 1) / 2) * w) / nx, ((j - (nz - 1) / 2) * d) / nz, 0.185),
              );
        return flatShape(sh, 0.06);
      });
      mesh(o, geo, M.clear, V());
      const marks = [];
      for (let i = 0; i < nx; i++)
        for (let j = 0; j < nz; j++) {
          const x = ((i - (nx - 1) / 2) * w) / nx,
            z = ((j - (nz - 1) / 2) * d) / nz,
            edge = i === 0 || i === nx - 1 || j === 0 || j === nz - 1;
          marks.push({
            geo: annularGeometry(edge ? 0.24 : 0.205, edge ? 0.19 : 0.185, 0.009),
            p: V(x, 0.036, z),
          });
          if (i < nx - 1 && j < nz - 1) {
            const c = V(x + (w / nx) * 0.5, 0.037, z + (d / nz) * 0.5);
            marks.push({ geo: annularGeometry(0.17, 0.145, 0.009), p: c });
            for (const sign of [-1, 1]) {
              const r = geometry("pet-rib", () => new THREE.BoxGeometry(0.019, 0.009, 0.36));
              marks.push({
                geo: r,
                p: V(x + (w / nx) * 0.25, 0.037, z + (d / nz) * 0.25 * sign),
                q: new THREE.Quaternion().setFromAxisAngle(Y, (sign * Math.PI) / 4),
              });
            }
          }
        }
      mesh(o, combineLocal(marks), M.clearEdge, V());
      return o;
    }
    function movingRod(g, name, matl, r) {
      const o = item(g, name, "Elastic / line", "Animated geometric line, not a force simulation.");
      o.userData.dynamic = true;
      const m = cyl(o, r, 1, V(), matl, Y, 12);
      return { o, m };
    }
    function setRod(r, a, b) {
      const d = b.clone().sub(a);
      r.o.position.copy(a).add(b).multiplyScalar(0.5);
      r.o.scale.y = Math.max(0.001, d.length());
      r.o.quaternion.setFromUnitVectors(Y, d.normalize());
    }
    const root = new THREE.Group();
    scene.add(root);
    root.name = "VEX IQ Competition Robot / photo reconstruction";
    const parts = [];
    function module(id, name, short, lines, pages, offset) {
      const g = new THREE.Group();
      g.name = name;
      root.add(g);
      const d = { id, name, short, lines, pages, offset: V(...offset), g };
      parts.push(d);
      activeModule = d;
      return g;
    }
    let armRig,
      armTray,
      shooterRig,
      shooterCarriage,
      shooterBands = [],
      shooterTether,
      shooterOrigin,
      shooterDir,
      shooterTravel,
      ratchetSpool,
      brakeRig;
    const wheelRigs = [],
      driveGears = [],
      liftGears = [],
      conveyorGears = [],
      conveyorRollers = [],
      chainRigs = [],
      paddleRigs = [],
      reloadGears = [];
    let trayDeck,
      beltFrame,
      beltEnd,
      beltRadius,
      beltLength,
      armUpper,
      armLower,
      armMid,
      armSecondUpper,
      armSecondLower,
      ratchetCarrier,
      ratchetReturn = [],
      stringSegments = [];

    function movable(o, list) {
      o.userData.dynamic = true;
      o.userData.baseQ = o.quaternion.clone();
      list.push(o);
      return o;
    }
    function spinParts(list, phase, axis = Y) {
      list.forEach((o, i) => {
        const same = list === wheelRigs || list === conveyorRollers;
        const direction = same ? 1 : i % 2 === 0 ? 1 : -1;
        o.quaternion
          .copy(o.userData.baseQ)
          .multiply(
            new THREE.Quaternion().setFromAxisAngle(
              axis,
              (phase * direction) / (o.userData.pitchRadius || 1),
            ),
          );
      });
    }
    // Physical page numbers include the eight inventory sheets. A pitch is 12.7 mm.
    // Keep the part evidence separate from the estimated assembly transforms.
    function source(o, page, detail) {
      const r = o.userData.record;
      r.page = page;
      r.evidence = "Build drawings · placement reconstructed";
      if (detail) r.description = detail;
      return o;
    }
    function rig(parent, name, p = V()) {
      const a = new THREE.Group();
      a.name = name;
      a.userData.dynamic = true;
      a.position.copy(p);
      parent.add(a);
      return a;
    }
    function stock(g, p, dir, axis, rows, cols, m, name, page) {
      return S(g, p.toArray(), dir.toArray(), axis.toArray(), rows, cols, m, name, page);
    }
    function joint(g, p, page, name, axis = X, m = M.white, length = 1) {
      const a = item(
        g,
        name,
        "Shoulder pin",
        "Through pin with two retaining shoulders.",
        p,
        new THREE.Quaternion().setFromUnitVectors(Y, axis),
      );
      cyl(a, 0.142, length + 0.12, V(), m, Y, 12);
      for (const f of [-1, 1]) {
        annular(a, 0.216, 0.113, 0.085, V(0, f * (length / 2 + 0.018), 0), m);
        cyl(a, 0.102, 0.018, V(0, f * (length / 2 + 0.063), 0), M.recess, Y, 12);
      }
      return source(a, page);
    }
    // Trace two legs around one shared corner. The holes on each leg retain unit spacing.
    function bent(g, p, d1, n1, d2, n2, m, name, page) {
      const x = d1.clone().normalize(),
        y = d2.clone().normalize(),
        z = x.clone().cross(y).normalize(),
        up = z.clone().cross(x);
      const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, up, z));
      const a = source(
        item(g, name, "Angled beam", "One-piece molded corner with a shared pivot bore.", p, q),
        page,
      );
      const t = Math.acos(clamp(x.dot(y), -1, 1)),
        c = Math.cos(t),
        s = Math.sin(t),
        r = 0.476;
      const geo = geometry("angle:" + n1 + ":" + n2 + ":" + qn(t), () => {
        const sh = new THREE.Shape();
        sh.moveTo(0, -r);
        sh.lineTo(n1, -r);
        sh.absarc(n1, 0, r, -Math.PI / 2, Math.PI / 2, false);
        sh.lineTo(r / Math.tan(t / 2), r);
        sh.lineTo(n2 * c + r * s, n2 * s - r * c);
        sh.absarc(n2 * c, n2 * s, r, t - Math.PI / 2, t + Math.PI / 2, false);
        sh.lineTo(-r * s, r * c);
        sh.absarc(0, 0, r, t + Math.PI / 2, Math.PI * 1.5, false);
        sh.closePath();
        const holes = [[0, 0]];
        for (let i = 1; i <= n1; i++) holes.push([i, 0]);
        for (let i = 1; i <= n2; i++) holes.push([i * c, i * s]);
        for (const [u, v] of holes) sh.holes.push(circlePath(u, v, 0.166));
        const parts = [{ geo: flatShape(sh, 0.36).rotateX(Math.PI / 2) }];
        for (const [u, v] of holes)
          parts.push({
            geo: annularGeometry(0.275, 0.166, 0.5),
            p: V(u, v, 0),
            q: new THREE.Quaternion().setFromUnitVectors(Y, Z),
          });
        return combineLocal(parts);
      });
      mesh(a, geo, m, V());
      return a;
    }
    function corner(g, p, s, page, name, m = M.white) {
      return bent(g, p, Y, 1, V(-s, 0, 0), 1, m, name, page);
    }
    function slide(g, p, dir, normal, n, page, name) {
      const a = source(
        item(
          g,
          name,
          "Linear slide",
          "Perforated white slide with two raised guide lips.",
          p,
          basis(V(), dir, normal),
        ),
        page,
      );
      const sh = roundedPath(0.51, n - 0.03, 0.08);
      for (let i = 0; i < n; i++) sh.holes.push(circlePath(0, i - (n - 1) / 2, 0.16));
      mesh(
        a,
        geometry("slide:" + n, () => flatShape(sh, 0.23)),
        M.white,
        V(),
      );
      for (const f of [-1, 1]) box(a, 0.075, 0.14, n - 0.08, V(f * 0.217, 0.135, 0), M.light);
      return a;
    }
    // Seven bores on a bent centerline. End tangents turn through 90 degrees
    // in three 30 degree increments, with the first and last legs straight.
    function forkBeam(parent, s) {
      const a = source(
        item(
          parent,
          (s < 0 ? "Left" : "Right") + " blue receiving fork",
          "Bent beam",
          "Seven bores in one bent rail. Bend radius inferred from the assembly view.",
          V(5.5 * s, 0.38, -3),
        ),
        251,
      );
      const geo = geometry("receiving-fork", () => {
        const C = [new THREE.Vector2(0, 0)];
        for (const angle of [0, 0, 30, 60, 90, 90]) {
          const t = (angle * Math.PI) / 180;
          C.push(
            C.at(-1)
              .clone()
              .add(new THREE.Vector2(-Math.sin(t), -Math.cos(t))),
          );
        }
        const sides = [[], []],
          sh = new THREE.Shape(),
          r = 0.471;
        for (let i = 0; i < C.length; i++) {
          const u = C[Math.min(i + 1, 6)]
            .clone()
            .sub(C[Math.max(i - 1, 0)])
            .normalize();
          const d = new THREE.Vector2(-u.y, u.x).multiplyScalar(
            i > 1 && i < 5 ? r / Math.cos(Math.PI / 12) : r,
          );
          sides[0].push(C[i].clone().add(d));
          sides[1].push(C[i].clone().sub(d));
        }
        sh.moveTo(r, 0);
        for (const p of sides[0].slice(1)) sh.lineTo(p.x, p.y);
        sh.absarc(C[6].x, C[6].y, r, -Math.PI / 2, (-3 * Math.PI) / 2, true);
        for (const p of sides[1].slice(0, -1).reverse()) sh.lineTo(p.x, p.y);
        sh.absarc(0, 0, r, Math.PI, 0, true);
        sh.closePath();
        const pieces = [];
        for (const p of C) {
          sh.holes.push(circlePath(p.x, p.y, 0.166));
          pieces.push({ geo: annularGeometry(0.274, 0.166, 0.5), p: V(p.x, 0, -p.y) });
        }
        pieces.push({ geo: flatShape(sh, 0.382) });
        for (let i = 1; i < C.length; i++) {
          const v = C[i].clone().sub(C[i - 1]),
            p = C[i].clone().lerp(C[i - 1], 0.5);
          pieces.push({
            geo: geometry("fork-web", () => new THREE.BoxGeometry(0.52, 0.46, 0.105)),
            p: V(p.x, 0, -p.y),
            q: new THREE.Quaternion().setFromAxisAngle(Y, v.angle()),
          });
        }
        return combineLocal(pieces);
      });
      mesh(a, geo, M.blue, V()).scale.x = s;
      return a;
    }
    // 01 · Paired handed drivetrains, steps 1–65 and 92–106.
    {
      const g = module(
        "drive",
        "Drivetrain & chassis",
        "Drivetrain",
        [
          "Two red rails surround each pair of omni wheels. The gray inboard rail carries the axle bearings.",
          "The center gear drives the 36T and 48T branches.",
        ],
        "Build drawings · pp. 9–73 and 100–116",
        [0, -6, -2],
      );
      const y = 2.506;
      for (const s of [-1, 1]) {
        const P = (x, h, z) => V(s * x, h, z),
          page = (n) => (s < 0 ? n : n + 31);
        for (const [x, z, n, m, title, p] of [
          [5.75, 0, 18, M.dark, "Inboard bearing rail", 9],
          [6.75, 0, 20, M.red, "Inner wheel rail", 12],
          [9.75, 0, 20, M.red, "Outer wheel rail", 32],
          [7.25, 12.5, 9, M.gray, "Pickup rail extension", 26],
        ])
          stock(g, P(x, y, z), Z, X, 2, n, m, title, page(p));
        for (const [z, teeth, p] of [
          [-5, 24, 13],
          [-2.5, 36, 11],
          [0, 24, 11],
          [3, 48, 17],
          [6, 24, 15],
        ]) {
          const o = source(
            gear(g, P(6.25, y, z), teeth / 24, 0.46, X, M.blue, teeth, "Drive train · " + teeth + "T"),
            page(p),
          );
          o.userData.driveSign = teeth === 24 ? 1 : -1;
          movable(o, driveGears);
          if (teeth !== 24 || z === 0)
            source(axle(g, P(5.37, y, z), P(7.1, y, z), "Intermediate drive axle"), page(p));
        }
        for (const z of [-5, 6]) {
          const pg = page(z < 0 ? 21 : 18);
          movable(source(wheel(g, s * 8.25, z), pg), wheelRigs);
          source(axle(g, P(5.35, y, z), P(10.35, y, z), "5-pitch wheel axle", 0.13), page(z < 0 ? 13 : 15));
          for (const x of [7.12, 9.34])
            source(pivot(g, P(x, y, z), X, M.black, 0.28, "Wheel lock collar"), pg + 1);
          stock(g, P(9.23, y, z), Z, X, 2, 2, M.dark, "Wheel bearing pad", page(32));
          for (const yy of [y - 0.5, y + 0.5])
            for (const zz of [z - 0.5, z + 0.5])
              joint(g, P(9.49, yy, zz), page(32), "Wheel pad pin", X, M.blue);
        }
        for (const z of [-1.5, -0.5, 0.5, 1.5])
          for (const yy of [y - 0.5, y + 0.5])
            joint(g, P(7, yy, z), page(24), "Center plate fastener", X, M.blue);
        for (const z of [-8.5, 9.5]) {
          stock(
            g,
            P(8.25, y, z),
            X,
            Z,
            2,
            2,
            z < 0 ? M.white : M.orange,
            "Transverse corner block",
            page(z < 0 ? 29 : 28),
          );
          for (const h of [y - 0.5, y + 0.5])
            joint(g, P(8.25, h, z), page(30), "Corner through pin", X, M.black, 3.5);
        }
        stock(g, P(6.25, y, -8.5), Z, X, 2, 2, M.black, "Rear bearing insert", page(10));
        stock(g, P(6.25, y, 9.5), Z, X, 2, 2, M.orange, "Front rail coupler", page(37));
        stock(g, P(8.5, y, -9.52), X, Z, 2, 3, M.black, "Outer tail plate", s < 0 ? 102 : 111);
        stock(g, P(6.75, y, -10.04), X, Z, 2, 6, M.gray, "Rear corner doubler", s < 0 ? 108 : 114);
        for (const dx of [4.25, 5.25, 8.25, 9.25])
          for (const h of [y - 0.5, y + 0.5])
            joint(g, P(dx, h, -9.78), s < 0 ? 109 : 115, "Rear plate pin", Z, M.blue);
        source(motor(g, P(3.45, y, 0), 0, (-s * Math.PI) / 2, "Drive Smart Motor"), page(39));
      }
      for (const h of [1.25, 3.76])
        stock(g, V(0, h, 9.5), X, Y, 1, 20, M.dark, "Front transverse rail", 71);
      stock(g, V(0, y, -9.5), X, Z, 2, 12, M.dark, "Rear crossmember", 73);
    }
    // 02 · The front mast pair belongs to the lift so it remains visible when isolated.
    {
      const g = module(
        "towers",
        "Support plates & braces",
        "Support frame",
        [
          "The blue center plates support the feed bed. Gray tie rods brace the lift masts.",
          "The white rear arms carry the return bands.",
        ],
        "Build drawings · pp. 25–38, 56–69, 117, 156–157, 208–223, 232–236",
        [-15, 2, 0],
      );
      for (const s of [-1, 1]) {
        const P = (x, y, z) => V(s * x, y, z);
        stock(g, P(7.25, 9.506, 0), Y, X, 4, 16, M.blue, "Central 4 × 16 plate", s < 0 ? 25 : 56);
        stock(g, P(7.25, 8.506, -8.5), Y, X, 2, 14, M.dark, "Rear 2 × 14 upright", s < 0 ? 35 : 66);
        const tie = (a, b, n, w, m, title, pg) => {
          const d = b.clone().sub(a).normalize();
          stock(g, a.clone().addScaledVector(d, (n - 1) / 2), d, X, w, n, m, title, pg);
          for (const p of [a, a.clone().addScaledVector(d, n - 1)])
            joint(
              g,
              p.clone().addScaledVector(X, -s * (pg === 208 ? 0.5 : 0.25)),
              pg,
              title + " · pivot",
              X,
              M.blue,
              pg === 208 ? 1.62 : 1.12,
            );
        };
        tie(P(7.8, 19.89, 12.5), P(7.8, 16.506, -1.5), 16, 1, M.gray, "Mast diagonal", s < 0 ? 232 : 236);
        tie(
          P(8.3, 10.006, 1.5),
          P(8.3, 17.51, 1.5 - Math.sqrt(17 ** 2 - (17.51 - 10.006) ** 2)),
          18,
          1,
          M.red,
          "Upper red stay",
          208,
        );
        const y = 10.506;
        stock(g, P(7.8, y, -7.5), Z, X, 2, 18, M.gray, "Horizontal rear platform rail", 209);
        stock(g, P(8.32, y, -13.5), Z, X, 2, 6, M.dark, "Level rear plate doubler", 220);
        for (const z of [1, -1, -8, -9, -11, -16])
          for (const h of [y - 0.5, y + 0.5])
            joint(g, P(z < -10 ? 8.06 : 7.52, h, z), z < -10 ? 220 : 209, "Rail mounting pin", X, M.blue);
        slide(g, P(8.75, y - 0.5, -14), Y, X, 8, 221, "Rear vertical guide");
        for (const h of [y - 4, y + 3])
          stock(g, P(8.3, h, -14), Z, X, 1, 2, M.black, "Rear elastic anchor", 223);
        stock(g, P(8.32, y - 0.5, -3.5), Z, X, 1, 2, M.black, "Forward return anchor", 223);
        for (const f of [-1, 1])
          source(
            elastic(
              g,
              P(8.72, y - 4, -14 + f * 0.12),
              P(8.72, y - 0.5 + f * 0.12, -3.5),
              0.065,
              M.orange,
              "Rear return band",
            ).parent,
            223,
          );
        stock(g, P(6.75, 10.506, 0), Y, X, 2, 2, M.black, "Center bridge bracket", 117);
        stock(g, P(7.8, 7.506, -7.5), Z, X, 1, 4, M.gray, "Lower guide link", 157);
        for (const z of [-1.5, 1.5]) joint(g, P(7.25, 11.5, z), 210, "Purple guide pin", X, M.purple, 1.55);
      }
      stock(g, V(0, 10.506, 0), X, Z, 1, 14, M.gray, "Center frame bridge", 117);
      stock(g, V(0, 10.506, -16.45), X, Y, 2, 14, M.dark, "Rear support bridge", 215);
      for (const s of [-1, 1]) {
        stock(g, V(s * 4, 9.996, -16.45), X, Y, 1, 2, M.purple, "Paired purple stop", 215);
        stock(g, V(s * 7.09, 10.506, -16.45), X, Y, 2, 2, M.white, "Bridge end bracket", 217);
        joint(g, V(s * 7, 10.756, -16.45), 218, "Bridge shoulder", Y, M.orange);
      }
    }
    // 03 · Paired slide rails, clear sheet bed and pickup lip.
    const bedAxis = V(0, -0.6, 0.8),
      bedNormal = V(0, 0.8, 0.6);
    {
      const g = module(
        "intake",
        "Intake gate & feed bed",
        "Intake",
        [
          "The clear sheet rests on three transverse beams and a pair of reinforced rails.",
          "A red 16-hole gate bridges the blue T ends above the angled orange guides.",
        ],
        "Build drawings · pp. 160–185 and 267–277",
        [0, 0, 17],
      );
      const bed = rig(g, "Feed bed", V(0, 7.79, 3.35));
      bed.quaternion.copy(basis(V(), bedAxis, Y));
      for (const s of [-1, 1]) {
        stock(bed, V(s * 5.5, 0, 0), Z, X, 1, 20, M.gray, "Long feed rail", s < 0 ? 167 : 172);
        stock(bed, V(s * 6, 0, -2), Z, X, 1, 16, M.dark, "Rail doubler", s < 0 ? 170 : 175);
        for (const z of [-9.5, -3.5, 3.5, 5.5])
          joint(bed, V(s * 5.75, 0, z), s < 0 ? 170 : 175, "Feed rail pin", X, M.blue);
        stock(bed, V(s * 6, 0, 8), Z, X, 1, 4, M.dark, "Lower guide cleat", s < 0 ? 168 : 173);
        bent(bed, V(s * 5.5, 0, 10.5), Y, 1, V(0, 0, -1), 2, M.blue, "Lower guide foot", s < 0 ? 169 : 174);
        stock(bed, V(s * 6.52, 0, -8), Z, X, 1, 2, M.purple, "Upper bed catch", 180);
        stock(bed, V(s * 6.52, -1, -8), Z, X, 2, 2, M.black, "Catch bracket", 181);
      }
      for (const z of [-7.5, -0.5, 6.5]) {
        stock(bed, V(0, 0.75, z), X, Y, 1, 12, M.dark, "Feed bed crossbar", 178);
        for (const x of [-5.5, 5.5]) joint(bed, V(x, 0.36, z), 178, "Bed crossbar pin", Y, M.white, 1.3);
      }
      source(clearPanel(bed, V(0, 1.04, 0), 12, 20, Y, "Transparent feed sheet"), 184);
      slide(bed, V(0, 0.5, 10), X, Y, 8, 165, "White lip clamp");
      for (const s of [-1, 1]) {
        const a = source(
          item(
            bed,
            "Orange ribbed entrance lip",
            "Intake plate",
            "Leading edge of clear sheet.",
            V(s * 2.5, 0.2, 10.25),
          ),
          165,
        );
        roundBlock(a, 4.98, 0.12, 1.65, V(), M.orange, 0.08);
        for (let i = -2; i <= 2; i++) box(a, 0.08, 0.26, 1.3, V(i, 0.13, 0), M.orange);
      }
      stock(g, V(0, 1.02, 15.5), X, Y, 1, 12, M.gray, "Lower gate · 12 holes", 269);
      stock(g, V(0, 2.02, 15.5), X, Y, 1, 16, M.red, "Upper gate · 16 holes", 274);
      for (const s of [-1, 1]) {
        for (const x of [0.5, 1.5, 2.5, 4.5, 5.5])
          joint(g, V(s * x, 1.52, 15.5), 269, "Gate through pin", Y, M.blue, 1.5);
        bent(
          g,
          V(s * 2.5, 1.52, 15.5),
          V(-s, 0, 0),
          2,
          V(0.866 * s, 0, 0.5),
          2,
          M.orange,
          "Orange 30° gate guide",
          270,
        );
        stock(g, V(s * 5, 1.52, 15.5), X, Y, 1, 2, M.dark, "Gate end spacer", 271);
        for (const z of [14.5, 16.5]) {
          bent(
            g,
            V(s * 6.5, 2.02, z),
            V(0, -1, 0),
            1,
            V(0, 0, Math.sign(15.5 - z)),
            1,
            M.gray,
            "Gate corner knuckle",
            z === 14.5 ? 272 : 275,
          );
          joint(g, V(s * 6.5, 1.02, z), 275, "Gate corner pivot", X, M.blue, 1);
        }
        stock(g, V(s * 7.5, 1.52, 15.5), Z, Y, 1, 3, M.white, "White gate block", 273);
        joint(g, V(s * 7.5, 1.78, 15.5), 275, "Gate end peg", Y, M.blue);
        stock(g, V(s * 8, 1.02, 15.5), Z, X, 1, 3, M.blue, "Blue T foot", 277);
        stock(g, V(s * 8, 3.02, 15.5), Y, X, 1, 3, M.blue, "Blue T stem", 277);
        for (const [h, z] of [
          [1.02, 14.5],
          [1.02, 16.5],
          [2.02, 15.5],
          [3.02, 15.5],
        ])
          joint(g, V(s * 7.65, h, z), 277, "T mounting pin", X, M.white, 1.35);
        stock(g, V(s * 7.78, 2.506, 12.5), Z, X, 2, 2, M.dark, "Front gate hinge plate", 268);
      }
    }
    // 04 · 96 half-pitch links, six attachment bars, four flexible flaps per bar.
    {
      const g = module(
        "conveyor",
        "Chain conveyor & paddle train",
        "Conveyor",
        [
          "The chain moves around two sprockets. Every sixteenth link carries a transverse bar with four flexible flaps.",
          "The motor and reduction pair sit on one side of the upper shaft.",
        ],
        "Build drawings · pp. 186–207, 267",
        [15, 7, 9],
      );
      const a = rig(g, "Inclined conveyor", V(0, 10.65, 5.5));
      a.quaternion.copy(basis(V(), bedAxis, Y));
      beltFrame = a;
      beltEnd = 10;
      beltRadius = 4 / Math.PI;
      beltLength = 4 * beltEnd + 2 * Math.PI * beltRadius;
      for (const s of [-1, 1]) {
        stock(a, V(s * 5.75, 0, 0), Z, X, 2, 20, M.red, "Red conveyor side rail", 193);
        stock(a, V(s * 1.15, 0, 0), Z, X, 1, 20, M.dark, "Central chain guide", s < 0 ? 186 : 188);
        stock(a, V(s * 1.15, 0, 9.95), Z, X, 1, 3, M.gray, "Sprocket bearing tongue", 188);
        stock(a, V(s * 6.25, 0, 8), Z, X, 2, 6, M.gray, "Lower axle bearing", 194);
        for (const z of [-8, -2, 4, 8]) joint(a, V(s * 5.75, 0, z), 193, "Rail mount", X, M.black, 0.82);
        stock(a, V(s * 6.25, 0, -9), Z, X, 1, 3, M.dark, "Upper axle support", 267);
      }
      for (const z of [-beltEnd, beltEnd]) {
        const pg = z < 0 ? 189 : 190;
        source(axle(a, V(-7, 0, z), V(7, 0, z), "14-pitch sprocket shaft"), pg);
        movable(
          source(gear(a, V(0, 0, z), beltRadius, 0.65, X, M.blue, 16, "Central tread sprocket"), pg),
          conveyorGears,
        );
        for (const s of [-1, 1])
          for (const x of [0.68, 6.65])
            source(
              pivot(a, V(s * x, 0, z), X, x < 1 ? M.black : M.orange, 0.28, "Sprocket shaft collar"),
              pg,
            );
      }
      function link() {
        const p = item(
          a,
          "Conveyor link",
          "Tank-tread attachment link",
          "Modeled chain link for the moving conveyor loop.",
          V(),
        );
        p.userData.dynamic = true;
        p.userData.record.page = 196;
        p.userData.record.evidence = "96 links · molded profile reconstructed";
        const sh = geometry("iq6-chain-link", () => {
          const components = [];
          for (const sx of [-1, 1]) {
            components.push({ geo: annularGeometry(0.2, 0.105, 0.21), p: V(sx * 0.64, 0, 0) });
            components.push({ geo: new THREE.BoxGeometry(0.19, 0.19, 0.34), p: V(sx * 0.64, -0.08, 0) });
            for (const zz of [-0.19, 0.19])
              components.push({
                geo: annularGeometry(0.105, 0.057, 0.17),
                p: V(sx * 0.64, -0.12, zz),
                q: new THREE.Quaternion().setFromUnitVectors(Y, X),
              });
          }
          components.push({ geo: new THREE.BoxGeometry(1.28, 0.13, 0.31), p: V(0, -0.035, 0) });
          for (const zz of [-0.145, 0.145])
            components.push({ geo: new THREE.BoxGeometry(1.2, 0.08, 0.052), p: V(0, 0.075, zz) });
          return combineLocal(components);
        });
        mesh(p, sh, M.dark, V());
        return p;
      }
      const count = 96;
      for (let i = 0; i < count; i++) chainRigs.push({ o: link(), s: (i * beltLength) / count });
      for (let i = 0; i < 6; i++) {
        const p = rig(a, "Carrier " + (i + 1)),
          pg = i === 0 ? 203 : 205;
        stock(p, V(0, 0.33, 0), X, Y, 1, 10, M.gray, "Transverse paddle carrier " + (i + 1), pg);
        for (const x of [-4, -2, 2, 4]) {
          const f = source(
            item(p, "Flexible conveyor paddle", "Intake flap", "Flexible two-stud flap.", V(x, 0.63, 0)),
            pg,
          );
          roundBlock(f, 1.33, 1.52, 0.12, V(0, 0.76, 0), M.dark, 0.052);
          roundBlock(f, 1.62, 0.19, 0.47, V(), M.gray, 0.09);
          for (const u of [-0.5, 0.5])
            source(pin(f, V(u, -0.24, 0), Y, M.dark, 0.16, "Flap mounting stud"), pg);
        }
        for (const x of [-0.5, 0.5]) joint(p, V(x, 0.24, 0), pg, "Carrier attachment", Y, M.blue, 0.72);
        source(pin(p, V(0, 0.68, 0), Y, M.black, 0.21, "Carrier spacer"), pg);
        paddleRigs.push({ o: p, s: (i * beltLength) / 6 });
      }
      for (const z of [-8, -2, 4, 8])
        source(
          rod(
            item(a, "Black conveyor standoff", "Standoff", "Joins the inner and outer rails."),
            V(-5.6, 0, z),
            V(5.6, 0, z),
            0.13,
            M.black,
          ).parent,
          192,
        );
      source(motor(a, V(3.49, 0, -7.5), 0, -Math.PI / 2, "Conveyor Smart Motor"), 199);
      for (const [z, t] of [
        [-10, 24],
        [-7.5, 36],
      ])
        movable(
          source(gear(a, V(6.28, 0, z), t / 24, 0.44, X, M.blue, t, "Conveyor drive · " + t + "T"), 200),
          conveyorGears,
        );
      stock(a, V(6.8, 0, -8), Z, X, 2, 8, M.gray, "Outboard gear cover", 201);
      for (const z of [-10, -7.5, -5]) joint(a, V(6.26, 0, z), 201, "Cover fastener", X, M.black, 1.56);
    }
    function beltAt(s) {
      const e = beltEnd,
        r = beltRadius,
        span = 2 * e,
        A = Math.PI * r;
      s = ((s % beltLength) + beltLength) % beltLength;
      if (s < span) return { p: V(0, r, e - s), angle: 0 };
      s -= span;
      if (s < A) {
        const t = s / r;
        return { p: V(0, r * Math.cos(t), -e - r * Math.sin(t)), angle: -t };
      }
      s -= A;
      if (s < span) return { p: V(0, -r, -e + s), angle: Math.PI };
      s -= span;
      const t = s / r;
      return { p: V(0, -r * Math.cos(t), e + r * Math.sin(t)), angle: Math.PI - t };
    }
    function setBelt(phase) {
      for (const p of [...chainRigs, ...paddleRigs]) {
        const b = beltAt(p.s + phase);
        p.o.position.copy(b.p);
        p.o.rotation.x = b.angle;
      }
      conveyorGears.forEach((o, i) =>
        o.quaternion
          .copy(o.userData.baseQ)
          .multiply(
            new THREE.Quaternion().setFromAxisAngle(Y, (-phase / beltRadius) * (i === 3 ? -2 / 3 : 1)),
          ),
      );
    }
    setBelt(0);
    // 05 · L4, sheets 229–266. In the drawing pose U points toward the rear.
    // The short crank turns about hole 2. Its far hole, the first red link's
    // middle hole and the second hole of the blue beam share the 11-hole upright.
    // The 12-hole upright connects both red ends and hole 8 of that blue beam.
    // This gives 6 + 6 + 12 pitches along one direction, with fixed vertical offsets.
    const LIFT = {
      low: (-38 * Math.PI) / 180,
      high: Math.acos(-0.492),
      gap: 4,
      short: 6,
      span: 12,
      post: 11,
      drop: 8,
    };
    const armPivot = V(0, 26.006, 11.5),
      armD1 = V(0, 0, -12),
      armD2 = armD1.clone(),
      liftBands = [];
    const armShaft = armPivot.clone().addScaledVector(Y, -LIFT.gap);
    const along = V(0, 0, -1),
      drawingT = -LIFT.low / (LIFT.high - LIFT.low);
    let shortPost;
    {
      const g = module(
        "arm",
        "L4 lift & receiving cage",
        "L4 lift",
        [
          "The 18-pitch shaft turns both short cranks. The two uprights couple the red links to the 20-hole blue beam.",
          "Standby places the clear floor below the conveyor outlet. Drawing pose aligns the links horizontally. The end stops are estimated.",
        ],
        "Build drawings · pp. 229–266 · steps 212–247",
        [0, 18, 6],
      );
      armRig = rig(g, "L4 assembly");
      armUpper = rig(armRig, "First red links", armPivot);
      armLower = rig(armRig, "Driven gray cranks", armShaft);
      shortPost = rig(armRig, "11-hole couplers");
      armMid = rig(armRig, "12-hole couplers");
      armSecondLower = rig(armRig, "20-hole synchronizers");
      armSecondUpper = rig(armRig, "Distal red links");
      armTray = rig(armRig, "Cage hanger");
      trayDeck = rig(armTray, "Cage");
      source(axle(armLower, V(-9, 0, 0), V(9, 0, 0), "18-pitch common lift axle", 0.13), 237);
      for (const s of [-1, 1]) {
        const P = (x, y, z) => V(s * x, y, z),
          side = s < 0 ? "Left " : "Right ";
        stock(g, P(7.25, 18.506, 12), Y, X, 2, 18, M.gray, side + "upper mast · 2 × 18", 229);
        stock(g, P(7.75, 8.506, 12), Y, X, 2, 10, M.gray, side + "lower mast · 2 × 10", 229);
        stock(g, P(8.25, 3.506, 12), Y, X, 2, 4, M.dark, side + "mast shoe · 2 × 4", 230);
        for (const [x, y] of [
          [7.5, 10],
          [7.5, 13],
          [8, 4],
          [8, 5],
          [8, 2],
          [8, 3],
        ])
          for (const z of [11.5, 12.5])
            joint(
              g,
              P(x, y + 0.006, z),
              x < 8 ? 229 : y > 3 ? 230 : s < 0 ? 231 : 235,
              side + "mast splice pin",
              X,
              y > 3 ? M.blue : M.black,
            );
        stock(g, P(8.75, 22.506, 12), Y, X, 2, 10, M.red, side + "outboard gear guard", 242);
        stock(g, P(8, 26.506, 12), Y, X, 2, 2, M.white, side + "top bearing spacer", 241);
        stock(g, P(8, 17.906, 12), Y, X, 2, 2, M.black, side + "lower bearing spacer", 241);
        for (const y of [18.006, 27.006])
          for (const z of [11.5, 12.5]) joint(g, P(8, y, z), 241, "Gear guard post", X, M.black, 2);
        const output = source(
          gear(g, P(8.27, 22.006, 11.5), 2.5, 0.49, X, M.blue, 60, side + "60T output gear"),
          238,
        );
        movable(output, liftGears);
        source(pivot(g, P(8.57, 22.006, 11.5), X, M.black, 0.265, "Lift shaft lock collar"), 239);
        stock(
          armLower,
          P(7.77, 0, -2.5),
          along,
          X,
          1,
          8,
          M.gray,
          side + "driven crank · holes 2 and 8",
          237,
        );
        for (const k of [1, 2])
          joint(armLower, P(8.02, 0, -k), 238, "Gear to crank drive pin", X, M.white, 1);
        stock(
          armUpper,
          P(6.75, 0, -6),
          along,
          X,
          1,
          13,
          M.red,
          side + "first red link · holes 1, 7 and 13",
          240,
        );
        joint(armUpper, P(7, 0, 0), 240, side + "upper fixed pivot");
        stock(
          shortPost,
          P(8.29, 5, 0),
          Y,
          X,
          1,
          11,
          M.dark,
          side + "short upright · holes 1, 5 and 11",
          243,
        );
        joint(shortPost, P(8.03, 0, 0), 243, side + "crank to short upright", X, M.white, 1);
        joint(shortPost, P(7.52, 4, 0), 243, side + "middle red pivot", X, M.white, 2.05);
        stock(
          armSecondLower,
          P(7.78, 0, -8.5),
          along,
          X,
          1,
          20,
          M.blue,
          side + "blue link · holes 2, 8 and 20",
          244,
        );
        joint(shortPost, P(8.03, 10, 0), 244, side + "blue link root");
        stock(armMid, P(7.26, 5.5, 0), Y, X, 1, 12, M.gray, side + "tall upright · holes 1, 7 and 12", 245);
        joint(armMid, P(7, 0, 0), 245, side + "first link end");
        joint(armMid, P(7.52, 6, 0), 245, side + "blue link intermediate bearing");
        stock(
          armSecondUpper,
          P(6.75, 0, -6),
          along,
          X,
          1,
          13,
          M.red,
          side + "upper red link · holes 1 and 13",
          246,
        );
        joint(armMid, P(7, 11, 0), 246, side + "second link pivot");
        const pg = s < 0 ? 247 : 249;
        stock(armTray, P(7.26, 6.5, 0), Y, X, 1, 4, M.gray, side + "upper hanger", pg);
        bent(armTray, P(7.26, 0, 0), Y, 4, along, 2, M.red, side + "red 90° hanger · 3 × 5", pg);
        slide(armTray, P(6.85, 4, 0), Y, X, 7, pg, side + "white hanger splice");
        for (const h of [1, 3, 5, 6, 7])
          joint(armTray, P(7.13, h, 0), pg, "Hanger splice pin", X, M.blue, 0.75);
        joint(armTray, P(7, 8, 0), s < 0 ? 248 : 249, side + "upper hanger pivot");
        joint(armTray, P(7.52, 3, 0), s < 0 ? 248 : 249, side + "lower hanger pivot");
        // The cross strip is under the first bore of each bent rail (sheets 251–256).
        stock(trayDeck, P(6.26, -0.12, -1.5), X, Y, 2, 2, M.black, side + "fork mounting block", 250);
        forkBeam(trayDeck, s);
        stock(trayDeck, P(5.5, 0.88, -1.5), Z, Y, 1, 4, M.dark, side + "upper fork shoe", 254);
        stock(trayDeck, P(5.5, -0.62, -4), Z, Y, 1, 5, M.gray, side + "lower cage runner", 255);
        const stop = source(
          item(
            trayDeck,
            side + "rear cage stop",
            "Right-angle connector",
            "Vertical stop with two studs on the lower runner.",
            P(5.5, 0.27, -4.5),
          ),
          256,
        );
        mesh(stop, beamGeometry(2, 2, 0.46), M.black, V(), basis(V(), Z, X));
        for (const z of [-2, -1]) {
          joint(trayDeck, P(6.73, 0, z), 250, "Red hanger mounting peg", X, M.black, 1.54);
          joint(trayDeck, P(5.5, 0.38, z), 251, "Vertical fork mounting peg", Y, M.white, 1.5);
        }
        joint(trayDeck, P(5.5, 0.26, -3), 253, "Bridge through pin", Y, M.white, 1.74);
        joint(trayDeck, P(5.5, -0.62, -2), 255, "Runner clamp", Y, M.blue, 0.73);
        for (const z of [-5, -4]) joint(trayDeck, P(5.5, -0.36, z), 256, "Stop peg", Y, M.black, 0.95);
        for (const [parent, x, h, z, p] of [
          [g, 6, 24.006, 12.5, 259],
          [armUpper, 5.5, 0.5, -5, 260],
          [armMid, 6, 9, 0, 261],
        ]) {
          const c = corner(parent, P(x, h, z), s, p, side + "cross tie angle bracket");
          const reach = p === 260 ? 1.25 : 1.26;
          for (const i of [0, 1]) {
            cyl(c, 0.145, reach, P(reach / 2, i, 0), M.white, X, 14);
            cyl(c, 0.145, 0.65, P(-i, -0.34, 0), M.white, Y, 14);
          }
        }
        source(
          axle(g, P(5.15, 26.006, 11.5), P(9.15, 26.006, 11.5), side + "4-pitch upper hinge axle"),
          266,
        );
        source(pivot(g, P(8.35, 26.006, 11.5), X, M.black, 0.28, "Hinge axle stop"), 266);
        for (const k of [-1, 1]) {
          const line = movingRod(armRig, side + "orange lift assist loop", M.orange, 0.061);
          source(
            line.o,
            258,
            "Elastic return path follows the anchor points in the side photograph. Tension is illustrative.",
          );
          liftBands.push({ line, s, k });
        }
        for (const [frame, x, z] of [
          [armSecondUpper, 7.98, -1.5],
          [armSecondLower, 8.3, -16.5],
        ])
          stock(frame, P(x, 0, z), Z, X, 1, 2, M.dark, side + "elastic anchor shoe", 258);
        for (const u of [1, 2])
          joint(armSecondUpper, P(7.37, 0, -u), 258, side + "upper elastic peg", X, M.black, 1.77);
        for (const u of [16, 17])
          joint(armSecondLower, P(8.03, 0, -u), 258, side + "lower elastic peg", X, M.black, 1);
      }
      // One motor-side pinion drives the shared shaft. The opposite side is passive.
      const small = source(
        gear(g, V(8.27, 19.006, 11.5), 0.5, 0.48, X, M.blue, 12, "12T motor pinion"),
        262,
      );
      movable(small, liftGears);
      source(axle(g, V(5.5, 19.006, 11.5), V(8.5, 19.006, 11.5), "Pinion shaft"), 262);
      source(pivot(g, V(8.42, 19.006, 11.5), X, M.black, 0.24, "Pinion shaft collar"), 262);
      stock(g, V(6.75, 17.506, 12), Y, X, 2, 2, M.dark, "Motor locating pad", 263);
      for (const y of [17, 18])
        for (const z of [11.5, 12.5]) joint(g, V(7, y + 0.006, z), 264, "Motor mount connector", X, M.blue);
      source(motor(g, V(4.95, 19.006, 11.5), 0, -Math.PI / 2, "L4 lift Smart Motor"), 265);
      stock(g, V(0, 23.506, 12.5), X, Y, 1, 13, M.red, "Fixed red cross tie", 259);
      stock(armUpper, V(0, 0, -5), X, Y, 1, 12, M.gray, "Moving gray cross tie", 260);
      stock(armMid, V(0, 8.5, 0), X, Y, 1, 13, M.red, "Upper red cross tie", 261);
      slide(trayDeck, V(0, -0.99, -3), X, Y, 12, 252, "White receiving fork bridge");
      stock(trayDeck, V(0, -0.62, -3), X, Y, 1, 6, M.dark, "Central fork stiffener", 252);
      for (const x of [-2.5, -0.5, 0.5, 2.5])
        joint(trayDeck, V(x, -0.79, -3), 252, "Bridge pin", Y, M.blue, 0.75);
      source(clearPanel(trayDeck, V(0, -0.32, -2.75), 11.95, 7.5, Y, "Clear cage floor"), 257);
      source(clearPanel(trayDeck, V(0, 1.64, -6.47), 11.95, 4, Z, "Clear rear upstand"), 257);
      source(
        cyl(
          item(
            trayDeck,
            "Yellow top fastener",
            "Fastener",
            "Top center of the bent clear panel.",
            V(0, 3.35, -6.47),
          ),
          0.42,
          0.18,
          V(),
          M.yellow,
          Z,
          24,
        ).parent,
        257,
      );
    }
    function rotateX(v, a) {
      return v.clone().applyAxisAngle(X, a);
    }
    function liftPose(t) {
      const angle = mix(LIFT.low, LIFT.high, clamp(t, 0, 1)),
        u = rotateX(along, angle);
      const short = armShaft.clone().addScaledVector(u, LIFT.short),
        elbow = armPivot.clone().addScaledVector(u, LIFT.span);
      const blue = short.clone().addScaledVector(Y, 10),
        upper = elbow.clone().addScaledVector(Y, LIFT.post);
      const tray = upper.clone().addScaledVector(u, LIFT.span).addScaledVector(Y, -LIFT.drop);
      return { angle, u, short, elbow, blue, upper, tray };
    }
    function armPoint(t) {
      return liftPose(t).tray;
    }
    function setArmPose(t, tilt = 0) {
      const k = liftPose(t);
      for (const r of [armUpper, armLower, armSecondUpper, armSecondLower]) r.rotation.x = k.angle;
      shortPost.position.copy(k.short);
      armMid.position.copy(k.elbow);
      armSecondUpper.position.copy(k.upper);
      armSecondLower.position.copy(k.blue);
      armTray.position.copy(k.tray);
      trayDeck.rotation.x = tilt;
      for (const o of liftGears) {
        const pinion = o.userData.record.teeth === 12;
        o.quaternion
          .copy(o.userData.baseQ)
          .multiply(
            new THREE.Quaternion().setFromAxisAngle(Y, pinion ? -5 * k.angle + Math.PI / 12 : k.angle),
          );
      }
      for (const { line, s, k: f } of liftBands) {
        const start = k.upper.clone().addScaledVector(k.u, 1.5 + f * 0.42),
          end = k.blue.clone().addScaledVector(k.u, 16.5 + f * 0.42);
        start.x = s * 8.25;
        end.x = s * 8.53;
        setRod(line, start, end);
      }
    }
    setArmPose(0);
    // The running axis (local Y) and the normal to the tracks (local Z) form
    // one coordinate frame. Every carriage part moves in that frame, including
    // both faces of the folded sheet and all of the shoe grooves.
    const slideAxis = V(0, Math.sqrt(3) / 2, -0.5),
      sheetAxis = V(0, 0.5, Math.sqrt(3) / 2);
    const slideRotation = new THREE.Quaternion().setFromAxisAngle(X, -Math.PI / 6);
    const receiver = { bottom: 2.495, thickness: 0.095, back: -1.44, width: 10.32, depth: 6.42 };
    receiver.reach = receiver.back + receiver.depth / 2;
    const carriageSeat = V(0, receiver.bottom + receiver.thickness + 0.95, receiver.reach),
      seatOffset = carriageSeat.clone().applyQuaternion(slideRotation);
    const pocketPitch = -Math.PI / 6;
    let carriageFrame, railFrame;
    {
      const g = module(
        "shooter",
        "Shooter & sliding carriage",
        "Shooter",
        [
          "Eight channel shoes slide on two white tracks per side. Four dark 2 × 14 beams form the carriage.",
          "Three gray prongs support a rectangular mica floor. Two blue L brackets and the center upright hold the back sheet. Choose Load shooter to see the bag settle.",
        ],
        "Build drawings · pp. 119–159 · carriage photos on pp. 147, 158 and 159",
        [0, 6, -17],
      );
      shooterRig = rig(g, "Rear guide assembly");
      const top = V(0, 17.51, 1.5 - Math.sqrt(17 ** 2 - (17.51 - 10.006) ** 2)),
        base = top.clone().addScaledVector(slideAxis, -19);
      shooterDir = slideAxis.clone();
      shooterTravel = 10.2;
      shooterOrigin = base.clone().addScaledVector(slideAxis, 4.3);
      const frame = (railFrame = rig(shooterRig, "Fixed slide rails", base));
      frame.quaternion.copy(slideRotation);
      const plate = (p, pos, d, n, w, l, m, name, page) => stock(p, pos, d, n, w, l, m, name, page);
      for (const s of [-1, 1]) {
        const A = (x, y, z) => V(s * x, y, z),
          hand = s < 0 ? "Left " : "Right ";
        plate(frame, A(7.5, 9.5, 0), Y, X, 2, 20, M.red, hand + "20-hole slide rail", s < 0 ? 119 : 127);
        for (const z of [-0.5, 0.5])
          for (const y of [5.5, 13.5]) {
            slide(
              frame,
              A(7.12, y, z),
              Y,
              V(-s, 0, 0),
              8,
              s < 0 ? (z < 0 ? 119 : 120) : 127,
              hand + "white guide strip",
            );
            for (const off of [-3.5, -1.5, 1.5, 3.5])
              joint(frame, A(7.32, y + off, z), 121, "Guide retaining stud", X, M.blue, 0.75);
          }
        // Lower end frame (steps 137–143) and upper buffer (steps 111–117).
        plate(frame, A(8.02, 3, 0), Y, X, 2, 7, M.dark, hand + "lower outer doubler", 155);
        plate(frame, A(6.48, 1.2, 0), Z, X, 2, 4, M.gray, hand + "inner shoe", 150);
        for (const x of [6.95, 5.98])
          plate(frame, A(x, 1.2, 0), Z, X, 2, 3, M.white, hand + "end frame spacer", x > 6 ? 149 : 151);
        for (const y of [1, 2])
          for (const z of [-0.5, 0.5])
            joint(frame, A(7.02, y - 0.3, z), 151, "Lower shoe pin", X, M.blue, 2.55);
        for (const z of [-1.26, 1.26])
          plate(frame, A(7.18, 18.5, z), Y, Z, 2, 4, M.gray, hand + "buffer cap", 125);
        plate(frame, A(6.68, 19.4, 0), Z, X, 2, 2, M.black, hand + "upper buffer", 122);
        plate(frame, A(6.98, 17.5, -3.1), Z, X, 2, 3, M.white, hand + "upper return bracket", 128);
        joint(frame, A(6.98, 17.5, -1.54), 128, "Bracket pin", Z, M.black, 1.05);
        joint(frame, A(6.98, 17.5, -4.62), 128, "Stop pin", Z, M.black, 0.97);
        joint(frame, A(7.52, 19, 0), 208, "Red stay pivot", X, M.white, 2.1);
        for (const z of [-1.86, 1.86])
          joint(frame, A(6.68, 18.5, z), 159, "Fixed elastic post", Z, M.blue, 0.91);
      }
      plate(frame, V(0, 17.5, -4.85), X, Z, 2, 16, M.gray, "Upper stop crossbar", 128);
      for (const z of [-1.75, 1.75])
        plate(frame, V(0, 1.2, z), X, Z, 2, 14, M.dark, "Lower transverse brace", z < 0 ? 152 : 154);
      for (const x of [-0.5, 0.5])
        joint(frame, V(x, 1.2, 0), 153, "Center post between braces", Z, M.black, 3.98);

      shooterCarriage = rig(shooterRig, "Sliding carriage", shooterOrigin);
      const c = (carriageFrame = rig(shooterCarriage, "Pocket and slider block"));
      c.quaternion.copy(slideRotation);
      // Steps 118–127. The two pairs of beams sandwich the channel shoes.
      for (const z of [-1.25, 1.25])
        for (const y of [-1, 1])
          plate(
            c,
            V(0, y, z),
            X,
            Z,
            2,
            14,
            M.dark,
            (z < 0 ? "Rear" : "Front") + " carriage beam · 2 × 14",
            z < 0 ? 129 : 137,
          );
      for (const x of [-4, 0, 4]) {
        plate(c, V(x, 1.48, 0), X, Y, 2, 2, M.black, "Upper row connector", 136);
        for (const dx of [-0.5, 0.5])
          joint(c, V(x + dx, 1.48, 0), 136, "Stack connector stud", Z, M.black, 2.95);
      }
      for (const s of [-1, 1]) {
        const A = (x, y, z) => V(s * x, y, z),
          hand = s < 0 ? "Left " : "Right ";
        plate(c, A(4, 0, -0.75), X, Z, 2, 2, M.black, hand + "inner spacer", 129);
        for (const z of [-0.5, 0.5])
          for (const y of [-1, 1]) {
            const shoe = source(
              item(
                c,
                hand + "white channel shoe",
                "Linear slide block",
                "The outward slot fits the white guide strip on the shaft side.",
                A(6.26, y, z),
              ),
              z < 0 ? 132 : 134,
            );
            roundBlock(shoe, 1.26, 1.96, 0.94, V(-s * 0.16, 0, 0), M.white, 0.09);
            for (const k of [-1, 1]) {
              roundBlock(shoe, 0.49, 1.95, 0.19, V(s * 0.63, 0, k * 0.393), M.white, 0.055);
              box(shoe, 0.06, 1.93, 0.115, V(s * 0.835, 0, k * 0.321), M.light);
            }
            for (const dy of [-0.5, 0.5])
              joint(c, A(6.5, y + dy, z * 2), z < 0 ? 133 : 135, "Blue slide pin", Z, M.blue, 1);
          }
        for (const z of [-1.78, 1.88]) {
          joint(c, A(6.23, -1.5, z), 159, "Moving elastic post", Z, M.blue, 0.86);
          const anchor = base.clone().addScaledVector(slideAxis, 18.5).addScaledVector(sheetAxis, z);
          anchor.x = s * 6.68;
          const attach = A(6.23, -1.5, z).applyQuaternion(slideRotation);
          for (const f of [-1, 1]) {
            const offset = V(f * 0.17, 0, 0),
              r = movingRod(
                shooterRig,
                hand + "return loop " + (z < 0 ? "rear" : "front"),
                M.orange,
                0.047,
              );
            source(
              r.o,
              159,
              "One strand of a closed return loop. Four loops connect the carriage to the rail ends.",
            );
            shooterBands.push({
              r,
              anchor: anchor.clone().add(offset),
              attach: attach.clone().add(offset),
            });
          }
        }
      }
      // The slot in the channel shoes runs along +Y. Local +Z points back
      // toward the intake. The prongs project out from the crossbeam on this
      // side, so gravity seats the bag against the upright, away from the lip.
      for (const s of [-1, 1]) {
        const hand = s < 0 ? "Left " : "Right ";
        const bracket = bent(
          c,
          V(s * 4.5, 3, -1.75),
          Y,
          4,
          V(-s, 0, 0),
          2,
          M.blue,
          hand + "blue L bracket · 3 × 5",
          144,
        );
        bracket.userData.record.evidence = "Bracket color and profile from the supplied carriage view";
        plate(c, V(s * 4, 1, -2.25), Y, Z, 2, 4, M.gray, hand + "rear bracket cleat", 145);
        for (const x of [3.5, 4.5])
          for (const y of [0.5, 3])
            joint(c, V(s * x, y, -1.91), 145, hand + "bracket pin", Z, M.blue, 1.06);
      }
      plate(c, V(0, 1.85, -1.75), X, Z, 1, 10, M.dark, "Back cross tie · 1 × 10", 141);
      plate(c, V(0, 5.025, -1.75), Y, Z, 2, 6, M.gray, "Center back support · 2 × 6", 144);
      plate(c, V(0, 1.5, -2.25), Y, Z, 2, 3, M.gray, "Center retaining cleat · 2 × 3", 146);
      for (const x of [-0.5, 0.5])
        for (const y of [0.5, 2.5]) joint(c, V(x, y, -1.87), 146, "Center clamp pin", Z, M.blue, 1.16);
      // A common mounting plane keeps the rectangular sheet tangent to all
      // three prongs. The wide central beam takes two rows of pins.
      for (const x of [-4.5, 0, 4.5]) {
        const hand = x === 0 ? "Center" : x < 0 ? "Left" : "Right",
          pg = x === 0 ? 139 : 140;
        plate(
          c,
          V(x, receiver.bottom - 0.25, 1.5),
          Z,
          Y,
          x === 0 ? 2 : 1,
          6,
          M.gray,
          hand + " projecting floor support",
          pg,
        );
        for (const u of x === 0 ? [-0.5, 0.5] : [x]) {
          for (const z of [0, 1]) joint(c, V(u, 2.005, z), pg, hand + " support anchor", Y, M.blue, 0.95);
          for (const z of [-1, 4]) joint(c, V(u, 2.285, z), 147, hand + " mica fastener", Y, M.blue, 0.59);
          for (const y of [4, 7]) joint(c, V(u, y, -1.71), 144, hand + " back panel pin", Z, M.blue, 0.56);
        }
      }
      // Preserve the upright sheet, using the inner face of the L pieces.
      const upright = source(
        clearPanel(
          c,
          V(0, receiver.bottom + 3, receiver.back - 0.03),
          10,
          6,
          Z,
          "Upright mica behind blue L brackets",
        ),
        144,
      );
      upright.userData.record.kind = "Mica back panel";
      upright.userData.record.description =
        "The original upright rests against the pair of L brackets and the gray center beam.";
      // The flat floor is its own selectable part. A translucent, polished edge
      // makes the thickness visible when looking down the length of the tines.
      const deck = source(
        item(
          c,
          "Rectangular mica floor",
          "Mica receiving plate",
          "One clear rectangle on the two narrow outside prongs and the double-width center prong. The open edge faces the intake.",
          V(0, receiver.bottom + receiver.thickness / 2, receiver.reach),
        ),
        147,
      );
      deck.userData.record.evidence = "Perimeter estimated from the three six-hole supports and bag size";
      const acrylic = mat(0x99d9f6, 0.17, 0.02, {
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const edge = mat(0x5aaac9, 0.24, 0.14, { transparent: true, opacity: 0.86, depthWrite: false });
      const shape = roundedPath(receiver.width, receiver.depth, 0.12);
      for (const u of [-4.5, -0.5, 0.5, 4.5])
        for (const z of [-1, 4]) shape.holes.push(circlePath(u, receiver.reach - z, 0.17));
      const floorMesh = mesh(deck, flatShape(shape, receiver.thickness), acrylic, V());
      floorMesh.castShadow = false;
      for (const s of [-1, 1]) {
        box(
          deck,
          receiver.width - 0.19,
          receiver.thickness,
          0.036,
          V(0, 0, (s * (receiver.depth - 0.035)) / 2),
          edge,
        );
        box(
          deck,
          0.036,
          receiver.thickness,
          receiver.depth - 0.19,
          V((s * (receiver.width - 0.035)) / 2, 0, 0),
          edge,
        );
        box(upright, 0.036, 0.056, 5.76, V(s * 4.98, 0, 0), edge);
      }
      box(upright, 9.78, 0.056, 0.04, V(0, 0, -2.98), edge);
      shooterTether = movingRod(shooterRig, "Carriage tether", M.cord, 0.055);
      stringSegments.push(shooterTether, movingRod(shooterRig, "Drum cord", M.cord, 0.055));
      for (const l of stringSegments) source(l.o, 89);
    }
    // 07 · Floating four-gear carrier and twin flange spool, steps 66–91.
    const drumCentre = V(0, 2.506, -3),
      cordGuide = V(0, 4.22, -4.3);
    // At engagement the idler and drum pitch radii add to 3.5 pitches.
    const axleCentre = V(0, drumCentre.y + Math.sqrt(3.5 ** 2 - 3 ** 2), 3);
    {
      const g = module(
        "winch",
        "Ratchet & cord drum",
        "Ratchet",
        [
          "Two motors drive a hinged gear carrier. The cord winds between the two blue flanges.",
          "The orange band returns the carrier to the engaged position.",
        ],
        "Build drawings · pp. 74–99 and 118",
        [16, -1, -12],
      );
      const y = axleCentre.y;
      for (const s of [-1, 1]) {
        stock(g, V(s * 1.32, 2.506, 0), Z, X, 2, 20, M.red, "Longitudinal ratchet rail", s < 0 ? 74 : 75);
        for (const z of [-8.5, 9.5]) {
          stock(g, V(s * 1.84, 2.506, z), X, Z, 2, 2, M.orange, "End mounting block", 74);
          for (const h of [2.006, 3.006])
            joint(g, V(s * 1.62, h, z), 99, "Chassis anchor", X, M.blue, 1.15);
        }
        stock(g, V(s * 1.84, 3.506, 3), Y, X, 2, 3, M.black, "Axle carrier cleat", 77);
        source(motor(g, V(s * 3.94, y, 3), 0, (s * Math.PI) / 2, "Reload Smart Motor"), 94);
        stock(g, V(s * 3.42, 3.506, 4.5), X, Z, 2, 3, M.white, "Motor bracket", 96);
        for (const x of [2.42, 3.42, 4.42])
          joint(g, V(s * x, 4.006, 4.5), 98, "Motor bracket pin", Z, M.blue, 0.96);
      }
      for (const z of [5.5, 7.5])
        joint(g, V(0, 3.006, z), 76, "Black transverse standoff", X, M.black, 3.14);
      source(axle(g, V(-2.5, y, 3), V(2.5, y, 3), "Motor axle"), 86);
      ratchetCarrier = rig(g, "Ratchet rocker", axleCentre);
      for (const s of [-1, 1]) {
        stock(ratchetCarrier, V(s * 0.25, 0, -1.5), Z, X, 3, 4, M.dark, "Rocker cheek", s < 0 ? 78 : 79);
        for (const z of [0, -3]) {
          const gearObj = source(
            gear(
              ratchetCarrier,
              V(s * 0.8, 0, z),
              1.5,
              0.46,
              X,
              M.blue,
              36,
              z ? "Rocker idler" : "Motor gear",
            ),
            z ? 82 : s < 0 ? 80 : 81,
          );
          movable(gearObj, reloadGears);
          source(pivot(ratchetCarrier, V(s * 1.16, 0, z), X, M.black, 0.24, "Rocker collar"), 83);
        }
        stock(
          ratchetCarrier,
          V(s * 0.82, 1.73, -1.5),
          V(0, 0.87, 0.5),
          X,
          1,
          2,
          M.gray,
          "Band retaining lever",
          s < 0 ? 83 : 85,
        );
        joint(ratchetCarrier, V(s * 0.82, 2.18, -1.25), 86, "White band peg", X, M.white, 0.85);
        const r = movingRod(g, "Rocker return band", M.orange, 0.076);
        source(r.o, 86);
        ratchetReturn.push({ r, anchor: V(s * 0.7, 3.006, 5.5), attach: V(s * 1.22, 2.18, -1.25) });
      }
      source(axle(ratchetCarrier, V(-1.45, 0, -3), V(1.45, 0, -3), "Rocker axle"), 82);
      ratchetSpool = rig(g, "Cord drum", drumCentre);
      for (const s of [-1, 1])
        source(
          gear(ratchetSpool, V(s * 0.8, 0, 0), 2, 0.46, X, M.blue, 48, "Spool flange · 48T"),
          s < 0 ? 88 : 90,
        );
      for (const y of [-0.5, 0.5])
        for (const z of [-0.5, 0.5]) joint(ratchetSpool, V(0, y, z), 88, "Drum spacer", X, M.black, 2);
      source(axle(ratchetSpool, V(-2, 0, 0), V(2, 0, 0), "Spool shaft"), 89);
      const wind = source(
        item(ratchetSpool, "Wound cord", "Reload cord", "Turns around the four black spacer pins."),
        89,
      );
      for (let i = -4; i <= 4; i++) ring(wind, 0.89, 0.055, V(i * 0.115, 0, 0), M.cord, X);
      const fair = source(item(g, "Cord guide", "Guide", "Estimated cord exit from drum.", cordGuide), 89);
      cyl(fair, 0.25, 0.9, V(), M.gray, X);
      ring(fair, 0.3, 0.055, V(), M.dark, X);
    }
    function setShooterPose(t, release = 0, drive = 0) {
      shooterCarriage.position
        .copy(shooterOrigin)
        .addScaledVector(shooterDir, clamp(t, 0, 1) * shooterTravel);
      for (const b of shooterBands) setRod(b.r, b.anchor, shooterCarriage.position.clone().add(b.attach));
      const end = shooterCarriage.position.clone().add(slideAxis.clone().multiplyScalar(-2));
      setRod(stringSegments[0], cordGuide, end);
      setRod(stringSegments[1], drumCentre, cordGuide);
      ratchetSpool.rotation.x =
        -(
          end.distanceTo(cordGuide) -
          shooterOrigin.clone().add(slideAxis.clone().multiplyScalar(-2)).distanceTo(cordGuide)
        ) / 0.89;
      ratchetCarrier.rotation.x = release * 0.72;
      for (const b of ratchetReturn)
        setRod(
          b.r,
          b.anchor,
          ratchetCarrier.position.clone().add(rotateX(b.attach, ratchetCarrier.rotation.x)),
        );
      spinParts(reloadGears, drive);
    }
    setShooterPose(0);
    // 08: rear-facing IQ Brain, battery housing and illuminated Touch LED.
    {
      const g = module(
        "electronics",
        "Electronics & control",
        "Electronics",
        [
          "The IQ Brain faces the rear, adjacent to the illuminated Touch LED.",
          "The Brain, Smart Ports and representative cable runs match the photographed arrangement.",
        ],
        "Build drawings · pp. 224–228",
        [11, 2, -17],
      );
      const b = item(
        g,
        "VEX IQ Brain (2nd generation)",
        "Control electronics",
        "Rear-mounted brain, display, buttons and twelve port recesses.",
        V(-0.65, 4.75, -12.3),
      );
      b.rotation.y = Math.PI;
      box(b, 6.55, 4.55, 1.85, V(), M.motor);
      for (const s of [-1, 1]) {
        for (const y of [-1.5, 0, 1.5]) box(b, 0.07, 0.3, 1.35, V(s * 3.28, y, 0), M.dark);
        box(b, 0.12, 1.2, 0.38, V(s * 3.33, 0, 0.45), M.gray);
      }
      box(b, 6.23, 4.25, 0.19, V(0, 0, 1.0), M.dark);
      box(b, 3.28, 2.05, 0.09, V(0, 0.18, 1.14), M.black);
      box(b, 3.04, 0.37, 0.05, V(0, 1.0, 1.21), M.screen);
      for (let i = 0; i < 4; i++) box(b, 2.6 - i * 0.18, 0.08, 0.04, V(0, 0.63 - i * 0.38, 1.22), M.white);
      for (const x of [-2.26, 2.26])
        for (const y of [-0.6, 0.62]) {
          box(b, 0.58, 0.73, 0.1, V(x, y, 1.13), M.black);
          box(b, 0.25, 0.09, 0.06, V(x, y, 1.21), M.white);
        }
      box(b, 0.36, 0.12, 0.08, V(2.26, 0, 1.16), M.green);
      for (const y of [-2.31, 2.31])
        for (let i = 0; i < 6; i++) {
          const x = -2.58 + i * 1.03;
          box(b, 0.72, 0.12, 0.73, V(x, y, 0), M.dark);
          box(b, 0.44, 0.15, 0.47, V(x, y + Math.sign(y) * 0.065, 0), M.black);
        }
      box(b, 5.8, 3.45, 0.6, V(0, 0, -1.18), M.dark);
      const led = item(
        g,
        "Illuminated Touch LED",
        "Touch sensor",
        "Rear status and touch input.",
        V(3.65, 3.6, -12.2),
      );
      box(led, 1.6, 1.75, 1.6, V(), M.motor);
      box(led, 1.55, 0.28, 1.55, V(0, 0.97, 0), M.led);
      box(led, 1.6, 0.28, 1.6, V(0, -0.94, 0), M.dark);
      source(b, 226);
      source(led, 228);
      stock(g, V(0, 2.21, -12.5), X, Y, 1, 14, M.red, "Rear electronics mounting strip", 224);
      stock(g, V(0, 2.21, -11.5), X, Y, 1, 6, M.dark, "Shelf reinforcement", 224);
      for (const s of [-1, 1]) {
        stock(g, V(s * 5.5, 2.96, -12.5), Y, Z, 2, 2, M.white, "Rear shelf bracket", 224);
        joint(g, V(s * 5.5, 2.46, -12.5), 225, "Shelf fastener", Y, M.blue);
        joint(g, V(s * 2.5, 8.09, -12.5), 227, "Brain upper standoff", Y, M.black, 2.35);
      }
    }

    // Additional visible detail: flat Smart Cable runs and shaft collars on the photographed sides.
    {
      const p = parts.find((p) => p.id === "electronics");
      activeModule = p;
      const g = p.g;
      const runs = [
        [
          [-3.0, 6.9, -12.25],
          [-3.2, 7.8, -9.8],
          [-5.3, 8.8, -7.8],
          [-7.0, 7.5, -4.7],
          [-6.7, 5.8, -2.0],
          [-3.45, 2.5, -1.16],
        ],
        [
          [1.65, 6.9, -12.25],
          [2.2, 7.8, -10.2],
          [5.5, 8.6, -7.9],
          [6.8, 7.1, -5.8],
          [6.5, 4.8, -2.8],
          [3.45, 2.5, -1.16],
        ],
        [
          [-0.9, 6.9, -12.25],
          [-1.1, 8.0, -9.8],
          [-2.1, 7.5, -6.3],
          [-3.27, 4.2, 1.85],
        ],
        [
          [0.2, 6.9, -12.25],
          [0.8, 8.0, -10],
          [1.6, 7.7, -7],
          [3.27, 4.2, 1.85],
        ],
        [
          [-2.0, 6.9, -12.25],
          [-4.7, 8.3, -10.4],
          [-6.4, 10.1, -6.4],
          [-5.6, 11.8, -2.8],
          [3.49, 15.2, 0.5],
        ],
        [
          [2.8, 6.9, -12.25],
          [6.5, 7.8, -8.7],
          [8.3, 10.0, -2.9],
          [8.2, 12.9, 3.9],
          [5.55, 18.9, 10.36],
        ],
      ];
      for (let k = 0; k < runs.length; k++) {
        const r = item(
          g,
          "Smart cable run " + (k + 1),
          "Cable / connector",
          "Representative flat Smart Cable route; exact wiring and port assignments were not measured.",
        );
        r.userData.record.page = 226;
        r.userData.record.evidence = "Estimated route from Brain, p. 226";
        const pts = runs[k].map((a) => V(...a));
        for (let i = 0; i < pts.length - 1; i++) {
          const a = pts[i],
            b = pts[i + 1];
          box(
            r,
            0.34,
            0.075,
            a.distanceTo(b),
            a.clone().add(b).multiplyScalar(0.5),
            M.black,
            basis(a, b, Y),
          );
        }
      }
      activeModule = null;
    }
    // The field uses two model units per inch. The VEX hole pitch is nominally 1/2 in;
    // the robot beam coordinates themselves are reconstructed, not measured CAD.
    const U = 2,
      INCH_M = 0.0254,
      UNIT_M = INCH_M / U,
      GRAVITY = 9.81 / UNIT_M;
    // V8 field axes: x = inches from the far short-axis edge (0..73),
    // z = inches from the right long-axis edge (0..97). In the reference view
    // camera is at +X, so red pyramid is upper left and blue is lower right.
    // Appendix A coordinates (a,b) are transformed once by x=73-a, z=b.
    const F = (x, z, y = 0) => V((x - 36.5) * U, y * U, (z - 48.5) * U);
    const fromAppendix = (a, b) => [73 - a, b];
    const officialBagCoordinates = {
      blue: [
        [24.5, 84.5],
        [36.5, 84.5],
        [48.5, 84.5],
        [6.5, 78.5],
        [6.5, 66.5],
        [36.5, 66.5],
        [66.5, 66.5],
        [42.5, 48.5],
      ],
      red: [
        [30.5, 48.5],
        [6.5, 30.5],
        [36.5, 30.5],
        [66.5, 30.5],
        [66.5, 18.5],
        [24.5, 12.5],
        [36.5, 12.5],
        [48.5, 12.5],
      ],
      yellow: [
        [30.5, 42.5],
        [42.5, 42.5],
        [30.5, 54.5],
        [42.5, 54.5],
      ],
    };
    const starts = Object.fromEntries(
      Object.entries(officialBagCoordinates).map(([c, ps]) => [c, ps.map((p) => fromAppendix(...p))]),
    );
    const fieldLayout = {
      dimensions: [73, 97],
      tileCount: [6, 8],
      pyramids: [
        { color: "red", corner: [-1.25, 98.25], direction: [1, -1], target: [3, 94, 8] },
        { color: "blue", corner: [74.25, -1.25], direction: [-1, 1], target: [70, 3, 8] },
      ],
      tiers: [
        { level: 1, width: 20.5, height: 2.5 },
        { level: 2, width: 14.5, height: 5 },
        { level: 3, width: 8.5, height: 8 },
      ],
      walls: [
        { z: 60.5, tallX: 42.5, shortX: 30.5, edgeX: 0.5, barrierX: [0.5, 27], barrierZ: [58.15, 61.15] },
        { z: 36.5, tallX: 30.5, shortX: 42.5, edgeX: 72.5, barrierX: [46, 72.5], barrierZ: [35.84, 38.84] },
      ],
      // Floor zones use the exact transformed boundary lines in Goal Locations.
      zones: [
        { color: "red", kind: "floor", x: [19.25, 54.5], z: [90, 96.5], line: 90 },
        { color: "blue", kind: "load", x: [54.5, 72.5], z: [90, 96.5], line: 90 },
        { color: "blue", kind: "floor", x: [18.5, 53.75], z: [0.5, 7], line: 7 },
        { color: "red", kind: "load", x: [0.5, 18.5], z: [0.5, 7], line: 7 },
      ],
      starts,
      // Outside match loads are estimated from the supplied perspective image;
      // on-field coordinates above are dimensioned by Appendix A, not estimated.
      staging: {
        blue: Array.from({ length: 4 }, (_, i) => [
          [51.5 + 5 * i, 102.8],
          [51.5 + 5 * i, 106.9],
        ]).flat(),
        red: Array.from({ length: 4 }, (_, i) => [
          [6.5 + 5 * i, -5.8],
          [6.5 + 5 * i, -9.9],
        ]).flat(),
        yellow: [
          [42.5, 104.8],
          [30.5, -7.8],
        ],
      },
    };
    const fieldGroup = new THREE.Group();
    fieldGroup.name = "VIQRC Level Up field / Appendix A";
    scene.add(fieldGroup);
    fieldGroup.visible = false;
    const FM = {
      tile: mat(0xd9dad8, 0.86),
      seam: mat(0x73777a, 0.9),
      grid: mat(0x282d31, 0.88),
      edge: mat(0x9c9ea1, 0.75),
      dark: mat(0x36393d, 0.8),
      white: mat(0xf5f4ef, 0.8),
      yellow: mat(0xf2cc10, 0.63),
      red: mat(0xbb2031, 0.65),
      blue: mat(0x176cb8, 0.65),
      hole: mat(0x33373a, 0.92),
      lightHole: mat(0xa1a5a6, 0.86),
    };
    const bagMats = { yellow: mat(0xf6c624, 0.92), blue: mat(0x1269be, 0.92), red: mat(0xc51b2e, 0.92) },
      seamMats = { yellow: mat(0xe5b417, 0.94), blue: mat(0x0e5294, 0.94), red: mat(0xa91b2b, 0.94) };
    const fieldBags = [],
      fieldLabels = [],
      bagDims = { width: 8, depth: 6, halfHeight: 0.95 };
    function fieldBox(w, h, d, x, y, z, m, parent = fieldGroup) {
      return box(parent, w * U, h * U, d * U, F(x, z, y), m);
    }
    function fieldCylinder(r, h, x, y, z, m, axis = Y, segments = 24, parent = fieldGroup) {
      return cyl(parent, r * U, h * U, F(x, z, y), m, axis, segments);
    }
    function addFieldLabel(name, p) {
      const el = document.createElement("div");
      el.className = "fieldLabel";
      el.textContent = name;
      el.hidden = true;
      $("fieldLabels").append(el);
      fieldLabels.push({ p, el });
    }
    // Procedural rounded pillow generated by deforming a subdivided BoxGeometry.
    // No bitmap textures or imported CAD. Width/depth exactly 4 x 3 inches.
    const pillowGeo = new THREE.BoxGeometry(bagDims.width, 1.9, bagDims.depth, 20, 8, 16);
    {
      const a = pillowGeo.attributes.position;
      const v = V();
      for (let i = 0; i < a.count; i++) {
        v.fromBufferAttribute(a, i);
        const xx = v.x / 4,
          zz = v.z / 3,
          yy = v.y / 0.95;
        const radial = Math.pow(Math.abs(xx), 6) + Math.pow(Math.abs(zz), 6);
        const k = radial > 1 ? Math.pow(radial, -1 / 6) : 1;
        const puff = 0.42 + 0.58 * Math.sqrt(Math.max(0, 1 - Math.max(Math.abs(xx), Math.abs(zz)) ** 2));
        v.x *= k;
        v.z *= k;
        v.y = 0.95 * yy * puff;
        a.setXYZ(i, v.x, v.y, v.z);
      }
      a.needsUpdate = true;
      pillowGeo.computeVertexNormals();
      pillowGeo.computeBoundingBox();
    }
    const bagDetails = new Map();
    function mergePrimitiveMeshes(meshes) {
      let pos = [],
        normal = [],
        idx = [],
        off = 0;
      const v = V(),
        n = V(),
        nm = new THREE.Matrix3();
      for (const o of meshes) {
        o.updateMatrix();
        nm.getNormalMatrix(o.matrix);
        const p = o.geometry.attributes.position,
          no = o.geometry.attributes.normal;
        for (let i = 0; i < p.count; i++) {
          v.fromBufferAttribute(p, i).applyMatrix4(o.matrix);
          n.fromBufferAttribute(no, i).applyMatrix3(nm).normalize();
          pos.push(v.x, v.y, v.z);
          normal.push(n.x, n.y, n.z);
        }
        const ix = o.geometry.index;
        if (ix) for (let j = 0; j < ix.count; j++) idx.push(ix.getX(j) + off);
        else for (let j = 0; j < p.count; j++) idx.push(j + off);
        off += p.count;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
      g.setIndex(idx);
      g.computeBoundingBox();
      g.computeBoundingSphere();
      return g;
    }
    function makeBag(color) {
      const bag = new THREE.Group();
      bag.name = color + " bean bag";
      const b = mesh(bag, pillowGeo, bagMats[color], V());
      b.castShadow = b.receiveShadow = true;
      const seam = seamMats[color];
      if (bagDetails.has("seam")) {
        mesh(bag, bagDetails.get("seam"), seam, V());
        mesh(bag, bagDetails.get("logo"), FM.white, V());
        return bag;
      }
      const points = [];
      for (let i = 0; i <= 40; i++) {
        const a = (i * Math.PI * 2) / 40;
        const cx = Math.cos(a),
          sz = Math.sin(a);
        points.push(
          V(
            3.97 * Math.sign(cx) * Math.abs(cx) ** (1 / 3),
            0,
            2.98 * Math.sign(sz) * Math.abs(sz) ** (1 / 3),
          ),
        );
      }
      for (let i = 0; i < 40; i++) {
        const a = points[i],
          b = points[i + 1];
        rod(bag, a, b, 0.045, seam, 6);
      } // Stylized white V E X strokes, constructed with tiny boxes on the top surface.
      const ink = FM.white;
      function stroke(x1, z1, x2, z2) {
        const a = V(x1, 0.96, z1),
          b = V(x2, 0.96, z2);
        box(bag, 0.15, 0.025, a.distanceTo(b), a.clone().add(b).multiplyScalar(0.5), ink, basis(a, b, Y));
      }
      stroke(-1.5, -0.45, -1.14, 0.45);
      stroke(-1.14, 0.45, -0.8, -0.45);
      stroke(-0.35, -0.45, -0.35, 0.45);
      for (const z of [-0.45, 0, 0.45]) stroke(-0.35, z, 0.28, z);
      stroke(0.65, -0.45, 1.37, 0.45);
      stroke(0.65, 0.45, 1.37, -0.45);
      const seams = bag.children.filter((o) => o.material === seam),
        marks = bag.children.filter((o) => o.material === FM.white);
      const sg = mergePrimitiveMeshes(seams),
        mg = mergePrimitiveMeshes(marks);
      bagDetails.set("seam", sg);
      bagDetails.set("logo", mg);
      for (const o of [...seams, ...marks]) o.removeFromParent();
      mesh(bag, sg, seam, V());
      mesh(bag, mg, FM.white, V());
      return bag;
    }
    function addBag(color, x, z, outside = false) {
      const o = makeBag(color);
      const p = F(x, z);
      p.y = bagDims.halfHeight;
      o.position.copy(p);
      o.rotation.y = 0;
      fieldGroup.add(o);
      const rec = { o, color, x, z, p, outside };
      fieldBags.push(rec);
      return rec;
    }
    // Full reconstructed field, not a schematic overlay. Tile and perimeter layout are dimensioned.
    fieldBox(90, 0.12, 125, 36.5, -0.41, 48.5, mat(0xf4f5f6, 0.95)); // ground for staged bags and tile shadows
    for (let ix = 0; ix < 6; ix++)
      for (let iz = 0; iz < 8; iz++) {
        const x = 0.5 + ix * 12 + 6,
          z = 0.5 + iz * 12 + 6;
        fieldBox(11.96, 0.34, 11.96, x, -0.18, z, FM.tile);
      }
    for (let ix = 0; ix < 6; ix++) fieldBox(1.0, 0.022, 96, 0.5 + ix * 12 + 6, 0.016, 48.5, FM.grid);
    for (let iz = 0; iz < 8; iz++) fieldBox(72, 0.022, 1.0, 36.5, 0.019, 0.5 + iz * 12 + 6, FM.grid);
    // Peg-hole clusters and the white ring highlights on black grid strips.
    {
      const positions = [];
      for (let ix = 0; ix < 6; ix++)
        for (let iz = 0; iz < 8; iz++)
          for (const ox of [1.5, 4.5, 7.5, 10.5])
            for (const oz of [1.5, 4.5, 7.5, 10.5])
              for (const dx of [-0.25, 0.25])
                for (const dz of [-0.25, 0.25])
                  positions.push(F(0.5 + ix * 12 + ox + dx, 0.5 + iz * 12 + oz + dz, 0.034));
      const holes = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.1, 0.1, 0.015, 8),
        FM.hole,
        positions.length,
      );
      const mx = new THREE.Matrix4();
      positions.forEach((p, i) => {
        mx.makeTranslation(p.x, p.y, p.z);
        holes.setMatrixAt(i, mx);
      });
      holes.instanceMatrix.needsUpdate = true;
      fieldGroup.add(holes);
    }
    {
      const points = [];
      for (let ix = 0; ix < 6; ix++)
        for (let j = 0; j < 192; j++)
          for (const dx of [-0.25, 0.25]) points.push(F(6.5 + 12 * ix + dx, 0.75 + j * 0.5, 0.037));
      for (let iz = 0; iz < 8; iz++)
        for (let j = 0; j < 144; j++)
          for (const dz of [-0.25, 0.25]) points.push(F(0.75 + j * 0.5, 6.5 + 12 * iz + dz, 0.038));
      const pegs = new THREE.InstancedMesh(
        new THREE.RingGeometry(0.058, 0.105, 8),
        FM.white,
        points.length,
      );
      const mx = new THREE.Matrix4(),
        q = new THREE.Quaternion().setFromAxisAngle(X, -Math.PI / 2);
      points.forEach((p, i) => {
        mx.compose(p, q, V(1, 1, 1));
        pegs.setMatrixAt(i, mx);
      });
      pegs.instanceMatrix.needsUpdate = true;
      fieldGroup.add(pegs);
    }
    for (const x of [0.22, 72.78])
      for (let i = 0; i < 8; i++) {
        fieldBox(0.44, 2.05, 11.94, x, 1.025, 0.5 + 6 + i * 12, FM.edge);
        fieldBox(0.5, 0.13, 11.96, x, 2.11, 0.5 + 6 + i * 12, FM.lightHole);
      }
    for (const z of [0.22, 96.78])
      for (let i = 0; i < 6; i++) {
        fieldBox(11.94, 2.05, 0.44, 0.5 + 6 + i * 12, 1.025, z, FM.edge);
        fieldBox(11.96, 0.13, 0.5, 0.5 + 6 + i * 12, 2.11, z, FM.lightHole);
      }
    // Match the photograph: bare neutral tiles, colored boundary rails only (no tinted floor fills).
    for (const zone of fieldLayout.zones) {
      const [x1, x2] = zone.x,
        [z1, z2] = zone.z;
      fieldBox(x2 - x1, 0.06, 0.46, (x1 + x2) / 2, 0.064, zone.line, FM[zone.color]);
      addFieldLabel(
        zone.color.toUpperCase() + (zone.kind === "floor" ? " FLOOR · 1" : " LOAD ZONE"),
        F((x1 + x2) / 2, (z1 + z2) / 2, 0.35),
      );
    }
    function levelMark(x, z, y, n, ang = 0, size = 1) {
      const g = new THREE.Group();
      g.position.copy(F(x, z, y));
      g.rotation.y = ang;
      fieldGroup.add(g);
      const scale = U * size;
      const seg = {
        a: [0.0, -0.45, 0.65, 0.1],
        b: [0.31, -0.225, 0.1, 0.45],
        c: [0.31, 0.225, 0.1, 0.45],
        d: [0, 0.45, 0.65, 0.1],
        e: [-0.31, 0.225, 0.1, 0.45],
        f: [-0.31, -0.225, 0.1, 0.45],
        g: [0, 0, 0.65, 0.1],
      };
      box(g, 0.11 * scale, 0.023, 0.95 * scale, V(-0.62 * scale, 0, 0), FM.white);
      box(g, 0.51 * scale, 0.023, 0.11 * scale, V(-0.4 * scale, 0, 0.42 * scale), FM.white);
      const map = { 1: "bc", 2: "abged", 3: "abgcd", 4: "fgbc" };
      for (const k of map[n]) {
        const [xx, zz, w, d] = seg[k];
        box(g, w * scale, 0.023, d * scale, V((xx + 0.49) * scale, 0, zz * scale), FM.white);
      }
    }
    function flatLine(a, b, width, m) {
      const aa = F(...a),
        bb = F(...b);
      return box(
        fieldGroup,
        width * U,
        0.018,
        aa.distanceTo(bb),
        aa.clone().add(bb).multiplyScalar(0.5),
        m,
        basis(aa, bb, Y),
      );
    }
    // Corner-specific signs keep the tier stack aligned with the actual two opposite corners.
    function pyramid(def) {
      const [x, z] = def.corner,
        [sx, sz] = def.direction,
        m = FM[def.color];
      let prev = 0;
      const point = (u, v, h) => [x + sx * u, z + sz * v, h];
      for (const tier of fieldLayout.tiers) {
        const n = tier.level,
          w = tier.width,
          h = tier.height,
          cx = x + (sx * w) / 2,
          cz = z + (sz * w) / 2;
        fieldBox(w, h - prev, w, cx, (h + prev) / 2, cz, m);
        fieldBox(w, 0.12, w, cx, h - 0.06, cz, FM.dark);
        // Yellow guideline has clipped corners and follows the two exposed tier edges.
        const inset = n === 3 ? 0.35 : 1.25,
          c = w - inset,
          diag = n === 3 ? 1.1 : 2.0;
        const guide = [
          [inset, c - diag],
          [inset + diag, c],
          [c - diag, c],
          [c, c - diag],
          [c, inset + diag],
          [c - diag, inset],
        ];
        for (let i = 1; i < guide.length; i++)
          flatLine(point(...guide[i - 1], h + 0.02), point(...guide[i], h + 0.02), 0.065, FM.yellow);
        // Hazard bands and the printed L-number on both exposed edges.
        const low = n === 3 ? 2.8 : 4.2,
          edge = w - 0.7;
        for (let k = low; k < w - 1.55; k += 0.48) {
          flatLine(point(k, edge - 0.6, h + 0.024), point(k + 0.46, edge, h + 0.024), 0.14, FM.white);
          flatLine(point(edge - 0.6, k, h + 0.024), point(edge, k + 0.46, h + 0.024), 0.14, FM.white);
        }
        levelMark(x + sx * 1.8, z + sz * (w - 1.2), h + 0.035, n, sz < 0 ? Math.PI : 0, 1.25);
        levelMark(
          x + sx * (w - 1.2),
          z + sz * 1.8,
          h + 0.035,
          n,
          sx < 0 ? Math.PI / 2 : -Math.PI / 2,
          1.25,
        );
        // Small PET fastener patterns around the exposed corner and edges.
        for (const [u, v] of [
          [0.45, 0.45],
          [w - 0.35, 0.45],
          [0.45, w - 0.35],
          [w - 0.35, w - 0.35],
        ])
          for (const du of [-0.1, 0.1])
            for (const dv of [-0.1, 0.1])
              fieldCylinder(
                0.052,
                0.018,
                x + sx * (u + du),
                h + 0.03,
                z + sz * (v + dv),
                FM.lightHole,
                Y,
                8,
              );
        if (n === 3) {
          const tx = def.target[0],
            tz = def.target[1];
          fieldCylinder(1.28, 0.024, tx, h + 0.02, tz, FM.yellow, Y, 8);
          octOutline(tx, tz, h + 0.038, 2.05, 0.06, FM.yellow, 0);
          fieldBox(6.25, 2, 0.36, x + sx * 3.125, 9, z + sz * 0.18, FM.dark);
        }
        const lp = n === 3 ? point(w / 2, w / 2, h + 0.45) : point(w - 2.3, w - 2.3, h + 0.45);
        addFieldLabel(def.color.toUpperCase() + " L" + n + " · " + [0, 3, 6, 12][n], F(...lp));
        prev = h;
      }
    }
    // True clipped-square octagon: 7-inch width with 2.25-inch corner cutouts, not a circular hoop.
    function octPoints(half, cut) {
      const b = half - cut;
      return [
        [-b, -half],
        [b, -half],
        [half, -b],
        [half, b],
        [b, half],
        [-b, half],
        [-half, b],
        [-half, -b],
      ];
    }
    function octOutline(x, z, y, half, width, m, cut = half * 0.643) {
      const ps = octPoints(half, cut || half * 0.643);
      for (let i = 0; i < 8; i++) {
        const p = ps[i],
          q = ps[(i + 1) % 8];
        flatLine([x + p[0], z + p[1], y], [x + q[0], z + q[1], y], width, m);
      }
    }
    function octPlate(x, z, top) {
      const shape = new THREE.Shape(),
        ps = octPoints(3.5, 2.25);
      ps.forEach(([a, b], i) => (i ? shape.lineTo(a * U, b * U) : shape.moveTo(a * U, b * U)));
      shape.closePath();
      const geo = geometry(
        "fieldL4Exact7in",
        () => new THREE.ExtrudeGeometry(shape, { depth: 0.2 * U, bevelEnabled: false }),
      );
      const q = new THREE.Quaternion().setFromAxisAngle(X, -Math.PI / 2);
      mesh(fieldGroup, geo, FM.dark, F(x, z, top - 0.2), q);
      octOutline(x, z, top + 0.024, 1.68, 0.055, FM.yellow);
      octOutline(x, z, top + 0.025, 1.43, 0.045, FM.yellow);
      for (let i = 0; i < 8; i++) {
        const p = ps[i];
        fieldCylinder(0.085, 0.022, x + p[0] * 0.93, top + 0.028, z + p[1] * 0.93, FM.white, Y, 10);
      }
      for (const sign of [-1, 1])
        for (let k = -1.1; k <= 1.1; k += 0.43) {
          flatLine(
            [x + k - 0.23, z + sign * 2.35, top + 0.032],
            [x + k + 0.23, z + sign * 3.08, top + 0.032],
            0.16,
            FM.white,
          );
        }
      levelMark(x - 2.65, z, top + 0.045, 4, Math.PI / 2, 0.8);
      levelMark(x + 2.65, z, top + 0.045, 4, -Math.PI / 2, 0.8);
    }
    for (const def of fieldLayout.pyramids) pyramid(def);
    // Wall/barrier coordinates from Appendix A, transformed to the new reference view.
    const l4Locations = fieldLayout.walls.map((w) => [w.tallX, w.z]);
    const startZone = {
      xMin: 54.5,
      xMax: 72.5,
      zMin: 41,
      zMax: 56.5,
      x: 63.5,
      z: 48.75,
      yaw: -Math.PI / 2,
    };
    function wall(def) {
      const { z, tallX, shortX, edgeX, barrierX, barrierZ } = def;
      for (const [x, tall] of [
        [tallX, true],
        [shortX, false],
      ]) {
        fieldCylinder(3.3, 0.62, x, 0.31, z, FM.dark, Y, 32);
        fieldCylinder(2.25, 0.8, x, 0.85, z, FM.dark, Y, 24);
        fieldCylinder(1.28, 6.25, x, 3.8, z, FM.yellow, Y, 28);
        if (tall) {
          fieldCylinder(0.42, 16.3, x, 15.45, z, FM.yellow, Y, 20);
          fieldCylinder(0.82, 4.2, x, 21.8, z, FM.dark, Y, 20);
          octPlate(x, z, 24);
          addFieldLabel("L4 · 16 / YELLOW ONLY", F(x, z, 24.55));
        }
      }
      const lo = Math.min(tallX, edgeX),
        hi = Math.max(tallX, edgeX);
      fieldCylinder(0.42, hi - lo, (lo + hi) / 2, 7.55, z, FM.yellow, X, 20);
      // Black triangular end mount visible in the supplied official render.
      const feet = [F(edgeX, z - 1.8, 2.15), F(edgeX, z + 1.8, 2.15)],
        apex = F(edgeX, z, 8.4);
      for (const f of feet) rod(fieldGroup, f, apex, 0.14 * U, FM.dark, 12);
      rod(fieldGroup, feet[0], feet[1], 0.13 * U, FM.dark, 12);
      fieldBox(0.5, 0.24, 3.8, edgeX, 2.18, z, FM.dark);
      fieldCylinder(0.5, 0.42, edgeX, 7.55, z, FM.dark, X, 18);
      const [a, b] = barrierX,
        [c, d] = barrierZ,
        mid = (c + d) / 2;
      fieldBox(b - a, 0.75, 1.0, (a + b) / 2, 0.375, mid, FM.yellow);
      for (const side of [-1, 1]) {
        const q = fieldBox(
          b - a,
          0.22,
          (d - c - 1) / 2,
          (a + b) / 2,
          0.19,
          mid + (side * (1 + (d - c - 1) / 2)) / 2,
          FM.yellow,
        );
        q.rotation.x = side * 0.288;
      } // 16.5-degree low sloped barrier
    }
    for (const w of fieldLayout.walls) wall(w);
    // Twenty bags placed exactly at the dimensioned starting locations; eighteen staged outside.
    for (const [c, ps] of Object.entries(starts)) for (const [x, z] of ps) addBag(c, x, z);
    for (const [c, ps] of Object.entries(fieldLayout.staging))
      for (const [x, z] of ps) addBag(c, x, z, true);
    const bluePreview = makeBag("blue");
    bluePreview.visible = false;
    scene.add(bluePreview);
    const demoBag = makeBag("yellow");
    demoBag.visible = false;
    scene.add(demoBag);
    const trail = new THREE.Group();
    scene.add(trail);
    trail.visible = false;
    const trailDots = [];
    for (let i = 0; i < 18; i++) {
      const dot = cyl(trail, 0.105, 0.105, V(), mat(0xe60000, 0.65), Y, 10);
      dot.castShadow = false;
      trailDots.push(dot);
    }
    // Batch static primitive geometry and each moving subassembly independently. Record identity survives batching.
    root.updateMatrixWorld(true);
    for (const r of records) {
      const inv = r.group.matrixWorld.clone().invert();
      r.bounds = new THREE.Box3();
      r.preview = [];
      r.group.traverse((o) => {
        if (!o.isMesh) return;
        o.geometry.computeBoundingBox();
        const local = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
        r.bounds.union(o.geometry.boundingBox.clone().applyMatrix4(local));
        r.preview.push({ geo: o.geometry, mat: o.material, matrix: local });
        o.userData.record = r;
      });
      if (r.bounds.isEmpty()) r.bounds.set(V(-0.1, -0.1, -0.1), V(0.1, 0.1, 0.1));
    }
    for (const p of parts) {
      const batches = new Map(),
        remove = [];
      p.g.traverse((o) => {
        if (!o.isMesh || o.material.transparent) return;
        let owner = p.g;
        for (let a = o.parent; a && a !== p.g; a = a.parent) {
          if (a.userData.dynamic) {
            owner = a;
            break;
          }
        }
        const key = `${owner.uuid}:${o.geometry.uuid}:${o.material.uuid}:${o.castShadow}:${o.receiveShadow}`;
        if (!batches.has(key)) batches.set(key, { owner, items: [] });
        batches.get(key).items.push(o);
      });
      for (const { owner, items } of batches.values()) {
        if (items.length < 2) continue;
        const inv = owner.matrixWorld.clone().invert(),
          f = items[0];
        const batch = new THREE.InstancedMesh(f.geometry, f.material, items.length);
        batch.castShadow = f.castShadow;
        batch.receiveShadow = f.receiveShadow;
        batch.userData.records = [];
        items.forEach((o, i) => {
          batch.setMatrixAt(i, new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
          batch.userData.records.push(o.userData.record);
          remove.push(o);
        });
        batch.instanceMatrix.needsUpdate = true;
        batch.computeBoundingBox();
        batch.computeBoundingSphere();
        owner.add(batch);
      }
      for (const o of remove) o.removeFromParent();
    }
    // The field is separate from robot framing; expensive static field meshes are batched as well.
    {
      fieldGroup.updateMatrixWorld(true);
      const b = new Map(),
        remove = [];
      fieldGroup.traverse((o) => {
        if (!o.isMesh || o.isInstancedMesh || o.material.transparent) return;
        for (let p = o.parent; p && p !== fieldGroup; p = p.parent)
          if (fieldBags.some((a) => a.o === p)) return;
        const key = o.geometry.uuid + ":" + o.material.uuid + ":" + o.castShadow + ":" + o.receiveShadow;
        if (!b.has(key)) b.set(key, []);
        b.get(key).push(o);
      });
      for (const a of b.values()) {
        if (a.length < 2) continue;
        const f = a[0],
          batch = new THREE.InstancedMesh(f.geometry, f.material, a.length);
        batch.castShadow = f.castShadow;
        batch.receiveShadow = f.receiveShadow;
        a.forEach((o, i) => {
          batch.setMatrixAt(i, o.matrixWorld);
          remove.push(o);
        });
        batch.instanceMatrix.needsUpdate = true;
        batch.computeBoundingBox();
        batch.computeBoundingSphere();
        fieldGroup.add(batch);
      }
      for (const o of remove) o.removeFromParent();
    }
    // The user-drawn start rectangle is an optional visual guide, not an official painted field marking.
    // Keep it out of the static field mesh batches so the label toggle can hide it independently.
    const startMarker = new THREE.Group();
    startMarker.name = "User reference start zone";
    fieldGroup.add(startMarker);
    const startPaint = mat(0xe60000, 0.8, 0, { transparent: true, opacity: 0.77, depthWrite: false });
    const szw = startZone.xMax - startZone.xMin,
      szd = startZone.zMax - startZone.zMin;
    for (const x of [startZone.xMin, startZone.xMax])
      fieldBox(0.1, 0.022, szd, x, 0.075, (startZone.zMin + startZone.zMax) / 2, startPaint, startMarker);
    for (const z of [startZone.zMin, startZone.zMax])
      fieldBox(szw, 0.022, 0.1, (startZone.xMin + startZone.xMax) / 2, 0.075, z, startPaint, startMarker);
    addFieldLabel("START / reference", F(startZone.xMax - 1, startZone.z, 0.24));
    root.updateMatrixWorld(true);
    const studioBounds = new THREE.Box3().setFromObject(root);
    const homeCenter = studioBounds.getCenter(V());
    for (const p of parts) {
      p.bounds = new THREE.Box3().setFromObject(p.g);
      p.center = p.bounds.getCenter(V());
      p.size = p.bounds.getSize(V());
      p.pull = p.offset.clone().normalize().multiplyScalar(2.5);
      p.g.position.set(0, 0, 0);
    }
    // Rev 11: shortest-angle, diagonal/forward/reverse action plan. Flight, load,
    // conveyor capture and ratchet reload have independent absolute-time channels.
    const durations = { reload: 8, film: 25 };
    const titles = {
      skill3: "Skill 3 · two L4 towers / 5 L4 + 10 L3 (practice)",
      arm: "L4 scoring · three yellow bags",
      shoot: "Slingshot · ten blue bags",
      skill: "Skill 1 · optimized 3 L4 + 10 L3 (practice)",
      skill2: "Skill 2 · clear red bag + 3 L4 + 10 L3 (practice)",
      reload: "Twin-motor ratchet reload",
      film: "25-second assembly film",
    };
    const demoButtons = {
      skill3: "skill3Demo",
      arm: "armDemo",
      shoot: "shootDemo",
      skill: "skillDemo",
      skill2: "skill2Demo",
      reload: "reloadDemo",
      film: "play",
    };
    const L4 = F(l4Locations[0][0], l4Locations[0][1], 24),
      L4Far = F(l4Locations[1][0], l4Locations[1][1], 24),
      PYRAMID = F(...fieldLayout.pyramids.find((p) => p.color === "blue").target);
    const initialYaw = startZone.yaw;
    const startEnvelope = studioBounds.clone().applyMatrix4(new THREE.Matrix4().makeRotationY(initialYaw));
    const foldedCenter = startEnvelope.getCenter(V());
    const initialPos = F(startZone.x, startZone.z).sub(V(foldedCenter.x, 0, foldedCenter.z));
    const startWorldBounds = startEnvelope.clone().translate(initialPos);
    const startFits =
      startWorldBounds.min.x >= F(startZone.xMin, startZone.zMin).x - 1e-6 &&
      startWorldBounds.max.x <= F(startZone.xMax, startZone.zMax).x + 1e-6 &&
      startWorldBounds.min.z >= F(startZone.xMin, startZone.zMin).z - 1e-6 &&
      startWorldBounds.max.z <= F(startZone.xMax, startZone.zMax).z + 1e-6;
    const fieldX = (p) => p.x / U + 36.5,
      fieldZ = (p) => p.z / U + 48.5;
    const shortest = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
    const angleTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
    function sampleSegment(t, a, b) {
      return clamp((t - a) / Math.max(1e-9, b - a), 0, 1);
    }
    function rootPoint(p) {
      return root.localToWorld(p.clone());
    }
    function trayBagLocal(t = 1, tilt = 0) {
      return armPoint(t).add(rotateX(V(0, 0.66, -2.6), tilt));
    }
    function getTrayBagPoint() {
      return trayDeck.localToWorld(V(0, 0.66, -2.6));
    }
    function shooterBagLocal(t) {
      return shooterOrigin
        .clone()
        .addScaledVector(shooterDir, t * shooterTravel)
        .add(seatOffset.clone());
    }
    function getShooterBagPoint() {
      return shooterCarriage.localToWorld(seatOffset.clone());
    }
    function setRobot(p, a) {
      root.position.copy(p);
      root.rotation.y = a;
      root.updateMatrixWorld(true);
    }
    function polyline(ps, t) {
      const lens = [];
      let total = 0;
      for (let i = 1; i < ps.length; i++) {
        const len = ps[i].distanceTo(ps[i - 1]);
        lens.push(len);
        total += len;
      }
      let d = clamp(t, 0, 1) * total;
      for (let i = 0; i < lens.length; i++) {
        if (d <= lens[i]) return ps[i].clone().lerp(ps[i + 1], lens[i] ? d / lens[i] : 0);
        d -= lens[i];
      }
      return ps.at(-1).clone();
    }
    const bagId = (color, x, z, outside = false) => {
      const id = fieldBags.findIndex(
        (b) => b.color === color && b.x === x && b.z === z && b.outside === outside,
      );
      if (id < 0) throw Error("Missing bag " + color + " " + x + " " + z);
      return id;
    };
    const goldIds = [
      bagId("yellow", 42.5, 104.8, true),
      bagId("yellow", 42.5, 54.5),
      bagId("yellow", 42.5, 42.5),
    ];
    const skill3GoldIds = [...goldIds, bagId("yellow", 30.5, 42.5), bagId("yellow", 30.5, 54.5)];
    const blueIds = [
      bagId("blue", 66.5, 66.5),
      bagId("blue", 66.5, 78.5),
      ...fieldBags.map((b, i) => (b.color === "blue" && b.outside ? i : -1)).filter((i) => i >= 0),
    ];
    const rearIn = Math.max(6.5, -studioBounds.min.z / U),
      frontIn = studioBounds.max.z / U,
      halfWidthIn = Math.max(Math.abs(studioBounds.min.x), Math.abs(studioBounds.max.x)) / U;
    // Yellow barrier's near edge is z=38.84 in. Back up to that edge, not through it.
    const firingZ = fieldLayout.walls[1].barrierZ[1] + rearIn + 0.1;
    const laneX = Math.min(66.0, 72.5 - halfWidthIn - 0.55),
      safeTurnX = Math.min(
        63.1,
        72.5 - Math.max(Math.hypot(rearIn, halfWidthIn), Math.hypot(frontIn, 3.6)) - 0.25,
      );
    const blueLoadPoint = F(69.0, 93.8, bagDims.halfHeight / U); // center of the user's marked blue loading patch
    const l4Dock = F(42.5 + Math.max(11.8, frontIn + 3.3 + 0.08), 60.5),
      l4Clear = F(56.5, 60.5),
      l4Yaw = -Math.PI / 2;
    const l4StackScale = 0.48,
      blueStackScale = 0.64;
    function bagLandingL4(i) {
      const center = L4.clone().add(V(0, 0, 0));
      center.x += 1.45 * U;
      center.z += (i === 1 ? 0.15 : i === 2 ? -0.15 : 0) * U;
      center.y += bagDims.halfHeight * l4StackScale * (2 * i + 1);
      return center;
    }
    function bagLandingBlue(i) {
      const slots = [
        [68, 4.9],
        [71.65, 4.9],
        [68, 1.55],
        [71.65, 1.55],
      ];
      const [x, z] = slots[i % 4],
        layer = Math.floor(i / 4);
      return F(x, z, 8 + (bagDims.halfHeight * blueStackScale * (2 * layer + 1)) / U);
    }
    // Fit the illustrative launch to the named scoring sheet; not a calibrated trajectory.
    function shotSolution(p, yaw, landing) {
      const start = p.clone().add(shooterBagLocal(1).applyAxisAngle(Y, yaw)),
        flat = V(landing.x - start.x, 0, landing.z - start.z),
        d = flat.length(),
        slope = shooterDir.y / Math.abs(shooterDir.z),
        deltaY = landing.y - start.y,
        seconds = Math.sqrt((2 * Math.max(0.01, slope * d - deltaY)) / GRAVITY),
        vel = flat.multiplyScalar(1 / seconds);
      vel.y = (slope * d) / seconds;
      const gp = GRAVITY * shooterDir.y,
        w = Math.sqrt((vel.length() ** 2 + 2 * gp * shooterTravel) / shooterTravel ** 2),
        eq = shooterTravel - gp / (w * w),
        stroke = Math.acos(clamp(1 - shooterTravel / eq, -1, 1)) / w;
      return { start, landing, seconds, vel, w, eq, stroke, rate: 1 };
    }
    function flightPoint(sol, t) {
      return sol.start
        .clone()
        .addScaledVector(sol.vel, t)
        .add(V(0, -0.5 * GRAVITY * t * t, 0));
    }
    function initialState() {
      return {
        p: initialPos.clone(),
        yaw: initialYaw,
        arm: 0,
        tilt: 0,
        shooter: 0,
        release: 0,
        drive: 0,
        belt: 0,
        wl: 0,
        wr: 0,
        score: 0,
        gold: 0,
        blue: 0,
        stage: "Ready",
        desc: "",
        mechanism: "Ready",
        bagState: "None",
        bagId: null,
        bagAction: null,
        cameraPoint: null,
      };
    }
    const redClearId = bagId("red", 42.5, 48.5),
      centerBlueId = bagId("blue", 30.5, 48.5);
    // All timings are visual estimates, not measured VEX motor performance.
    const pace = {
      drive: 36,
      reverse: 38,
      approach: 25,
      turn: 3.6,
      lift: 1.1,
      feed: 0.95,
      capture: 0.16,
      reverseRatchet: 0.9,
      engage: 0.24,
      reload: 1.45,
    };
    const redClearLanding = F(37.9, 48.5, bagDims.halfHeight / U);
    const isSkill = (key) => key === "skill" || key === "skill2" || key === "skill3";
    const goldTarget = (key) => (key === "skill3" ? 5 : key === "shoot" ? 0 : 3);
    const isFieldDemo = (key) => key === "arm" || key === "shoot" || isSkill(key);
    function buildProgram(which) {
      const prog = {
        mode: which,
        steps: [],
        deposits: [],
        loads: [],
        flights: [],
        feeds: [],
        shots: [],
        pushes: [],
        ids: [],
        duration: 0,
      };
      let cur = initialState(),
        held = null,
        holder = null,
        T = 0;
      let lastReady = 0;
      function add(sec, stage, desc, patch = {}, extra = {}) {
        const duration = Math.max(0.025, sec),
          a = { ...cur, p: cur.p.clone() },
          b = { ...cur, ...patch, p: (patch.p || cur.p).clone() };
        // The chain keeps running during a captured bag's transfer even while backing up.
        if (patch.belt === undefined) {
          let work = 0;
          for (const f of prog.feeds)
            work += Math.max(0, Math.min(T + duration, f.end) - Math.max(T, f.start));
          b.belt = cur.belt + work * 37;
        }
        let armDelay = 0;
        if (patch.arm !== undefined && patch.arm > cur.arm && held !== null && holder === "tray") {
          const f = prog.feeds.at(-1);
          if (f?.id === held) armDelay = clamp(f.end - T, 0, duration);
          b.arm = moveArm(cur.arm, patch.arm, Math.max(0, duration - armDelay));
        }
        if (extra.armDelay) {
          armDelay = Math.max(armDelay, Math.min(extra.armDelay, duration));
          b.arm = moveArm(cur.arm, patch.arm, Math.max(0, duration - armDelay));
        }
        const st = {
          start: T,
          end: T + duration,
          a,
          b,
          armDelay,
          beltFeed: patch.belt === undefined,
          stage,
          desc,
          mechanism: extra.mechanism || stage,
          bagId: extra.bagId ?? held,
          bagAction: extra.bagAction ?? (held !== null ? holder : null),
          source: extra.source,
          landing: extra.landing,
          solution: extra.solution,
          arc: extra.arc,
          turnArc: extra.turnArc,
          spring: extra.spring,
          camera: extra.camera,
          bagState: extra.bagState || (held !== null ? "One bag held" : "No bag held"),
        };
        prog.steps.push(st);
        T = st.end;
        cur = b;
        return st;
      }
      function turn(yaw, label = "Shortest heading correction", opts = {}) {
        const a = shortest(cur.yaw, yaw);
        if (Math.abs(a) < 1e-5) return;
        const dl = a * 7.96,
          sec = Math.max(0.055, Math.abs(a) / pace.turn);
        const patch = { yaw: cur.yaw + a, wl: cur.wl + dl, wr: cur.wr - dl };
        if (opts.arm !== undefined) {
          patch.arm = moveArm(cur.arm, opts.arm, sec);
          patch.tilt = 0;
        }
        if (opts.intake) patch.belt = cur.belt + sec * 37 * opts.intake;
        add(
          sec,
          label,
          "Shortest signed heading change; differential wheels turn in opposite directions.",
          patch,
          { mechanism: "Differential turn", camera: opts.camera },
        );
      }
      function moveArm(a, b, sec) {
        return a + Math.sign(b - a) * Math.min(Math.abs(b - a), sec / pace.lift);
      }
      function driveTo(p, reverse = false, label = "Drive direct", opts = {}) {
        const d = p.distanceTo(cur.p);
        if (d < 1e-6) return;
        let yaw = angleTo(cur.p, p) + (reverse ? Math.PI : 0);
        turn(yaw, opts.turnLabel || "Aim along the direct path", opts);
        const signed = d * (reverse ? -1 : 1),
          sec = Math.max(0.09, d / (opts.speed || (reverse ? pace.reverse : pace.drive)));
        const patch = { p, wl: cur.wl + signed, wr: cur.wr + signed };
        if (opts.intake) patch.belt = cur.belt + sec * 37 * opts.intake;
        if (opts.arm !== undefined) {
          patch.arm = moveArm(cur.arm, opts.arm, sec);
          patch.tilt = 0;
        }
        add(
          sec,
          label,
          opts.desc ||
            (reverse
              ? "Reverse directly along the chosen line."
              : "Travel directly along the current heading; no lateral slide."),
          patch,
          {
            mechanism:
              opts.intake === -1
                ? "Intake reverse"
                : opts.intake
                  ? "Intake forward"
                  : reverse
                    ? "Drive reverse"
                    : "Drive forward",
            camera: opts.camera,
            armDelay: opts.armDelay,
          },
        );
      }
      function shiftLane(p, label) {
        const a = cur.p.clone(),
          dx = p.x - a.x,
          dz = p.z - a.z,
          rev = dz < 0;
        turn(0);
        const length = Math.hypot(dx, dz) * 1.035;
        const sec = Math.max(0.3, length / pace.reverse);
        add(
          sec,
          label,
          "Reverse along one smooth differential-drive S-curve to align with the white wall and the yellow barrier.",
          { p, wl: cur.wl + (rev ? -length : length), wr: cur.wr + (rev ? -length : length), yaw: 0 },
          { arc: { dx, dz, reverse: rev }, mechanism: "Wall alignment" },
        );
      }
      function lift(value, label, cameraOverride = "l4") {
        const delta = Math.abs(value - cur.arm);
        if (delta < 1e-6) return;
        add(
          delta * pace.lift,
          label,
          value
            ? "Extend the paired linkages while retaining the bag."
            : "Lower the arm after clearing the tower.",
          { arm: value, tilt: 0 },
          {
            mechanism: value ? "L4 motor up" : "L4 motor down",
            camera: value && holder === "tray" ? cameraOverride : null,
          },
        );
      }
      function loadFromOutside(id) {
        const b = fieldBags[id];
        prog.loads.push({ id, start: T, end: T + 0.6, p: blueLoadPoint.clone(), source: b.p.clone() });
      }
      function feed(id, target, source) {
        held = id;
        holder = target;
        prog.ids.push(id);
        const enter =
          target === "shooter" ? Math.max(T + pace.feed - 0.23, lastReady) : T + pace.feed - 0.23;
        const f = {
          id,
          start: T,
          enter,
          end: enter + 0.23,
          target,
          source: source.clone(),
          sourceLocal: source.clone().sub(cur.p).applyAxisAngle(Y, -cur.yaw),
        };
        prog.feeds.push(f);
        add(
          pace.capture,
          target === "tray" ? "Capture yellow bag" : "Capture blue bag",
          "The leading paddle grips the bag. Transfer continues during reverse travel.",
          {},
          { mechanism: "Conveyor forward", bagState: "One bag on conveyor" },
        );
      }
      function waitForFeed() {
        const f = prog.feeds.at(-1);
        if (f && held === f.id && T < f.end - 1e-7)
          add(
            f.end - T,
            "Finish bag transfer",
            "Only the remaining transfer time is needed; the robot has already moved during the feed.",
            {},
            { mechanism: "Conveyor forward" },
          );
      }
      function scoreL4(i) {
        driveTo(l4Dock, false, "Dock at L4 tower", { speed: pace.approach, camera: "l4", arm: 1 });
        waitForFeed();
        lift(1, "Finish raising L4 arm");
        const landing = bagLandingL4(i);
        add(
          0.14,
          "Tip the L4 cage",
          "Tilt just enough for the yellow bag to leave the receiving cage.",
          { tilt: 0.18 },
          { mechanism: "L4 release", camera: "l4" },
        );
        const start = cur.p.clone().add(trayBagLocal(1, 0.18).applyAxisAngle(Y, cur.yaw)),
          height = Math.max(0.04, start.y - landing.y),
          secs = Math.max(0.16, Math.sqrt((2 * height) / GRAVITY));
        const id = held;
        const st = add(
          secs,
          "Deposit yellow bag " + (i + 1) + " / " + goldTarget(which),
          "The bag drops onto the existing L4 stack.",
          {},
          {
            bagAction: "drop",
            bagId: id,
            landing,
            source: start,
            mechanism: "Gravity deposit",
            camera: "l4",
            bagState: "Bag releasing",
          },
        );
        prog.deposits.push({
          id,
          time: st.end,
          p: landing,
          score: 16,
          scale: l4StackScale,
          yaw: cur.yaw,
          kind: "gold",
          tower: 0,
        });
        held = null;
        holder = null;
        cur.score += 16;
        cur.gold++;
        driveTo(l4Clear, true, "Back clear of the tower · lower L4", {
          speed: 26,
          camera: "l4",
          arm: 0,
          armDelay: 0.1,
        });
      }
      function captureGold(i, station, heading, pick) {
        const id = goldIds[i],
          b = fieldBags[id];
        driveTo(station, false, "Diagonal approach to yellow bag " + (i + 1), { arm: 0 });
        lift(0, "Finish lowering L4 for intake");
        turn(heading, "Aim at yellow bag " + (i + 1));
        driveTo(pick, false, "Intake yellow bag " + (i + 1), {
          intake: 1,
          speed: pace.approach,
          desc: "Direct approach to the selected yellow bag; avoid the other bags.",
        });
        feed(id, "tray", b.p);
      }
      function clearRed() {
        // The preload is held in the L4 cage. Reverse conveyor contacts ONLY the center red bag.
        const red = fieldBags[redClearId],
          contact = F(42.5 + 10.45, fieldZ(cur.p)),
          pushEnd = F(50.6, fieldZ(cur.p));
        driveTo(contact, false, "Reverse intake · approach center red bag", {
          intake: -1,
          speed: pace.drive,
          desc: "Intake spins outward while the robot approaches the red bag between the two yellow bags.",
        });
        const a = red.p.clone(),
          b = redClearLanding.clone(),
          contactEnd = F(40.15, 48.5, bagDims.halfHeight / U),
          pushStart = T;
        const st = add(
          contact.distanceTo(pushEnd) / 22,
          "Push the red bag out of the pickup lane",
          "Reverse paddles and forward chassis travel push the red bag toward the center. The yellow preload stays in its cage.",
          {
            p: pushEnd,
            wl: cur.wl + contact.distanceTo(pushEnd),
            wr: cur.wr + contact.distanceTo(pushEnd),
            belt: cur.belt - (contact.distanceTo(pushEnd) / 22) * 37,
          },
          { mechanism: "Intake reverse · push red bag" },
        );
        // A short, modeled outward slide continues after the reverse rollers disengage.
        prog.pushes.push({
          id: redClearId,
          start: pushStart,
          contactEnd: st.end,
          end: st.end + 0.28,
          source: a,
          mid: contactEnd,
          landing: b,
        });
        driveTo(F(59.5, fieldZ(cur.p)), true, "Reverse away · intake forward again", {
          intake: 1,
          desc: "The red bag stays displaced. Intake direction is restored immediately as the chassis backs away.",
        });
      }
      function goldSequence() {
        held = goldIds[0];
        holder = "tray";
        prog.ids.push(held);
        prog.preload = held;
        if (which === "skill2") clearRed();
        else
          driveTo(F(63, fieldZ(cur.p)), false, "Short forward clearance from start", {
            speed: pace.approach,
          });
        driveTo(l4Clear, false, "Turn left and drive diagonally toward L4", { speed: pace.drive, arm: 1 });
        scoreL4(0);
        const station2 = F(55.45, 54.5),
          pick2 = F(53.25, 54.5);
        captureGold(1, station2, -Math.PI / 2, pick2);
        driveTo(l4Clear, true, "Reverse diagonally toward L4 while feeding", { arm: 1 });
        scoreL4(1);
        const station3 = F(58.5, 48),
          bag3 = fieldBags[goldIds[2]].p.clone();
        bag3.y = 0;
        const ray = bag3.clone().sub(station3).normalize(),
          pick3 = bag3.clone().addScaledVector(ray, -10.75 * U);
        captureGold(2, station3, angleTo(station3, bag3), pick3);
        // First back out along the intake path to clear the red bag and barrier,
        // then reverse diagonally toward the same tower instead of a full rotation.
        driveTo(station3, true, "Back out while feeding yellow bag three", { arm: 1 });
        driveTo(l4Clear, true, "Reverse diagonally back to L4", { arm: 1 });
        scoreL4(2);
      }

      // Skill 3 only: the two middle non-target bags are physical objects, never
      // feeds/deposits. An approximate swept-footprint search with the V10 chassis
      // found no route to the two remote yellow bags if both blockers stay fixed.
      // Use two controlled reverse-intake pushes in the central corridor instead.
      const farYaw = Math.atan2(-1, -2),
        farDock = F(36, 47.5),
        farClear = F(36.5, 48.5);
      function pushCenterPair(x, z, label) {
        const end = F(x, z);
        turn(-Math.PI / 2, "Aim reverse intake along the center corridor", { arm: 0 });
        lift(0, "Keep L4 folded while clearing the corridor");
        const old = (id) => {
          const p = [...prog.pushes].reverse().find((e) => e.id === id);
          return p ? p.landing.clone() : fieldBags[id].p.clone();
        };
        const red = old(redClearId),
          blue = old(centerBlueId),
          d = cur.p.distanceTo(end),
          sec = d / pace.approach;
        const st = add(
          sec,
          label,
          "Reverse intake keeps the red and blue bags on the floor. The red bag is pushed ahead; the blue bag moves only after the red bag reaches it. No capture or points are awarded.",
          { p: end, wl: cur.wl + d, wr: cur.wr + d, belt: cur.belt - sec * 37 },
          {
            mechanism: "Intake reverse · controlled center-bag push",
            bagState: held !== null ? "Yellow bag retained in L4 cage" : "No bag held",
          },
        );
        // Preserve continuous contact: the red bag follows the nose, then the blue
        // bag follows the red at bag-width spacing. A short outward slide follows.
        for (const [id, source, offset, extraSlide] of [
          [redClearId, red, 10.4, 0.3],
          [centerBlueId, blue, 14.6, 0.5],
        ]) {
          const mid = source.clone();
          mid.x = Math.min(source.x, end.x - offset * U);
          const landing = mid.clone();
          if (mid.x < source.x - 1e-6) landing.x -= extraSlide * U;
          prog.pushes.push({
            id,
            start: st.start,
            contactEnd: st.end,
            end: st.end + 0.18,
            source,
            mid,
            landing,
            followX: true,
            offset,
          });
        }
      }
      function farLanding(stack) {
        const p = L4Far.clone(),
          out = V(-Math.sin(farYaw), 0, -Math.cos(farYaw));
        p.addScaledVector(out, 1.45 * U);
        p.addScaledVector(V(Math.cos(farYaw), 0, -Math.sin(farYaw)), (stack ? 0.15 : 0) * U);
        p.y += bagDims.halfHeight * l4StackScale * (2 * stack + 1);
        return p;
      }
      function scoreFarGold(stack) {
        // Last approach and lift are separate from the center-bag push. The
        // cage remains folded while the chassis maneuvers through the narrow gap.
        turn(farYaw, "Final shortest alignment to rear L4 tower", { camera: L4Far });
        waitForFeed();
        lift(1, "Raise L4 at rear tower", L4Far);
        const landing = farLanding(stack),
          i = 3 + stack;
        add(
          0.14,
          "Tip cage at rear L4 tower",
          "Release the yellow bag over the second 24-inch platform.",
          { tilt: 0.18 },
          { mechanism: "L4 release", camera: L4Far },
        );
        const start = cur.p.clone().add(trayBagLocal(1, 0.18).applyAxisAngle(Y, cur.yaw)),
          height = Math.max(0.04, start.y - landing.y),
          secs = Math.max(0.16, Math.sqrt((2 * height) / GRAVITY));
        const id = held;
        const st = add(
          secs,
          "Deposit yellow bag " + (i + 1) + " / 5 · rear tower",
          "The bag settles on the second L4 platform, separate from the three bags already scored on the near tower.",
          {},
          {
            bagAction: "drop",
            bagId: id,
            landing,
            source: start,
            mechanism: "Gravity deposit",
            camera: L4Far,
            bagState: "Bag releasing",
          },
        );
        prog.deposits.push({
          id,
          time: st.end,
          p: landing,
          score: 16,
          scale: l4StackScale,
          yaw: cur.yaw,
          kind: "gold",
          tower: 1,
        });
        held = null;
        holder = null;
        cur.score += 16;
        cur.gold++;
        driveTo(farClear, true, "Back clear of rear tower · lower L4", {
          speed: 26,
          camera: L4Far,
          arm: 0,
          armDelay: 0.1,
        });
      }
      function extraGoldSequence() {
        // Near tower already contains three physical yellow bags. Avoid detouring
        // around the perimeter or rotating the chassis through the barrier.
        driveTo(F(54, 48.5), false, "Diagonal into center clearing lane", { arm: 0 });
        turn(-Math.PI / 2, "Aim at central red bag", { arm: 0 });
        lift(0, "Finish folding L4");
        pushCenterPair(39.5, 48.5, "Clear red and blue blockers · reverse intake");
        driveTo(F(42, 48.5), true, "Back off the displaced bags", { arm: 0 });
        const cap4 = F(40, 47.5);
        driveTo(cap4, false, "Diagonal intake · yellow bag 4 / 5", {
          intake: 1,
          speed: pace.approach,
          desc: "Approach only the yellow bag nearest the rear tower, without feeding either center blocker.",
        });
        feed(skill3GoldIds[3], "tray", fieldBags[skill3GoldIds[3]].p);
        turn(-Math.PI / 2, "Align in the space freed by yellow bag 4");
        waitForFeed();
        // The yellow bag is secured in the independent L4 cage before reversing
        // intake. Moving through the vacated yellow-bag lane opens the dock.
        pushCenterPair(30.5, 47.5, "Finish clearing rear-tower approach");
        driveTo(F(36.25, 47.75), true, "Reverse diagonally into rear-tower alignment", { arm: 0 });
        driveTo(farDock, false, "Short diagonal dock at rear L4", { speed: pace.approach });
        scoreFarGold(0);
        // Preserve the shortest safe reverse/forward approach rather than a 180° loop.
        const station = F(41, 49.5),
          b = fieldBags[skill3GoldIds[4]],
          ground = b.p.clone();
        ground.y = 0;
        const ray = ground.clone().sub(station).normalize(),
          pick = ground.clone().addScaledVector(ray, -10.55 * U);
        driveTo(station, true, "Reverse diagonally toward last yellow bag", { arm: 0 });
        turn(angleTo(station, ground), "Aim intake at yellow bag 5", { arm: 0 });
        lift(0, "Finish lowering L4 for yellow bag 5");
        driveTo(pick, false, "Intake yellow bag 5 / 5", { intake: 1, speed: pace.approach });
        feed(skill3GoldIds[4], "tray", b.p);
        driveTo(F(37.5, 49), false, "Short diagonal return to rear L4", { arm: 0 });
        driveTo(farDock, false, "Dock at rear L4 for second deposit", { speed: pace.approach });
        scoreFarGold(1);
      }

      function shoot(i) {
        waitForFeed();
        if (T < lastReady - 1e-7)
          add(
            lastReady - T,
            "Finish reload interlock",
            "Drive and intake have already completed; wait only for the carriage to reach the loaded position.",
            {},
            { mechanism: "Reload interlock" },
          );
        const id = held,
          landing = bagLandingBlue(i),
          sol = shotSolution(cur.p, cur.yaw, landing),
          start = T,
          releaseTime = 0.18;
        add(
          releaseTime,
          "Disengage ratchet",
          "Reverse the motor pair to release the floating gear carrier.",
          { release: 1 },
          { mechanism: "Ratchet release", camera: landing },
        );
        const stroke = Math.max(0.06, sol.stroke * sol.rate);
        add(
          stroke,
          "Release elastic carriage",
          "The four rubber bands accelerate the carriage; the robot can drive as soon as the bag leaves.",
          { shooter: 1 },
          { spring: sol, mechanism: "Elastic release", camera: landing },
        );
        const launch = T,
          end = launch + sol.seconds,
          reverseEnd = Math.max(launch, start + pace.reverseRatchet),
          engageEnd = reverseEnd + pace.engage,
          reloadEnd = engageEnd + pace.reload;
        prog.flights.push({ id, yaw: cur.yaw, start: launch, end, solution: sol, landing });
        prog.deposits.push({
          id,
          time: end,
          p: landing,
          score: 12,
          scale: blueStackScale,
          yaw: 0,
          kind: "blue",
        });
        const doReload = i < 9;
        prog.shots.push({
          start,
          releaseEnd: start + releaseTime,
          launch,
          reverseEnd,
          engageEnd,
          reloadEnd,
          sol,
          reload: doReload,
        });
        lastReady = doReload ? reloadEnd : launch;
        held = null;
        holder = null;
        cur.score += 12;
        cur.blue++;
        // No landing pause. Caller starts its next forward move immediately at launch.
      }
      function blueSequence(combined) {
        if (combined) {
          // Reverse diagonal from the tower clearance to the first blue pickup, then
          // aim once down the wall-side lane. No square detour through the center.
          const first = F(safeTurnX, 57.3);
          driveTo(first, true, "Reverse diagonally toward the white-wall blue lane", { arm: 1 });
          turn(0, "Aim along the blue bag lane", { arm: 1 });
        } else {
          const r = Math.max(0, (fieldX(cur.p) - safeTurnX) * U);
          if (r > 0.02) {
            const a = cur.yaw,
              da = Math.PI / 2,
              b = a + da,
              p = cur.p.clone().add(V(r * (Math.cos(a) - Math.cos(b)), 0, r * (Math.sin(b) - Math.sin(a))));
            const sec = Math.max(0.28, da / pace.turn);
            add(
              sec,
              "Turn left 90° · raise L4",
              "Use one short differential arc for perimeter clearance; begin raising the arm during the turn.",
              {
                p,
                yaw: b,
                wl: cur.wl + r * da + da * 7.96,
                wr: cur.wr + r * da - da * 7.96,
                arm: moveArm(cur.arm, 1, sec),
              },
              { turnArc: { r, da }, mechanism: "Left turn / L4 motor up" },
            );
          } else turn(0, "Turn left 90°", { arm: 1 });
        }
        for (let i = 0; i < 10; i++) {
          const id = blueIds[i],
            b = fieldBags[id],
            source = i < 2 ? b.p.clone() : blueLoadPoint.clone();
          if (i >= 2) loadFromOutside(id);
          const x = fieldX(cur.p),
            z = fieldZ(source),
            pickup = F(x, z - (i === 0 ? 8.2 : 8.6));
          const firstArmTime = (1 - cur.arm) * pace.lift,
            approachSpeed =
              firstArmTime > 0.02
                ? Math.min(pace.drive, pickup.distanceTo(cur.p) / firstArmTime)
                : pace.drive;
          driveTo(
            pickup,
            false,
            i < 2 ? "Intake blue field bag " + (i + 1) : "Advance into Load Zone · bag " + (i - 1) + " / 8",
            {
              intake: 1,
              arm: 1,
              speed: approachSpeed,
              desc: "Drive straight to the next bag. Ratchet reload runs in parallel when required; load-zone placement finishes before arrival.",
            },
          );
          lift(1, "Finish opening the shooter path");
          feed(id, "shooter", source);
          if (i === 0) shiftLane(F(laneX, firingZ), "Back toward yellow barrier · align to white wall");
          else
            driveTo(F(laneX, firingZ), true, "Reverse straight to yellow barrier", {
              speed: pace.reverse,
              desc: "Back directly to the same wall-side firing position while the conveyor completes transfer.",
            });
          shoot(i);
        }
        add(
          pace.lift,
          "Return L4 to the drawing position",
          "The carriage stays at the top after the last shot. Hold the cage clear until reload.",
          { arm: drawingT, tilt: 0 },
          { mechanism: "L4 motor down" },
        );
      }
      if (which === "arm" || isSkill(which)) goldSequence();
      if (which === "skill3") extraGoldSequence();
      if (which === "shoot" || isSkill(which)) blueSequence(isSkill(which));
      if (which === "arm") lift(0, "Finish lowering L4");
      const lastDeposit = Math.max(0, ...prog.deposits.map((d) => d.time));
      if (T < lastDeposit)
        add(
          lastDeposit - T,
          "Final bag lands",
          "Allow the last airborne bag to settle without another driving or reload delay.",
          {},
        );
      add(
        0.12,
        "Practice sequence complete",
        `${cur.gold} yellow bags on L4 and ${cur.blue} blue bags on L3. Illustrative total: ${cur.score} points.`,
        {},
        { bagState: "No bag held" },
      );
      prog.duration = T;
      return prog;
    }
    const programs = {
      arm: buildProgram("arm"),
      shoot: buildProgram("shoot"),
      skill: buildProgram("skill"),
      skill2: buildProgram("skill2"),
      skill3: buildProgram("skill3"),
    };
    for (const [key, p] of Object.entries(programs)) durations[key] = p.duration;
    // Independent ratchet channel: preserve the 0.9-second reverse command, engage,
    // then wind down while the drivetrain moves. No pause for projectile flight.
    function ratchetAt(t, prog) {
      let drive = 0,
        shooter = 0,
        release = 0,
        activity = "";
      for (const e of prog.shots) {
        if (t < e.start) break;
        const rev = Math.min(t, e.reverseEnd) - e.start;
        drive -= 12 * Math.max(0, rev);
        if (t < e.releaseEnd) {
          release = sampleSegment(t, e.start, e.releaseEnd);
          shooter = 0;
          activity = "Ratchet disengaging";
          break;
        }
        if (t < e.launch) {
          release = 1;
          const tau = sampleSegment(t, e.releaseEnd, e.launch) * e.sol.stroke;
          shooter = clamp((e.sol.eq * (1 - Math.cos(e.sol.w * tau))) / shooterTravel, 0, 1);
          activity = "Elastic release";
          break;
        }
        shooter = 1;
        release = 1;
        if (t < e.reverseEnd) {
          activity = "Ratchet reverse / ready to engage";
          break;
        }
        if (!e.reload) {
          activity = "Final shot released";
          continue;
        }
        const en = sampleSegment(t, e.reverseEnd, e.engageEnd);
        release = 1 - ease(en);
        drive += 3.4 * en;
        if (t < e.engageEnd) {
          activity = "Ratchet engagement";
          break;
        }
        const k = sampleSegment(t, e.engageEnd, e.reloadEnd);
        shooter = 1 - ease(k);
        drive += 22 * k;
        release = 0;
        if (k < 1) {
          activity = "Reloading while moving";
          break;
        }
        activity = "Loaded";
      }
      return { drive, shooter, release, activity };
    }
    function stateAt(t, key) {
      if (key === "reload") {
        const s = initialState();
        s.p = V();
        s.yaw = 0;
        s.arm = 0.22;
        s.shooter = t < 1.1 ? 1 : 1 - ease(sampleSegment(t, 1.1, 6.1));
        s.release = t < 0.4 ? 1 : t < 1.1 ? 1 - ease(sampleSegment(t, 0.4, 1.1)) : 0;
        s.drive = t < 0.4 ? 0 : t < 6.1 ? 12 * Math.max(0, t - 0.4) : 68.4;
        s.stage =
          t < 0.4
            ? "Released carriage"
            : t < 1.1
              ? "Engage floating gear carrier"
              : t < 6.1
                ? "Wind the string and pull carriage down"
                : "Latched / ready";
        s.desc =
          "Twin motors drive the floating gear and winding drum. The four elastic bands stretch as the carriage descends.";
        s.mechanism = t < 6.1 ? "Reload mechanism" : "Loaded / holding";
        return s;
      }
      const prog = programs[key],
        st = prog.steps.find((a) => t < a.end) || prog.steps.at(-1),
        u = sampleSegment(t, st.start, st.end),
        k = ease(u),
        s = {
          ...st.a,
          stage: st.stage,
          desc: st.desc,
          mechanism: st.mechanism,
          bagState: st.bagState,
          bagId: st.bagId,
          bagAction: st.bagAction,
          step: st,
          u,
          k,
          cameraPoint: st.camera,
        };
      s.p = st.a.p.clone().lerp(st.b.p, k);
      s.yaw = st.a.yaw + shortest(st.a.yaw, st.b.yaw) * k;
      for (const key of ["arm", "tilt", "shooter", "release", "drive", "belt", "wl", "wr"])
        s[key] = mix(st.a[key], st.b[key], k);
      if (st.beltFeed) {
        let work = 0;
        for (const f of prog.feeds)
          work += Math.max(0, Math.min(t, st.end, f.end) - Math.max(st.start, f.start));
        s.belt = st.a.belt + work * 37;
      } else s.belt = mix(st.a.belt, st.b.belt, u);
      if (st.armDelay > 0) {
        s.arm = mix(st.a.arm, st.b.arm, ease(sampleSegment(t, st.start + st.armDelay, st.end)));
      }
      if (st.arc) {
        const { dx, dz, reverse } = st.arc;
        s.p = st.a.p.clone().add(V(dx * ease(k), 0, dz * k));
        const sign = reverse ? -1 : 1;
        s.yaw = Math.atan2(dx * 6 * k * (1 - k) * sign, dz * sign);
        const da = shortest(st.a.yaw, s.yaw);
        s.wl += da * 7.96;
        s.wr -= da * 7.96;
      }
      if (st.turnArc) {
        const { r, da } = st.turnArc,
          a = st.a.yaw,
          b = a + da * k;
        s.yaw = b;
        s.p = st.a.p.clone().add(V(r * (Math.cos(a) - Math.cos(b)), 0, r * (Math.sin(b) - Math.sin(a))));
      }
      if (st.spring) {
        const sol = st.spring,
          tau = clamp((u * (st.end - st.start)) / sol.rate, 0, sol.stroke);
        s.shooter = clamp((sol.eq * (1 - Math.cos(sol.w * tau))) / shooterTravel, 0, 1);
      }
      const r = ratchetAt(t, prog);
      s.shooter = r.shooter;
      s.release = r.release;
      s.drive = r.drive;
      if (r.activity && r.activity !== "Loaded" && r.activity !== "Final shot released")
        s.mechanism += " · " + r.activity;
      const scored = prog.deposits.filter((d) => d.time <= t + 1e-8);
      s.score = scored.reduce((n, d) => n + d.score, 0);
      s.gold = scored.filter((d) => d.kind === "gold").length;
      s.goldNear = scored.filter((d) => d.kind === "gold" && d.tower !== 1).length;
      s.goldFar = scored.filter((d) => d.kind === "gold" && d.tower === 1).length;
      s.blue = scored.filter((d) => d.kind === "blue").length;
      return s;
    }
    function drivePose(s) {
      for (const o of wheelRigs)
        o.quaternion
          .copy(o.userData.baseQ)
          .multiply(new THREE.Quaternion().setFromAxisAngle(X, (o.position.x < 0 ? s.wl : s.wr) / 2.506));
      driveGears.forEach((o, i) => {
        const dir = o.userData.driveSign;
        o.quaternion
          .copy(o.userData.baseQ)
          .multiply(
            new THREE.Quaternion().setFromAxisAngle(
              Y,
              (dir * (o.position.x < 0 ? s.wl : s.wr)) / (2.506 * o.userData.pitchRadius),
            ),
          );
      });
    }
    function resetFieldBags() {
      for (const b of fieldBags) {
        b.o.visible = true;
        b.o.position.copy(b.p);
        b.o.rotation.set(0, 0, 0);
        b.o.scale.set(1, 1, 1);
      }
      demoBag.visible = false;
      trail.visible = false;
    }
    function placePhysicalBag(id, pos, yaw = 0, tilt = 0, squash = 1, spread = true) {
      const o = fieldBags[id].o;
      o.visible = true;
      o.position.copy(pos);
      o.quaternion.setFromAxisAngle(Y, yaw).multiply(new THREE.Quaternion().setFromAxisAngle(X, tilt));
      const width = spread ? 1 / Math.sqrt(squash) : 1;
      o.scale.set(width, squash, width);
      return o;
    }
    // The moving belt carries the bag to the crest. Its horizontal momentum
    // carries it over the final sprocket, then the unsupported bag settles.
    // Both practice modes and the slow inspection use these same contact points.
    function feedPose(source, target, progress, transfer) {
      const h = bagDims.halfHeight + beltRadius + (target === "shooter" ? 0.45 : 0),
        low = beltFrame.localToWorld(V(0, h, beltEnd));
      const crest = beltFrame.localToWorld(V(0, h, -beltEnd));
      if (progress < 1) {
        const p = polyline(
          [rootPoint(source), rootPoint(V(0, 1.05, 15.9)), rootPoint(V(0, 2.4, 12.7)), low, crest],
          progress,
        );
        return { p, rot: Math.atan2(0.6, 0.8) * Math.sin(Math.PI * progress * 0.5) };
      }
      const tray = target === "tray",
        end = tray ? getTrayBagPoint() : getShooterBagPoint();
      const u = clamp(transfer, 0, 1),
        horizontal = 1 - (1 - u) ** 1.52;
      if (!tray) {
        // The upper belt tangent carries the bag beyond the sprocket before
        // it rolls onto the inclined floor. Finish along the carriage normal.
        const y = mix(crest.y, end.y, u * u) + 16.8 * u * (1 - u);
        const approach = end
          .clone()
          .addScaledVector(slideAxis.clone().applyQuaternion(root.quaternion), (y - end.y) / slideAxis.y);
        const travel = u - 0.066 * Math.sin(Math.PI * clamp(u / 0.5, 0, 1));
        const p = crest.clone().lerp(approach, 1 - (1 - clamp(travel / 0.78, 0, 1)) ** 1.4);
        p.y = y;
        return { p, rot: mix(Math.atan2(0.6, 0.8), pocketPitch, ease(sampleSegment(u, 0.21, 0.77))) };
      }
      const p = crest.clone().lerp(end, horizontal);
      // Delay the descent until the center clears the upper sprocket.
      const fall = sampleSegment(u, 0.26, 0.94);
      p.y = mix(crest.y, end.y, fall * fall);
      return { p, rot: mix(Math.atan2(0.6, 0.8), 0, ease(u / 0.79)) };
    }
    function carryPhase(point, progress, transfer, nominal) {
      const spacing = beltLength / paddleRigs.length;
      const traveled =
        progress < 1 ? beltEnd - beltFrame.worldToLocal(point.clone()).z : 2 * beltEnd + 8 * transfer;
      const offset = traveled - bagDims.depth / 2 - 0.125 - nominal;
      const weight = ease(progress / 0.28) * (1 - ease(sampleSegment(transfer, 0.48, 1)));
      return nominal + weight * (offset - spacing * Math.round(offset / spacing));
    }
    function applyDemo(key, t) {
      const s = stateAt(t, key);
      setRobot(s.p, s.yaw);
      setArmPose(s.arm, s.tilt);
      setShooterPose(s.shooter, s.release, s.drive);
      setBelt(s.belt);
      drivePose(s);
      root.updateMatrixWorld(true);
      resetFieldBags();
      if (key === "reload") return s;
      const prog = programs[key];
      // Restore all physical bags from original positions, then apply independent events.
      for (const l of prog.loads) {
        if (t >= l.end) placePhysicalBag(l.id, l.p);
        else if (t >= l.start) {
          const k = ease(sampleSegment(t, l.start, l.end)),
            p = l.source.clone().lerp(l.p, k);
          p.y += Math.sin(Math.PI * k) * 5 * U;
          placePhysicalBag(l.id, p);
        }
      }
      for (const pp of prog.pushes) {
        if (t >= pp.start) {
          let p;
          if (t < pp.contactEnd) {
            if (pp.followX) {
              p = pp.source.clone();
              p.x = Math.min(p.x, s.p.x - pp.offset * U);
            } else p = pp.source.clone().lerp(pp.mid, ease(sampleSegment(t, pp.start, pp.contactEnd)));
          } else p = pp.mid.clone().lerp(pp.landing, easeOut(sampleSegment(t, pp.contactEnd, pp.end)));
          placePhysicalBag(pp.id, p, 0, 0, 1);
        }
      }
      for (const d of prog.deposits) if (t >= d.time) placePhysicalBag(d.id, d.p, d.yaw, 0, d.scale, false);
      if (s.bagId !== null && s.bagAction) {
        const st = s.step,
          id = s.bagId,
          u = s.u,
          k = s.k;
        let p = null,
          rot = 0,
          yaw = s.yaw,
          squash = 1,
          spread = true;
        if (s.bagAction === "tray") {
          p = getTrayBagPoint();
          rot = s.tilt;
        } else if (s.bagAction === "shooter") {
          p = getShooterBagPoint();
          rot = pocketPitch;
        } else if (s.bagAction === "drop") {
          p = st.source.clone().lerp(st.landing, k);
          p.y = mix(st.source.y, st.landing.y, u * u);
          rot = s.tilt * (1 - k);
          squash = mix(1, l4StackScale, k);
          spread = false;
        }
        if (p) {
          placePhysicalBag(id, p, yaw, rot, squash, spread);
          s.activeBagPoint = p;
        }
      }
      // Conveyor path stays relative to the moving robot, not the old world position.
      // The bag reaches the upper conveyor before it can transfer into the loaded shooter.
      for (const f of prog.feeds)
        if (t >= f.start && t < f.end) {
          const progress = sampleSegment(t, f.start, f.start + pace.feed - 0.23);
          const transfer = sampleSegment(t, f.enter, f.end);
          const { p, rot } = feedPose(f.sourceLocal, f.target, progress, transfer);
          if (f.target === "shooter") setBelt(carryPhase(p, progress, transfer, s.belt));
          placePhysicalBag(f.id, p, s.yaw, rot, mix(0.93, 1, ease(transfer)), true);
          s.activeBagPoint = p;
        }
      // Airborne bags are updated even while the robot is already driving/reloading.
      for (const f of prog.flights)
        if (t >= f.start && t < f.end) {
          const u = sampleSegment(t, f.start, f.end),
            p = flightPoint(f.solution, u * f.solution.seconds);
          placePhysicalBag(
            f.id,
            p,
            f.yaw,
            pocketPitch * (1 - u),
            mix(1, blueStackScale, Math.max(0, (u - 0.9) / 0.1)),
            false,
          );
          if (!s.activeBagPoint && t - f.start < 0.35) s.activeBagPoint = p;
        }
      return s;
    }

    // User interface, part selection, field/studio modes, deterministic transport controls.
    let mode = "studio",
      demo = null,
      elapsed = 0,
      paused = false,
      filmLoop = true,
      selected = null,
      picked = null,
      isolated = null,
      cutaway = false,
      exploded = false,
      autoOrbit = true,
      viewYaw = 0.86,
      viewPitch = 0.43,
      desiredYaw = viewYaw,
      desiredPitch = viewPitch,
      zoom = 1,
      focusPoint = null,
      panOffset = V(),
      lastTime = performance.now(),
      explodeAmount = 0,
      explodeFrom = 0,
      explodeTarget = 0,
      explodeStart = 0,
      focusPull = 0,
      focusStart = 0,
      lastDemoState = null;
    // V18: independent live practice driver. No prerecorded timeline, target snapping,
    // or automatic score increments. All inputs affect one persistent field state.
    let free = null;
    const fdKeys = new Set();
    const fdJoy = { pointer: null, x: 0, y: 0 };
    const FD_JOY_DEADZONE = 0.12;
    function fdJoyVector(x, y) {
      const len = Math.hypot(x, y);
      if (len <= FD_JOY_DEADZONE) return { x: 0, y: 0 };
      const magnitude = (Math.min(1, len) - FD_JOY_DEADZONE) / (1 - FD_JOY_DEADZONE);
      return { x: (x / len) * magnitude, y: (y / len) * magnitude };
    }
    function fdSetJoystick(x, y) {
      const v = fdJoyVector(x, y);
      fdJoy.x = v.x;
      fdJoy.y = v.y;
      fdPaintKeys();
    }
    function fdResetJoystick() {
      const id = fdJoy.pointer;
      fdJoy.pointer = null;
      fdJoy.x = fdJoy.y = 0;
      const el = $("fdJoystick");
      if (id !== null && el?.hasPointerCapture?.(id)) {
        try {
          el.releasePointerCapture(id);
        } catch {}
      }
    }
    function fdDriveInput() {
      return {
        forward: clamp(Number(fdKeys.has("KeyW")) - Number(fdKeys.has("KeyS")) + fdJoy.y, -1, 1),
        turn: clamp(Number(fdKeys.has("KeyA")) - Number(fdKeys.has("KeyD")) - fdJoy.x, -1, 1),
      };
    }

    const FD_DRIVE = 34,
      FD_REVERSE = 32,
      FD_TURN = 2.7;
    const fdCommandCodes = new Set(["KeyW", "KeyA", "KeyS", "KeyD", "Space", "KeyF", "KeyL", "KeyQ"]);
    let fdControlsVisible = true;
    const FD_COUNTDOWN = 3,
      FD_MATCH_SECONDS = 60,
      FD_TRAY_TIP = 0.52,
      FD_SLIDE_STATIC = 0.26,
      FD_SLIDE_KINETIC = 0.18;
    function fdCanPlay() {
      return !!free && (!free.match || free.match.phase === "practice" || free.match.phase === "running");
    }
    function fdToggleControls() {
      fdControlsVisible = !fdControlsVisible;
      fdClearKeys();
      fdSyncUI();
      $("stage").focus({ preventScroll: true });
    }
    const fdMovementCodes = new Set(["KeyW", "KeyA", "KeyS", "KeyD"]);
    const fdFoot = {
      minX: studioBounds.min.x,
      maxX: studioBounds.max.x,
      minZ: studioBounds.min.z,
      maxZ: studioBounds.max.z,
    };
    // Conservative planar footprint. The raising arm and soft bags are not rigid-body meshes.
    const fdObstacles = [];
    function fdRect(x1, x2, z1, z2) {
      const a = F(x1, z1),
        b = F(x2, z2);
      return {
        type: "rect",
        cx: (a.x + b.x) / 2,
        cz: (a.z + b.z) / 2,
        hx: Math.abs(b.x - a.x) / 2,
        hz: Math.abs(b.z - a.z) / 2,
      };
    }
    for (const w of fieldLayout.walls) {
      for (const x of [w.tallX, w.shortX]) {
        const p = F(x, w.z);
        fdObstacles.push({ type: "circle", cx: p.x, cz: p.z, r: 3.3 * U });
      }
      fdObstacles.push(fdRect(...w.barrierX, ...w.barrierZ));
      fdObstacles.push(
        fdRect(Math.min(w.tallX, w.edgeX), Math.max(w.tallX, w.edgeX), w.z - 0.42, w.z + 0.42),
      );
    }
    for (const d of fieldLayout.pyramids) {
      const [x, z] = d.corner,
        [sx, sz] = d.direction,
        w = fieldLayout.tiers[0].width;
      fdObstacles.push(
        fdRect(
          Math.min(x, x + sx * w),
          Math.max(x, x + sx * w),
          Math.min(z, z + sz * w),
          Math.max(z, z + sz * w),
        ),
      );
    }
    function fdOBB(p, yaw) {
      const c = Math.cos(yaw),
        s = Math.sin(yaw),
        hx = (fdFoot.maxX - fdFoot.minX) / 2,
        hz = (fdFoot.maxZ - fdFoot.minZ) / 2,
        ox = (fdFoot.minX + fdFoot.maxX) / 2,
        oz = (fdFoot.minZ + fdFoot.maxZ) / 2;
      return { cx: p.x + c * ox + s * oz, cz: p.z - s * ox + c * oz, hx, hz, c, s };
    }
    function fdOverlap(p, yaw) {
      const b = fdOBB(p, yaw),
        { cx, cz, hx, hz, c, s } = b,
        ex = Math.abs(c) * hx + Math.abs(s) * hz,
        ez = Math.abs(s) * hx + Math.abs(c) * hz;
      const lo = F(0.5, 0.5),
        hi = F(72.5, 96.5);
      let pen = Math.max(0, lo.x - cx + ex, cx + ex - hi.x, lo.z - cz + ez, cz + ez - hi.z);
      for (const o of fdObstacles) {
        const dx = o.cx - cx,
          dz = o.cz - cz;
        let v;
        if (o.type === "circle") {
          const lx = c * dx - s * dz,
            lz = s * dx + c * dz;
          const qx = Math.max(0, Math.abs(lx) - hx),
            qz = Math.max(0, Math.abs(lz) - hz);
          v = o.r - Math.hypot(qx, qz);
          if (qx === 0 && qz === 0) v += Math.min(hx - Math.abs(lx), hz - Math.abs(lz));
        } else {
          v = Math.min(
            ex + o.hx - Math.abs(dx),
            ez + o.hz - Math.abs(dz),
            hx + o.hx * Math.abs(c) + o.hz * Math.abs(s) - Math.abs(c * dx - s * dz),
            hz + o.hx * Math.abs(s) + o.hz * Math.abs(c) - Math.abs(s * dx + c * dz),
          );
        }
        pen = Math.max(pen, v);
      }
      return Math.max(0, pen);
    }
    function fdClearKeys() {
      fdKeys.clear();
      fdResetJoystick();
      fdPaintKeys();
    }
    function fdPaintKeys() {
      const el = $("fdJoystick"),
        knob = $("fdStickKnob"),
        { forward, turn } = fdDriveInput(),
        len = Math.max(1, Math.hypot(forward, turn));
      if (knob?.style) {
        knob.style.setProperty("--jx", (-turn / len) * 30 + "%");
        knob.style.setProperty("--jy", (-forward / len) * 30 + "%");
      }
      el?.classList.toggle("active", !!(forward || turn));
      $("fdThrottle").textContent = Math.round(Math.min(1, Math.hypot(forward, turn)) * 100) + "%";
    }

    function fdMessage(s) {
      if (!free) return;
      free.notice = s;
      free.noticeUntil = free.time + 2.8;
    }
    function fdSurface(p) {
      const x = fieldX(p),
        z = fieldZ(p);
      let best = { y: 0, id: "floor", level: 0, color: null };
      for (const d of fieldLayout.pyramids) {
        const [ox, oz] = d.corner,
          [sx, sz] = d.direction,
          u = (x - ox) * sx,
          v = (z - oz) * sz;
        for (const tier of fieldLayout.tiers) {
          if (u >= 0 && v >= 0 && u <= tier.width && v <= tier.width && tier.height * U > best.y)
            best = {
              y: tier.height * U,
              id: d.color + "-L" + tier.level,
              level: tier.level,
              color: d.color,
            };
        }
      }
      for (let i = 0; i < l4Locations.length; i++) {
        const [xx, zz] = l4Locations[i],
          dx = Math.abs(x - xx),
          dz = Math.abs(z - zz);
        if (dx <= 3.5 && dz <= 3.5 && dx + dz <= 5.75 && 24 * U > best.y)
          best = { y: 24 * U, id: "L4-" + i, level: 4, color: "yellow" };
      }
      return best;
    }
    function fdFloorPoints(b) {
      const x = fieldX(b.o.position),
        z = fieldZ(b.o.position);
      const zone = fieldLayout.zones.find(
        (z0) => z0.kind === "floor" && x >= z0.x[0] && x <= z0.x[1] && z >= z0.z[0] && z <= z0.z[1],
      );
      return zone && (b.color === zone.color || b.color === "yellow") ? 1 : 0;
    }
    function fdLandingSurface(p, exclude) {
      const s = fdSurface(p);
      let y = s.y;
      for (let i = 0; i < free.bags.length; i++) {
        if (i === exclude) continue;
        const a = free.bags[i];
        if (a.status !== "landed" || a.surface !== s.id) continue;
        const o = fieldBags[i].o;
        if (Math.hypot(p.x - o.position.x, p.z - o.position.z) < 4.0)
          y = Math.max(y, o.position.y + bagDims.halfHeight * o.scale.y);
      }
      return { ...s, y };
    }
    function fdFinishLanding(id, p, s) {
      const b = fieldBags[id],
        r = free.bags[id],
        level = s.level;
      const scale = level ? (level === 4 ? l4StackScale : blueStackScale) : 1;
      p.y = s.y + bagDims.halfHeight * scale;
      const lo = F(0.5, 0.5),
        hi = F(72.5, 96.5);
      const outside = p.x < lo.x || p.x > hi.x || p.z < lo.z || p.z > hi.z;
      placePhysicalBag(id, p, free.yaw, 0, scale, false);
      r.status = outside ? "out" : level ? "landed" : "floor";
      r.surface = s.id;
      r.points = outside
        ? 0
        : level === 4
          ? b.color === "yellow"
            ? 16
            : 0
          : level
            ? b.color === s.color || b.color === "yellow"
              ? [0, 3, 6, 12][level]
              : 0
            : fdFloorPoints(b);
      if (r.points) fdMessage("+" + r.points + " points · " + (level ? "L" + level : "Floor"));
      else fdMessage(outside ? "Bag landed outside field" : "Bag landed · no score");
    }
    function fdAir(id, p, v) {
      free.bags[id].status = "air";
      free.bags[id].points = 0;
      free.flights.push({ id, p: p.clone(), v: v.clone(), time: 0 });
      free.held = null;
    }
    function fdUpdateFlights(dt) {
      for (let i = free.flights.length - 1; i >= 0; i--) {
        const a = free.flights[i],
          old = a.p.clone();
        a.time += dt;
        a.p.addScaledVector(a.v, dt);
        a.p.y -= 0.5 * GRAVITY * dt * dt;
        a.v.y -= GRAVITY * dt;
        const before = fdLandingSurface(old, a.id);
        let surf = fdLandingSurface(a.p, a.id),
          half = bagDims.halfHeight * (surf.level ? (surf.level === 4 ? l4StackScale : blueStackScale) : 1),
          y = surf.y + half;
        // The face of a stepped goal is solid: a low shot cannot pass through it or snap onto its top.
        if (surf.level > 0 && surf.level < 4 && surf.y > before.y + 0.1 && old.y < y - 0.08) {
          a.p.x = old.x;
          a.p.z = old.z;
          a.v.x *= -0.16;
          a.v.z *= -0.16;
          surf = fdLandingSurface(a.p, a.id);
          half = bagDims.halfHeight * (surf.level ? (surf.level === 4 ? l4StackScale : blueStackScale) : 1);
          y = surf.y + half;
        }
        const crossed = a.v.y <= 0 && a.p.y <= y && old.y >= y - 0.08;
        if (crossed || a.p.y <= bagDims.halfHeight || a.time > 5) {
          if (crossed) {
            const k = clamp((old.y - y) / Math.max(0.00001, old.y - a.p.y), 0, 1),
              hit = old.clone().lerp(a.p, k),
              impact = fdLandingSurface(hit, a.id);
            if (impact.id === surf.id) {
              a.p.x = hit.x;
              a.p.z = hit.z;
              surf = impact;
            }
          } else if (surf.level && old.y < y - 0.08) {
            surf = { y: 0, id: "floor", level: 0, color: null };
          }
          fdFinishLanding(a.id, a.p, surf);
          free.flights.splice(i, 1);
          continue;
        }
        placePhysicalBag(a.id, a.p, free.yaw + a.time * 0.8, -0.2 * Math.cos(a.time * 4), 1, false);
      }
    }
    function fdStartFeed(id) {
      const o = fieldBags[id].o;
      free.held = {
        id,
        target: free.armTarget === 1 ? "shooter" : "tray",
        stage: "feed",
        progress: 0,
        transfer: 0,
        sourceLocal: o.position.clone().sub(free.p).applyAxisAngle(Y, -free.yaw),
      };
      free.bags[id].status = "feeding";
      free.bags[id].points = 0;
      fdMessage("Bag captured · " + fieldBags[id].color);
    }
    function fdTryCapture() {
      if (!free.intake || free.held) return;
      let id = -1,
        best = Infinity;
      for (let i = 0; i < free.bags.length; i++) {
        if (free.bags[i].status !== "floor") continue;
        const p = fieldBags[i].o.position.clone().sub(free.p).applyAxisAngle(Y, -free.yaw);
        if (Math.abs(p.x) <= 6.0 && p.z >= 11.0 && p.z <= 20.5) {
          const d = Math.hypot(p.x, p.z - 16.0);
          if (d < best) {
            id = i;
            best = d;
          }
        }
      }
      if (id >= 0) fdStartFeed(id);
    }
    function fdUpdateHeld(dt) {
      const h = free.held;
      if (!h) return;
      const id = h.id;
      if (h.stage === "feed") {
        if (free.intake) h.progress = Math.min(1, h.progress + dt / (pace.feed - 0.23));
        const ready = h.target === "tray" ? free.arm <= 0.00001 : free.cycle === "ready" && free.arm > 0.55;
        if (h.progress >= 1 && ready && (free.intake || h.transfer > 0))
          h.transfer = Math.min(1, h.transfer + dt / 0.23);
        const pose = feedPose(h.sourceLocal, h.target, h.progress, h.transfer);
        if (h.transfer >= 1) {
          h.stage = h.target;
          free.bags[id].status = h.stage;
          fdMessage(h.stage === "tray" ? "Bag in L4 cage" : "Shooter loaded");
        }
        placePhysicalBag(id, pose.p, free.yaw, pose.rot, mix(0.93, 1, ease(h.transfer)), true);
        return;
      }
      if (h.stage === "tray") {
        // The cage tips forward as the linkage reaches its upper stop. Static friction
        // holds the bag while level; gravity then slides it toward the open front lip.
        const angle = free.tilt || 0;
        h.slide = h.slide || 0;
        h.slideV = h.slideV || 0;
        const along = GRAVITY * Math.sin(angle),
          normal = GRAVITY * Math.cos(angle);
        if (h.slideV > 0 || along > FD_SLIDE_STATIC * normal) {
          h.slideV = Math.max(0, h.slideV + (along - FD_SLIDE_KINETIC * normal) * dt);
          h.slide += h.slideV * dt;
        }
        const edge = 3.6;
        h.slide = Math.min(h.slide, edge);
        const p = trayDeck.localToWorld(V(0, 0.66, -2.6 + h.slide));
        placePhysicalBag(id, p, free.yaw, angle, 1, false);
        if (h.slide >= edge - 1e-6) {
          const slideVelocity = V(0, 0, h.slideV).applyAxisAngle(X, angle).applyAxisAngle(Y, free.yaw);
          const inherited = (free.bodyVelocity || V()).clone();
          fdAir(id, p, slideVelocity.add(inherited));
          fdMessage("L4 bag released · gravity");
        }
      } else if (h.stage === "shooter")
        placePhysicalBag(id, getShooterBagPoint(), free.yaw, pocketPitch, 1, false);
    }
    // Launch velocity is fixed from the V17 nominal shooting station. The user's
    // yaw controls the actual direction; there is no target lock or assisted landing.
    const fdNominalShot = shotSolution(F(laneX, firingZ), 0, bagLandingBlue(0));
    const fdLaunchSpeed = fdNominalShot.vel.length();
    function fdTriggerShot() {
      if (!free) return;
      if (free.cycle !== "ready") {
        fdMessage("Wait for automatic reload");
        return;
      }
      if (free.held?.stage !== "shooter") {
        fdMessage("Raise L4 and intake a bag into the shooter first");
        return;
      }
      free.cycle = "release";
      free.cycleT = 0;
      fdMessage("Ratchet release");
    }
    function fdUpdateRatchet(dt) {
      const f = free;
      f.cycleT += dt;
      if (f.cycle === "ready") {
        f.shooter = 0;
        f.release = 0;
        return;
      }
      if (f.cycle === "release") {
        f.release = ease(f.cycleT / 0.14);
        f.drive -= dt * 16;
        if (f.cycleT >= 0.14) {
          f.cycle = "fire";
          f.cycleT = 0;
        }
        return;
      }
      if (f.cycle === "fire") {
        const dur = Math.max(0.09, Math.min(0.24, fdNominalShot.stroke));
        f.shooter = easeOut(f.cycleT / dur);
        f.release = 1;
        if (f.cycleT >= dur) {
          f.shooter = 1;
          setShooterPose(1, 1, f.drive);
          root.updateMatrixWorld(true);
          const h = f.held;
          if (h?.stage === "shooter") {
            const p = getShooterBagPoint(),
              v = shooterDir.clone().applyAxisAngle(Y, f.yaw).multiplyScalar(fdLaunchSpeed);
            fdAir(h.id, p, v);
            f.shots++;
            fdMessage("Shot fired · automatic reload");
          }
          f.cycle = "reverse";
          f.cycleT = 0;
        }
        return;
      }
      if (f.cycle === "reverse") {
        f.shooter = 1;
        f.release = 1;
        f.drive -= dt * 16;
        if (f.cycleT >= Math.max(0.18, pace.reverseRatchet - 0.14 - 0.18)) {
          f.cycle = "engage";
          f.cycleT = 0;
        }
        return;
      }
      if (f.cycle === "engage") {
        f.release = 1 - ease(f.cycleT / pace.engage);
        f.drive += dt * 14;
        if (f.cycleT >= pace.engage) {
          f.cycle = "reload";
          f.cycleT = 0;
          f.release = 0;
        }
        return;
      }
      if (f.cycle === "reload") {
        f.release = 0;
        f.shooter = 1 - ease(f.cycleT / pace.reload);
        f.drive += dt * 16;
        if (f.cycleT >= pace.reload) {
          f.cycle = "ready";
          f.cycleT = 0;
          f.shooter = 0;
          fdMessage("Shooter ready");
        }
      }
    }
    function fdLoad() {
      if (!free) return;
      const id = free.bags.findIndex((r, i) => r.status === "outside" && fieldBags[i].color === "blue");
      if (id < 0) {
        fdMessage("All 8 blue match-load bags used");
        return;
      }
      const p = blueLoadPoint;
      const occupied =
        free.bags.some(
          (r, i) => ["floor", "loading"].includes(r.status) && fieldBags[i].o.position.distanceTo(p) < 9,
        ) || free.loads.length > 0;
      const q = p.clone().sub(free.p).applyAxisAngle(Y, -free.yaw);
      if (occupied || (Math.abs(q.x) < fdFoot.maxX + 3 && q.z > fdFoot.minZ - 3 && q.z < fdFoot.maxZ + 3)) {
        fdMessage("Load point occupied · clear it first");
        return;
      }
      free.bags[id].status = "loading";
      free.loads.push({ id, t: 0, source: fieldBags[id].o.position.clone() });
      free.loaded++;
      fdMessage("Match load " + free.loaded + "/8");
    }
    function fdUpdateLoads(dt) {
      for (let i = free.loads.length - 1; i >= 0; i--) {
        const a = free.loads[i];
        a.t += dt;
        const k = clamp(a.t / 0.45, 0, 1),
          p = a.source.clone().lerp(blueLoadPoint, ease(k));
        p.y += Math.sin(Math.PI * k) * 9;
        placePhysicalBag(a.id, p, 0, 0, 1, false);
        if (k >= 1) {
          free.bags[a.id].status = "floor";
          free.loads.splice(i, 1);
        }
      }
    }
    function fdAction(code) {
      if (!fdCanPlay()) return;
      switch (code) {
        case "KeyF":
          free.intake = !free.intake;
          fdMessage(free.intake ? "Intake on" : "Intake off");
          break;
        case "KeyL":
          free.armTarget = free.armTarget >= 0.5 ? 0 : 1;
          fdMessage(
            free.held?.stage === "shooter" || free.cycle !== "ready"
              ? "Arm stays clear until reload"
              : free.held?.stage === "feed"
                ? "Arm command queued until the bag lands"
                : free.armTarget
                  ? "L4 up"
                  : "L4 down",
          );
          break;
        case "Space":
          fdTriggerShot();
          break;
        case "KeyQ":
          fdLoad();
          break;
      }
      fdSyncUI();
    }
    function fdMove(dt) {
      const f = free,
        { forward, turn } = fdDriveInput();
      const speed = forward * (forward < 0 ? FD_REVERSE : FD_DRIVE) * (1 - 0.36 * Math.abs(turn)),
        omega = turn * FD_TURN * (1 - 0.23 * Math.abs(forward));
      let yaw = f.yaw + omega * dt;
      const mid = f.yaw + omega * dt * 0.5,
        d = speed * dt,
        p = f.p.clone().add(V(Math.sin(mid) * d, 0, Math.cos(mid) * d)),
        oldPen = fdOverlap(f.p, f.yaw);
      const ok = (a, b) => fdOverlap(a, b) <= Math.max(0.00001, oldPen - 0.00001);
      let moved = 0,
        turned = 0;
      if (ok(p, yaw)) {
        f.p.copy(p);
        f.yaw = yaw;
        moved = d;
        turned = omega * dt;
      } else {
        if (turn && ok(f.p, yaw)) {
          f.yaw = yaw;
          turned = omega * dt;
        }
        const alt = f.p.clone().add(V(Math.sin(f.yaw) * d, 0, Math.cos(f.yaw) * d));
        if (forward && ok(alt, f.yaw)) {
          f.p.copy(alt);
          moved = d;
        }
        if ((forward || turn) && !moved && !turned && f.time > f.noticeUntil)
          fdMessage("Field obstacle · reverse or steer");
      }
      f.wl += moved + turned * 7.96;
      f.wr += moved - turned * 7.96;
      return moved;
    }
    function fdPushFloorBags(dt, moved) {
      if (Math.abs(moved) < 0.0001) return;
      const f = free,
        lo = F(0.5, 0.5),
        hi = F(72.5, 96.5);
      for (let i = 0; i < f.bags.length; i++) {
        if (f.bags[i].status !== "floor") continue;
        const o = fieldBags[i].o,
          q = o.position.clone().sub(f.p).applyAxisAngle(Y, -f.yaw);
        const r = 2.8;
        if (
          q.x < fdFoot.minX - r ||
          q.x > fdFoot.maxX + r ||
          q.z < fdFoot.minZ - r ||
          q.z > fdFoot.maxZ + r
        )
          continue;
        const candidates = [
          { d: q.x - fdFoot.minX + r, v: V(-1, 0, 0) },
          { d: fdFoot.maxX + r - q.x, v: V(1, 0, 0) },
          { d: q.z - fdFoot.minZ + r, v: V(0, 0, -1) },
          { d: fdFoot.maxZ + r - q.z, v: V(0, 0, 1) },
        ].sort((a, b) => a.d - b.d);
        const push = candidates[0],
          p = o.position
            .clone()
            .addScaledVector(
              push.v.applyAxisAngle(Y, f.yaw),
              Math.min(push.d, Math.abs(moved) * 1.4 + 0.1),
            );
        p.x = clamp(p.x, lo.x + 2.2, hi.x - 2.2);
        p.z = clamp(p.z, lo.z + 2.2, hi.z - 2.2);
        if (fdSurface(p).level === 0) placePhysicalBag(i, p, o.rotation.y, 0, 1, false);
      }
    }
    function fdStep(dt) {
      if (!fdCanPlay() || dt <= 0) return;
      const f = free;
      f.time += dt;
      const oldP = f.p.clone(),
        moved = fdMove(dt);
      f.bodyVelocity = f.p
        .clone()
        .sub(oldP)
        .multiplyScalar(1 / dt);
      const aim =
        f.cycle !== "ready" || f.held?.stage === "shooter"
          ? 1
          : f.held?.stage === "feed"
            ? f.held.target === "tray"
              ? 0
              : 1
            : f.armTarget;
      const a = aim - f.arm;
      f.arm += Math.sign(a) * Math.min(Math.abs(a), dt / pace.lift);
      f.tilt = FD_TRAY_TIP * ease(clamp((f.arm - 0.88) / 0.12, 0, 1));
      if (f.intake) f.belt += dt * 37;
      setRobot(f.p, f.yaw);
      setArmPose(f.arm, f.tilt);
      setShooterPose(f.shooter, f.release, f.drive);
      fdUpdateRatchet(dt);
      setShooterPose(f.shooter, f.release, f.drive);
      root.updateMatrixWorld(true);
      fdUpdateLoads(dt);
      fdTryCapture();
      fdPushFloorBags(dt, moved);
      fdUpdateHeld(dt);
      fdUpdateFlights(dt);
      for (let i = 0; i < f.bags.length; i++)
        if (f.bags[i].status === "floor") f.bags[i].points = fdFloorPoints(fieldBags[i]);
    }
    function fdSyncUI() {
      const f = free,
        on = !!f,
        available = mode !== "studio";
      $("freeDrive").hidden = !available;
      $("freeDrive").setAttribute("aria-pressed", String(on));
      $("freeDrive").textContent = on ? "Exit drive" : "Free drive";
      $("freeControls").hidden = !on;
      document.body.classList.toggle("free-driving", on);
      document.body.classList.toggle("fd-controls-hidden", on && !fdControlsVisible);
      $("fdCount").hidden = !on || f.match.phase !== "countdown";
      if (!on) return;
      const can = fdCanPlay(),
        m = f.match,
        score = f.bags.reduce((a, r) => a + r.points, 0),
        held = f.held ? fieldBags[f.held.id].color + " / " + f.held.stage : "Empty",
        phase = f.cycle === "ready" ? "READY" : f.cycle.toUpperCase();
      $("fdInputPanel").hidden = !fdControlsVisible;
      $("fdControlsToggle").textContent = fdControlsVisible ? "Hide controls" : "Show controls";
      $("fdControlsToggle").setAttribute("aria-expanded", String(fdControlsVisible));
      $("fdIntake").setAttribute("aria-pressed", String(f.intake));
      $("fdIntakeState").textContent = f.intake ? "ON" : "OFF";
      $("fdIntake").disabled = !can;
      $("fdUp").setAttribute("aria-pressed", String(f.armTarget === 1));
      $("fdArmLabel").textContent = f.armTarget ? "L4 Down" : "L4 Up";
      $("fdArmIcon").textContent = f.armTarget ? "↓" : "↑";
      $("fdArmState").textContent =
        Math.abs(f.armTarget - f.arm) > 0.015
          ? f.armTarget
            ? "Raising…"
            : "Lowering…"
          : f.armTarget
            ? "Raised"
            : "Lowered";
      $("fdUp").disabled = !can;
      $("fdJoystick").setAttribute("aria-disabled", String(!can));
      $("fdShoot").disabled = !can || f.cycle !== "ready" || f.held?.stage !== "shooter";
      $("fdShootState").textContent =
        f.cycle === "ready" ? (f.held?.stage === "shooter" ? "READY" : "Empty") : "Reloading…";
      $("fdLoadState").textContent = f.loaded + " / 8";
      $("fdLoad").disabled = !can || f.loaded >= 8;
      $("fdStatus").textContent = held + " · Shooter " + phase + " · " + f.time.toFixed(1) + "s";
      $("hudTitle").textContent = m.phase === "practice" ? "Free Drive" : "60-second match";
      $("hudAction").hidden = false;
      $("hudAction").textContent =
        m.phase === "countdown"
          ? "Match begins in " + Math.ceil(m.countdown) + "…"
          : m.phase === "finished"
            ? "TIME UP · Final score " + m.finalScore + " PT"
            : f.time < f.noticeUntil
              ? f.notice
              : "Manual practice";
      $("hudRight").innerHTML =
        (m.phase === "finished" ? m.finalScore : score) + " PT<br>" + f.shots + " SHOTS";
      const seconds = Math.max(0, Math.ceil(m.remaining - 1e-8));
      $("fdMatchClock").textContent =
        String(Math.floor(seconds / 60)).padStart(2, "0") + ":" + String(seconds % 60).padStart(2, "0");
      $("fdMatchClock").classList.toggle(
        "urgent",
        m.phase === "finished" || (m.phase === "running" && m.remaining <= 10),
      );
      $("fdMatchStatus").textContent =
        m.phase === "countdown"
          ? "Get ready"
          : m.phase === "running"
            ? "LIVE"
            : m.phase === "finished"
              ? "TIME UP"
              : "Practice";
      $("fdCountText").textContent = String(Math.max(1, Math.ceil(m.countdown)));
      $("fdMatchStart").disabled = m.phase === "countdown" || m.phase === "running";
      $("fdMatchStart").textContent = m.phase === "finished" ? "Play again" : "Start 60s";
    }
    function fdUpdate(dt, wallDt = dt) {
      if (!free) return;
      if (fdInputBlocked() && (fdKeys.size || fdJoy.pointer !== null || fdJoy.x || fdJoy.y)) fdClearKeys();
      const f = free,
        m = f.match;
      wallDt = Math.max(0, wallDt);
      let left = Math.min(Math.max(0, dt), 0.075),
        finish = false;
      if (m.phase === "countdown") {
        const before = m.countdown;
        m.countdown = Math.max(0, before - wallDt);
        if (m.countdown <= 1e-8) {
          m.countdown = 0;
          m.phase = "running";
          fdClearKeys();
          fdMessage("GO!");
          const excess = Math.max(0, wallDt - before);
          m.remaining = Math.max(0, FD_MATCH_SECONDS - excess);
          left = Math.min(left, excess, FD_MATCH_SECONDS);
          finish = m.remaining <= 1e-8;
        } else left = 0;
      } else if (m.phase === "running") {
        left = Math.min(left, m.remaining);
        m.remaining = Math.max(0, m.remaining - wallDt);
        finish = m.remaining <= 1e-8;
      } else if (m.phase === "finished") left = 0;
      while (left > 1e-7) {
        const step = Math.min(left, 1 / 50);
        fdStep(step);
        left -= step;
      }
      if (finish) {
        m.remaining = 0;
        m.phase = "finished";
        m.finalScore = f.bags.reduce((sum, b) => sum + b.points, 0);
        f.intake = false;
        f.armTarget = f.arm;
        fdClearKeys();
      }
      const h = f.held;
      setBelt(
        h?.stage === "feed" && h.target === "shooter"
          ? carryPhase(fieldBags[h.id].o.position, h.progress, h.transfer, f.belt)
          : f.belt,
      );
      drivePose(f);
      fdSyncUI();
    }
    function fdStop() {
      if (!free) return;
      free = null;
      fdClearKeys();
      $("hudAction").hidden = true;
      $("freeControls").hidden = true;
      $("fdCount").hidden = true;
      document.body.classList.remove("free-driving");
      document.body.classList.remove("fd-controls-hidden");
      $("freeDrive").setAttribute("aria-pressed", "false");
      $("freeDrive").textContent = "Free drive";
      trail.visible = false;
    }
    function fdStart(timed = false) {
      timed = timed === true;
      reset();
      setMode("field");
      free = {
        ...initialState(),
        time: 0,
        armTarget: 0,
        intake: false,
        cycle: "ready",
        cycleT: 0,
        held: null,
        bags: fieldBags.map((b) => ({
          status: b.outside ? "outside" : "floor",
          surface: "floor",
          points: 0,
        })),
        loads: [],
        flights: [],
        loaded: 0,
        shots: 0,
        notice: "Ready · start empty; collect a field bag",
        noticeUntil: 3,
        match: {
          phase: timed ? "countdown" : "practice",
          countdown: timed ? FD_COUNTDOWN : 0,
          remaining: FD_MATCH_SECONDS,
          finalScore: null,
        },
      };
      setRobot(free.p, free.yaw);
      setArmPose(0, 0);
      root.updateMatrixWorld(true);
      if (timed && Number.isInteger(goldIds[0]) && goldIds[0] >= 0 && goldIds[0] < fieldBags.length) {
        const id = goldIds[0];
        free.bags[id].status = "tray";
        free.held = { id, stage: "tray", target: "tray", slide: 0, slideV: 0 };
        placePhysicalBag(id, getTrayBagPoint(), free.yaw, 0, 1, false);
        free.notice = "Yellow preload · ready for match";
      }
      desiredYaw = viewYaw = Math.PI / 2;
      desiredPitch = viewPitch = 1.32;
      autoOrbit = false;
      setFieldLabels(false);
      fdClearKeys();
      window.robotLabUI.closeTools();
      fdSyncUI();
      $("stage").focus({ preventScroll: true });
    }
    function fdStartMatch() {
      if (!free || free.match.phase === "countdown" || free.match.phase === "running") return;
      fdStart(true);
    }
    function fdExit() {
      fdStop();
      reset();
      setMode("field");
      fdSyncUI();
    }
    function fdInputBlocked() {
      return $("refDialog").open || !$("toolDrawer").hidden || document.hidden;
    }
    function fdKeyDown(e) {
      if (!free || !fdCommandCodes.has(e.code)) return false;
      if (fdInputBlocked() || ["INPUT", "SELECT", "TEXTAREA"].includes(e.target?.tagName)) {
        fdClearKeys();
        return true;
      }
      e.preventDefault();
      if (!fdCanPlay()) {
        fdClearKeys();
        return true;
      }
      if (fdMovementCodes.has(e.code)) {
        fdKeys.add(e.code);
        fdPaintKeys();
      } else if (!e.repeat) fdAction(e.code);
      return true;
    }
    window.addEventListener("keyup", (e) => {
      if (fdKeys.delete(e.code)) fdPaintKeys();
    });
    window.addEventListener("blur", fdClearKeys);
    document.addEventListener("visibilitychange", fdClearKeys);
    $("freeDrive").addEventListener("click", () => (free ? fdExit() : fdStart()));
    $("freeDemo").addEventListener("click", () => fdStart());
    $("fdRestart").addEventListener("click", () => fdStart());
    $("fdExit").addEventListener("click", fdExit);
    $("fdMatchStart").addEventListener("click", fdStartMatch);
    $("fdControlsToggle").addEventListener("click", fdToggleControls);
    const fdStick = $("fdJoystick");
    function fdReadStick(e) {
      const r = fdStick.getBoundingClientRect(),
        radius = Math.min(r.width, r.height) * 0.3;
      if (radius <= 0) return;
      fdSetJoystick(
        (e.clientX - r.left - r.width / 2) / radius,
        (r.top + r.height / 2 - e.clientY) / radius,
      );
    }
    fdStick.addEventListener("pointerdown", (e) => {
      if (!fdCanPlay() || !fdControlsVisible || fdInputBlocked() || fdJoy.pointer !== null || e.button > 0)
        return;
      e.preventDefault();
      e.stopPropagation();
      fdJoy.pointer = e.pointerId;
      try {
        fdStick.setPointerCapture(e.pointerId);
      } catch {}
      fdReadStick(e);
    });
    fdStick.addEventListener("pointermove", (e) => {
      if (fdJoy.pointer !== e.pointerId) return;
      e.preventDefault();
      if (!fdCanPlay() || fdInputBlocked()) {
        fdResetJoystick();
        fdPaintKeys();
        return;
      }
      fdReadStick(e);
    });
    function fdReleasePointer(e) {
      if (fdJoy.pointer !== e.pointerId) return;
      fdResetJoystick();
      fdPaintKeys();
    }
    for (const event of ["pointerup", "pointercancel", "lostpointercapture"])
      fdStick.addEventListener(event, fdReleasePointer);
    for (const event of ["pointerup", "pointercancel"]) window.addEventListener(event, fdReleasePointer);
    fdStick.addEventListener("contextmenu", (e) => e.preventDefault());
    for (const b of document.querySelectorAll("[data-fd-action]")) {
      let lastPointerAt = -Infinity;
      b.addEventListener("pointerdown", (e) => {
        if (b.disabled || !fdCanPlay() || fdInputBlocked() || !fdControlsVisible || e.button > 0) return;
        e.preventDefault();
        e.stopPropagation();
        lastPointerAt = performance.now();
        fdAction(b.dataset.fdAction);
      });
      b.addEventListener("click", (e) => {
        if (
          e.detail === 0 &&
          !e.pointerType &&
          !e.sourceCapabilities?.firesTouchEvents &&
          performance.now() - lastPointerAt > 500 &&
          !b.disabled &&
          !fdInputBlocked()
        )
          fdAction(b.dataset.fdAction);
      });
      b.addEventListener("contextmenu", (e) => e.preventDefault());
    }

    const manualUI = {
      root: $("manualHUD"),
      intake: $("intakeToggle"),
      armUp: $("armUp"),
      armDown: $("armDown"),
      shoot: $("shootManual"),
      reload: $("reloadManual"),
    };
    const manual = {
      intakeOn: false,
      belt: 0,
      arm: 0,
      armTarget: 0,
      shooter: 0,
      release: 0,
      drive: 0,
      wl: 0,
      wr: 0,
      shooting: 0,
      reloading: 0,
    };
    let pocketOnly = false,
      loadPreview = null;
    function transferStudy(on) {
      $("watchFeed").textContent = on ? "Back to carriage" : "Watch intake transfer";
      if (!on) {
        updateVisibility();
        return;
      }
      for (const p of parts) p.g.visible = ["intake", "conveyor", "shooter"].includes(p.id);
    }
    $("watchFeed").onclick = () => {
      const wasShowing = loadPreview?.study;
      const shooter = parts.find((p) => p.id === "shooter");
      selectModule(shooter);
      if (wasShowing) {
        pocketView(1.03, 0.77);
        return;
      }
      beginFeed("shooter");
      Object.assign(loadPreview, { time: 0, detail: false, study: true });
      transferStudy(true);
      desiredYaw = 1.22;
      desiredPitch = 0.64;
      zoom = 0.98;
    };
    function showCarriageOnly(on) {
      pocketOnly = !!on;
      railFrame.visible = !on;
      for (const b of shooterBands) b.r.o.visible = !on;
      $("pocketOnly").textContent = on ? "Show full slide" : "Carriage only";
      $("pocketOnly").setAttribute("aria-pressed", String(on));
    }
    function pocketView(yaw, pitch) {
      if (loadPreview?.study) {
        transferStudy(false);
        loadPreview.study = false;
        loadPreview.detail = true;
        if (!loadPreview.landed) loadPreview.time = 2.54;
      }
      if (isolated?.id !== "shooter") {
        isolated = parts.find((p) => p.id === "shooter");
        updateVisibility();
      }
      clearPick();
      autoOrbit = false;
      $("orbit").setAttribute("aria-pressed", "false");
      focusPoint = null;
      zoom = 0.95;
      panOffset.set(0, 0, 0);
      showCarriageOnly(true);
      desiredYaw = yaw;
      desiredPitch = pitch;
      if (phone()) window.robotLabUI.closeTools();
    }
    $("pocketOnly").onclick = () => {
      if (!pocketOnly) {
        pocketView(1.03, 0.77);
        return;
      }
      clearPick();
      focusPoint = null;
      zoom = 1;
      panOffset.set(0, 0, 0);
      showCarriageOnly(false);
      desiredYaw = 0.73;
      desiredPitch = 0.81;
      if (phone()) window.robotLabUI.closeTools();
    };
    $("pocketPhoto").onclick = () => showReference(159);
    $("pocketSide").onclick = () => pocketView(Math.PI / 2, 0.035);
    $("pocketTop").onclick = () => pocketView(Math.PI, Math.PI / 3);
    function previewLabel() {
      manualUI.root.dataset.carriage = String(isolated?.id === "shooter");
      const toShooter = isolated?.id === "shooter" || (!isolated && manual.armTarget === 1);
      $("loadCage").textContent = loadPreview ? "Clear bag" : toShooter ? "Load shooter" : "Load L4 bag";
      $("loadCage").disabled =
        !loadPreview && toShooter && !!(manual.shooter || manual.shooting || manual.reloading);
    }
    function clearPreview() {
      if (loadPreview?.study) {
        loadPreview.study = false;
        transferStudy(false);
      }
      loadPreview = null;
      demoBag.visible = bluePreview.visible = false;
      previewLabel();
    }
    function beginFeed(target, fromIntake = false) {
      if (mode !== "studio" || demo || loadPreview) return;
      const shooter = target === "shooter";
      if (shooter && (manual.shooter || manual.shooting || manual.reloading)) return;
      const detail = shooter && isolated?.id === "shooter";
      if (!detail && !fromIntake) {
        reset();
        desiredYaw = shooter ? 1.37 : 1.96;
        desiredPitch = shooter ? 0.33 : 0.32;
        zoom = 0.96;
      }
      if (detail) {
        clearPick();
        focusPoint = null;
        panOffset.set(0, 0, 0);
      }
      if (!fromIntake) window.robotLabUI.closeTools();
      autoOrbit = false;
      $("orbit").setAttribute("aria-pressed", "false");
      manual.armTarget = shooter ? 1 : 0;
      loadPreview = { time: detail ? 2.54 : 0, target, detail, fromIntake };
      syncManualUI();
    }
    $("loadCage").onclick = () => {
      if (loadPreview) {
        clearPreview();
        syncManualUI();
        return;
      }
      beginFeed(isolated?.id === "shooter" || (!isolated && manual.armTarget === 1) ? "shooter" : "tray");
    };
    function previewFeed(dt) {
      if (!loadPreview) return;
      const a = loadPreview,
        shooter = a.target === "shooter",
        bag = shooter ? bluePreview : demoBag;
      if (
        (isolated && isolated.id !== "shooter") ||
        exploded ||
        demo ||
        mode !== "studio" ||
        (shooter && manual.shooter >= 1)
      ) {
        clearPreview();
        syncManualUI();
        return;
      }
      if (soloRecord) {
        bag.visible = false;
        return;
      }
      if (a.time < 3.2 && (!a.fromIntake || manual.intakeOn || a.time > 2.54))
        a.time = Math.min(3.2, a.time + dt * (a.detail ? 0.45 : a.study && a.time >= 2.54 ? 0.42 : 1));
      const progress = sampleSegment(a.time, 0.32, 2.54),
        transfer = sampleSegment(a.time, 2.54, 3.2);
      let pose = feedPose(V(0, 0.98, 19), a.target, progress, transfer);
      if (a.time >= 3.2) {
        pose = shooter ? { p: getShooterBagPoint(), rot: pocketPitch } : { p: getTrayBagPoint(), rot: 0 };
        if (!a.landed) {
          a.landed = true;
          syncManualUI();
        }
      }
      if (shooter && a.time < 3.2) setBelt(carryPhase(pose.p, progress, transfer, manual.belt));
      bag.visible = true;
      bag.position.copy(pose.p);
      bag.rotation.set(pose.rot, 0, 0);
    }
    function resetManual() {
      clearPreview();
      showCarriageOnly(false);
      manual.intakeOn = false;
      manual.belt = 0;
      manual.arm = 0;
      manual.armTarget = 0;
      manual.shooter = 0;
      manual.release = 0;
      manual.drive = 0;
      manual.wl = 0;
      manual.wr = 0;
      manual.shooting = 0;
      manual.reloading = 0;
      syncManualUI();
    }
    function syncManualUI() {
      previewLabel();
      const can = mode === "studio" && !demo;
      manualUI.root.hidden = !can;
      manualUI.intake.textContent = "Intake: " + (manual.intakeOn ? "On" : "Off");
      manualUI.intake.classList.toggle("active", manual.intakeOn);
      manualUI.armUp.classList.toggle("active", manual.armTarget === 1);
      manualUI.armDown.classList.toggle("active", manual.armTarget === 0);
      const busy = manual.shooting > 0 || manual.reloading > 0;
      manualUI.shoot.disabled =
        !can || busy || manual.shooter > 0.92 || !!(loadPreview && loadPreview.time < 3.2);
      manualUI.reload.disabled = !can || busy || manual.shooter < 0.92;
      manualUI.armUp.disabled = !can;
      manualUI.armDown.disabled = !can;
      manualUI.intake.disabled = !can;
    }
    function updateManual(dt) {
      if (demo || mode !== "studio") return;
      const loadingBag = loadPreview && loadPreview.time < 3.2;
      manual.arm = mix(
        manual.arm,
        loadPreview?.target === "shooter"
          ? 1
          : loadingBag
            ? 0
            : manual.shooting > 0 || manual.shooter > 0.01 || manual.reloading > 0
              ? 1
              : manual.armTarget,
        1 - Math.exp(-dt * 5.5),
      );
      if (Math.abs(manual.arm - manual.armTarget) < 0.0001) manual.arm = manual.armTarget;
      if (manual.intakeOn || (loadingBag && !loadPreview.fromIntake)) manual.belt += dt * 16.5;
      if (manual.shooting > 0 && manual.arm > 0.3) {
        manual.shooting += dt;
        const u = Math.min(manual.shooting / 0.42, 1);
        manual.release = u;
        manual.shooter = easeOut(u);
        if (u >= 1) {
          manual.shooting = 0;
          manual.release = 1;
          manual.shooter = 1;
          manual.drive = 0;
          syncManualUI();
          if (!manual.armTarget) triggerManualReload();
        }
      } else if (manual.reloading > 0) {
        manual.reloading += dt;
        const u = Math.min(manual.reloading / 1.35, 1);
        manual.drive = 22 * u;
        manual.release = 1 - u;
        manual.shooter = 1 - ease(u);
        if (u >= 1) {
          manual.reloading = 0;
          manual.release = 0;
          manual.shooter = 0;
          manual.drive = 0;
          syncManualUI();
        }
      }
      setArmPose(manual.arm, 0);
      if (!$("liftStudy").hidden) {
        $("liftAngle").value = Math.round(manual.arm * 1000);
        $("liftValue").value = Math.round((mix(LIFT.low, LIFT.high, manual.arm) * 180) / Math.PI) + "°";
      }
      setShooterPose(manual.shooter, manual.release, manual.drive);
      setBelt(manual.belt);
      drivePose({ wl: manual.wl, wr: manual.wr });
      previewFeed(dt);
    }
    function triggerManualShoot() {
      if (loadPreview && loadPreview.time < 3.2) return;
      if (demo || mode !== "studio" || manual.shooting > 0 || manual.reloading > 0 || manual.shooter > 0.92)
        return;
      manual.armTarget = 1;
      manual.shooting = 0.0001;
      manual.release = 0;
      syncManualUI();
    }
    function triggerManualReload() {
      if (demo || mode !== "studio" || manual.shooting > 0 || manual.reloading > 0 || manual.shooter < 0.92)
        return;
      manual.reloading = 0.0001;
      syncManualUI();
    }
    let showFieldLabels = true,
      hudClosed = false,
      hudCollapsed = false,
      hudDragged = false,
      hudDrag = null;
    const phone = () => window.robotLabUI.mobile();
    const demoPanel = $("demoHUD");
    function setFieldLabels(on) {
      showFieldLabels = !!on;
      $("fieldLabelToggle").setAttribute("aria-pressed", String(showFieldLabels));
      $("fieldLabelToggle").textContent = "Field labels: " + (showFieldLabels ? "On" : "Off");
      $("fieldLabels").hidden = !showFieldLabels;
      startMarker.visible = showFieldLabels;
    }
    $("fieldLabelToggle").addEventListener("click", () => setFieldLabels(!showFieldLabels));
    function clampDemoPanel() {
      if (!hudDragged || demoPanel.hidden) return;
      const x = clamp(
        parseFloat(demoPanel.style.left) || 0,
        0,
        Math.max(0, stage.clientWidth - demoPanel.offsetWidth),
      );
      const y = clamp(
        parseFloat(demoPanel.style.top) || 0,
        0,
        Math.max(0, stage.clientHeight - demoPanel.offsetHeight),
      );
      demoPanel.style.left = x + "px";
      demoPanel.style.top = y + "px";
    }
    function syncDemoPanel() {
      window.robotLabUI.transport(!!demo);
      $("hudAction").hidden = !demo;
      demoPanel.hidden = !demo || hudClosed;
      $("demoRestore").hidden = !demo || !hudClosed;
      demoPanel.classList.toggle("collapsed", hudCollapsed);
      $("demoCollapse").textContent = hudCollapsed ? "+" : "−";
      $("demoCollapse").setAttribute("aria-expanded", String(!hudCollapsed));
      $("demoCollapse").setAttribute(
        "aria-label",
        hudCollapsed ? "Expand demo information" : "Collapse demo information",
      );
      clampDemoPanel();
    }
    $("demoCollapse").addEventListener("click", () => {
      hudCollapsed = !hudCollapsed;
      syncDemoPanel();
    });
    $("demoClose").addEventListener("click", () => {
      hudClosed = true;
      syncDemoPanel();
    });
    $("demoRestore").addEventListener("click", () => {
      hudClosed = false;
      syncDemoPanel();
    });
    const demoGrip = $("demoGrip");
    demoGrip.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      const r = demoPanel.getBoundingClientRect(),
        st = stage.getBoundingClientRect();
      hudDragged = true;
      demoPanel.style.left = r.left - st.left + "px";
      demoPanel.style.top = r.top - st.top + "px";
      demoPanel.style.bottom = "auto";
      hudDrag = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        left: r.left - st.left,
        top: r.top - st.top,
      };
      demoGrip.setPointerCapture(e.pointerId);
    });
    demoGrip.addEventListener("pointermove", (e) => {
      if (!hudDrag || e.pointerId !== hudDrag.id) return;
      e.preventDefault();
      demoPanel.style.left = hudDrag.left + e.clientX - hudDrag.x + "px";
      demoPanel.style.top = hudDrag.top + e.clientY - hudDrag.y + "px";
      clampDemoPanel();
    });
    for (const name of ["pointerup", "pointercancel", "lostpointercapture"])
      demoGrip.addEventListener(name, (e) => {
        if (hudDrag && e.pointerId === hudDrag.id) hudDrag = null;
      });
    const soloGroup = new THREE.Group();
    soloGroup.visible = false;
    scene.add(soloGroup);
    let soloRecord = null;
    const sceneBox = new THREE.Box3(),
      highlightBox = new THREE.Box3(),
      highlight = new THREE.Box3Helper(highlightBox, 0xe60000);
    highlight.visible = false;
    scene.add(highlight);
    const select = $("pieceSelect");
    const partList = parts.map((p, i) => {
      const b = document.createElement("button");
      b.className = "tab";
      b.innerHTML = `<span>${String(i + 1).padStart(2, "0")}</span>${p.short}`;
      b.addEventListener("click", () => selectModule(p));
      $("tabs").append(b);
      p.tab = b;
      const c = document.createElement("div");
      c.className = "callout";
      const line = document.createElement("div");
      line.className = "leader";
      const dot = document.createElement("div");
      dot.className = "anchor";
      const label = document.createElement("div");
      label.className = "labelText";
      label.textContent = p.short;
      c.append(line, dot, label);
      $("labels").append(c);
      p.callout = { c, line, dot, label };
      return p;
    });
    function populate(scope) {
      select.replaceChildren(new Option("Select a specific component", ""));
      for (const p of scope ? [scope] : parts) {
        const og = document.createElement("optgroup");
        og.label = p.name;
        for (const r of records.filter((r) => r.module === p))
          og.append(new Option(`#${String(r.id).padStart(3, "0")} · ${r.name}`, String(r.id)));
        select.append(og);
      }
      if (picked && (!scope || picked.module === scope)) select.value = String(picked.id);
    }
    $("pieceCount").textContent = `${records.length} selectable modeled components · not a verified BOM`;
    function showInfo(p) {
      previewLabel();
      $("pocketStudy").hidden = p?.id !== "shooter";
      if (p?.id !== "shooter") showCarriageOnly(false);
      $("liftStudy").hidden = p?.id !== "arm";
      $("partTitle").textContent = p ? p.name : "Complete robot";
      $("partDesc").textContent = p
        ? p.lines.join(" ")
        : "Front L4 arm, inclined conveyor, rear elastic shooter and internal twin-motor reload.";
      $("partSource").textContent = p ? p.pages : "Build drawings + physical robot photographs";
      parts.forEach((a) => a.tab.classList.toggle("active", a === p));
      populate(p);
    }
    function clearPick() {
      if (soloRecord) exitSolo();
      picked = null;
      highlight.visible = false;
      select.value = "";
      $("pieceMeta").textContent = "Click a component in the model or choose it from the list.";
      $("pieceFacts").textContent = "";
    }
    function showPiece(r) {
      if (!r) return;
      if (soloRecord) exitSolo();
      picked = r;
      if (!r.module.g.visible) {
        selected = r.module;
        isolated = r.module;
        cutaway = false;
        updateVisibility();
        showInfo(r.module);
      }
      $("pieceMeta").textContent = r.name + " · " + r.kind + " — " + r.description;
      const d = r.bounds.getSize(V());
      $("pieceFacts").textContent =
        (r.nominal ? `${r.nominal[0]} × ${r.nominal[1]} pitch · ` : "") +
        `Local envelope ${[d.x, d.y, d.z].map((v) => (v * PITCH_MM).toFixed(1)).join(" × ")} mm · ${r.evidence}${r.page ? " · PDF p. " + r.page : ""}`;
      if (![...select.options].some((o) => o.value === String(r.id))) populate(null);
      select.value = String(r.id);
      highlight.visible = true;
    }
    function updateVisibility() {
      if (isolated?.id !== "shooter") {
        if (loadPreview?.study) clearPreview();
        showCarriageOnly(false);
      }
      for (const p of parts)
        p.g.visible =
          (!isolated || p === isolated) &&
          (!cutaway ||
            isolated ||
            (demo === "reload"
              ? ["winch", "shooter", "drive"].includes(p.id)
              : !["towers", "electronics"].includes(p.id)));
      $("cutaway").setAttribute("aria-pressed", String(cutaway));
      $("isolate").setAttribute("aria-pressed", String(!!isolated));
      $("isolate").textContent = isolated ? "Show all" : "Isolate";
    }
    function setMode(next) {
      if (free && next === "studio") {
        fdStop();
        resetGeometry();
        $("hudTitle").textContent = "Mechanical overview";
        $("hudRight").innerHTML = "8 MODULES";
        $("hudAction").hidden = true;
      }
      exitSolo();
      mode = next;
      for (const id of ["studio", "field", "follow"])
        $(id).setAttribute("aria-pressed", String(mode === id));
      fieldGroup.visible = mode !== "studio";
      floor.visible = mode === "studio";
      if (mode === "studio") for (const r of stringSegments) r.o.visible = true;
      focusPoint = null;
      panOffset.set(0, 0, 0);
      zoom = 1;
      desiredYaw = mode === "field" ? Math.PI / 2 : mode === "follow" ? 1.05 : 1.0;
      desiredPitch = mode === "field" ? 0.48 : 0.3;
      if (mode === "field") {
        autoOrbit = false;
        $("orbit").setAttribute("aria-pressed", "false");
      }
      if (mode !== "studio" && !demo && !free) setRobot(initialPos, initialYaw);
      if (mode === "studio" && !demo) setRobot(V(), 0);
      $("viewStatus").textContent =
        mode === "field" ? "FIELD / OVERVIEW" : mode === "follow" ? "FIELD / FOLLOW" : "STUDIO / ROBOT";
      if (mode !== "studio") resetManual();
      syncManualUI();
      fdSyncUI();
    }
    function setExplode(value) {
      exploded = value;
      explodeFrom = explodeAmount;
      explodeTarget = value ? 1 : 0;
      explodeStart = performance.now();
      $("explode").setAttribute("aria-pressed", String(value));
      $("explode").textContent = value ? "Reassemble" : "Take it apart";
    }
    function exitSolo() {
      soloRecord = null;
      soloGroup.clear();
      soloGroup.visible = false;
      root.visible = true;
      fieldGroup.visible = mode !== "studio";
      floor.visible = mode === "studio";
      $("soloPart").setAttribute("aria-pressed", "false");
      $("soloNote").hidden = true;
    }
    function toggleSolo() {
      if (free) return;
      if (soloRecord) {
        exitSolo();
        zoom = 1;
        return;
      }
      if (!picked) return;
      const r = picked;
      soloRecord = r;
      soloGroup.clear();
      for (const p of r.preview) {
        const m = new THREE.Mesh(p.geo, p.mat);
        m.matrix.copy(p.matrix);
        m.matrixAutoUpdate = false;
        m.castShadow = !p.mat.transparent;
        m.receiveShadow = true;
        soloGroup.add(m);
      }
      soloGroup.visible = true;
      root.visible = false;
      floor.visible = false;
      fieldGroup.visible = false;
      highlight.visible = false;
      soloGroup.updateMatrixWorld(true);
      zoom = 0.95;
      panOffset.set(0, 0, 0);
      autoOrbit = false;
      $("orbit").setAttribute("aria-pressed", "false");
      $("soloPart").setAttribute("aria-pressed", "true");
      $("soloNote").hidden = false;
      desiredYaw = 0.72;
      desiredPitch = 0.42;
    }
    $("soloPart").addEventListener("click", toggleSolo);
    function resetGeometry() {
      fdStop();
      exitSolo();
      resetManual();
      setRobot(V(), 0);
      setArmPose(0);
      setShooterPose(0);
      setBelt(0);
      spinParts(wheelRigs, 0, X);
      spinParts(driveGears, 0);
      for (const p of parts) p.g.position.set(0, 0, 0);
      resetFieldBags();
      highlight.visible = false;
      root.updateMatrixWorld(true);
    }
    function stopDemo() {
      demo = null;
      elapsed = 0;
      paused = false;
      lastTime = performance.now();
      document.body.classList.remove("clean");
      syncDemoPanel();
      for (const id of Object.values(demoButtons)) $(id).setAttribute("aria-pressed", "false");
      $("pause").textContent = "Pause";
      $("clock").textContent = "00.0 / 00.0";
      $("scrub").value = 0;
      lastDemoState = null;
      resetGeometry();
      syncManualUI();
    }
    function reset() {
      stopDemo();
      selected = null;
      clearPick();
      isolated = null;
      cutaway = false;
      exploded = false;
      explodeAmount = explodeTarget = explodeFrom = 0;
      focusPull = 0;
      focusPoint = null;
      setExplode(false);
      updateVisibility();
      showInfo(null);
      setMode("studio");
      autoOrbit = true;
      $("orbit").setAttribute("aria-pressed", "true");
      $("hudTitle").textContent = "Mechanical overview";
      $("hudRight").innerHTML = "8 MODULES";
      syncManualUI();
    }
    function startDemo(which) {
      reset();
      demo = which;
      elapsed = 0;
      paused = false;
      hudClosed = true;
      hudCollapsed = phone();
      syncDemoPanel();
      syncManualUI();
      $("demoNumber").textContent =
        which === "film"
          ? "Presentation film"
          : isSkill(which)
            ? which === "skill3"
              ? "SKILL 3 / PRACTICE"
              : which === "skill2"
                ? "SKILL 2 / PRACTICE"
                : "SKILL 1 / PRACTICE"
            : "DEMO " + { arm: "01", shoot: "02", reload: "03" }[which];
      $(demoButtons[which]).setAttribute("aria-pressed", "true");
      if (isFieldDemo(which)) {
        setMode("follow");
        autoOrbit = false;
        $("orbit").setAttribute("aria-pressed", "false");
        desiredYaw = Math.PI / 2;
        desiredPitch = 0.66;
      } else {
        setMode("studio");
        if (which === "reload") {
          cutaway = true;
          updateVisibility();
          selected = parts.find((p) => p.id === "winch");
          showInfo(selected);
          desiredYaw = 2.6;
          desiredPitch = 0.7;
          autoOrbit = false;
          $("orbit").setAttribute("aria-pressed", "false");
        } else {
          autoOrbit = false;
          $("orbit").setAttribute("aria-pressed", "false");
        }
      }
      $("hudTitle").textContent = {
        skill: "Skill 1",
        skill2: "Skill 2",
        skill3: "Skill 3",
        arm: "L4 scoring",
        shoot: "Slingshot",
        reload: "Ratchet reload",
        film: "Assembly film",
      }[which];
      $("hudAction").textContent = "Ready";
      $("pause").textContent = "Pause";
      $("clock").textContent = `00.0 / ${durations[which].toFixed(1)}`;
    }
    function selectModule(p) {
      reset();
      selected = p;
      isolated = p;
      cutaway = false;
      updateVisibility();
      showInfo(p);
      focusPull = 0;
      focusPoint = null;
      zoom = 1.06;
      desiredYaw =
        p.id === "shooter"
          ? 0.73
          : p.id === "arm"
            ? -2.28
            : p.id === "electronics"
              ? Math.PI - 0.15
              : p.id === "winch"
                ? 2.3
                : 0.9;
      desiredPitch = p.id === "shooter" ? 0.81 : p.id === "winch" ? 0.72 : 0.43;
      autoOrbit = false;
      $("orbit").setAttribute("aria-pressed", "false");
      $("hudTitle").textContent = p.name;
    }
    function isolateModule() {
      if (free) return;
      if (isolated) {
        reset();
        return;
      }
      const p = picked?.module || selected;
      if (!p) return;
      isolated = p;
      cutaway = false;
      updateVisibility();
      focusPoint = null;
      zoom = 1;
    }
    function focusPiece() {
      if (!picked) return;
      const inv = picked.group.matrixWorld;
      const b = picked.bounds.clone().applyMatrix4(inv);
      focusPoint = b.getCenter(V());
      zoom = 1;
      autoOrbit = false;
      $("orbit").setAttribute("aria-pressed", "false");
    }
    for (const [k, id] of Object.entries(demoButtons)) $(id).addEventListener("click", () => startDemo(k));
    $("reset").addEventListener("click", reset);
    $("studio").addEventListener("click", () => {
      if (isFieldDemo(demo)) {
        paused = true;
        reset();
      }
      setMode("studio");
    });
    $("field").addEventListener("click", () => {
      if (demo === "reload" || demo === "film") reset();
      selected = null;
      clearPick();
      isolated = null;
      cutaway = false;
      updateVisibility();
      setExplode(false);
      explodeAmount = explodeFrom = explodeTarget = 0;
      focusPull = 0;
      showInfo(null);
      setMode("field");
    });
    $("follow").addEventListener("click", () => {
      if (demo === "reload" || demo === "film") reset();
      selected = null;
      clearPick();
      isolated = null;
      cutaway = false;
      updateVisibility();
      setExplode(false);
      explodeAmount = explodeFrom = explodeTarget = 0;
      focusPull = 0;
      showInfo(null);
      setMode("follow");
    });
    $("explode").addEventListener("click", () => {
      if (demo || mode !== "studio") reset();
      selected = null;
      clearPick();
      isolated = null;
      cutaway = false;
      updateVisibility();
      focusPoint = null;
      focusPull = 0;
      zoom = 1;
      showInfo(null);
      setExplode(!exploded);
    });
    $("cutaway").addEventListener("click", () => {
      if (free) {
        fdMessage("Exit Free Drive to inspect components");
        return;
      }
      cutaway = !cutaway;
      isolated = null;
      updateVisibility();
      if (cutaway && mode === "studio" && !demo) {
        desiredYaw = 2.4;
        desiredPitch = 0.75;
      }
    });
    $("isolate").addEventListener("click", isolateModule);
    $("showAll").addEventListener("click", reset);
    $("zoomPart").addEventListener("click", focusPiece);
    select.addEventListener("change", () => {
      const r = records.find((r) => r.id === Number(select.value));
      r ? showPiece(r) : clearPick();
    });
    function inspectLift(t) {
      if (soloRecord) exitSolo();
      manual.armTarget = manual.arm = t;
      setArmPose(t);
      syncManualUI();
      autoOrbit = false;
      $("orbit").setAttribute("aria-pressed", "false");
    }
    $("liftAngle").addEventListener("input", (e) => inspectLift(Number(e.target.value) / 1000));
    $("levelLinks").addEventListener("click", () => {
      inspectLift(drawingT);
      desiredYaw = -2.32;
      desiredPitch = 0.38;
      zoom = 1;
      focusPoint = null;
      panOffset.set(0, 0, 0);
      if (phone()) window.robotLabUI.closeTools();
    });
    $("liftSheet").addEventListener("click", () => showReference(249));
    manualUI.intake.addEventListener("click", () => {
      if (mode !== "studio" || demo) return;
      manual.intakeOn = !manual.intakeOn;
      if (
        manual.intakeOn &&
        !loadPreview &&
        (isolated?.id === "shooter" || (!isolated && manual.armTarget === 1))
      )
        beginFeed("shooter", true);
      syncManualUI();
    });
    manualUI.armUp.addEventListener("click", () => {
      if (mode !== "studio" || demo) return;
      manual.armTarget = 1;
      syncManualUI();
    });
    manualUI.armDown.addEventListener("click", () => {
      if (mode !== "studio" || demo) return;
      if (loadPreview?.target === "shooter") clearPreview();
      manual.armTarget = 0;
      if (manual.shooter > 0.92) triggerManualReload();
      syncManualUI();
    });
    manualUI.shoot.addEventListener("click", triggerManualShoot);
    manualUI.reload.addEventListener("click", triggerManualReload);
    $("pause").addEventListener("click", () => {
      if (!demo) return;
      paused = !paused;
      $("pause").textContent = paused ? "Resume" : "Pause";
    });
    $("restart").addEventListener("click", () => {
      if (demo) {
        elapsed = 0;
        paused = false;
        $("pause").textContent = "Pause";
        resetFieldBags();
      }
    });
    $("scrub").addEventListener("input", () => {
      if (!demo) return;
      elapsed = (Number($("scrub").value) / 1000) * durations[demo];
      paused = true;
      $("pause").textContent = "Resume";
    });
    $("orbit").addEventListener("click", () => {
      autoOrbit = !autoOrbit;
      $("orbit").setAttribute("aria-pressed", String(autoOrbit));
    });
    $("zoomIn").addEventListener("click", () => {
      zoom = clamp(zoom * 0.78, 0.16, 3.5);
    });
    $("zoomOut").addEventListener("click", () => {
      zoom = clamp(zoom / 0.78, 0.16, 3.5);
    });
    $("zoomFit").addEventListener("click", () => {
      zoom = 1;
      panOffset.set(0, 0, 0);
    });
    let qualityMode = "auto";
    function applyQuality() {
      const mobile = matchMedia("(max-width:760px), (pointer:coarse)").matches,
        cap = qualityMode === "high" ? 1.8 : qualityMode === "lite" ? 1 : mobile ? 1.25 : 1.8;
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, cap));
      renderer.shadowMap.enabled = qualityMode !== "lite";
      sun.castShadow = renderer.shadowMap.enabled;
      floor.material.opacity = renderer.shadowMap.enabled ? 0.18 : 0;
      const n = qualityMode === "high" || (!mobile && qualityMode === "auto") ? 2048 : 1024;
      if (sun.shadow.mapSize.x !== n) {
        sun.shadow.mapSize.set(n, n);
        if (sun.shadow.map) {
          sun.shadow.map.dispose();
          sun.shadow.map = null;
        }
        sun.shadow.needsUpdate = true;
      }
      renderer.shadowMap.needsUpdate = true;
    }
    $("quality").addEventListener("change", () => {
      qualityMode = $("quality").value;
      applyQuality();
      resize();
    });
    // Prevent a suspended mobile tab from jumping through a demo when it becomes visible.
    document.addEventListener("visibilitychange", () => {
      lastTime = performance.now();
      if (document.hidden && demo && !paused) {
        paused = true;
        $("pause").textContent = "Resume";
      }
    });
    for (const [id, a, b] of [
      ["front", 0, 0.16],
      ["side", Math.PI / 2, 0.12],
      ["rear", Math.PI, 0.16],
      ["top", 0, 1.52],
    ])
      $(id).addEventListener("click", () => {
        desiredYaw = mode !== "studio" && id === "top" ? Math.PI / 2 : a;
        desiredPitch = b;
        autoOrbit = false;
        $("orbit").setAttribute("aria-pressed", "false");
      });
    $("wide").addEventListener("click", () => {
      document.body.classList.toggle("wide");
      $("wide").setAttribute("aria-pressed", String(document.body.classList.contains("wide")));
    });
    $("portrait").addEventListener("click", () => {
      document.body.classList.toggle("portrait");
      $("portrait").setAttribute("aria-pressed", String(document.body.classList.contains("portrait")));
    });
    $("clean").addEventListener("click", () => document.body.classList.toggle("clean"));
    if (new URLSearchParams(location.search).get("reels") === "1") document.body.classList.add("portrait");
    window.addEventListener("keydown", (e) => {
      if (fdKeyDown(e)) return;
      if (free && e.code === "Escape") {
        e.preventDefault();
        fdExit();
        return;
      }
      if (e.code === "Escape") {
        if (document.body.classList.contains("clean")) document.body.classList.remove("clean");
        else if (document.body.classList.contains("wide")) {
          $("maxExit").click();
        } else reset();
      }
      if (e.code === "Space" && !["BUTTON", "INPUT", "SELECT"].includes(document.activeElement?.tagName)) {
        e.preventDefault();
        if (demo) $("pause").click();
        else startDemo("film");
      }
    });
    // Orbit, pan and zoom are independent of model animation. Part ray-casting honors instance IDs.
    const canvas = renderer.domElement,
      raycaster = new THREE.Raycaster(),
      pointers = new Map();
    let dragging = false,
      pinchDist = 0,
      pinchCenter = null,
      clickAt = null,
      gestureMoved = false;
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    canvas.addEventListener("pointerdown", (e) => {
      canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, button: e.button });
      if (pointers.size === 1) {
        clickAt = { x: e.clientX, y: e.clientY, time: performance.now() };
        gestureMoved = false;
      } else gestureMoved = true;
      dragging = true;
      pinchDist = 0;
      pinchCenter = null;
    });
    canvas.addEventListener("pointermove", (e) => {
      if (!pointers.has(e.pointerId)) return;
      const prev = pointers.get(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, button: prev.button });
      if (clickAt && Math.hypot(e.clientX - clickAt.x, e.clientY - clickAt.y) > 7) gestureMoved = true;
      if (pointers.size === 1) {
        if (prev.button === 2 || e.shiftKey) {
          const right = V(Math.cos(viewYaw), 0, -Math.sin(viewYaw));
          panOffset.addScaledVector(right, -(e.clientX - prev.x) * currentDistance * 0.0015);
          panOffset.y += (e.clientY - prev.y) * currentDistance * 0.0015;
        } else {
          desiredYaw -= (e.clientX - prev.x) * 0.006;
          desiredPitch = clamp(desiredPitch + (e.clientY - prev.y) * 0.006, 0.06, 1.53);
        }
      } else if (pointers.size === 2) {
        const [a, b] = [...pointers.values()],
          d = Math.hypot(a.x - b.x, a.y - b.y);
        const center = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        if (pinchDist > 0 && d > 0) {
          zoom = clamp((zoom * pinchDist) / d, 0.16, 3.5);
          if (pinchCenter) {
            const right = V(Math.cos(viewYaw), 0, -Math.sin(viewYaw)),
              up = V(
                -Math.sin(viewPitch) * Math.sin(viewYaw),
                Math.cos(viewPitch),
                -Math.sin(viewPitch) * Math.cos(viewYaw),
              );
            const scale =
              (currentDistance * 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5))) /
              Math.max(1, height);
            panOffset
              .addScaledVector(right, -(center.x - pinchCenter.x) * scale)
              .addScaledVector(up, (center.y - pinchCenter.y) * scale);
          }
        }
        pinchDist = d;
        pinchCenter = center;
        gestureMoved = true;
      }
    });
    function endPointer(e) {
      pointers.delete(e.pointerId);
      dragging = pointers.size > 0;
      pinchDist = 0;
      pinchCenter = null;
    }
    for (const e of ["pointerup", "pointercancel", "lostpointercapture"])
      canvas.addEventListener(e, endPointer);
    canvas.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        zoom = clamp(zoom * Math.exp(e.deltaY * 0.001), 0.16, 3.5);
      },
      { passive: false },
    );
    canvas.addEventListener("click", (e) => {
      if (
        mode === "field" ||
        gestureMoved ||
        !clickAt ||
        e.button !== 0 ||
        Math.hypot(e.clientX - clickAt.x, e.clientY - clickAt.y) > 5 ||
        performance.now() - clickAt.time > 450
      )
        return;
      const r = canvas.getBoundingClientRect();
      raycaster.setFromCamera(
        new THREE.Vector2(
          ((e.clientX - r.left) / r.width) * 2 - 1,
          (-(e.clientY - r.top) / r.height) * 2 + 1,
        ),
        camera,
      );
      for (const h of raycaster.intersectObject(root, true)) {
        const rec = h.object.userData.records?.[h.instanceId] || h.object.userData.record;
        if (rec?.module?.g.visible && (!pocketOnly || carriageFrame.getObjectById(rec.group.id))) {
          showPiece(rec);
          if (
            phone() &&
            !demo &&
            !document.body.classList.contains("wide") &&
            !document.body.classList.contains("clean")
          )
            window.robotLabUI.openTools("Parts", true);
          break;
        }
      }
    });
    canvas.addEventListener("dblclick", () => {
      if (picked) focusPiece();
    });
    let width = 1,
      height = 1,
      currentDistance = 50,
      currentTarget = homeCenter.clone(),
      initial = true;
    function resize() {
      width = Math.max(1, stage.clientWidth);
      height = Math.max(1, stage.clientHeight);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      clampDemoPanel();
    }
    new ResizeObserver(resize).observe(stage);
    new ResizeObserver(clampDemoPanel).observe(demoPanel);
    resize();
    function boundsVisible() {
      if (pocketOnly) return new THREE.Box3().setFromObject(carriageFrame);
      const b = new THREE.Box3();
      root.updateMatrixWorld(true);
      for (const p of parts) if (p.g.visible) b.union(new THREE.Box3().setFromObject(p.g));
      if (b.isEmpty()) b.copy(studioBounds);
      return b;
    }
    function fitDistance(b, target) {
      const dir = V(
          Math.cos(viewPitch) * Math.sin(viewYaw),
          Math.sin(viewPitch),
          Math.cos(viewPitch) * Math.cos(viewYaw),
        ),
        right = Y.clone().cross(dir).normalize(),
        up = dir.clone().cross(right).normalize(),
        tv = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)),
        th = tv * camera.aspect;
      let dist = 1;
      for (const x of [b.min.x, b.max.x])
        for (const y of [b.min.y, b.max.y])
          for (const z of [b.min.z, b.max.z]) {
            const p = V(x, y, z).sub(target);
            dist = Math.max(
              dist,
              p.dot(dir) + Math.max(Math.abs(p.dot(right)) / th, Math.abs(p.dot(up)) / tv) * 0.99,
            );
          }
      return Math.max(1.7, dist);
    }
    function hud(s) {
      $("hudAction").textContent = s.stage;
      $("demoTitle").textContent = s.stage;
      $("demoText").textContent = s.desc;
      const bandAvg =
        shooterBands.reduce(
          (sum, b) =>
            sum +
            b.anchor.distanceTo(
              shooterOrigin
                .clone()
                .addScaledVector(shooterDir, s.shooter * shooterTravel)
                .add(b.attach),
            ),
          0,
        ) /
        shooterBands.length /
        U;
      $("demoStats").textContent =
        `${s.mechanism}  ·  ${s.bagState}  ·  Carriage travel ${Math.round(s.shooter * 100)}%  ·  Mean modeled band length ${bandAvg.toFixed(1)} in${isFieldDemo(demo) ? "  ·  L4 " + s.gold + "/" + goldTarget(demo) + (demo === "skill3" ? " (near " + s.goldNear + "/3, rear " + s.goldFar + "/2)" : "") + "  ·  L3 " + s.blue + "/10  ·  " + s.score + " pt" : ""}`;
      $("hudRight").innerHTML =
        demo === "reload"
          ? "RELOAD<br>4 ELASTICS"
          : demo === "film"
            ? "ASSEMBLY<br>25 SEC"
            : `${s.score} PT<br>${demo === "shoot" ? "L3 " + (s.blue || 0) + "/10" : demo === "arm" ? "L4 " + (s.gold || 0) + "/3" : "L4 " + (s.gold || 0) + "/" + goldTarget(demo) + " · L3 " + (s.blue || 0) + "/10"}`;
    }
    function filmFrame(t) {
      let active = -1,
        amount = 0,
        pulse = 0;
      if (t >= 3 && t < 17) {
        active = Math.floor((t - 3) / 1.75);
        const l = (t - 3) % 1.75;
        pulse = ease(l / 0.35) * ease((1.75 - l) / 0.4);
      } else if (t >= 17 && t < 20) amount = easeOut((t - 17) / 3);
      else if (t >= 20 && t < 22) amount = 1;
      else if (t >= 22) amount = 1 - easeOut((t - 22) / 3);
      for (let i = 0; i < parts.length; i++)
        parts[i].g.position
          .copy(parts[i].offset)
          .multiplyScalar(amount)
          .addScaledVector(parts[i].pull, i === active ? pulse : 0);
      floor.position.y = mix(-0.14, -6.6, amount);
      viewYaw = 0.8 + (Math.PI * 2 * t) / 25;
      viewPitch = 0.49;
      const p = parts[active];
      $("demoTitle").textContent = p ? p.name : amount > 0.03 ? "Exploded assembly" : "Complete robot";
      $("demoText").textContent = p
        ? p.lines.join(" ")
        : amount > 0.03
          ? "All eight modules separate and reassemble."
          : "Drawing-based mechanical reconstruction; inferred assembly placement.";
      $("hudAction").textContent = $("demoTitle").textContent;
      $("demoStats").textContent = "8 functional assemblies · " + records.length + " modeled components";
      return { active, amount, pulse };
    }
    function project(p) {
      const q = p.clone().project(camera);
      return {
        x: (q.x * 0.5 + 0.5) * width,
        y: (-0.5 * q.y + 0.5) * height,
        ok: q.z > -1 && q.z < 1 && Math.abs(q.x) < 1.05 && Math.abs(q.y) < 1.05,
      };
    }
    function drawLabels(active, all) {
      const wanted = all ? parts : active ? [active] : [];
      let l = 0,
        r = 0;
      for (const p of parts) {
        const { c, dot, line, label } = p.callout;
        c.style.display = "none";
        if (!wanted.includes(p) || !p.g.visible) continue;
        const a = project(p.g.localToWorld(p.center.clone()));
        if (!a.ok) continue;
        c.style.display = "block";
        const left = a.x < width * 0.5,
          idx = left ? l++ : r++;
        const lx = left ? 12 : width - label.offsetWidth - 12,
          ly = clamp(a.y - label.offsetHeight / 2 + idx * 12, 54, height - 95 - label.offsetHeight);
        label.style.left = lx + "px";
        label.style.top = ly + "px";
        dot.style.left = a.x + "px";
        dot.style.top = a.y + "px";
        const tx = left ? lx + label.offsetWidth : lx,
          ty = ly + label.offsetHeight / 2,
          dx = tx - a.x,
          dy = ty - a.y;
        line.style.left = a.x + "px";
        line.style.top = a.y + "px";
        line.style.width = Math.hypot(dx, dy) + "px";
        line.style.transform = `rotate(${Math.atan2(dy, dx)}rad)`;
      }
    }
    function drawFieldLabels() {
      for (const f of fieldLabels) {
        const visible =
          showFieldLabels &&
          fieldGroup.visible &&
          (mode === "field" || (mode === "follow" && f.p.distanceTo(currentTarget) < 56));
        if (!visible) {
          f.el.hidden = true;
          continue;
        }
        const p = project(f.p);
        f.el.hidden = !p.ok;
        if (p.ok) {
          f.el.style.left = p.x + "px";
          f.el.style.top = p.y + "px";
        }
      }
    }
    function animate(now) {
      requestAnimationFrame(animate);
      const realDt = Math.max(0, (now - lastTime) / 1000),
        dt = clamp(realDt, 0, 0.075);
      lastTime = now;
      let film = null;
      if (demo && !paused) {
        elapsed += realDt * Number($("speed").value);
        const duration = durations[demo];
        if (elapsed >= duration) {
          if (demo === "film") elapsed %= duration;
          else {
            elapsed = duration;
            paused = true;
            $("pause").textContent = "Resume";
          }
        }
      }
      if (demo === "film") {
        film = filmFrame(elapsed);
      } else {
        if (autoOrbit && !dragging) desiredYaw += dt * 0.08;
        const aa = 1 - Math.exp(-dt * 12);
        viewYaw = mix(viewYaw, desiredYaw, aa);
        viewPitch = mix(viewPitch, desiredPitch, aa);
        explodeAmount = mix(
          explodeFrom,
          explodeTarget,
          easeOut(sampleSegment(now, explodeStart, explodeStart + 3000)),
        );
        const pull =
          selected && !demo ? focusPull * ease(sampleSegment(now, focusStart, focusStart + 700)) : 0;
        for (const p of parts)
          p.g.position
            .copy(p.offset)
            .multiplyScalar(explodeAmount)
            .addScaledVector(p.pull, p === selected ? pull : 0);
        floor.position.y = mix(-0.14, -6.6, explodeAmount);
        if (demo) {
          lastDemoState = applyDemo(demo, elapsed);
          hud(lastDemoState);
        } else if (free) {
          if (fdInputBlocked()) fdClearKeys();
          fdUpdate(dt, realDt);
        } else updateManual(dt);
      }
      if (demo) {
        const d = durations[demo];
        $("clock").textContent = `${elapsed.toFixed(1).padStart(4, "0")} / ${d.toFixed(1)}`;
        $("scrub").value = Math.round((elapsed / d) * 1000);
        $("demoProgress").style.width = (elapsed / d) * 100 + "%";
      }
      root.updateMatrixWorld(true);
      for (const r of stringSegments)
        r.o.visible = !pocketOnly && explodeAmount < 0.03 && (!isolated || isolated.id === "shooter");
      const robotBox = boundsVisible();
      let target = robotBox.getCenter(V()),
        distance;
      if (soloRecord) {
        const b = new THREE.Box3().setFromObject(soloGroup);
        target = b.getCenter(V());
        distance = fitDistance(b, target) * 0.94;
      } else if (mode === "field") {
        sceneBox.set(F(-1.5, -12, -0.25), F(74.5, 109, 25));
        target = sceneBox.getCenter(V());
        distance = fitDistance(sceneBox, target);
      } else if (mode === "follow") {
        const b = robotBox.clone(),
          s = lastDemoState;
        if (s?.cameraPoint === "l4") b.expandByPoint(L4.clone().add(V(0, 2, 0)));
        else if (s?.cameraPoint && typeof s.cameraPoint !== "string") b.expandByPoint(s.cameraPoint);
        if (s?.activeBagPoint) b.expandByPoint(s.activeBagPoint);
        target = b.getCenter(V());
        distance = fitDistance(b, target) * 1.03;
      } else if (loadPreview?.study && !picked) {
        const transition = ease(sampleSegment(loadPreview.time, 1.25, 2.77));
        const close = new THREE.Box3().set(V(-7, 2, -15), V(7, 22, 2));
        target.lerp(close.getCenter(V()), transition);
        distance = mix(
          fitDistance(robotBox, robotBox.getCenter(V())) * 1.08,
          fitDistance(close, close.getCenter(V())) * 1.04,
          transition,
        );
      } else if (demo === "reload" && !isolated && !focusPoint) {
        const p = parts.find((p) => p.id === "winch");
        target = p.center.clone().lerp(V(0, 12, -7), 0.65);
        distance = Math.max(fitDistance(new THREE.Box3().set(V(-8, 2, -13), V(8, 21, 5)), target), 14);
      } else if (focusPoint && picked) {
        const b = picked.bounds.clone().applyMatrix4(picked.group.matrixWorld);
        target = b.getCenter(V());
        distance = Math.max(fitDistance(b, target) * 1.6, 3.5);
      } else if (selected && !demo && !exploded && !isolated) {
        const b = new THREE.Box3().setFromObject(selected.g);
        target = b.getCenter(V());
        distance = fitDistance(b, target) * 1.13;
      } else if (film && film.active >= 0) {
        const p = parts[film.active],
          b = new THREE.Box3().setFromObject(p.g);
        target.lerp(b.getCenter(V()), film.pulse * 0.7);
        distance = mix(fitDistance(robotBox, target), fitDistance(b, b.getCenter(V())) * 1.45, film.pulse);
      } else distance = fitDistance(robotBox, target) * 1.065;
      if (picked && picked.module.g.visible && !soloRecord) {
        highlightBox.copy(picked.bounds).applyMatrix4(picked.group.matrixWorld);
        highlight.visible = true;
      } else highlight.visible = false;
      target.add(panOffset);
      distance *= zoom;
      const a = initial ? 1 : 1 - Math.exp(-dt * 6);
      initial = false;
      currentTarget.lerp(target, a);
      currentDistance = mix(currentDistance, distance, a);
      camera.position
        .copy(currentTarget)
        .add(
          V(
            Math.cos(viewPitch) * Math.sin(viewYaw),
            Math.sin(viewPitch),
            Math.cos(viewPitch) * Math.cos(viewYaw),
          ).multiplyScalar(currentDistance),
        );
      camera.lookAt(currentTarget);
      camera.updateMatrixWorld();
      sun.position.copy(root.position).add(V(35, 55, 30));
      sun.target.position.copy(root.position).add(V(0, 7, 0));
      sun.target.updateMatrixWorld(true);
      renderer.render(scene, camera);
      drawLabels(
        soloRecord || isolated ? null : film?.active >= 0 ? parts[film.active] : selected,
        !soloRecord && (film ? film.amount > 0.05 : explodeAmount > 0.05),
      );
      drawFieldLabels();
    }
    const sourceCount = 277,
      sourceDialog = $("refDialog");
    let referencePage = 1;
    const modulePages = {
      drive: 17,
      towers: 209,
      intake: 277,
      conveyor: 205,
      arm: 249,
      shooter: 159,
      winch: 94,
      electronics: 226,
    }; // Load each page collection just once. A script works both on a project URL
    // and in a folder opened directly from disk, without fetch or a CDN.
    const archives = (window.robotLabDrawings = Object.create(null));
    const pending = new Map();
    const split = Number(sourceDialog.dataset.split);
    const refImage = $("refImg"),
      message = $("drawingMessage"),
      retry = $("drawingRetry");
    let viewRequest = 0;
    function loadDrawingGroup(first) {
      if (archives[first]) return Promise.resolve(archives[first]);
      if (pending.has(first)) return pending.get(first);
      const src = first === 1 ? sourceDialog.dataset.start : sourceDialog.dataset.rest;
      const expected = first === 1 ? split : sourceCount - split;
      const promise = new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = src;
        script.onload = () => {
          script.remove();
          if (Array.isArray(archives[first]) && archives[first].length === expected)
            resolve(archives[first]);
          else {
            delete archives[first];
            reject(new Error("Incomplete drawing file"));
          }
        };
        script.onerror = () => {
          script.remove();
          reject(new Error("Cannot open " + src));
        };
        document.head.append(script);
      }).finally(() => pending.delete(first));
      pending.set(first, promise);
      return promise;
    }
    async function showReference(n) {
      const page = (referencePage = clamp(Math.round(Number(n) || 1), 1, sourceCount));
      const first = page <= split ? 1 : split + 1;
      const request = ++viewRequest;
      $("refPage").value = page;
      $("refTitle").textContent = "Original build drawings · PDF page " + page + " / " + sourceCount;
      $("refPrev").disabled = page === 1;
      $("refNext").disabled = page === sourceCount;
      $("refZoom").disabled = true;
      refImage.hidden = true;
      message.hidden = false;
      retry.hidden = true;
      $("drawingStatus").textContent = "Loading drawing " + page + "…";
      if (!sourceDialog.open) sourceDialog.showModal();
      try {
        const group = await loadDrawingGroup(first);
        if (request !== viewRequest) return;
        refImage.alt = "Original assembly drawing, page " + page;
        refImage.src = "data:image/jpeg;base64," + group[page - first];
        await refImage.decode();
        if (request !== viewRequest) return;
        message.hidden = true;
        refImage.hidden = false;
        $("refZoom").disabled = false;
        $("refBody").scrollTo(0, 0);
      } catch (error) {
        if (request !== viewRequest) return;
        const name = (first === 1 ? sourceDialog.dataset.start : sourceDialog.dataset.rest).replace(
          /^\.\//,
          "",
        );
        $("drawingStatus").textContent =
          "Could not load this drawing. Check that " + name + " is next to index.html.";
        retry.hidden = false;
      }
    }
    retry.addEventListener("click", () => showReference(referencePage));
    sourceDialog.addEventListener("close", () => {
      viewRequest++;
    });
    $("refOpen").addEventListener("click", () =>
      showReference(picked?.page || modulePages[selected?.id] || referencePage),
    );
    $("partDrawing").addEventListener("click", () =>
      showReference(picked?.page || modulePages[picked?.module?.id || selected?.id] || 9),
    );
    $("refPrev").addEventListener("click", () => showReference(referencePage - 1));
    $("refNext").addEventListener("click", () => showReference(referencePage + 1));
    $("refPage").addEventListener("change", () => showReference($("refPage").value));
    $("refClose").addEventListener("click", () => sourceDialog.close());
    scene.add(sun.target);
    populate(null);
    reset();
    syncManualUI();
    if (phone()) setFieldLabels(false);
    for (const [key, id] of Object.entries(demoButtons)) window.robotLabUI.markDemo(id, durations[key]);
    if (new URLSearchParams(location.search).get("reels") === "1")
      $("portrait").setAttribute("aria-pressed", "true");
    loading.hidden = true;
    requestAnimationFrame(animate);
    // Exposed inspection/test interface: functions can be exercised with console or automated checks.
    window.robotLab = {
      bluePreview,
      receiver,
      carriageSeat,
      shooterCarriage,
      carriageFrame,
      railFrame,
      feedPose,
      getTrayBagPoint,
      getShooterBagPoint,
      beltFrame,
      trayDeck,
      shooterBagLocal,
      liftPose,
      drawingT,
      freeDrive: {
        start: fdStart,
        exit: fdExit,
        action: fdAction,
        step: fdStep,
        startMatch: fdStartMatch,
        update: fdUpdate,
        toggleControls: fdToggleControls,
        overlap: fdOverlap,
        surface: fdSurface,
        getState: () => free,
        keys: fdKeys,
        joystick: fdJoy,
        input: fdDriveInput,
        setJoystick: fdSetJoystick,
        clearInput: fdClearKeys,
      },
      scene,
      root,
      parts,
      records,
      fieldGroup,
      fieldBags,
      fieldLayout,
      starts,
      startZone,
      l4Locations,
      initialPos,
      initialYaw,
      L4,
      PYRAMID,
      blueLoadPoint,
      l4Dock,
      l4Clear,
      laneX,
      firingZ,
      programs,
      durations,
      goldIds,
      skill3GoldIds,
      blueIds,
      redClearId,
      centerBlueId,
      L4Far,
      redClearLanding,
      pace,
      selectModule,
      setFieldLabels,
      armPoint,
      setArmPose,
      setShooterPose,
      setBelt,
      stateAt,
      applyDemo,
      flightPoint,
      shotSolution,
      GRAVITY,
      U,
      startDemo,
      reset,
      seek(t) {
        if (demo) {
          elapsed = clamp(t, 0, durations[demo]);
          paused = true;
          $("pause").textContent = "Resume";
        }
      },
      diagnostics() {
        return {
          modules: parts.length,
          components: records.length,
          chainLinks: chainRigs.length,
          paddleCarriers: paddleRigs.length,
          intakeFlaps: records.filter((r) => r.kind === "Intake flap").length,
          sourcePages: sourceCount,
          fieldBags: fieldBags.filter((b) => !b.outside).length,
          stagedBags: fieldBags.filter((b) => b.outside).length,
          armRaisedHeight: armPoint(1).y / U,
          armLinkLengths: [armD1.length() / U, armD2.length() / U],
          practice: Object.fromEntries(
            Object.entries(programs).map(([key, p]) => [
              key,
              {
                duration: p.duration,
                steps: p.steps.length,
                loads: p.loads.length,
                redPushes: p.pushes.filter((e) => e.id === redClearId).length,
                centerBluePushes: p.pushes.filter((e) => e.id === centerBlueId).length,
                nearL4: p.deposits.filter((e) => e.kind === "gold" && e.tower === 0).length,
                rearL4: p.deposits.filter((e) => e.kind === "gold" && e.tower === 1).length,
                parallelReloads: p.shots.filter((e) => e.reload).length,
                scored: p.deposits.length,
                points: stateAt(p.duration, key).score,
                maxFlightError: Math.max(
                  0,
                  ...p.flights.map((f) =>
                    flightPoint(f.solution, f.solution.seconds).distanceTo(f.landing),
                  ),
                ),
              },
            ]),
          ),
          fieldVisible: fieldGroup.visible,
          visibleModules: parts.filter((p) => p.g.visible).map((p) => p.id),
          fieldLabelsVisible: showFieldLabels,
          demoInfoHidden: hudClosed,
          demoInfoCollapsed: hudCollapsed,
          startFits,
          startZone,
          l4Locations,
        };
      },
    };
  } catch (error) {
    console.error(error);
    loading.textContent =
      "Unable to initialize the viewer. A WebGL-capable browser is required. Error: " + error.message;
  }
})();
