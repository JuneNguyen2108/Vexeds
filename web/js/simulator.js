// Robot Lab V28 · simulator and controls. No build or server-side code required.
"use strict";

/* V14 presentation layer: responsive drawer, touch-friendly controls and quick manual mechanism buttons. */
(() => {
  const $ = (id) => document.getElementById(id),
    body = document.body,
    workspace = $("workspace"),
    drawer = $("toolDrawer"),
    backdrop = $("drawerBackdrop");
  const sections = { Parts: "Robot parts", Demos: "Mechanisms", Field: "Field", Code: "Code Lab", View: "Settings" },
    // One workspace per tab. Settings only opens a drawer on top of the current one.
    spaces = { Parts: "robot", Demos: "mech", Field: "field", Code: "code", Pad: "pad" };
  let space = "robot";
  body.dataset.ws = space;
  /* Marks a workspace as current without touching what runs. */
  function at(to) {
    space = body.dataset.ws = to;
    for (const [key, ws] of Object.entries(spaces)) {
      if (ws === to) $("open" + key).setAttribute("aria-current", "page");
      else $("open" + key).removeAttribute("aria-current");
    }
  }
  function enter(to) {
    if (to === space) return false;
    const from = space;
    at(to);
    window.dispatchEvent(new CustomEvent("robotlab:workspace", { detail: { to, from } }));
    return true;
  }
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
    workspace.classList.remove("drawer-open", "code-open");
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
    workspace.classList.toggle("code-open", key === "Code");
    $("drawerBody").scrollTop = 0;
    window.dispatchEvent(new CustomEvent("robotlab:drawer", { detail: key }));
  }
  for (const key of Object.keys(sections))
    $("open" + key).addEventListener("click", () => {
      const moved = spaces[key] && enter(spaces[key]);
      openTools(key, moved);
    });
  $("openPad").addEventListener("click", () => {
    enter("pad");
    closeTools();
  });
  at(space);
  $("drawerClose").addEventListener("click", () => closeTools(true));
  backdrop.addEventListener("click", () => closeTools(true));
  window.addEventListener("resize", () => {
    if (active) backdrop.hidden = !mobile();
  });
  // On a computer the list stays open next to the 3D view; on a phone it covers the view, so it closes after a choice.
  const alwaysClose = new Set(["freeDemo", "freeDrive", "wide", "clean", "portrait"]);
  document.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (
      alwaysClose.has(b.id) ||
      (mobile() && (b.matches(".demoCard, .tab, .wsBar .btn") || ["showAll", "zoomPart", "soloPart", "isolate", "reset"].includes(b.id)))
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
  window.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Escape" && active) {
        // In the code editor, Escape only leaves the editor.
        if (e.target.closest?.("[data-own-keys]")) {
          e.stopImmediatePropagation();
          e.target.blur();
          return;
        }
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
    at,
    enter,
    space: () => space,
    active: () => active,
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
        matchMedia("(max-width:760px), (pointer:coarse)").matches ? 1.25 : 1.5,
      ),
    );
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.91;
    renderer.domElement.setAttribute("aria-label", "Rotate robot with drag; zoom with mouse wheel");
    stage.prepend(renderer.domElement);
    scene.add(new THREE.HemisphereLight(0xffffff, 0xb9bdc5, 1.55));
    const sun = new THREE.DirectionalLight(0xffffff, 2.7);
    sun.position.set(28, 48, 32);
    scene.add(sun);
    const fill = new THREE.DirectionalLight(0xf1f5ff, 1.05);
    fill.position.set(-32, 24, -26);
    scene.add(fill);
    const mat = (color, roughness = 0.55, metalness = 0.04, other = {}) =>
      new THREE.MeshStandardMaterial({ color, roughness, metalness, ...other });
    /* Robot parts come from robot-cad.js; the field, sheets, bands and cord are generated here. Units: 1 = one hole pitch. */
    const M = {
      dark: mat(0x45484b, 0.56),
      white: mat(0xe2e4e1),
      orange: mat(0xf37820, 0.57),
      tan: mat(0xc99a55, 0.62),
      tie: mat(0x6fb7ee, 0.5),
      yellow: mat(0xcddd16, 0.42),
      recess: mat(0x33383c, 0.9),
      clear: mat(0xd7e8f0, 0.22, 0, {
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
      clearEdge: mat(0xe1e7eb, 0.62, 0, { transparent: true, opacity: 0.72, depthWrite: false }),
      led: mat(0xe9ecee, 0.35, 0, { emissive: 0x000000 }),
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
    // One pitch in millimetres.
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
    function annularGeometry(outer, inner, h) {
      return geometry(`ann:${qn(outer)},${qn(inner)},${qn(h)}`, () => {
        const sh = new THREE.Shape();
        sh.absarc(0, 0, outer, 0, Math.PI * 2, false);
        sh.holes.push(circlePath(0, 0, inner));
        return flatShape(sh, h);
      });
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
    // A rubber band around two round posts. `n` is the axis of the posts; the loop is rebuilt when a post moves.
    const LOOP_ARC = 9,
      LOOP_SIDES = 6;
    function bandLoop(g, name, color, n, evidence) {
      const o = item(g, name, "Rubber band", "A closed loop around both posts. Its length follows the parts; the force is not simulated.");
      o.userData.dynamic = true;
      o.userData.record.evidence = evidence;
      const rings = 2 * LOOP_ARC + 2,
        geo = new THREE.BufferGeometry(),
        index = [];
      geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(rings * LOOP_SIDES * 3), 3));
      geo.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(rings * LOOP_SIDES * 3), 3));
      for (let i = 0; i < rings; i++)
        for (let k = 0; k < LOOP_SIDES; k++) {
          const a = i * LOOP_SIDES + k,
            b = i * LOOP_SIDES + ((k + 1) % LOOP_SIDES),
            c = ((i + 1) % rings) * LOOP_SIDES + k,
            d = ((i + 1) % rings) * LOOP_SIDES + ((k + 1) % LOOP_SIDES);
          index.push(a, b, c, b, d, c);
        }
      geo.setIndex(index);
      const m = mesh(o, geo, color, V());
      m.frustumCulled = false;
      return { o, geo, n: n.clone().normalize(), length: 0 };
    }
    const LOOP_WIDE = 0.1,
      LOOP_THICK = 0.045;
    function setBand(b, A, B, ra, rb, wide = LOOP_WIDE, thick = LOOP_THICK) {
      const { n, geo } = b,
        d = B.clone().sub(A),
        e = d.clone().addScaledVector(n, -d.dot(n)),
        L = Math.max(e.length(), 0.01),
        m = n.clone().cross(e.divideScalar(L)),
        phi = Math.acos(clamp((ra - rb) / L, -1, 1)),
        P = geo.attributes.position,
        N = geo.attributes.normal,
        at = V(),
        out = V();
      let i = 0;
      const ring = (c, r, t) => {
        out.copy(e).multiplyScalar(Math.cos(t)).addScaledVector(m, Math.sin(t));
        at.copy(c).addScaledVector(out, r + thick);
        for (let k = 0; k < LOOP_SIDES; k++, i++) {
          const q = (k / LOOP_SIDES) * Math.PI * 2,
            u = Math.cos(q),
            v = Math.sin(q);
          P.setXYZ(i, at.x + out.x * u * thick + n.x * v * wide, at.y + out.y * u * thick + n.y * v * wide, at.z + out.z * u * thick + n.z * v * wide);
          N.setXYZ(i, out.x * u + n.x * v, out.y * u + n.y * v, out.z * u + n.z * v);
        }
      };
      for (let k = 0; k <= LOOP_ARC; k++) ring(A, ra, phi + ((2 * Math.PI - 2 * phi) * k) / LOOP_ARC);
      for (let k = 0; k <= LOOP_ARC; k++) ring(B, rb, -phi + (2 * phi * k) / LOOP_ARC);
      P.needsUpdate = N.needsUpdate = true;
      geo.computeBoundingBox();
      geo.computeBoundingSphere();
      b.length = 2 * L * Math.sin(phi) + ra * (2 * Math.PI - 2 * phi) + rb * 2 * phi;
    }
    const root = new THREE.Group();
    scene.add(root);
    root.name = "VEX IQ Competition Robot / LDCad model";
    const parts = [];
    function module(id, name, short, lines, offset) {
      const g = new THREE.Group();
      g.name = name;
      root.add(g);
      const d = { id, name, short, lines, offset: V(...offset), g };
      parts.push(d);
      activeModule = d;
      return g;
    }
    function rig(parent, name, p = V()) {
      const a = new THREE.Group();
      a.name = name;
      a.userData.dynamic = true;
      a.position.copy(p);
      parent.add(a);
      return a;
    }
    // ---- Robot, placed part by part from the team's LDCad model (robot-cad.js) ----
    // CAD axes: x = driver's left, y = up, z = forward. One unit is one hole pitch (12.7 mm).
    const CAD = window.ROBOT_CAD;
    if (!CAD) throw new Error("Keep robot-cad.js in the same folder as index.html.");
    const CAD_COLORS = {
      0: [0x25282a, 0.62],
      15: [0xf4f5f3, 0.5],
      17: [0xc2dab8, 0.6],
      22: [0x5f259f, 0.5],
      25: [0xff671f, 0.5],
      35: [0x43b02a, 0.4],
      71: [0x898d8d, 0.52],
      72: [0x54585a, 0.55],
      73: [0x0077c8, 0.44],
      80: [0xc9ced1, 0.3, 0.72],
      256: [0x1c1d1e, 0.92],
      320: [0xa6192e, 0.5],
      504: [0x898788, 0.85],
    };
    const COLOR_NAMES = {
      0: "Black",
      15: "White",
      22: "Purple",
      25: "Orange",
      71: "Medium gray",
      72: "Dark gray",
      73: "Blue",
      80: "Metal",
      320: "Red",
    };
    const cadMats = {};
    const cadMat = (c) =>
      (cadMats[c] ??= mat(CAD_COLORS[c]?.[0] ?? 0x898d8d, CAD_COLORS[c]?.[1] ?? 0.55, CAD_COLORS[c]?.[2] ?? 0.03));
    function unpack(text, Type) {
      const s = atob(text),
        bytes = new Uint8Array(s.length);
      for (let i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i);
      return new Type(bytes.buffer);
    }
    // Hard edges stay sharp and round holes stay smooth: a corner only averages faces within 32 degrees.
    function creased(posText, idxText) {
      const P = unpack(posText, Int16Array),
        I = unpack(idxText, Uint16Array),
        F = I.length / 3,
        fn = new Float32Array(F * 3),
        head = new Uint32Array(P.length / 3 + 1);
      for (let f = 0; f < F; f++) {
        const a = I[f * 3] * 3,
          b = I[f * 3 + 1] * 3,
          c = I[f * 3 + 2] * 3,
          ux = P[b] - P[a],
          uy = P[b + 1] - P[a + 1],
          uz = P[b + 2] - P[a + 2],
          vx = P[c] - P[a],
          vy = P[c + 1] - P[a + 1],
          vz = P[c + 2] - P[a + 2];
        fn[f * 3] = uy * vz - uz * vy;
        fn[f * 3 + 1] = uz * vx - ux * vz;
        fn[f * 3 + 2] = ux * vy - uy * vx;
        for (let k = 0; k < 3; k++) head[I[f * 3 + k] + 1]++;
      }
      for (let i = 1; i < head.length; i++) head[i] += head[i - 1];
      const fill = head.slice(),
        faces = new Uint32Array(I.length);
      for (let i = 0; i < I.length; i++) faces[fill[I[i]]++] = (i / 3) | 0;
      const pos = [],
        nor = [],
        out = new Uint32Array(I.length),
        made = new Map(),
        cos = Math.cos((32 * Math.PI) / 180);
      const len = new Float32Array(F);
      for (let f = 0; f < F; f++) len[f] = Math.hypot(fn[f * 3], fn[f * 3 + 1], fn[f * 3 + 2]) || 1;
      for (let i = 0; i < I.length; i++) {
        const v = I[i],
          f = (i / 3) | 0;
        let x = 0,
          y = 0,
          z = 0;
        for (let k = head[v]; k < head[v + 1]; k++) {
          const g = faces[k],
            d = fn[f * 3] * fn[g * 3] + fn[f * 3 + 1] * fn[g * 3 + 1] + fn[f * 3 + 2] * fn[g * 3 + 2];
          if (d >= cos * len[f] * len[g]) {
            x += fn[g * 3];
            y += fn[g * 3 + 1];
            z += fn[g * 3 + 2];
          }
        }
        const l = Math.hypot(x, y, z) || 1;
        x /= l;
        y /= l;
        z /= l;
        const key = (((v * 64 + Math.round(x * 31) + 32) * 64 + Math.round(y * 31) + 32) * 64 + Math.round(z * 31) + 32);
        let id = made.get(key);
        if (id === undefined) {
          made.set(key, (id = pos.length / 3));
          pos.push(P[v * 3] * CAD.scale, P[v * 3 + 1] * CAD.scale, P[v * 3 + 2] * CAD.scale);
          nor.push(x, y, z);
        }
        out[i] = id;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
      g.setIndex(new THREE.BufferAttribute(pos.length / 3 > 65535 ? out : Uint16Array.from(out), 1));
      return g;
    }
    // Each colour of a part has a full mesh and a light one (under 1 mm off) for distance and slow devices.
    const cadGeometry = (part) =>
      geometry("cad:" + part, () =>
        CAD.parts[part][2].map(([color, hp, hi, lp, li]) => ({ color, hi: creased(hp, hi), lo: creased(lp, li) })),
      );
    const CAD_KINDS = [
      [/Smart Motor/, "Smart Motor", "Motor output is the square socket on the flat face."],
      [/Robot Brain/, "Control electronics", "IQ Brain with battery and radio."],
      [/Touch-LED/, "Touch sensor", "Touch LED. In Code Lab you can click it."],
      [/Wheel Omni/, "Omni wheel", "200 mm of travel per turn; the rollers let it slide sideways."],
      [/Sprocket/, "Sprocket", "Drives the tread chain."],
      [/Gear/, "Gear", "Tooth count sets the speed and torque ratio."],
      [/Chain/, "Chain", "One link of the conveyor chain."],
      [/Intake Flap|Traction Link/, "Flexible link", "Soft rubber link that grips the bag."],
      [/Standoff|Pin Joiner/, "Stand-off", "Holds two parts apart at a fixed distance."],
      [/Pin/, "Connector pin", "Friction pin. The size is how many beam layers it joins."],
      [/Connector/, "Corner connector", "Joins beams at a right angle."],
      [/Axle  ?\d|^Axle \d/, "Axle", "Square axle; it turns with the gear or wheel on it."],
      [/Bush/, "Rubber bushing", "Stops an axle from sliding out."],
      [/Spacer|Washer/, "Spacer", "Keeps a gap on an axle."],
      [/Pulley|Spool/, "Pulley", "Guides a rubber band or winds the cord."],
      [/Plate/, "Plate", "Structural plate."],
      [/Beam/, "Beam", "Structural beam. The size is in holes."],
    ];
    const cadRigs = {};
    const cadPlaced = [];
    // Pins that only join a module to another one. They hide when that other module is hidden.
    const jointRigs = [];
    function jointRig(owner, module, others) {
      const key = others.join("+");
      let j = jointRigs.find((q) => q.owner === owner && q.module === module && q.key === key);
      if (!j) jointRigs.push((j = { owner, module, key, others, g: rig(owner, "Joining pins") }));
      return j.g;
    }
    function syncJoints() {
      for (const j of jointRigs) j.g.visible = parts.some((p) => j.others.includes(p.id) && p.g.visible);
    }
    // Attach a CAD part to the body that moves it. `m` is the part's matrix in the drawn pose.
    function cadPart(owner, part, color, m, title, photo) {
      const spec = part < 0 ? ["228-2500-1660", "Axle Spacer 0.375 M"] : CAD.parts[part],
        [, kind, note] = CAD_KINDS.find(([re]) => re.test(spec[1])) || [0, "Part", ""],
        o = item(owner, title || spec[1], kind, `${COLOR_NAMES[color] ? COLOR_NAMES[color] + ". " : ""}${note}`),
        rec = o.userData.record,
        size = spec[1].match(/^(?:Beam|Plate) (\d+) x (\d+)$/);
      m.decompose(o.position, o.quaternion, o.scale);
      rec.evidence = "Part " + spec[0] + (part < 0 ? " · not in the LDCad library, shape estimated" : " · placed from " + (photo ? "a build photo" : "LDCad"));
      if (size) rec.nominal = [Number(size[1]), Number(size[2])];
      if (part < 0) {
        const ringProfile = [[0.14, -0.1875], [0.33, -0.1875], [0.33, 0.1875], [0.14, 0.1875], [0.14, -0.1875]];
        const spacer = () => {
          const flat = new THREE.LatheGeometry(ringProfile.map((p) => new THREE.Vector2(...p)), 20).toNonIndexed();
          flat.computeVertexNormals();
          return flat;
        };
        mesh(o, geometry("spacer-1660", spacer), cadMat(25), V());
        return o;
      }
      const led = /Touch-LED/.test(spec[1]);
      for (const g of cadGeometry(part)) {
        if (g.color === 47) continue; // The Brain's clear window: a live display takes its place.
        const q = mesh(o, g.hi, led && g.color === 16 ? ledMaterial : cadMat(g.color === 16 ? color : g.color), V());
        q.userData.lod = [g.hi, g.lo];
      }
      return o;
    }
    const mDrive = module(
      "drive",
      "Drivetrain & chassis",
      "Drivetrain",
      [
        "Rear to front, each side has 24, 36, 24, 48 and 24 teeth. The motor turns the 48; the outer 24s turn the omni wheels, twice per motor turn. The 36 and the middle 24 are idlers: they carry the motion and do not change the ratio.",
        "Double 2 × 20 beams hold every axle on both sides.",
      ],
      [0, -6, -2],
    );
    module(
      "towers",
      "Support plates & braces",
      "Support frame",
      [
        "Two 4 × 16 plates carry the undertray and the platform rails. The rear uprights hold the platform above the Brain.",
        "Slanted 1 × 16 and 1 × 5 beams brace the shooter rails.",
      ],
      [-15, 2, 0],
    );
    const mIntake = module(
      "intake",
      "Intake undertray & gate",
      "Intake",
      [
        "The clear sheet lies between two pairs of rails. A bag slides up on it, under the conveyor, pushed by the flaps.",
        "The front gate starts folded up and drops when the intake runs. Its curved front leads the robot onto an L4 tower.",
      ],
      [0, 0, 17],
    );
    const mConveyor = module(
      "conveyor",
      "Intake conveyor",
      "Conveyor",
      [
        "One motor turns a 48-tooth gear, then two 24-tooth gears. The top sprocket pulls a 100-link chain.",
        "Seven cross beams carry the flaps. A bag pushes the lower end outward; a rubber band on each side pulls it back.",
      ],
      [15, 7, 9],
    );
    const mArm = module(
      "arm",
      "L4 lift & receiving cage",
      "L4 lift",
      [
        "A 12-tooth gear on the motor turns a 24-tooth idler, then a 36-tooth gear: 3 times the torque. Two long axles carry the motion to the other side.",
        "Two parallel linkages keep the cage level. A peg on each side stops the arm short, so the bag slides out by inertia.",
      ],
      [0, 18, 6],
    );
    const mShooter = module(
      "shooter",
      "Shooter & sliding carriage",
      "Shooter",
      [
        "The carriage slides between purple guide beams on two 2 × 20 rails. Four rubber-band loops run from its pulleys to the pulleys at the top.",
        "Three prongs hold the clear floor. Choose Watch intake transfer to see a bag settle.",
      ],
      [0, 6, -17],
    );
    const mWinch = module(
      "winch",
      "Ratchet & cord drum",
      "Ratchet",
      [
        "Two motors share one axle. Their 36-tooth gears turn a second pair in a swinging carrier.",
        "Carrier down: the gears mesh with the 48-tooth drum and wind the cord. Carrier up: the drum is free and the shooter fires.",
      ],
      [16, -1, -12],
    );
    module(
      "electronics",
      "Electronics & control",
      "Electronics",
      ["The IQ Brain faces the rear, next to the Touch LED.", "Smart Cables link it to six motors and the LED."],
      [11, 2, -17],
    );
    const mWiring = module(
      "wiring",
      "Smart Cables",
      "Smart Cables",
      [
        "Seven cables. Both ends have the same clear plug: six gold contacts, and a latch set to one side so it only fits one way.",
        "Ports 1 and 6 leave the top of the Brain. Ports 7, 8, 10, 11 and 12 run under the robot.",
      ],
      [-15, -3, -17],
    );
    const spin = (name, parent, y, z, x = 0) => {
      const r = rig(parent, name, V(x, y, z));
      return (cadRigs[name] = r);
    };
    // Drive shafts, rear to front: y, z, teeth. a and e carry the wheels, d the motor, b and c are idlers.
    const DRIVE_SHAFTS = { a: [2.506, -5, 24], b: [2.006, -2.5, 36], c: [2.506, 0, 24], d: [2.506, 3, 48], e: [2.506, 6, 24] };
    // Every gear is drawn with a gap at angle 0. Starting at the motor, turn each one so its teeth fall into the gaps of the last.
    const drivePhase = { d: 0 };
    for (const [from, to] of ["dc", "cb", "ba", "de"]) {
      const [y0, z0, n0] = DRIVE_SHAFTS[from],
        [y1, z1, n1] = DRIVE_SHAFTS[to],
        line = Math.atan2(z1 - z0, y1 - y0),
        pitch = (2 * Math.PI) / n1,
        tooth = line + Math.PI + pitch / 2 - (n0 * (drivePhase[from] + Math.PI / n0 - line)) / n1,
        turn = tooth - pitch / 2;
      drivePhase[to] = turn - Math.round(turn / pitch) * pitch;
    }
    const driveSpin = [];
    for (const s of ["L", "R"])
      Object.entries(DRIVE_SHAFTS).forEach(([k, [y, z, teeth]], i) =>
        // Turns per wheel turn. Neighbours turn opposite ways.
        driveSpin.push({ o: spin("drive" + s + k, mDrive, y, z), side: s, ratio: ((i % 2 ? -1 : 1) * 24) / teeth, phase: drivePhase[k] }),
      );

    // Conveyor: the chain runs around two 16-tooth sprockets, 21 pitches apart.
    const beltAxis = V(0, 5.044 - 19.092, 17.288 - 1.684).normalize(),
      beltEnd = 10.5,
      beltRadius = 4 / Math.PI,
      beltLength = 4 * beltEnd + 2 * Math.PI * beltRadius,
      chainRigs = [],
      paddleRigs = [];
    // The whole conveyor hangs on its upper end. A bag pushes the lower end outward.
    const SWING_AXIS = V(0, 15.744, 5.402),
      SWING_MAX = 0.07,
      convSwing = (cadRigs.swing = rig(mConveyor, "Conveyor swing", SWING_AXIS)),
      convRig = rig(convSwing, "Conveyor parts", SWING_AXIS.clone().negate()),
      beltFrame = rig(convRig, "Conveyor frame", V(0, 12.068, 9.486)),
      beltHome = rig(mConveyor, "Bag path", V(0, 12.068, 9.486));
    cadRigs.swing = convRig;
    cadRigs.mount = rig(mConveyor, "Lower band pins");
    for (const o of [beltFrame, beltHome]) o.quaternion.copy(basis(V(), beltAxis, Y));
    const conveyorSpin = [
      { o: spin("convTop", convRig, 19.092, 1.684), ratio: 1 },
      { o: spin("convLow", convRig, 5.044, 17.288), ratio: 1 },
      { o: spin("convMid", convRig, 17.754, 3.17), ratio: -1 },
      { o: spin("convMotor", convRig, 15.744, 5.402), ratio: 0.5 },
    ];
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
    // Inverse of beltAt for a point given in the belt frame.
    function beltLocate(p) {
      const e = beltEnd,
        r = beltRadius;
      if (p.z < -e) return 2 * e + r * Math.atan2(-(p.z + e), p.y);
      if (p.z > e) return 4 * e + Math.PI * r + r * Math.atan2(p.z - e, -p.y);
      return p.y > 0 ? e - p.z : 2 * e + Math.PI * r + p.z + e;
    }
    // Positive phase feeds a bag up: the lower run of the chain moves toward the shooter.
    function setBelt(phase) {
      for (const p of [...chainRigs, ...paddleRigs]) {
        const b = beltAt(p.s - phase);
        p.o.position.copy(b.p);
        p.o.rotation.x = b.angle;
      }
      for (const { o, ratio } of conveyorSpin) o.rotation.x = (phase / beltRadius) * ratio;
    }

    // One loop on each side: pulley on the conveyor rail, pin on the chassis.
    activeModule = parts.find((p) => p.id === "conveyor");
    const intakeBands = [-1, 1].map((s) => ({
      r: bandLoop(mConveyor, (s < 0 ? "Right" : "Left") + " intake band", M.tan, X, "From a build photo; not in LDCad"),
      pulley: V(s * 7.25, 9.05, 12.83),
      pin: V(s * 7.72, 2.006, 14.5),
    }));
    let bulge = 0;
    function setBulge(k) {
      bulge = clamp(k, 0, 1);
      convSwing.rotation.x = -SWING_MAX * bulge;
      for (const b of intakeBands)
        setBand(b.r, b.pulley.clone().sub(SWING_AXIS).applyAxisAngle(X, convSwing.rotation.x).add(SWING_AXIS), b.pin, 0.39, 0.25, 0.15, 0.07);
    }
    setBulge(0);

    // Front gate: hinged on two plastic axles. Folded, its blue pin sits in the intake chain.
    const GATE_REST = 0.167,
      GATE_NO_RING = 0.234,
      GATE_FOLDED = (-97 * Math.PI) / 180,
      gateRig = spin("gate", mIntake, 3.506, 21);
    let gateOpen = 1;
    function setGate(k) {
      gateOpen = clamp(k, 0, 1);
      gateRig.rotation.x = mix(GATE_FOLDED, GATE_REST, gateOpen);
    }

    // L4 lift: two stacked parallelograms. Lengths in hole pitches, taken from LDCad.
    const LIFT = {
      low: (-38 * Math.PI) / 180,
      high: Math.PI / 2, // the pegs stop the crank when it is upright
      gap: 4,
      short: 6,
      span: 12,
      post: 11,
      drop: 8,
    };
    // ARM_UP_POS in the Driver program: motor degrees with the arm up. Down is 0.
    const ARM_UP_DEG = 460;
    const armPivot = V(0, 26.006, 15.5),
      armD1 = V(0, 0, -12),
      armD2 = armD1.clone(),
      liftBands = [];
    const armShaft = armPivot.clone().addScaledVector(Y, -LIFT.gap);
    const along = V(0, 0, -1),
      drawingT = -LIFT.low / (LIFT.high - LIFT.low);
    const armRig = rig(mArm, "L4 assembly"),
      armUpper = spin("upper", armRig, armPivot.y, armPivot.z),
      armLower = spin("crank", armRig, armShaft.y, armShaft.z),
      shortPost = spin("short", armRig, 0, 0),
      armMid = spin("mid", armRig, 0, 0),
      armSecondLower = spin("lower2", armRig, 0, 0),
      armSecondUpper = spin("upper2", armRig, 0, 0),
      armTray = spin("hanger", armRig, 0, 0),
      trayDeck = spin("deck", armTray, 0, 0),
      armPinion = spin("pinion", mArm, 18.006, 15.5),
      armIdler = spin("idler", mArm, 19.506, 16);
    // Where a carried bag rests in the cage, measured from the hanger corner.
    const CAGE_FLOOR = 1.05,
      CAGE_BAG = V(0, CAGE_FLOOR + 0.98, -0.45);
    activeModule = parts.find((p) => p.id === "arm");
    for (const s of [-1, 1])
      liftBands.push({ s, r: bandLoop(armRig, (s < 0 ? "Right" : "Left") + " lift-assist band", M.orange, X, "From a build photo; not in LDCad") });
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
    /* The pegs only stop the two lower 1x bars. With those bars upright, the linkage is at its dead point: nothing
       below holds the upper stage any more, so it swings forward about the elbow until the bands and the friction in
       the joints stop it. `lean` is that swing, in radians. */
    const leanShare = (t) => clamp((t - 0.93) / 0.07, 0, 1);
    function leanPose(t, lean = 0) {
      const k = liftPose(t),
        a = lean * leanShare(t),
        turn = (p) => p.clone().sub(k.elbow).applyAxisAngle(X, a).add(k.elbow);
      return { ...k, lean: a, blue: turn(k.blue), upper: turn(k.upper), tray: turn(k.tray), u: rotateX(k.u, a) };
    }
    function setArmPose(t, lean = 0) {
      const k = leanPose(t, lean);
      for (const r of [armUpper, armLower]) r.rotation.x = k.angle;
      for (const r of [armSecondUpper, armSecondLower]) r.rotation.x = k.angle + k.lean;
      armMid.rotation.x = armTray.rotation.x = k.lean;
      shortPost.position.copy(k.short);
      const post = k.blue.clone().sub(k.short);
      shortPost.rotation.x = Math.atan2(post.z, post.y);
      armMid.position.copy(k.elbow);
      armSecondUpper.position.copy(k.upper);
      armSecondLower.position.copy(k.blue);
      armTray.position.copy(k.tray);
      armPinion.rotation.x = 3 * k.angle;
      armIdler.rotation.x = -1.5 * k.angle;
      for (const { r, s } of liftBands)
        setBand(r, k.upper.clone().addScaledVector(k.u, 1.5).setX(s * 7.95), k.blue.clone().addScaledVector(k.u, 16.5).setX(s * 7.95), 0.27, 0.27);
    }

    // Shooter. The running axis and the normal to the rails form one frame; every carriage part moves in it.
    const railAngle = -Math.asin(0.4694716),
      slideRotation = new THREE.Quaternion().setFromAxisAngle(X, railAngle),
      slideAxis = V(0, 1, 0).applyQuaternion(slideRotation),
      sheetAxis = V(0, 0, 1).applyQuaternion(slideRotation);
    const receiver = { bottom: 2.495, thickness: 0.095, back: -1.44, width: 9.9, depth: 6.42 };
    receiver.reach = receiver.back + receiver.depth / 2;
    const carriageSeat = V(0, receiver.bottom + receiver.thickness + 0.95, receiver.reach),
      seatOffset = carriageSeat.clone().applyQuaternion(slideRotation);
    const pocketPitch = railAngle;
    // Travel is limited by the lower cross beams and the upper 2 × 2 stops.
    const RAIL_LOW = 10.005,
      RAIL_DRAWN = 16.455,
      shooterTravel = 9.9,
      shooterDir = slideAxis.clone(),
      shooterOrigin = slideAxis.clone().multiplyScalar(RAIL_LOW).addScaledVector(sheetAxis, -0.805);
    const shooterRig = rig(mShooter, "Shooter"),
      railFrame = (cadRigs.rail = rig(shooterRig, "Slide rails")),
      shooterCarriage = rig(shooterRig, "Sliding carriage", shooterOrigin),
      carriageFrame = (cadRigs.carriage = rig(shooterCarriage, "Carriage parts")),
      shooterBands = [];
    carriageFrame.quaternion.copy(slideRotation);
    activeModule = parts.find((p) => p.id === "shooter");
    for (const s of [-1, 1])
      // Pulley centers from LDCad: upper pulley on the rails, lower pulley on the carriage.
      for (const [name, top, low] of [
        ["front", [25.77, -13.2], [13.64, -6.18]],
        ["rear", [24.13, -16.29], [11.53, -10.16]],
      ])
        shooterBands.push({
          r: bandLoop(shooterRig, `${s < 0 ? "Right" : "Left"} ${name} shooter band`, M.orange, sheetAxis, "From a build photo; not in LDCad"),
          anchor: V(s * 6.5, ...top),
          attach: V(s * 6.5, ...low).sub(slideAxis.clone().multiplyScalar(RAIL_DRAWN).addScaledVector(sheetAxis, -0.805)),
        });

    // Ratchet. The carrier swings around the motor axle; the drum sits behind it.
    const drumCentre = V(0, 2.506, 0),
      DRUM_RADIUS = 0.62,
      CARRIER_DOWN = -0.288;
    const winchMotorSpin = spin("winchA", mWinch, 2.506, 5),
      ratchetCarrier = spin("carrier", mWinch, 2.506, 5),
      winchIdler = spin("winchB", ratchetCarrier, 2.594, -1.5),
      ratchetSpool = spin("drum", mWinch, 2.506, 0),
      ratchetReturn = [];
    const winchState = { drum: null, drive: 0, turn: 0 };
    activeModule = parts.find((p) => p.id === "winch");
    for (const s of [-1, 1]) {
      const r = movingRod(mWinch, (s < 0 ? "Right" : "Left") + " carrier return band", M.orange, 0.06);
      r.o.userData.record.evidence = "Route estimated; not in LDCad";
      // Its far end is on the frame, so alone it would hang in the air.
      jointRigs.push({ others: ["towers", "intake"], g: r.o });
      ratchetReturn.push({ r, anchor: V(s * 5.15, 5.006, 3.5), attach: V(s * 1.72, 2.73, 0.73) });
    }
    activeModule = parts.find((p) => p.id === "shooter");
    const shooterTether = movingRod(shooterRig, "Shooter cord", M.cord, 0.055),
      stringSegments = [shooterTether];
    shooterTether.o.userData.record.evidence = "From the build drawings; not in LDCad";
    const cordHook = V(0, 14.95 - RAIL_DRAWN, -0.5).applyQuaternion(slideRotation);
    function setShooterPose(t, release = 0, drive = 0) {
      shooterCarriage.position.copy(shooterOrigin).addScaledVector(shooterDir, clamp(t, 0, 1) * shooterTravel);
      for (const b of shooterBands) setBand(b.r, b.anchor, shooterCarriage.position.clone().add(b.attach), 0.39, 0.39);
      const hook = shooterCarriage.position.clone().add(cordHook),
        way = hook.clone().sub(drumCentre),
        length = way.length();
      // The cord leaves the front-top of the drum.
      setRod(shooterTether, drumCentre.clone().addScaledVector(V(0, -way.z, way.y).normalize(), DRUM_RADIUS), hook);
      const drum = -length / DRUM_RADIUS;
      ratchetSpool.rotation.x = drum;
      ratchetCarrier.rotation.x = mix(CARRIER_DOWN, 0.14, clamp(release, 0, 1));
      // Meshed: the motor gears follow the drum. Lifted: they spin on their own.
      if (winchState.drum !== null)
        winchState.turn += release < 0.05 ? ((drum - winchState.drum) * 48) / 36 : (drive - winchState.drive) / 1.5;
      winchState.drum = drum;
      winchState.drive = drive;
      winchMotorSpin.rotation.x = winchState.turn;
      winchIdler.rotation.x = -winchState.turn;
      for (const b of ratchetReturn)
        setRod(b.r, b.anchor, ratchetCarrier.position.clone().add(rotateX(b.attach, ratchetCarrier.rotation.x)));
    }

    let brainCanvas, brainTexture, touchLed, ledHalo;
    const ledMaterial = M.led.clone(),
      haloAt = V(),
      haloMove = V();
    ledMaterial.toneMapped = false;
    {
      // Put every body in the pose it has in LDCad, then hang the parts on it.
      setArmPose(drawingT);
      setShooterPose((RAIL_DRAWN - RAIL_LOW) / shooterTravel);
      ratchetCarrier.rotation.x = 0;
      for (const r of [ratchetSpool, winchMotorSpin, winchIdler, armPinion, armIdler, gateRig]) r.rotation.x = 0;
      root.updateMatrixWorld(true);
      const paddles = {},
        links = [],
        fromPhoto = new Set(CAD.photo),
        partId = (re) => CAD.parts.findIndex((p) => re.test(p[1])),
        inverse = (o) => o.matrixWorld.clone().invert();
      for (const [n, inst] of CAD.inst.entries()) {
        if (!inst) continue;
        const [part, color, home, body, x, y, z, ...r] = inst;
        const p = parts.find((q) => q.id === home),
          m = new THREE.Matrix4().set(r[0], r[1], r[2], x, r[3], r[4], r[5], y, r[6], r[7], r[8], z, 0, 0, 0, 1);
        activeModule = p;
        if (body === "chain") {
          links.push({ part, color, m });
          continue;
        }
        if (body.startsWith("paddle")) {
          (paddles[body] ||= []).push({ part, color, m });
          continue;
        }
        const owner = cadRigs[body] || (home === "conveyor" ? convRig : p.g);
        const shared = CAD.joints?.[n],
          o = cadPart(shared ? jointRig(owner, p, shared) : owner, part, color, inverse(owner).multiply(m), null, fromPhoto.has(n));
        if (shared) o.userData.record.joint = o.parent;
        cadPlaced.push(o);
        if (part >= 0 && /Touch-LED/.test(CAD.parts[part][1])) {
          touchLed = o;
          // The light spills over the edge of the lens, as on the real sensor.
          const c = document.createElement("canvas"),
            g = c.getContext("2d");
          c.width = c.height = 64;
          const spot = g.createRadialGradient(32, 32, 4, 32, 32, 32);
          for (const [at, a] of [[0, 1], [0.35, 0.6], [1, 0]]) spot.addColorStop(at, `rgba(255,255,255,${a})`);
          g.fillStyle = spot;
          g.fillRect(0, 0, 64, 64);
          ledHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false }));
          ledHalo.scale.setScalar(5.5);
          ledHalo.position.set(0, -2.3, 0);
          ledHalo.raycast = () => {};
          // Pulled toward the camera, so the lens does not cut the glow in half.
          ledHalo.onBeforeRender = (_r, _s, cam) => {
            ledHalo.getWorldPosition(haloAt);
            const m = ledHalo.matrixWorld;
            haloMove.setFromMatrixPosition(cam.matrixWorld).sub(haloAt).setLength(1.7 * o.matrixWorld.getMaxScaleOnAxis());
            m.setPosition(haloAt.add(haloMove));
            ledHalo.modelViewMatrix.multiplyMatrices(cam.matrixWorldInverse, m);
          };
          o.add(ledHalo);
        }
        if (part >= 0 && /Robot Brain/.test(CAD.parts[part][1])) {
          // The display is a live canvas. Code Lab prints on it.
          brainCanvas = document.createElement("canvas");
          brainCanvas.width = 480;
          brainCanvas.height = 324;
          brainTexture = new THREE.CanvasTexture(brainCanvas);
          brainTexture.colorSpace = THREE.SRGBColorSpace;
          mesh(
            o,
            new THREE.PlaneGeometry(3.54, 2.36),
            new THREE.MeshStandardMaterial({
              color: 0x000000,
              emissive: 0xffffff,
              emissiveMap: brainTexture,
              emissiveIntensity: 0.95,
              roughness: 0.3,
            }),
            V(0, -1.952, 0.205),
            new THREE.Quaternion().setFromUnitVectors(Z, V(0, -1, 0)),
          );
        }
      }
      drawBrain(null);
      activeModule = parts.find((p) => p.id === "conveyor");
      const toBelt = inverse(beltFrame),
        bodyAt = (s) => {
          const b = beltAt(s);
          return new THREE.Matrix4().compose(b.p, new THREE.Quaternion().setFromAxisAngle(X, b.angle), V(1, 1, 1));
        };
      // 100 links, half a pitch apart. LDCad draws 12 of them as three curved pieces; here every link is separate.
      const tread = partId(/^Chain Tread$/),
        plain = partId(/^Chain Link$/),
        PITCHES = 100,
        step = beltLength / PITCHES,
        slots = Array(PITCHES).fill(null);
      const located = links.map((l) => {
        const local = toBelt.clone().multiply(l.m);
        return { ...l, local, s: beltLocate(V().setFromMatrixPosition(local)) };
      });
      const shape = {};
      for (const l of located) {
        const straight = l.s > 23 + 1 && l.s < 40;
        if (straight && !shape[l.part]) shape[l.part] = bodyAt(l.s).invert().multiply(l.local).setPosition(0, 0, 0);
      }
      const first = located[0].s;
      for (const l of located) slots[((Math.round((l.s - first) / step) % PITCHES) + PITCHES) % PITCHES] = l.part;
      const paddleAt = Object.values(paddles).map((list) => {
        const c = V();
        const beam = list.find((l) => /^Beam/.test(CAD.parts[l.part][1]));
        return beltLocate(c.setFromMatrixPosition(toBelt.clone().multiply(beam.m)));
      });
      slots.forEach((part, i) => {
        const s = first + i * step,
          far = Math.min(...paddleAt.map((q) => Math.abs(((((s - q) % beltLength) + 1.5 * beltLength) % beltLength) - beltLength / 2)));
        const o = rig(beltFrame, "Link");
        part ??= far < 1.3 ? tread : plain;
        cadPart(o, part, 72, shape[part].clone());
        chainRigs.push({ o, s });
      });
      Object.values(paddles).forEach((list, i) => {
        const o = rig(beltFrame, "Flap row " + (i + 1)),
          inv = bodyAt(paddleAt[i]).invert().multiply(toBelt);
        for (const l of list) cadPart(o, l.part, l.color, inv.clone().multiply(l.m));
        paddleRigs.push({ o, s: paddleAt[i] });
      });

      // Front gate, from the photos: two dark plates on top and light-blue ties at both ends.
      activeModule = parts.find((q) => q.id === "intake");
      for (const s of [-1, 1]) {
        const outline = new THREE.Shape(),
          R = 0.49,
          corner = [[s * 4.5, 23], [s * 1.5, 23], [s * 4.5, 24]].map(([x, z]) => new THREE.Vector2(x, -(z - 21))),
          mid = corner.reduce((a, b) => a.add(b), new THREE.Vector2()).divideScalar(3),
          way = THREE.ShapeUtils.area(corner) > 0 ? corner : [...corner].reverse(),
          rim = [];
        way.forEach((c, i) => {
          const a = way[(i + 2) % 3],
            b = way[(i + 1) % 3],
            from = Math.atan2(-(c.x - a.x), c.y - a.y);
          let to = Math.atan2(-(b.x - c.x), b.y - c.y);
          while (to < from) to += Math.PI * 2;
          for (let k = 0; k <= 8; k++) rim.push(new THREE.Vector2(c.x + R * Math.cos(mix(from, to, k / 8)), c.y + R * Math.sin(mix(from, to, k / 8))));
        });
        outline.setFromPoints(rim);
        for (const [x, z] of [[4.5, 23], [3.5, 23], [2.5, 23], [1.5, 23], [3, 23.45], [4.5, 24]])
          outline.holes.push(circlePath(s * x, -(z - 21), 0.16));
        const plate = item(gateRig, (s < 0 ? "Right" : "Left") + " gate plate", "Plate", "Stiffens the gate and holds the outer end of the curved front.");
        plate.userData.record.evidence = "Shape and place from a build photo; not in LDCad";
        mesh(plate, flatShape(outline, 0.48), cadMat(72), V(0, 1.254, 0));
        const tie = item(gateRig, (s < 0 ? "Right" : "Left") + " gate ties", "Rubber tie", "Holds the outer end of the gate.");
        tie.userData.record.evidence = "From a build photo; not in LDCad";
        const P = (x, y, z) => V(s * x, y - 3.506, z - 21);
        for (const loop of [
          [P(4.5, 5.12, 24), P(4.5, 4.7, 24), P(4.62, 4.25, 24.42), P(5.1, 3.7, 24.5), P(5.1, 3.2, 24.5), P(5.35, 2.85, 24.85), P(5.72, 3.3, 24.95), P(5.5, 4.4, 24.72), P(5, 5.1, 24.3)],
          [P(5.1, 3.75, 24.5), P(5.1, 3.2, 24.5), P(5.7, 2.75, 24.75), P(6.6, 3.0, 24.7), P(7.0, 3.9, 24), P(6.7, 4.75, 23.3), P(6.5, 4.7, 23), P(6.5, 4.25, 23), P(6.35, 3.92, 23.72), P(5.8, 4.15, 24.6)],
        ])
          mesh(tie, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(loop, true), 48, 0.12, 8, true), M.tie, V());
      }

      // Clear sheets. They are in the build drawings and photos, not in LDCad.
      const sheet = (g, home, p, w, d, normal, name) => {
        activeModule = parts.find((q) => q.id === home);
        const o = clearPanel(g, p, w, d, normal, name),
          rec = o.userData.record;
        rec.evidence = "Clear sheet from the build drawings; not in LDCad";
        return o;
      };
      const tray = rig(mIntake, "Undertray sheet", V(0, 8.58, 6.41));
      tray.quaternion.copy(basis(V(), V(0, -0.65, 0.76), Y));
      sheet(tray, "intake", V(0, 0.55, -0.35), 11.9, 20.4, Y, "Clear undertray sheet");
      sheet(trayDeck, "arm", V(0, CAGE_FLOOR, -0.35), 11.2, 6.6, Y, "Clear cage floor");
      sheet(trayDeck, "arm", V(0, CAGE_FLOOR + 1.9, -3.55), 11.2, 3.8, Z, "Clear cage back");
      sheet(carriageFrame, "shooter", V(0, receiver.bottom + 3, receiver.back - 0.03), 10, 6, Z, "Clear back sheet");
      activeModule = parts.find((q) => q.id === "shooter");
      const deck = item(
        carriageFrame,
        "Clear shooter floor",
        "Clear sheet",
        "The bag sits here. The open edge faces the conveyor.",
        V(0, receiver.bottom + receiver.thickness / 2, receiver.reach),
      );
      deck.userData.record.evidence = "Clear sheet from the build drawings; not in LDCad";
      const acrylic = mat(0x99d9f6, 0.17, 0.02, { transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide }),
        edge = mat(0x5aaac9, 0.24, 0.14, { transparent: true, opacity: 0.86, depthWrite: false });
      mesh(deck, flatShape(roundedPath(receiver.width, receiver.depth, 0.12), receiver.thickness), acrylic, V());
      for (const s of [-1, 1]) {
        box(deck, receiver.width - 0.19, receiver.thickness, 0.036, V(0, 0, (s * (receiver.depth - 0.035)) / 2), edge);
        box(deck, 0.036, receiver.thickness, receiver.depth - 0.19, V((s * (receiver.width - 0.035)) / 2, 0, 0), edge);
      }
      activeModule = null;
    }
    // ---- Smart Cables: one flat ribbon with the same plug on both ends ----
    const WIRING = window.ROBOT_WIRING;
    if (!WIRING) throw new Error("Keep robot-wiring.js in the same folder as index.html.");
    const cables = [];
    {
      // The clear shell is separate; contacts, wires and the ribbon inside share one mesh with vertex colors.
      const inside = { pos: [], nor: [], col: [] },
        tint = { 0: 0x17191b, 334: 0xf0b13c, 14: 0xffcd00, 2: 0x009639, 4: 0xd22630, 15: 0xffffff, 73: 0x0077c8, 80: 0xd0d0d0 };
      let shell;
      for (const [color, p, i] of WIRING.plug) {
        const g = creased(p, i);
        if (color === 16) {
          shell = g;
          continue;
        }
        const flat = g.toNonIndexed(),
          c = new THREE.Color(tint[color] ?? 0x898d8d);
        inside.pos.push(...flat.attributes.position.array);
        inside.nor.push(...flat.attributes.normal.array);
        for (let k = 0; k < flat.attributes.position.count; k++) inside.col.push(c.r, c.g, c.b);
      }
      const core = new THREE.BufferGeometry();
      core.setAttribute("position", new THREE.Float32BufferAttribute(inside.pos, 3));
      core.setAttribute("normal", new THREE.Float32BufferAttribute(inside.nor, 3));
      core.setAttribute("color", new THREE.Float32BufferAttribute(inside.col, 3));
      const coreMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.12 }),
        shellMat = mat(0xeaf3f6, 0.08, 0, { transparent: true, opacity: 0.27, depthWrite: false }),
        rims = new THREE.EdgesGeometry(shell, 28),
        rimMat = new THREE.LineBasicMaterial({ color: 0x8b9ba4, transparent: true, opacity: 0.6 });
      const dressPlug = (plug) => {
        mesh(plug, core, coreMat, V());
        mesh(plug, shell, shellMat, V());
        const rim = new THREE.LineSegments(rims, rimMat);
        rim.raycast = () => {};
        plug.add(rim);
      };
      const ghostOf = (m, geo) => {
        const o = mesh(m, geo, cableGhost, V());
        o.renderOrder = 6;
        o.raycast = () => {};
        o.visible = false;
        return o;
      };
      const cableGhost = new THREE.MeshBasicMaterial({ color: 0xe60000, transparent: true, opacity: 0.42, depthTest: false, depthWrite: false });
      activeModule = parts.find((p) => p.id === "wiring");
      for (const w of WIRING.cables) {
        const g = rig(mWiring, `Smart Cable ${w.port}`),
          o = item(g, `Smart Cable · port ${w.port} → ${w.name}`, "Smart Cable", `Brain port ${w.port} to the ${w.name}. The path is about ${w.mm} mm, so a ${w.stock} mm cable fits.`),
          ends = [w.brain, w.device].map((e) => {
            const [x, y, z, ...r] = e,
              m = new THREE.Matrix4().set(r[0], r[1], r[2], x, r[3], r[4], r[5], y, r[6], r[7], r[8], z, 0, 0, 0, 1),
              plug = rig(o, "Plug"),
              end = { p: V(x, y, z), q: new THREE.Quaternion().setFromRotationMatrix(m), wide: V(r[0], r[3], r[6]), out: V(-r[2], -r[5], -r[8]), plug };
            plug.position.copy(end.p);
            plug.quaternion.copy(end.q);
            dressPlug(plug);
            return end;
          }),
          path = [];
        for (let i = 0; i < w.path.length; i += 3) path.push(V(w.path[i], w.path[i + 1], w.path[i + 2]));
        o.userData.record.evidence = "Plug and seat: LDCad parts library · port: your programs · route: computed, not in LDCad";
        const cable = { ...w, item: o, ends, path, pulled: [0, 0], skin: mat(0x1b1d1f, 0.5, 0.02) };
        cable.rest = ribbonGeometry(cable, 0, 0);
        cable.ribbon = mesh(o, cable.rest, cable.skin, V());
        cables.push(cable);
      }
      // Drawn over the robot, so the active cable can be followed through the frame. Kept out of the part records.
      cables.addGhosts = () => {
        for (const c of cables) {
          c.ghost = ghostOf(c.item, c.rest);
          // The device on its own, so its port can be seen without the frame around it.
          const [part, color, , , x, y, z, ...r] = CAD.inst[c.part];
          c.device1 = new THREE.Group();
          new THREE.Matrix4().set(r[0], r[1], r[2], x, r[3], r[4], r[5], y, r[6], r[7], r[8], z, 0, 0, 0, 1).decompose(c.device1.position, c.device1.quaternion, c.device1.scale);
          for (const g of cadGeometry(part)) mesh(c.device1, g.hi, cadMat(g.color === 16 ? color : g.color), V());
          c.device1.visible = false;
          root.add(c.device1);
        }
        // One loose cable with both plugs side by side, for the first scene of the demo.
        const show = new THREE.Group(),
          at = (x, turn) => {
            const plug = new THREE.Group(),
              q = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, turn, 0, "YXZ"));
            plug.position.set(x, 0, 0);
            plug.quaternion.copy(q);
            show.add(plug);
            dressPlug(plug);
            return { p: plug.position.clone(), q, plug, wide: X.clone().applyQuaternion(q), out: V(0, 1, 0) };
          },
          ends = [at(-1.05, 0), at(1.05, Math.PI)],
          path = [[-1.05, 0.25], [-1.05, 0.9], [-1.3, 1.7], [-1.25, 2.6], [-0.7, 3.25], [0, 3.45], [0.7, 3.25], [1.25, 2.6], [1.3, 1.7], [1.05, 0.9], [1.05, 0.25]].map(([x, y]) => V(x, y, 0));
        mesh(show, ribbonGeometry({ ends, path }, 0, 0), mat(0x1b1d1f, 0.5, 0.02), V());
        show.position.set(0, 12, -16);
        show.visible = false;
        root.add(show);
        cables.show = show;
        cables.notes = [
          ["Latch, off-center", [0.12, 0.42, 0.1], 1],
          ["6 contacts", [-0.15, -0.2, 0.75], 1],
          ["6 colored wires", [-0.2, 0.03, 0.42], -1],
          ["Flat cable", null, -1],
        ].map(([text, p, side]) => {
          const el = document.createElement("div");
          el.className = "cableNote";
          el.textContent = text;
          el.hidden = true;
          $("labels").append(el);
          const end = ends[side > 0 ? 0 : 1];
          return { el, side, p: p ? V(...p).applyQuaternion(end.q).add(end.p) : V(1.05, 3, 0) };
        });
      };
      activeModule = null;
    }
    /* A flat cable that leaves each plug straight and turns over its thin side where it can. */
    function ribbonGeometry(cable, pullA, pullB) {
      const [a, b] = cable.ends,
        size = cable.path.length,
        shift = [a.out.clone().multiplyScalar(pullA), b.out.clone().multiplyScalar(pullB)],
        pts = cable.path.map((p, i) =>
          p
            .clone()
            .addScaledVector(shift[0], 1 - ease(clamp((i - 1) / 4, 0, 1)))
            .addScaledVector(shift[1], 1 - ease(clamp((size - 2 - i) / 4, 0, 1))),
        ),
        root0 = a.p.clone().addScaledVector(a.out, 0.12).add(shift[0]),
        root1 = b.p.clone().addScaledVector(b.out, 0.12).add(shift[1]);
      const curve = new THREE.CatmullRomCurve3([root0, ...pts, root1], false, "centripetal"),
        n = Math.min(240, Math.round(size * 0.8 * 7)),
        P = curve.getSpacedPoints(n),
        T = P.map((_, i) => P[Math.min(n, i + 1)].clone().sub(P[Math.max(0, i - 1)]).normalize());
      T[0].copy(a.out);
      T[n].copy(b.out).negate();
      const square = (v, t) => v.addScaledVector(t, -v.dot(t)).normalize(),
        W = [square(a.wide.clone(), T[0])];
      for (let i = 1; i <= n; i++) W.push(square(W[i - 1].clone(), T[i]));
      // The ribbon is the same on both faces, so take the shorter twist into the second plug.
      const last = square(b.wide.clone(), T[n]);
      if (last.dot(W[n]) < 0) last.negate();
      const twist = Math.atan2(W[n].clone().cross(last).dot(T[n]), W[n].dot(last));
      for (let i = 1; i <= n; i++) W[i].applyAxisAngle(T[i], twist * ease(i / n));
      const bend = T.map((t, i) => T[Math.max(0, i - 1)].clone().cross(T[Math.min(n, i + 1)]));
      for (let k = 0; k < 90; k++)
        for (let i = 1; i < n; i++) {
          const v = W[i - 1].clone().add(W[i + 1]),
            side = bend[i];
          v.addScaledVector(side, side.dot(W[i]) < 0 ? -3 : 3);
          W[i].copy(square(v, T[i]));
        }
      const HALF = 0.25,
        THICK = 0.094,
        ring = [];
      for (const s of [1, -1])
        for (let k = 0; k <= 4; k++) {
          const u = -Math.PI / 2 + (Math.PI * k) / 4,
            x = Math.cos(u) * s,
            y = Math.sin(u) * s;
          ring.push([x * THICK + s * (HALF - THICK), y * THICK, x, y]);
        }
      const pos = [],
        nor = [],
        idx = [],
        m = ring.length,
        U1 = V();
      for (let i = 0; i <= n; i++) {
        U1.crossVectors(T[i], W[i]);
        for (const [x, y, nx, ny] of ring) {
          pos.push(P[i].x + W[i].x * x + U1.x * y, P[i].y + W[i].y * x + U1.y * y, P[i].z + W[i].z * x + U1.z * y);
          nor.push(W[i].x * nx + U1.x * ny, W[i].y * nx + U1.y * ny, W[i].z * nx + U1.z * ny);
        }
        if (i < n)
          for (let k = 0; k < m; k++) {
            const q = i * m + k,
              r = i * m + ((k + 1) % m);
            idx.push(q, r, q + m, r, r + m, q + m);
          }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
      g.setIndex(idx);
      return g;
    }
    /* How far each plug is pulled out of its port, in hole pitches. 0 = seated. */
    function setCablePull(cable, pullA, pullB) {
      if (cable.pulled[0] === pullA && cable.pulled[1] === pullB) return;
      cable.pulled = [pullA, pullB];
      [pullA, pullB].forEach((d, i) => cable.ends[i].plug.position.copy(cable.ends[i].p).addScaledVector(cable.ends[i].out, d));
      const old = cable.ribbon.geometry;
      cable.ribbon.geometry = cable.ghost.geometry = pullA || pullB ? ribbonGeometry(cable, pullA, pullB) : cable.rest;
      if (old !== cable.rest) old.dispose();
    }
    setBelt(0);
    setArmPose(0);
    setShooterPose(0);
    // Brain display. `state` is null for the idle screen, or { lines: [{text, color}], title } while a program runs.
    function drawBrain(state) {
      const c = brainCanvas.getContext("2d"),
        w = brainCanvas.width,
        h = brainCanvas.height;
      if (!state) {
        c.fillStyle = "#2a8fd0";
        c.fillRect(0, 0, w, h);
        c.fillStyle = "#ffffff";
        c.font = "700 44px system-ui, sans-serif";
        c.textAlign = "center";
        c.fillText("Zenith", w / 2, 170);
        c.font = "500 26px system-ui, sans-serif";
        c.fillText("Slot 1 · ready", w / 2, 218);
      } else {
        c.fillStyle = "#000";
        c.fillRect(0, 0, w, h);
        c.textAlign = "left";
        c.textBaseline = "alphabetic";
        c.font = "600 30px ui-monospace, Consolas, monospace";
        state.lines.forEach((text, i) => {
          if (!text) return;
          c.fillStyle = "#fff";
          c.fillText(text, 8, 34 + i * Math.min(42, (h - 48) / Math.max(1, state.lines.length - 1)), w - 14);
        });
      }
      brainTexture.needsUpdate = true;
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
    fieldBox(90, 0.12, 125, 36.5, -0.41, 48.5, mat(0xf4f5f6, 0.95)); // ground for staged bags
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
    /* Draw calls cost more than triangles here. Equal shapes of the whole robot (or of all bags) share one instanced
       mesh. Every moving body is an "owner": when it moves or hides, only the instances it carries are rewritten. */
    const batchMats = new Map(),
      liveBatches = [];
    // A material that serves both plain and instanced meshes makes three.js look up its program at every switch.
    function batchMaterial(m) {
      if (!batchMats.has(m)) batchMats.set(m, m.clone());
      return batchMats.get(m);
    }
    function instanced(f, n) {
      const b = new THREE.InstancedMesh(f.geometry, batchMaterial(f.material), n);
      b.userData.batch = true;
      return b;
    }
    function liveBatch(space, bodies, isOwner) {
      const groups = new Map(),
        owners = new Map(),
        holder = new THREE.Group();
      holder.name = "Shared shapes";
      for (const body of bodies)
        body.traverse((o) => {
          if (!o.isMesh || o.isInstancedMesh || o.material.transparent || o.material === ledMaterial) return;
          let owner = body;
          for (let a = o.parent; a && a !== body; a = a.parent)
            if (isOwner(a)) {
              owner = a;
              break;
            }
          const key = `${o.geometry.uuid}:${o.material.uuid}`;
          if (!groups.has(key)) groups.set(key, []);
          groups.get(key).push({ o, owner });
        });
      const zero = new THREE.Matrix4().makeScale(0, 0, 0);
      for (const list of groups.values()) {
        if (list.length < 2) continue;
        const f = list[0].o,
          batch = instanced(f, list.length);
        batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        batch.userData.lod = f.userData.lod;
        batch.userData.records = [];
        // Instances travel, so no fixed bounds: never culled, always tested when picking.
        batch.frustumCulled = false;
        batch.boundingSphere = new THREE.Sphere(V(), 1e4);
        list.forEach(({ o, owner }, i) => {
          if (!owners.has(owner)) owners.set(owner, { g: owner, items: [], box: new THREE.Box3(), last: new THREE.Matrix4(), shown: null });
          const w = owners.get(owner),
            local = owner.matrixWorld.clone().invert().multiply(o.matrixWorld);
          w.items.push({ batch, i, local });
          w.box.union(o.geometry.boundingBox.clone().applyMatrix4(local));
          batch.userData.records.push(o.userData.record);
          batch.setMatrixAt(i, zero);
          o.removeFromParent();
        });
        holder.add(batch);
      }
      space.add(holder);
      liveBatches.push({ space, owners: [...owners.values()] });
    }
    const isShown = (o, top) => {
      for (let a = o; a && a !== top; a = a.parent) if (!a.visible) return false;
      return true;
    };
    const batchInverse = new THREE.Matrix4(),
      batchRel = new THREE.Matrix4(),
      batchTmp = new THREE.Matrix4();
    // Call after the world matrices are up to date. Returns true when something moved, appeared or disappeared.
    function syncBatches() {
      let changed = false;
      for (const { space, owners } of liveBatches) {
        if (!isShown(space, null)) continue;
        batchInverse.copy(space.matrixWorld).invert();
        for (const w of owners) {
          const shown = isShown(w.g, space);
          if (!shown && w.shown === false) continue;
          batchRel.multiplyMatrices(batchInverse, w.g.matrixWorld);
          if (shown && w.shown) {
            const a = batchRel.elements,
              b = w.last.elements;
            let k = 0;
            while (k < 16 && Math.abs(a[k] - b[k]) < 2e-5) k++;
            if (k === 16) continue;
          }
          w.last.copy(batchRel);
          w.shown = shown;
          changed = true;
          for (const { batch, i, local } of w.items) {
            if (shown) batchTmp.multiplyMatrices(batchRel, local);
            else batchTmp.makeScale(0, 0, 0);
            batchTmp.toArray(batch.instanceMatrix.array, i * 16);
            batch.instanceMatrix.needsUpdate = true;
          }
        }
      }
      return changed;
    }
    // World box of a robot body: what is left in the tree plus the shapes it lends to the shared batches.
    function boxOf(o) {
      const b = new THREE.Box3().setFromObject(o),
        one = new THREE.Box3();
      for (const { owners } of liveBatches)
        for (const w of owners) {
          let a = w.g;
          while (a && a !== o) a = a.parent;
          if (a) b.union(one.copy(w.box).applyMatrix4(w.g.matrixWorld));
        }
      return b;
    }
    const ledBox = touchLed.children[0].geometry.boundingBox.clone().applyMatrix4(touchLed.children[0].matrix);
    const ledBounds = () => {
      touchLed.updateWorldMatrix(true, false);
      return ledBox.clone().applyMatrix4(touchLed.matrixWorld);
    };
    liveBatch(root, parts.map((p) => p.g), (a) => a.userData.dynamic);
    // Empty holders keep their parent link, so a picked part still knows its place, but the renderer skips them.
    for (const r of records) {
      const g = r.group;
      if (g.children.length || g.userData.dynamic) continue;
      const up = g.parent;
      up.children.splice(up.children.indexOf(g), 1);
    }
    const isInside = (o, top) => {
      while (o && o !== top) o = o.parent;
      return !!o;
    };
    const placeOf = (r) => {
      r.group.updateWorldMatrix(true, false);
      return r.group.matrixWorld;
    };
    cables.addGhosts();
    // The field is separate from robot framing; expensive static field meshes are batched as well.
    {
      fieldGroup.updateMatrixWorld(true);
      const b = new Map(),
        remove = [];
      fieldGroup.traverse((o) => {
        if (!o.isMesh || o.isInstancedMesh || o.material.transparent) return;
        for (let p = o.parent; p && p !== fieldGroup; p = p.parent)
          if (fieldBags.some((a) => a.o === p)) return;
        const key = o.geometry.uuid + ":" + o.material.uuid;
        if (!b.has(key)) b.set(key, []);
        b.get(key).push(o);
      });
      for (const a of b.values()) {
        if (a.length < 2) continue;
        const f = a[0],
          batch = instanced(f, a.length);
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
      for (const a of fieldBags) a.o.traverse((o) => o.isMesh && o.geometry.computeBoundingBox());
      liveBatch(fieldGroup, fieldBags.map((a) => a.o), () => false);
      // The field stands still: its own meshes need no matrix work per frame.
      for (const o of fieldGroup.children) if (!fieldBags.some((a) => a.o === o)) o.matrixAutoUpdate = false;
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
    // Folded robot, measured on the LDCad parts. The raised front gate reaches 2.5 pitches farther, above the floor.
    const studioBounds = new THREE.Box3(
      V(-11, 0, -17.06),
      V(11, 30.1, 22),
    );
    const homeCenter = studioBounds.getCenter(V());
    for (const p of parts) {
      p.bounds = boxOf(p.g);
      p.center = p.bounds.getCenter(V());
      p.size = p.bounds.getSize(V());
      p.pull = p.offset.clone().normalize().multiplyScalar(2.5);
      p.g.position.set(0, 0, 0);
    }
    // Rev 11: shortest-angle, diagonal/forward/reverse action plan. Flight, load,
    // conveyor capture and ratchet reload have independent absolute-time channels.
    const CABLE_INTRO = 8,
      CABLE_TIME = 7;
    const durations = { reload: 8, film: 25, cables: CABLE_INTRO + CABLE_TIME * cables.length };
    const titles = {
      skill3: "Skill 3 · two L4 towers / 5 L4 + 10 L3 (practice)",
      arm: "L4 scoring · three yellow bags",
      shoot: "Slingshot · ten blue bags",
      skill: "Skill 1 · optimized 3 L4 + 10 L3 (practice)",
      skill2: "Skill 2 · clear red bag + 3 L4 + 10 L3 (practice)",
      reload: "Twin-motor ratchet reload",
      cables: "Smart Cables · port by port",
      film: "25-second assembly film",
    };
    const demoButtons = {
      skill3: "skill3Demo",
      arm: "armDemo",
      shoot: "shootDemo",
      skill: "skillDemo",
      skill2: "skill2Demo",
      reload: "reloadDemo",
      cables: "cablesDemo",
      film: "play",
    };
    const L4 = F(l4Locations[0][0], l4Locations[0][1], 24),
      L4Far = F(l4Locations[1][0], l4Locations[1][1], 24),
      PYRAMID = F(...fieldLayout.pyramids.find((p) => p.color === "blue").target);
    const initialYaw = startZone.yaw;
    const startEnvelope = studioBounds.clone().applyMatrix4(new THREE.Matrix4().makeRotationY(initialYaw));
    const foldedCenter = startEnvelope.getCenter(V());
    const initialPos = F(startZone.x, startZone.z).sub(V(foldedCenter.x, 0, foldedCenter.z));
    // The robot is longer than the marked rectangle: keep its back against the field wall.
    initialPos.x = F(72.4, 0).x - startEnvelope.max.x;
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
    function trayBagLocal(t = 1, lean = 0, slide = 0) {
      const k = leanPose(t, lean);
      return k.tray.add(rotateX(CAGE_BAG.clone().add(V(0, 0, slide)), k.lean));
    }
    function getTrayBagPoint() {
      return trayDeck.localToWorld(CAGE_BAG.clone());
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
      bagId("yellow", 42.5, 42.5),
      bagId("yellow", 42.5, 54.5),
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
    // Yellow barrier's near edge is z=38.84 in. The metal rod at the rear touches it and stops the robot there.
    const ROD_REAR = -10.25,
      firingZ = fieldLayout.walls[1].barrierZ[1] - ROD_REAR / U + 0.05;
    // The shooting lane runs along the field wall: the robot slides against it and stays straight.
    const WALL_X = 72.5,
      laneX = WALL_X - halfWidthIn - 0.02;
    // Center of the spot the team marked for match loads: closer to the wall than the two field bags in line with it.
    const CONTACT_R = 12, // how easily a contact turns the robot, against pushing it sideways
      LOAD_SPOT = { x: 67.6, z: 92.9 },
      blueLoadPoint = F(LOAD_SPOT.x, LOAD_SPOT.z, bagDims.halfHeight / U);
    const l4Dock = F(42.5 + frontIn + 3.3 + 0.08, 60.5),
      l4Clear = F(59, 60.5),
      l4Yaw = -Math.PI / 2;
    // Carrying height on the way to a tower; the last part of the lift gives the speed that throws the bag off.
    const ARM_READY = 0.72,
      CAGE_EDGE = 3.6,
      ARM_SWEEP = LIFT.high - LIFT.low;
    /* What happens after the lower bars meet the pegs, step by step:
       - the upper stage (links, cage and bag) keeps its momentum, turns forward about the elbow and is held back by
         the lift bands (LEAN_K) and by friction in the joints (LEAN_C); it comes to rest leaning LEAN_REST forward;
       - the bag is only held by friction. It keeps its own speed, so it slides forward while the cage slows down. */
    const LEAN_REST = 0.13,
      LEAN_K = 58,
      LEAN_C = 5.2,
      LEAN_GAIN = 0.88,
      BAG_GRIP = 0.18;
    function leanStart(rate) {
      const w = ARM_SWEEP * rate;
      return { v: LEAN_GAIN * w, slip: Math.max(0, 24 * w - LEAN_GAIN * w * (armPoint(1).y - liftPose(1).elbow.y)) };
    }
    /* m: { lean, leanV, slide, slideV }. Returns true when the bag has left the cage. */
    function releaseStep(m, dt, bag) {
      for (let left = dt; left > 1e-9; ) {
        const h = Math.min(left, 1 / 480),
          acc = -LEAN_K * (m.lean - LEAN_REST) - LEAN_C * m.leanV;
        left -= h;
        m.leanV += acc * h;
        m.lean += m.leanV * h;
        if (!bag) continue;
        const pull = GRAVITY * Math.sin(m.lean) - 17 * acc,
          grip = BAG_GRIP * Math.max(0, GRAVITY * Math.cos(m.lean));
        if (Math.abs(m.slideV) < 0.05 && Math.abs(pull) <= grip) m.slideV = 0;
        else {
          const v = m.slideV + (pull - Math.sign(m.slideV || pull) * grip) * h;
          m.slideV = m.slideV && Math.sign(v) !== Math.sign(m.slideV) && Math.abs(pull) <= grip ? 0 : v;
        }
        m.slide += m.slideV * h;
        if (m.slide < 0) m.slide = m.slideV = 0;
        if (m.slide >= CAGE_EDGE) {
          m.slide = CAGE_EDGE;
          return true;
        }
      }
      return false;
    }
    // Velocity of the bag as it leaves the cage, in robot coordinates.
    function exitVelocity(m) {
      const arm = trayBagLocal(1, m.lean, m.slide).sub(liftPose(1).elbow);
      return rotateX(Z.clone().multiplyScalar(m.slideV), m.lean).add(V(0, -m.leanV * arm.z, m.leanV * arm.y));
    }
    /* The same physics, played once for the recorded runs. */
    function releasePlan(rate, bag) {
      const first = leanStart(rate),
        m = { lean: 0, leanV: first.v, slide: 0, slideV: first.slip },
        out = { lean: [0], slide: [0], seconds: null, exit: null, v: null };
      for (let i = 1; i <= 720; i++) {
        const gone = releaseStep(m, 1 / 240, bag && !out.exit);
        out.lean.push(m.lean);
        out.slide.push(m.slide);
        if (gone) {
          out.seconds = i / 240;
          out.exit = trayBagLocal(1, m.lean, m.slide);
          out.v = exitVelocity(m);
        }
      }
      if (bag && !out.exit) throw new Error("The bag stays in the L4 cage.");
      return out;
    }
    const planAt = (list, sec) => {
      const i = clamp(sec * 240, 0, list.length - 1),
        a = Math.floor(i);
      return mix(list[a], list[Math.min(a + 1, list.length - 1)], i - a);
    };
    const l4StackScale = 0.48,
      blueStackScale = 0.64;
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
        lean: 0,
        slide: 0,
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
      lift: 0.75,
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
        hits: [],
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
          spring: extra.spring,
          camera: extra.camera,
          bagState: extra.bagState || (held !== null ? "One bag held" : "No bag held"),
        };
        prog.steps.push(st);
        T = st.end;
        cur = b;
        if (a.arm < 1 && b.arm === 1 && !extra.lift) noteHit(st);
        return st;
      }
      function turn(yaw, label = "Shortest heading correction", opts = {}) {
        const a = shortest(cur.yaw, yaw);
        if (Math.abs(a) < 1e-5) return;
        const dl = a * 8.75,
          sec = Math.max(0.055, Math.abs(a) / pace.turn);
        const patch = { yaw: cur.yaw + a, wl: cur.wl + dl, wr: cur.wr - dl };
        if (opts.arm !== undefined) {
          patch.arm = moveArm(cur.arm, opts.arm, sec);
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
      // Waypoints [x, z, reverse] in field inches. Every route was checked for collisions with the true robot size.
      function go(points, label, opts = {}) {
        for (const [x, z, reverse] of points) driveTo(F(x, z), !!reverse, label, opts);
      }
      function lift(value, label, cameraOverride = "l4") {
        const delta = Math.abs(value - cur.arm);
        if (delta < 1e-6) return;
        const st = add(
          delta * pace.lift,
          label,
          value
            ? "The arm swings up at full speed until its beams hit the two stop pegs."
            : "Lower the arm after clearing the tower.",
          { arm: value },
          {
            lift: true,
            mechanism: value ? "L4 motor up" : "L4 motor down",
            camera: value && holder === "tray" ? cameraOverride : null,
          },
        );
        // No soft landing with a bag on board: the arm is still at full speed when the pegs stop it.
        st.hit = value === 1 && holder === "tray";
        if (value === 1) noteHit(st);
      }
      function noteHit(st) {
        const rate = st.hit ? ((Math.PI / 2) * (st.b.arm - st.a.arm)) / (st.end - st.start - st.armDelay) : 0;
        if (prog.hits.at(-1)) prog.hits.at(-1).end = st.start;
        prog.hits.push({ t: st.end, end: Infinity, plan: releasePlan(rate, st.hit) });
      }
      function bagSlidesOut(id, stack, label, desc, camera) {
        const hit = prog.hits.at(-1),
          plan = hit.plan;
        add(
          plan.seconds,
          "Lower bars stop · upper stage swings on",
          "The pegs stop only the two lower bars. The upper stage keeps swinging forward and the bag slides out of the open front.",
          {},
          { mechanism: "L4 release by inertia", camera },
        );
        const turn = (p) => p.clone().applyAxisAngle(Y, cur.yaw),
          start = cur.p.clone().add(turn(plan.exit)),
          v = turn(plan.v),
          floorY = 24 * U + bagDims.halfHeight * l4StackScale * (2 * stack + 1),
          fall = (v.y + Math.sqrt(v.y * v.y + 2 * GRAVITY * Math.max(0.04, start.y - floorY))) / GRAVITY,
          landing = start.clone().addScaledVector(v, fall).setY(floorY);
        const st = add(
          fall,
          label,
          desc,
          {},
          { bagAction: "drop", bagId: id, landing, source: start, mechanism: "Gravity deposit", camera, bagState: "Bag falling" },
        );
        st.throw = { v, seconds: fall };
        return st;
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
        driveTo(l4Dock, false, "Dock at L4 tower", { speed: pace.approach, camera: "l4", arm: ARM_READY });
        waitForFeed();
        lift(1, "Finish raising L4 arm");
        const id = held;
        const st = bagSlidesOut(
          id,
          i,
          "Deposit yellow bag " + (i + 1) + " / " + goldTarget(which),
          "The bag drops onto the L4 platform.",
          "l4",
        );
        prog.deposits.push({
          id,
          time: st.end,
          p: st.landing,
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
      function captureGold(i, via, pick, heading) {
        const id = goldIds[i],
          b = fieldBags[id];
        go(via, "Approach yellow bag " + (i + 1), { arm: 0 });
        lift(0, "Finish lowering L4 for intake");
        go([pick], "Line up with yellow bag " + (i + 1), { intake: 1, speed: pace.approach });
        turn((heading * Math.PI) / 180, "Turn onto yellow bag " + (i + 1), { intake: 1 });
        feed(id, "tray", b.p);
      }
      function clearRed() {
        // The preload is held in the L4 cage. Reverse conveyor contacts ONLY the center red bag.
        const red = fieldBags[redClearId],
          contact = F(53.5, fieldZ(cur.p)),
          pushEnd = F(52.6, fieldZ(cur.p));
        driveTo(contact, false, "Reverse intake · approach center red bag", {
          intake: -1,
          speed: pace.drive,
          desc: "Intake spins outward while the robot approaches the red bag between the two yellow bags.",
        });
        const a = red.p.clone(),
          b = redClearLanding.clone(),
          contactEnd = F(41.6, 48.5, bagDims.halfHeight / U),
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
          end: st.end + 0.45,
          source: a,
          mid: contactEnd,
          landing: b,
        });
        driveTo(F(62, fieldZ(cur.p)), true, "Reverse away · intake forward again", {
          intake: 1,
          desc: "The red bag stays displaced. Intake direction is restored immediately as the chassis backs away.",
        });
      }
      function goldSequence() {
        held = goldIds[0];
        holder = "tray";
        prog.ids.push(held);
        prog.preload = held;
        // The robot is wider than the gap beside the red bag, so that bag always goes first.
        clearRed();
        go([[59, 60.5]], "Drive toward the near L4 tower", { arm: ARM_READY });
        scoreL4(0);
        captureGold(1, [[51, 54.5]], [48.55, 51.14], 215);
        go([[51, 54.5, 1], [59, 60.5, 1]], "Back to L4 while feeding", { arm: ARM_READY });
        scoreL4(1);
        captureGold(2, [[56, 62.5]], [50.93, 47.43, 1], -50);
        go([[56, 62.5], [59, 60.5, 1]], "Return to L4 while feeding", { arm: ARM_READY });
        scoreL4(2);
      }

      // Skill 3 only: the two middle non-target bags are physical objects, never
      // feeds/deposits. An approximate swept-footprint search with the V10 chassis
      // found no route to the two remote yellow bags if both blockers stay fixed.
      // Use two controlled reverse-intake pushes in the central corridor instead.
      const farYaw = (105 * Math.PI) / 180,
        farReach = frontIn + 3.38,
        farDock = F(l4Locations[1][0] - farReach * Math.sin(farYaw), l4Locations[1][1] - farReach * Math.cos(farYaw)),
        farClear = F(14.7, 40.7);
      function pushCenterPair(x, z, label, slide) {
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
        for (const [id, source, offset] of [
          [redClearId, red, 11],
          [centerBlueId, blue, 15.2],
        ]) {
          const mid = source.clone();
          mid.x = Math.min(source.x, end.x - offset * U);
          const landing = mid.clone();
          if (mid.x < source.x - 1e-6) landing.x -= slide * U;
          prog.pushes.push({
            id,
            start: st.start,
            contactEnd: st.end,
            end: st.end + 0.12 + slide * 0.06,
            source,
            mid,
            landing,
            followX: true,
            offset,
          });
        }
      }
      function scoreFarGold(stack) {
        // Last approach and lift are separate from the center-bag push. The
        // cage remains folded while the chassis maneuvers through the narrow gap.
        turn(farYaw, "Final shortest alignment to rear L4 tower", { camera: L4Far });
        waitForFeed();
        lift(1, "Raise L4 at rear tower", L4Far);
        const i = 3 + stack,
          id = held;
        const st = bagSlidesOut(
          id,
          stack,
          "Deposit yellow bag " + (i + 1) + " / 5 · rear tower",
          "The bag settles on the second L4 platform, separate from the three bags already scored on the near tower.",
          L4Far,
        );
        prog.deposits.push({
          id,
          time: st.end,
          p: st.landing,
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
        // The rear tower is reached from the open side, past the two center bags.
        go([[62, 48.5, 1], [54, 48.5]], "Drive into the center lane", { arm: 0 });
        lift(0, "Finish folding L4");
        pushCenterPair(43.6, 48.5, "Push the red and blue bags away · reverse intake", 6.9);
        go([[43, 48.5], [41.2, 47.5]], "Intake yellow bag 4 / 5", { intake: 1, speed: pace.approach });
        turn((245 * Math.PI) / 180, "Turn onto yellow bag 4", { intake: 1 });
        feed(skill3GoldIds[3], "tray", fieldBags[skill3GoldIds[3]].p);
        go([[43, 48.3, 1]], "Back off while feeding");
        waitForFeed();
        go([[39, 47.5]], "Line up with the center lane");
        pushCenterPair(22, 47.5, "Clear the way to the rear tower", 2);
        go([[24, 47.5, 1], [14.7, 40.7]], "Drive around to the rear tower", { arm: ARM_READY });
        driveTo(farDock, false, "Dock at the rear L4 tower", { speed: pace.approach });
        scoreFarGold(0);
        const last = skill3GoldIds[4];
        lift(0, "Finish lowering L4 for yellow bag 5");
        go([[25.2, 45.4]], "Intake yellow bag 5 / 5", { intake: 1, speed: pace.approach });
        turn(Math.PI / 6, "Turn onto yellow bag 5", { intake: 1 });
        feed(last, "tray", fieldBags[last].p);
        go([[14.7, 40.7, 1]], "Back to the rear tower while feeding", { arm: ARM_READY });
        driveTo(farDock, false, "Dock at the rear L4 tower", { speed: pace.approach });
        scoreFarGold(1);
        go([[29, 45.5], [59, 54.5]], "Cross the field to the shooting lane", { arm: 1 });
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
      /* Straight drive along the field wall. The robot arrives slightly turned toward the wall; its front corner touches
         and slides, and that contact turns the robot until it runs parallel. Same contact rule as in Free Drive. */
      function laneDrive(z, reverse, label, opts = {}) {
        const front = studioBounds.max.z,
          half = halfWidthIn * U,
          path = [{ p: cur.p.clone(), yaw: cur.yaw }],
          end = F(0, z).z,
          ds = 0.25;
        let p = cur.p.clone(),
          yaw = cur.yaw,
          roll = 0;
        const dir = Math.sign(end - p.z) || 1;
        while ((end - p.z) * dir > 1e-6 && path.length < 2000) {
          const step = Math.min(ds, Math.abs(end - p.z) / Math.cos(yaw));
          p = p.clone().add(V(Math.sin(yaw), 0, Math.cos(yaw)).multiplyScalar(step * dir));
          roll += step;
          for (let n = 0; n < 6; n++) {
            const wall = F(WALL_X, 0).x,
              over = p.x + half * Math.cos(yaw) + front * Math.sin(yaw) - wall;
            if (over <= 1e-5) break;
            const ga = (front * Math.cos(yaw) - half * Math.sin(yaw)) / CONTACT_R,
              q = over / (1 + ga * ga);
            p.x -= q;
            yaw -= (ga * q) / CONTACT_R;
          }
          path.push({ p: p.clone(), yaw });
        }
        const signed = reverse ? -roll : roll,
          sec = Math.max(0.09, roll / (opts.speed || (reverse ? pace.reverse : pace.drive))),
          patch = { p: p.clone(), yaw, wl: cur.wl + signed, wr: cur.wr + signed };
        if (opts.arm !== undefined) patch.arm = moveArm(cur.arm, opts.arm, sec);
        if (opts.intake) patch.belt = cur.belt + sec * 37 * opts.intake;
        const st = add(sec, label, opts.desc || "Drive straight along the wall.", patch, {
          mechanism: opts.intake ? "Intake forward" : reverse ? "Drive reverse" : "Drive forward",
        });
        if (path.length > 1) st.path = path;
      }
      function blueSequence(combined) {
        if (which === "skill3") go([[62, 60.5]], "Line up with the shooting lane", { arm: 1 });
        else if (combined) go([[62, 60.5, 1]], "Back away from L4", { arm: 1 });
        else go([[60, 48.75], [62, 60.5]], "Line up with the shooting lane", { arm: 1 });
        go([[65.6, 46.5, 1]], "Reverse into the shooting lane", { arm: 1 });
        turn(0.075, "Aim slightly toward the wall", { arm: 1 });
        for (let i = 0; i < 10; i++) {
          const id = blueIds[i],
            b = fieldBags[id],
            source = i < 2 ? b.p.clone() : blueLoadPoint.clone();
          if (i >= 2) loadFromOutside(id);
          const pickup = fieldZ(source) - 9.6;
          const firstArmTime = (1 - cur.arm) * pace.lift,
            approachSpeed =
              firstArmTime > 0.02
                ? Math.min(pace.drive, (Math.abs(pickup - fieldZ(cur.p)) * U) / firstArmTime)
                : pace.drive;
          laneDrive(
            pickup,
            false,
            i < 2 ? "Intake blue field bag " + (i + 1) : "Advance into Load Zone · bag " + (i - 1) + " / 8",
            {
              intake: 1,
              arm: 1,
              speed: approachSpeed,
              desc: "Slide along the wall to the next bag; the contact keeps the robot straight. Ratchet reload runs in parallel when required; load-zone placement finishes before arrival.",
            },
          );
          lift(1, "Finish opening the shooter path");
          feed(id, "shooter", source);
          laneDrive(firingZ, true, "Reverse straight to yellow barrier", {
            speed: pace.reverse,
            desc: "The metal rod touches the barrier and stops the robot. Back to the same firing position while the conveyor completes the transfer.",
          });
          shoot(i);
        }
        add(
          pace.lift,
          "Return L4 to the drawing position",
          "The carriage stays at the top after the last shot. Hold the cage clear until reload.",
          { arm: drawingT },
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
      // The gate lets go when the intake chain first moves.
      prog.gateAt = prog.steps.find((st) => Math.abs(st.b.belt - st.a.belt) > 1e-6)?.start ?? 0;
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
      for (const key of ["arm", "shooter", "release", "drive", "belt", "wl", "wr"])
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
      if (st.hit) s.arm = mix(st.a.arm, st.b.arm, 1 - Math.cos((clamp((t - st.start - st.armDelay) / (st.end - st.start - st.armDelay), 0, 1) * Math.PI) / 2));
      const hit = prog.hits.findLast((h) => h.t <= t);
      s.lean = hit ? planAt(hit.plan.lean, t - hit.t) : 0;
      s.slide = hit && s.bagAction === "tray" ? planAt(hit.plan.slide, t - hit.t) : 0;
      if (st.path) {
        const at = k * (st.path.length - 1),
          i = Math.min(Math.floor(at), st.path.length - 2),
          [p, q] = [st.path[i], st.path[i + 1]];
        s.p = p.p.clone().lerp(q.p, at - i);
        s.yaw = mix(p.yaw, q.yaw, at - i);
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
    const gateDrop = (sec) => clamp(sec / 0.3, 0, 1) ** 2;
    function drivePose(s) {
      for (const { o, side, ratio, phase } of driveSpin) o.rotation.x = ((side === "L" ? s.wl : s.wr) / 2.506) * ratio + phase;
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
    const BAG_LANE = 3.1,
      BELT_TILT = Math.atan2(-beltAxis.y, beltAxis.z);
    function feedPose(source, target, progress, transfer) {
      // The bag lies on the clear undertray, below the chain, and the flaps push it up.
      const low = beltHome.localToWorld(V(0, -BAG_LANE, beltEnd)),
        crest = beltHome.localToWorld(V(0, -BAG_LANE, -beltEnd));
      if (progress < 1) {
        const p = polyline(
          [rootPoint(source), rootPoint(V(0, 1.05, 18.2)), low, crest],
          progress,
        );
        setBulge(ease(sampleSegment(progress, 0.28, 0.5)));
        return { p, rot: BELT_TILT * ease(progress / 0.45) };
      }
      setBulge(1 - ease(clamp(transfer / 0.4, 0, 1)));
      const tray = target === "tray",
        end = tray ? getTrayBagPoint() : getShooterBagPoint();
      const u = clamp(transfer, 0, 1),
        horizontal = 1 - (1 - u) ** 1.52;
      if (!tray) {
        // The upper belt tangent carries the bag beyond the sprocket before
        // it rolls onto the inclined floor. Finish along the carriage normal.
        const y = mix(crest.y, end.y, u * u) + 4 * u * (1 - u);
        const approach = end
          .clone()
          .addScaledVector(slideAxis.clone().applyQuaternion(root.quaternion), (y - end.y) / slideAxis.y);
        const travel = u - 0.066 * Math.sin(Math.PI * clamp(u / 0.5, 0, 1));
        const p = crest.clone().lerp(approach, 1 - (1 - clamp(travel / 0.78, 0, 1)) ** 1.4);
        p.y = y;
        return { p, rot: mix(BELT_TILT, pocketPitch, ease(sampleSegment(u, 0.21, 0.77))) };
      }
      const p = crest.clone().lerp(end, horizontal);
      // Delay the descent until the center clears the upper sprocket.
      const fall = sampleSegment(u, 0.26, 0.94);
      p.y = mix(crest.y, end.y, fall * fall);
      return { p, rot: mix(BELT_TILT, 0, ease(u / 0.79)) };
    }
    function carryPhase(point, progress, transfer, nominal) {
      // Bring the closest flap row on the lower run right behind the bag.
      const z = progress < 1 ? beltHome.worldToLocal(point.clone()).z : -beltEnd - 8 * transfer;
      let offset = Infinity;
      for (const { s } of paddleRigs) {
        const want = s - 3 * beltEnd - Math.PI * beltRadius - z - bagDims.depth / 2 - 0.125 - nominal,
          d = want - beltLength * Math.round(want / beltLength);
        if (Math.abs(d) < Math.abs(offset)) offset = d;
      }
      const weight = ease(progress / 0.28) * (1 - ease(sampleSegment(transfer, 0.48, 1)));
      return nominal + weight * offset;
    }
    function applyDemo(key, t) {
      const s = stateAt(t, key);
      setRobot(s.p, s.yaw);
      setArmPose(s.arm, s.lean);
      setShooterPose(s.shooter, s.release, s.drive);
      setBulge(0);
      setGate(key === "reload" ? 1 : gateDrop(t - programs[key].gateAt));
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
          p = trayDeck.localToWorld(CAGE_BAG.clone().add(V(0, 0, s.slide)));
          rot = s.lean * leanShare(s.arm);
        } else if (s.bagAction === "shooter") {
          p = getShooterBagPoint();
          rot = pocketPitch;
        } else if (s.bagAction === "drop") {
          const sec = u * st.throw.seconds;
          p = st.source.clone().addScaledVector(st.throw.v, sec);
          p.y -= 0.5 * GRAVITY * sec * sec;
          rot = planAt(prog.hits.findLast((h) => h.t <= t).plan.lean, st.start - prog.hits.findLast((h) => h.t <= t).t) * (1 - u);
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
      FD_MATCH_SECONDS = 60;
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
      fdObstacles.push({ ...fdRect(...w.barrierX, ...w.barrierZ), low: true });
      fdObstacles.push({
        ...fdRect(Math.min(w.tallX, w.edgeX), Math.max(w.tallX, w.edgeX), w.z - 0.42, w.z + 0.42),
        bar: true,
      });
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
    // Behind this line the chassis is higher than the 0.75-inch yellow barrier.
    // The metal rod behind the left rear wheel is the first thing to touch it. Only parts in the height band of the
    // tower crossbar can reach that bar; the rest of the tail passes under or over it.
    const FD_BAR_REAR = -14;
    function fdOBB(p, yaw, minZ = fdFoot.minZ) {
      const c = Math.cos(yaw),
        s = Math.sin(yaw),
        hx = (fdFoot.maxX - fdFoot.minX) / 2,
        hz = (fdFoot.maxZ - minZ) / 2,
        ox = (fdFoot.minX + fdFoot.maxX) / 2,
        oz = (minZ + fdFoot.maxZ) / 2;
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
      const low = fdOBB(p, yaw, ROD_REAR),
        bar = fdOBB(p, yaw, FD_BAR_REAR);
      for (const o of fdObstacles) {
        const B = o.low ? low : o.bar ? bar : b,
          dx = o.cx - B.cx,
          dz = o.cz - B.cz;
        let v;
        if (o.type === "circle") {
          const lx = c * dx - s * dz,
            lz = s * dx + c * dz;
          const qx = Math.max(0, Math.abs(lx) - B.hx),
            qz = Math.max(0, Math.abs(lz) - B.hz);
          v = o.r - Math.hypot(qx, qz);
          if (qx === 0 && qz === 0) v += Math.min(B.hx - Math.abs(lx), B.hz - Math.abs(lz));
        } else {
          v = Math.min(
            Math.abs(c) * B.hx + Math.abs(s) * B.hz + o.hx - Math.abs(dx),
            Math.abs(s) * B.hx + Math.abs(c) * B.hz + o.hz - Math.abs(dz),
            B.hx + o.hx * Math.abs(c) + o.hz * Math.abs(s) - Math.abs(c * dx - s * dz),
            B.hz + o.hx * Math.abs(s) + o.hz * Math.abs(c) - Math.abs(s * dx + c * dz),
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
    /* A bag that lands on L3 slides off the pile and comes to rest with its whole body on the top step: the lowest of
       the four places there, then the nearest. It never moves a bag up to L3: the bag must land on L3 by itself. */
    const REST_U = [6.25, 2.6],
      REST_V = [6.15, 2.8],
      REST_TIME = 0.3;
    function fdRestOnTop(id, p, s) {
      const d = fieldLayout.pyramids.find((q) => q.color === s.color),
        half = bagDims.halfHeight * blueStackScale,
        top = fieldLayout.tiers[2].height * U;
      let best = null;
      for (const v of REST_V)
        for (const u of REST_U) {
          const q = F(d.corner[0] + d.direction[0] * u, d.corner[1] + d.direction[1] * v);
          let y = top;
          free.bags.forEach((b, i) => {
            if (i === id || b.status !== "landed" || b.surface !== s.id) return;
            const at = b.rest?.to || fieldBags[i].o.position;
            if (Math.hypot(at.x - q.x, at.z - q.z) < 4) y = Math.max(y, at.y + half);
          });
          q.y = y + half;
          const far = Math.hypot(q.x - p.x, q.z - p.z);
          if (!best || q.y < best.q.y - 0.01 || (q.y < best.q.y + 0.01 && far < best.far)) best = { q, far };
        }
      return { from: p.clone(), to: best.q, time: 0 };
    }
    function fdUpdateRests(dt) {
      free.bags.forEach((b, i) => {
        const r = b.rest;
        if (!r || b.status !== "landed" || r.time >= REST_TIME) return;
        r.time += dt;
        const k = ease(clamp(r.time / REST_TIME, 0, 1)),
          o = fieldBags[i].o;
        o.position.lerpVectors(r.from, r.to, k);
      });
    }
    function fdFinishLanding(id, p, s) {
      const b = fieldBags[id],
        r = free.bags[id],
        level = s.level;
      const scale = level ? (level === 4 ? l4StackScale : blueStackScale) : 1;
      p.y = s.y + bagDims.halfHeight * scale;
      const rest = level === 3 ? fdRestOnTop(id, p, s) : null;
      const lo = F(0.5, 0.5),
        hi = F(72.5, 96.5);
      // L3 reaches a little past the field line, up to the black plate, so only a floor bag can be outside.
      const outside = !level && (p.x < lo.x || p.x > hi.x || p.z < lo.z || p.z > hi.z);
      placePhysicalBag(id, p, free.yaw, 0, scale, false);
      r.status = outside ? "out" : level ? "landed" : "floor";
      r.surface = s.id;
      r.rest = outside ? null : rest;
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
      fdUpdateRests(dt);
      for (let i = free.flights.length - 1; i >= 0; i--) {
        const a = free.flights[i],
          old = a.p.clone();
        a.time += dt;
        a.p.addScaledVector(a.v, dt);
        a.p.y -= 0.5 * GRAVITY * dt * dt;
        a.v.y -= GRAVITY * dt;
        // The black plate behind L3 stops a bag that flies a little too far; it then drops onto L3.
        for (const d of fieldLayout.pyramids) {
          const u = (fieldX(a.p) - d.corner[0]) * d.direction[0],
            v = (fieldZ(a.p) - d.corner[1]) * d.direction[1],
            stop = 0.36 + bagDims.depth / 2 / U;
          if (u < 0 || u > 6.25 || v >= stop || v < stop - 2 || a.p.y < 8 * U || a.p.y > 10 * U + bagDims.halfHeight) continue;
          a.p.z += (stop - v) * d.direction[1] * U;
          a.v.x = a.v.z = 0;
        }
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
        if (Math.abs(p.x) <= 6.0 && p.z >= 14 && p.z <= 24) {
          const d = Math.hypot(p.x, p.z - 18);
          if (d < best) {
            id = i;
            best = d;
          }
        }
      }
      if (id >= 0) fdStartFeed(id);
    }
    /* Arm speed just before the pegs, in full sweeps per second; then the upper stage swings on its own. */
    function fdArmPose(f, pose, dt, bag = f.held?.stage === "tray") {
      const was = f.armWas ?? pose,
        rate = Math.max(0, (pose - was) / dt);
      f.armRate = Math.max(rate, (f.armRate || 0) - dt * 20);
      f.swing ||= { lean: 0, leanV: 0, slide: 0, slideV: 0 };
      const m = f.swing;
      if (pose > 0.999 && was <= 0.999) {
        const first = leanStart(f.armRate);
        m.leanV = first.v;
        m.slideV = first.slip;
      }
      if (pose <= 0.999) {
        m.leanV = m.slideV = 0;
        m.slide = 0;
        if (pose < 0.93) m.lean = 0;
      }
      f.bagGone = pose > 0.999 && releaseStep(m, dt, bag);
      f.armPose = f.armWas = pose;
    }
    /* The blue pin holds the gate against the intake chain until the chain first moves. */
    function fdGate(f, running, dt) {
      if (running || f.gate > 0) f.gate = (f.gate || 0) + dt;
      setGate(gateDrop(f.gate || 0));
    }
    function fdUpdateHeld(dt) {
      setBulge(0);
      const h = free.held;
      if (!h) return;
      const id = h.id;
      if (h.stage === "feed") {
        const rate = free.lab ? free.feedRate : Number(free.intake);
        if (free.lab && h.transfer === 0) h.target = free.arm > 0.3 ? "shooter" : "tray";
        h.progress = clamp(h.progress + (rate * dt) / (pace.feed - 0.23), 0, 1);
        if (rate < 0 && h.progress === 0) {
          free.bags[id].status = "floor";
          placePhysicalBag(id, free.p.clone().add(V(0, bagDims.halfHeight, 22.4).applyAxisAngle(Y, free.yaw)), free.yaw, 0, 1, false);
          free.held = null;
          fdMessage("Bag pushed back out");
          return;
        }
        const ready =
          h.target === "tray" ? free.arm <= (free.lab ? 0.06 : 0.00001) : free.cycle === "ready" && free.arm > 0.55;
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
        // Only friction holds the bag. A slow arm leaves it in the cage; a fast one throws it off (see releaseStep).
        const m = free.swing || { lean: 0, slide: 0, slideV: 0 },
          p = trayDeck.localToWorld(CAGE_BAG.clone().add(V(0, 0, m.slide)));
        placePhysicalBag(id, p, free.yaw, m.lean * leanShare(free.armPose ?? 0), 1, false);
        if (free.bagGone) {
          fdAir(id, p, exitVelocity(m).applyAxisAngle(Y, free.yaw).add(free.bodyVelocity || V()));
          m.slide = m.slideV = 0;
          fdMessage("Lower bars hit the pegs · bag slid off L4");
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
    function fdLoad(quiet, point = blueLoadPoint) {
      if (!free) return;
      const tell = quiet === true ? () => {} : fdMessage;
      const id = free.bags.findIndex((r, i) => r.status === "outside" && fieldBags[i].color === "blue");
      if (id < 0) {
        tell("All 8 blue match-load bags used");
        return;
      }
      const p = point;
      const occupied =
        free.bags.some(
          (r, i) => ["floor", "loading"].includes(r.status) && fieldBags[i].o.position.distanceTo(p) < 9,
        ) || free.loads.length > 0;
      const q = p.clone().sub(free.p).applyAxisAngle(Y, -free.yaw);
      if (occupied || (Math.abs(q.x) < fdFoot.maxX + 3 && q.z > fdFoot.minZ - 3 && q.z < fdFoot.maxZ + 3)) {
        tell("Load point occupied · clear it first");
        return;
      }
      free.bags[id].status = "loading";
      free.loads.push({ id, t: 0, point: p, source: fieldBags[id].o.position.clone() });
      free.loaded++;
      fdMessage("Match load " + free.loaded + "/8");
    }
    function fdUpdateLoads(dt) {
      for (let i = free.loads.length - 1; i >= 0; i--) {
        const a = free.loads[i];
        a.t += dt;
        const k = clamp(a.t / 0.45, 0, 1),
          p = a.source.clone().lerp(a.point, ease(k));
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
      /* The wheels push, the walls push back. A corner that touches first turns the robot, so it lines up with the wall
         while it keeps moving; pushing straight into something only makes the wheels slip. */
      const d = speed * dt,
        turned = omega * dt,
        yaw0 = f.yaw,
        from = f.p.clone(),
        grip = labMove(d - turned * LAB_HALF_TRACK, d + turned * LAB_HALF_TRACK),
        moved = (f.p.x - from.x) * Math.sin(yaw0) + (f.p.z - from.z) * Math.cos(yaw0);
      if ((forward || turn) && grip < 0.25 && f.time > f.noticeUntil) fdMessage("Field obstacle · reverse or steer");
      else if (Math.abs(f.yaw - yaw0 - turned) > 0.0015 && Math.abs(forward) > 0.2 && f.time > f.noticeUntil)
        fdMessage("Wall contact · the robot lines up with it");
      // The omni wheels keep turning when a wall holds the robot back.
      f.wl += d + turned * LAB_HALF_TRACK;
      f.wr += d - turned * LAB_HALF_TRACK;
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
        // Bags pass under the front gate; between the side beams only the flaps touch them.
        const r = 2.8,
          nose = Math.abs(q.x) < 5.5 ? 19 : fdFoot.maxZ;
        if (
          q.x < fdFoot.minX - r ||
          q.x > fdFoot.maxX + r ||
          q.z < fdFoot.minZ - r ||
          q.z > nose + r
        )
          continue;
        const candidates = [
          { d: q.x - fdFoot.minX + r, v: V(-1, 0, 0) },
          { d: fdFoot.maxX + r - q.x, v: V(1, 0, 0) },
          { d: q.z - fdFoot.minZ + r, v: V(0, 0, -1) },
          { d: nose + r - q.z, v: V(0, 0, 1) },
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
      fdArmPose(f, f.arm, dt);
      if (f.intake) f.belt += dt * 37;
      fdGate(f, f.intake, dt);
      setRobot(f.p, f.yaw);
      setArmPose(f.armPose, f.swing.lean);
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
    /* Code Lab bridge. The program runtime (codelab.js) owns the motors; these functions apply their motion to the
       same field, bags and mechanisms that Free Drive uses. Side "left" is the driver's left (+x in the chassis). */
    const lab = { tick: null, ended: null };
    const LAB_HALF_TRACK = 8.75,
      // The programs command 460 motor degrees; the beams meet the pegs near 385, so the motor pushes against them.
      LAB_PEG = 1.2;
    function labStart({ pose = null, preload = false, arm = 0, pull = 0, view = "field", keepCamera = false } = {}) {
      labLedView(false);
      const camera0 = keepCamera && { mode, desiredYaw, desiredPitch, zoom, pan: panOffset.clone() },
        ended = lab.ended;
      lab.ended = null;
      reset();
      lab.ended = ended;
      setMode(camera0 ? (camera0.mode === "studio" ? view : camera0.mode) : view);
      free = Object.assign(fdInitialState(false), {
        lab: true,
        arm,
        shooter: 1 - pull,
        cycle: pull > 0.9 ? "ready" : "reload",
        feedRate: 0,
        hits: 0,
        notice: "",
        noticeUntil: 0,
      });
      if (pose) {
        free.p = F(pose.x, pose.z);
        free.yaw = pose.yaw;
      }
      setRobot(free.p, free.yaw);
      free.armPose = free.armWas = clamp(arm * LAB_PEG, 0, 1);
      free.swing = { lean: free.armPose > 0.999 ? LEAN_REST : 0, leanV: 0, slide: 0, slideV: 0 };
      setArmPose(free.armPose, free.swing.lean);
      setShooterPose(free.shooter, 0, 0);
      root.updateMatrixWorld(true);
      if (preload) {
        const id = goldIds[0];
        free.bags[id].status = "tray";
        free.held = { id, stage: "tray", target: "tray", slide: 0, slideV: 0 };
        placePhysicalBag(id, getTrayBagPoint(), free.yaw, 0, 1, false);
      }
      autoOrbit = false;
      $("orbit").setAttribute("aria-pressed", "false");
      if (camera0) {
        ({ desiredYaw, desiredPitch, zoom } = camera0);
        panOffset.copy(camera0.pan);
      } else if (mode === "field") desiredPitch = 1.05;
      setFieldLabels(false);
      fdSyncUI();
      return free;
    }
    /* Moves the chassis by the ground travel of each side. Contact slides and squares the robot against walls. */
    function labMove(left, right) {
      const f = free,
        d = (left + right) / 2,
        turn = (right - left) / (2 * LAB_HALF_TRACK),
        mid = f.yaw + turn / 2,
        p = f.p.clone().add(V(Math.sin(mid) * d, 0, Math.cos(mid) * d)),
        from = f.p.clone(),
        yaw0 = f.yaw,
        R = CONTACT_R,
        e = 0.02;
      let yaw = f.yaw + turn,
        pen = fdOverlap(p, yaw);
      const start = pen > 1e-4 ? fdOverlap(f.p, f.yaw) : 0;
      if (pen > 1e-4) {
        const at = (x, z, a) => fdOverlap(V(p.x + x, 0, p.z + z), yaw + a / R);
        for (let i = 0; i < 10 && pen > 2e-3; i++) {
          const gx = (at(e, 0, 0) - at(-e, 0, 0)) / (2 * e),
            gz = (at(0, e, 0) - at(0, -e, 0)) / (2 * e),
            ga = (at(0, 0, e) - at(0, 0, -e)) / (2 * e),
            g2 = gx * gx + gz * gz + ga * ga;
          if (g2 < 1e-6) break;
          const k = Math.min(pen / g2, 0.4);
          p.x -= gx * k;
          p.z -= gz * k;
          yaw -= (ga * k) / R;
          pen = fdOverlap(p, yaw);
        }
        if (pen > Math.max(0.05, start + 1e-4)) {
          p.copy(f.p);
          yaw = f.yaw;
        }
      }
      f.p.copy(p);
      f.yaw = yaw;
      const dx = p.x - from.x,
        dz = p.z - from.z,
        along = dx * Math.sin(yaw0) + dz * Math.cos(yaw0),
        want = Math.abs(d) + Math.abs(turn) * LAB_HALF_TRACK;
      return want < 1e-6 ? 1 : clamp((Math.abs(along) + Math.abs(yaw - yaw0) * LAB_HALF_TRACK) / want, 0, 1);
    }
    /* m: { arm 0–1, pull 0–1, release 0–1, drive (rad), intake −1–1, wl, wr (roll, units), moved } */
    function labField(dt, m) {
      const f = free;
      f.time += dt;
      f.bodyVelocity = f.p
        .clone()
        .sub(f.lastP || f.p)
        .multiplyScalar(1 / dt);
      f.lastP = f.p.clone();
      f.arm = m.arm;
      f.armTarget = m.arm > 0.3 ? 1 : 0;
      fdArmPose(f, Math.min(1, m.arm * LAB_PEG), dt);
      fdGate(f, Math.abs(m.intake) > 0.05, dt);
      f.shooter = 1 - m.pull;
      f.release = m.release;
      f.drive = m.drive;
      f.cycle = m.pull > 0.9 ? "ready" : "reload";
      f.feedRate = Math.abs(m.intake) < 0.05 ? 0 : m.intake;
      f.intake = m.intake > 0.15;
      f.belt += dt * 37 * m.intake;
      f.wl = m.wl;
      f.wr = m.wr;
      setRobot(f.p, f.yaw);
      setArmPose(f.armPose, f.swing.lean);
      setShooterPose(f.shooter, f.release, f.drive);
      root.updateMatrixWorld(true);
      fdUpdateLoads(dt);
      fdTryCapture();
      if (m.intake < -0.15)
        for (let i = 0; i < f.bags.length; i++) {
          if (f.bags[i].status !== "floor") continue;
          const o = fieldBags[i].o,
            q = o.position.clone().sub(f.p).applyAxisAngle(Y, -f.yaw);
          if (Math.abs(q.x) > 6 || q.z < 14 || q.z > 24) continue;
          const p = o.position.clone().add(V(0, 0, -m.intake * 22 * dt).applyAxisAngle(Y, f.yaw));
          if (fdSurface(p).level === 0) placePhysicalBag(i, p, o.rotation.y, 0, 1, false);
        }
      fdPushFloorBags(dt, m.moved);
      fdUpdateHeld(dt);
      fdUpdateFlights(dt);
      for (let i = 0; i < f.bags.length; i++)
        if (f.bags[i].status === "floor") f.bags[i].points = fdFloorPoints(fieldBags[i]);
    }
    // Code Lab fires while the robot still backs up, which shortens the shot. This factor brings a fully pulled shot
    // back to the middle of L3. Fitted to the simulator, not measured on the robot.
    const LAB_SHOT = 1.045;
    /* Carriage reached the front stop. Returns "shot", "blocked" or "empty". */
    function labFire(power) {
      const h = free.held;
      if (h?.stage !== "shooter") return "empty";
      const clear = free.arm > 0.55;
      setShooterPose(1, 1, free.drive);
      root.updateMatrixWorld(true);
      const v = shooterDir
        .clone()
        .applyAxisAngle(Y, free.yaw)
        .multiplyScalar(fdLaunchSpeed * LAB_SHOT * power * (clear ? 1 : 0.2))
        .add(free.bodyVelocity || V());
      fdAir(h.id, getShooterBagPoint(), v);
      free.shots++;
      return clear ? "shot" : "blocked";
    }
    function labFrame() {
      const f = free,
        h = f.held;
      setBelt(
        h?.stage === "feed" && h.target === "shooter"
          ? carryPhase(fieldBags[h.id].o.position, h.progress, h.transfer, f.belt)
          : f.belt,
      );
      drivePose(f);
    }
    function labPick(x, y) {
      const r = renderer.domElement.getBoundingClientRect();
      raycaster.setFromCamera(
        new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, (-(y - r.top) / r.height) * 2 + 1),
        camera,
      );
      const box = ledBounds().expandByScalar(0.6);
      const hit = raycaster.intersectObject(root, true)[0],
        led = raycaster.ray.intersectBox(box, V());
      return led && (!hit || led.distanceTo(camera.position) <= hit.distance + 1.2) ? "led" : null;
    }
    function labLed(color, glow) {
      ledMaterial.color.set(glow ? color : "#b9bfc4");
      if (glow) ledMaterial.color.multiplyScalar(0.12);
      ledMaterial.emissive.set(glow ? color : "#000000");
      ledMaterial.emissiveIntensity = glow;
      ledHalo.visible = glow > 0;
      ledHalo.material.color.set(color);
      ledHalo.material.opacity = 0.6 * glow;
      $("ledDot").style.setProperty("--led", glow ? color : "#c9d0d6");
      $("ledDot").classList.toggle("lit", glow > 0);
    }
    /* Close view of the Brain and the LED from behind the robot, for the start-up signals. */
    let ledView = null;
    function labLedView(on) {
      if (on === !!ledView) return;
      if (!on) {
        ({ yaw: desiredYaw, pitch: desiredPitch, zoom } = ledView);
        ledView = null;
        showLedView();
        return;
      }
      ledView = { yaw: desiredYaw, pitch: desiredPitch, zoom };
      const back = free.yaw + Math.PI + 0.3;
      desiredYaw += Math.atan2(Math.sin(back - desiredYaw), Math.cos(back - desiredYaw));
      desiredPitch = 0.3;
      zoom = 1;
      showLedView();
    }
    function showLedView() {
      applyDetail();
      document.body.classList.toggle("led-view", !!ledView);
    }
    /* Free Drive works like the Driver program: red and yellow while it gets ready, green when you can drive, red and
       white after three battery readings in a row at 70 % or less. That warning stays until Reset, as on the robot. */
    const BATTERY_WARN = 70;
    let fdBattery = 100;
    function fdSyncLed(f, wallDt) {
      const w = (f.led ||= { t: 0, check: 0, low: 0, warn: false, screen: 1 });
      w.t += wallDt;
      const waiting = f.match.phase === "countdown";
      if (!waiting && (w.check += wallDt) >= 1) {
        w.check %= 1;
        w.low = fdBattery <= BATTERY_WARN ? w.low + 1 : 0;
        if (w.low >= 3) w.warn = true;
      }
      const flip = Math.floor(w.t / (waiting ? 0.1 : 0.2)) % 2 === 1;
      labLed(waiting ? (flip ? "#ff1b1b" : "#ffd400") : w.warn ? (flip ? "#ff1b1b" : "#ffffff") : "#12d64a", 1);
      const text = waiting ? "Get ready" : w.warn ? "Battery low: change it, then Reset" : "Ready";
      if ($("ledText").textContent !== text) $("ledText").textContent = text;
      $("ledHud").hidden = false;
      $("ledBattery").disabled = false;
      if ((w.screen += wallDt) >= 0.2) {
        w.screen = 0;
        const deg = Math.round(f.arm * 460),
          still = Math.abs(f.armTarget - f.arm) < 0.02;
        if (still && f.armTarget) w.need = Math.max(300, Math.round(deg * 0.7));
        const need = w.need || 300,
          ok = still && deg >= need,
          shooter = f.cycle === "ready" ? (ok ? "READY" : "BLOCKED") : f.cycle === "reload" ? "RELOADING" : "FIRING";
        drawBrain({
          lines: [
            `Arm ${String(deg).padStart(4)}/${need} ${ok ? "OK" : "LOW"}`,
            `SHOOT ${shooter}`,
            `Battery ${fdBattery}%${w.warn ? " CHANGE!" : ""}`,
          ],
        });
      }
    }
    function fdSyncUI() {
      if (free?.lab) {
        $("freeDrive").hidden = true;
        $("freeControls").hidden = true;
        $("fdCount").hidden = true;
        document.body.classList.add("lab-on");
        return;
      }
      document.body.classList.remove("lab-on");
      const f = free,
        on = !!f,
        available = mode !== "studio" && window.robotLabUI.space() === "field";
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
      fdSyncLed(f, wallDt);
      fdSyncUI();
    }
    const ledReady = () => labLed("#12d64a", 1);
    function fdStop() {
      if (!free) return;
      const wasLab = free.lab;
      free = null;
      if (wasLab) {
        document.body.classList.remove("lab-on");
        lab.ended?.();
      }
      ledReady();
      drawBrain(null);
      $("ledHud").hidden = true;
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
    const fdInitialState = (timed) => ({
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
    });
    function fdStart(timed = false) {
      timed = timed === true;
      reset();
      window.robotLabUI.at("field");
      setMode("field");
      free = fdInitialState(timed);
      setRobot(free.p, free.yaw);
      setArmPose(0);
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
      if (!free) return;
      fdStop();
      reset();
      setMode("field");
      fdSyncUI();
    }
    function fdInputBlocked() {
      return !$("toolDrawer").hidden || document.hidden;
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
        const hands = handsOn;
        reset();
        handsOn = hands;
        syncSteps();
        desiredYaw = shooter ? 1.37 : 1.96;
        desiredPitch = shooter ? 0.33 : 0.32;
        zoom = 0.96;
      }
      if (detail) {
        clearPick();
        focusPoint = null;
        panOffset.set(0, 0, 0);
      }
      if (!fromIntake && phone()) window.robotLabUI.closeTools();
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
      let pose = feedPose(V(0, 0.98, 21), a.target, progress, transfer);
      if (a.time >= 3.2) {
        const m = manual.swing || { lean: 0, slide: 0 };
        pose = shooter
          ? { p: getShooterBagPoint(), rot: pocketPitch }
          : { p: trayDeck.localToWorld(CAGE_BAG.clone().add(V(0, 0, m.slide))), rot: m.lean * leanShare(manual.arm) };
        if (manual.bagGone && !a.fly) a.fly = { p: pose.p.clone(), v: exitVelocity(m) };
        if (a.fly) {
          a.fly.v.y -= GRAVITY * dt;
          a.fly.p.addScaledVector(a.fly.v, dt);
          pose = { p: a.fly.p, rot: 0 };
          if (a.fly.p.y < bagDims.halfHeight) {
            clearPreview();
            syncManualUI();
            return;
          }
        }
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
      manual.armWas = 0;
      manual.swing = null;
      syncManualUI();
    }
    function syncManualUI() {
      previewLabel();
      const can = mode === "studio" && !demo;
      manualUI.root.hidden = !can || !handsOn;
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
      const armGoal =
        loadPreview?.target === "shooter"
          ? 1
          : loadingBag
            ? 0
            : manual.shooting > 0 || manual.shooter > 0.01 || manual.reloading > 0
              ? 1
              : manual.armTarget;
      manual.arm += Math.sign(armGoal - manual.arm) * Math.min(Math.abs(armGoal - manual.arm), dt / pace.lift);
      fdArmPose(manual, manual.arm, dt, loadPreview?.landed && loadPreview.target === "tray" && !loadPreview.fly);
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
      if (manual.intakeOn) manual.gate = 1;
      setArmPose(manual.arm, manual.swing.lean);
      if (!$("liftStudy").hidden) {
        const deg = Math.round(manual.arm * ARM_UP_DEG);
        $("liftAngle").value = deg;
        $("liftValue").value = deg + "°";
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
      parts.forEach((a) => a.tab.classList.toggle("active", a === p));
    }
    function clearPick() {
      if (soloRecord) exitSolo();
      picked = null;
      highlight.visible = false;
      $("pieceBox").hidden = true;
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
        `Local envelope ${[d.x, d.y, d.z].map((v) => (v * PITCH_MM).toFixed(1)).join(" × ")} mm · ${r.evidence}`;
      $("pieceBox").hidden = false;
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
          (!MECH[demo]?.mods || MECH[demo].mods.includes(p.id)) &&
          (!cutaway || isolated || !["towers", "electronics"].includes(p.id));
      $("cutaway").setAttribute("aria-pressed", String(cutaway));
      $("isolate").setAttribute("aria-pressed", String(!!isolated));
      $("isolate").textContent = isolated ? "Show all" : "Isolate";
    }
    function setMode(next) {
      if (free && next === "studio") {
        fdStop();
        resetGeometry();
        $("hudTitle").textContent = "Mechanical overview";
        $("hudRight").innerHTML = "9 MODULES";
        $("hudAction").hidden = true;
      }
      exitSolo();
      ledView = null;
      mode = next;
      document.body.classList.remove("led-view");
      for (const id of ["studio", "field", "follow"])
        $(id).setAttribute("aria-pressed", String(mode === id));
      fieldGroup.visible = mode !== "studio";
      applyDetail();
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
      if (!demo && !free) setGate(mode === "studio" ? 1 : 0);
      if (mode !== "studio" && !demo && !free) setRobot(initialPos, initialYaw);
      if (mode === "studio" && !demo) setRobot(V(), 0);
      if (mode === "field" && !demo && !free) $("hudTitle").textContent = "Whole field";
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
        soloGroup.add(m);
      }
      soloGroup.visible = true;
      root.visible = false;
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
      setGate(1);
      setBulge(0);
      setShooterPose(0);
      setBelt(0);
      drivePose({ wl: 0, wr: 0 });
      for (const p of parts) p.g.position.set(0, 0, 0);
      resetFieldBags();
      highlight.visible = false;
      root.updateMatrixWorld(true);
    }
    /* ---- Smart Cable demo: one plug close up, then every cable from the Brain port to its device ---- */
    let cableView = null;
    const PULL = 1.5;
    {
      const bar = $("cableBar"),
        add = (text, label, at) => {
          const b = document.createElement("button");
          b.type = "button";
          b.textContent = text;
          b.title = label;
          b.setAttribute("aria-label", label);
          b.addEventListener("click", () => {
            elapsed = at;
            paused = false;
            $("pause").textContent = "Pause";
            if (cableView) cableView.key = "";
            b.blur();
          });
          bar.append(b);
        };
      add("Plug", "Look at one plug", 0);
      cables.forEach((c, i) => add(String(c.port), `Port ${c.port}: ${c.name}`, CABLE_INTRO + i * CABLE_TIME));
    }
    function syncCableBar(active = 0) {
      const bar = $("cableBar");
      bar.hidden = demo !== "cables";
      [...bar.children].forEach((b, i) => b.setAttribute("aria-pressed", String(i === active)));
      document.body.classList.toggle("led-view", demo === "cables");
    }
    function endCables() {
      cableView = null;
      cables.show.visible = false;
      for (const n of cables.notes) n.el.hidden = true;
      for (const c of cables) {
        setCablePull(c, 0, 0);
        c.item.visible = true;
        c.ghost.visible = false;
        if (c.device1) c.device1.visible = false;
        c.skin.color.set(0x1b1d1f);
      }
      syncCableBar();
    }
    function cableFrame(t) {
      setRobot(V(), 0);
      const intro = t < CABLE_INTRO,
        index = intro ? 0 : Math.min(cables.length - 1, Math.floor((t - CABLE_INTRO) / CABLE_TIME)),
        c = cables[index],
        l = intro ? t : t - CABLE_INTRO - index * CABLE_TIME,
        slide = (from) => PULL * (1 - ease(clamp((l - from) / 0.7, 0, 1)));
      const stage = intro ? (l < 4 ? "pair" : "plug") : l < 2 ? "brain" : l < 4.2 ? "device" : "whole";
      cables.forEach((q, i) => {
        // A cable waits unplugged until its turn; the ones before it stay connected.
        if (q !== c) setCablePull(q, 0, 0);
        const on = i === index && !intro && stage === "whole";
        q.item.visible = !intro && (stage === "whole" ? i <= index : i === index);
        if (q.device1) q.device1.visible = i === index && stage === "device";
        q.ghost.visible = on;
        q.skin.color.set(on ? 0xe60000 : 0x1b1d1f);
      });
      setCablePull(c, intro ? 0 : slide(0.7), intro ? 0 : slide(2.9));
      for (const p of parts)
        p.g.visible = stage === "whole" || (!intro && (p.id === "wiring" || (p.id === "electronics" && stage === "brain")));
      cables.show.visible = intro;
      if (!cableView || cableView.key !== index + stage) {
        const end = c.ends[stage === "device" ? 1 : 0],
          at = intro ? cables.show.localToWorld(stage === "pair" ? V(0, 1.35, 0) : V(-0.35, 0.1, 0)) : end.p.clone().addScaledVector(end.out, 0.35),
          up = end.out.y;
        let yaw = Math.PI + 0.35,
          pitch = up > 0.5 ? 0.62 : -0.42,
          near = 7.5;
        if (stage === "pair") [yaw, pitch, near] = [Math.PI - 0.3, 0.12, 8.5];
        else if (stage === "plug") [yaw, pitch, near] = [Math.PI - 0.6, -0.15, 5.4];
        else if (stage === "device") {
          // Look along the free side of the socket: from below for ports that face down.
          yaw = c.port === 10 ? Math.PI - 1.1 : c.port === 1 ? Math.PI - 0.6 : at.x > 0 ? 0.6 : -0.6;
          pitch = c.port === 10 ? 0.3 : up < -0.5 ? -0.55 : 0.6;
          near = c.port === 10 ? 9 : 12;
        } else if (stage === "whole") [yaw, pitch, near] = [Math.PI + (c.ends[1].p.x > 0 ? -0.75 : 0.75), up < -0.5 ? 0.22 : 0.4, 0];
        cableView = { key: index + stage, at, near };
        desiredYaw += Math.atan2(Math.sin(yaw - desiredYaw), Math.cos(yaw - desiredYaw));
        desiredPitch = pitch;
        zoom = 1;
        panOffset.set(0, 0, 0);
      }
      syncCableBar(intro ? 0 : index + 1);
      const title = intro ? "One plug, the same on both ends" : `Port ${c.port} → ${c.name}`,
        line = {
          pair: "Both ends carry the same clear plug",
          plug: "Six gold contacts. The latch sits to one side, so the plug fits only one way.",
          brain: l < 1.4 ? `Plug one end into Brain port ${c.port}` : `Click: the latch holds in port ${c.port}`,
          device: l < 3.6 ? `Plug the other end into the ${c.name}` : `Click: the ${c.name} is connected`,
          whole: `In code: ${c.port === 10 ? "touchled" : "motor"} ${c.code} on PORT${c.port} · path ≈ ${c.mm} mm`,
        }[stage];
      $("demoTitle").textContent = title;
      $("demoText").textContent = line;
      $("hudTitle").textContent = title;
      $("hudAction").textContent = line;
      $("demoStats").textContent = `Cable ${intro ? "–" : index + 1} of ${cables.length} · fits a ${c.stock} mm cable`;
      $("hudRight").innerHTML = "7 CABLES<br>14 PLUGS";
    }
    /* ---- Mechanisms: each one is a short looping animation of a single idea, with only the parts it needs ---- */
    const pegMarks = new THREE.Group();
    for (const s of [-1, 1]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.09, 10, 36), new THREE.MeshBasicMaterial({ color: 0xe60000 }));
      ring.position.set(s * 8, 26.506, 14.55);
      pegMarks.add(ring);
    }
    root.add(pegMarks);
    const rodMark = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.09, 10, 40), pegMarks.children[0].material);
    rodMark.position.set(9.4, 2.6, -10.7);
    rodMark.visible = false;
    root.add(rodMark);
    pegMarks.visible = false;
    // Front edge of the gate, every half pitch from the center out (from the part shapes).
    const GATE_EDGE = [23.49, 23.49, 23.49, 23.41, 23.49, 23.58, 23.85, 24.22, 24.48, 24.72, 24.98, 24.89, 24.49],
      POST_R = 2.56;
    const gateGap = (off) => {
      let best = 0;
      for (let i = -12; i <= 12; i++) {
        const d = i / 2 - off;
        if (Math.abs(d) < POST_R) best = Math.max(best, GATE_EDGE[Math.abs(i)] + Math.sqrt(POST_R * POST_R - d * d));
      }
      return best;
    };
    // Pushing forward moves the robot sideways only while that brings it closer to the post.
    const GUIDE = [];
    for (let off = 4.6; ; off -= 0.02) {
      GUIDE.push({ off, gap: gateGap(off) });
      if (off < 0.5 || gateGap(off - 0.3) >= gateGap(off) - 1e-3) break;
    }
    const slowPlan = releasePlan(1 / pace.lift, true);
    let mechBox = null;
    const boxAt = (a, b) => new THREE.Box3(V(...a), V(...b)).applyMatrix4(root.matrixWorld);
    const MECH = {
      intake: {
        name: "Intake + rubber band",
        mods: ["intake", "conveyor", "drive"],
        seconds: 10,
        view: [1.18, 0.2],
        steps: [
          [0, "The bag comes in", "The chain runs. The flaps pull the bag under the conveyor and onto the clear sheet."],
          [2.6, "The conveyor swings out", "The bag is thicker than the gap. One side is fixed, so the conveyor side moves outward, like a throat swallowing."],
          [6.2, "The bands pull it back", "The rubber band on each side ties the conveyor to the frame. It keeps pressing on the bag and keeps the path straight."],
          [8.6, "Back in place", "The bag has gone. The bands close the gap again, ready for the next bag."],
        ],
        frame(t) {
          const progress = sampleSegment(t, 1, 8.2),
            transfer = sampleSegment(t, 8.2, 9.2),
            from = V(0, 0.98, mix(27, 21, sampleSegment(t, 0, 1)));
          const pose = feedPose(from, "tray", progress, transfer);
          setBelt(t > 9.2 ? t * 10 : carryPhase(pose.p, progress, transfer, t * 10));
          demoBag.visible = t < 8.75;
          demoBag.position.copy(pose.p);
          demoBag.rotation.set(pose.rot, 0, 0);
          mechBox = boxAt([-9, 0, 3], [9, 20, 25]);
        },
      },
      gate: {
        name: "Front gate + rings",
        mods: ["intake", "conveyor", "drive"],
        seconds: 10,
        view: [0.72, 0.2],
        steps: [
          [0, "Folded for the start", "The blue pin in the middle holds the gate against the intake, so the robot fits the start size."],
          [2, "The intake lets it go", "When the chain moves, it frees the pin and the gate drops."],
          [4, "It lands on two rings", "The ring on each black pin (0.25 pitch, 3.2 mm) holds the gate a little higher above the floor."],
          [6.2, "Bags still fit under it", "With that extra height a bag slides under the gate and does not get stuck."],
        ],
        frame(t) {
          setGate(gateDrop(((t - 2.3) * 0.3) / 1.2));
          const progress = 0.42 * sampleSegment(t, 7.6, 10),
            pose = feedPose(V(0, 0.98, mix(32, 21, sampleSegment(t, 6, 7.6))), "tray", progress, 0);
          setBelt(Math.max(0, t - 2) * 9);
          demoBag.visible = t > 5.4;
          demoBag.position.copy(pose.p);
          demoBag.rotation.set(pose.rot, 0, 0);
          mechBox = t > 4 && t < 6 ? boxAt([-2, 0, 17], [9, 6, 26]) : boxAt([-9, 0, 9], [9, 15, 29]);
        },
      },
      guide: {
        name: "Curved front finds the tower",
        mods: ["intake", "drive"],
        field: true,
        seconds: 9,
        view: [-Math.PI / 2, 1.15],
        steps: [
          [0, "Slightly off line", "The robot drives to an L4 tower but is 2.3 inches too far to one side. The platform on top is hidden here."],
          [2.4, "The curve touches the post", "The long curved front meets the yellow post. Pushing forward now slides the robot sideways."],
          [6.2, "Lined up", "The post sits in the flat middle of the gate, so the bag will land on the platform."],
        ],
        frame(t) {
          const near = clamp(((t - 2.4) / 3.8) * (GUIDE.length - 1), 0, GUIDE.length - 1),
            g = GUIDE[Math.round(near)],
            reach = g.gap + 16 * (1 - sampleSegment(t, 0, 2.4)),
            post = F(...l4Locations[0]);
          setRobot(V(post.x + reach, 0, post.z + g.off), -Math.PI / 2);
          const w = 20 - reach;
          drivePose({ wl: w, wr: w });
          setBelt(t * 9);
          mechBox = new THREE.Box3(V(post.x - 4, 0, post.z - 12), V(post.x + 34, 5, post.z + 12));
        },
      },
      lift: {
        name: "L4 lift + stop pegs",
        mods: ["arm", "towers", "drive"],
        field: true,
        seconds: 10.5,
        view: [-0.12, 0.16],
        steps: [
          [0, "Bag in the cage", "The motor turns a 12-tooth gear, a 24-tooth idler and the 36-tooth gear on the lower bars: 3 times the torque."],
          [1.2, "Full speed up", "The arm does not slow down near the top."],
          [2.9, "The pegs stop two bars only", "Slow motion. The red rings mark the pegs. Only the two lower bars touch them. The upper stage is free there and swings on."],
          [4.5, "The bag slides out", "The cage slows down, the bag keeps its speed and leaves through the open front."],
          [6.4, "Bag on L4", "The upper stage settles, still leaning a little forward. Worth 16 points."],
          [8.4, "Down again", "The lower bars leave the pegs and the linkage pulls straight."],
        ],
        frame(t) {
          setRobot(l4Dock, l4Yaw);
          const hit = 2.9,
real = Math.min(t - hit, 1.9) / 24 + clamp(t - hit - 1.9, 0, 1.4) / 5 + Math.max(0, t - hit - 3.3),
            up = t < hit ? 1 - Math.cos((sampleSegment(t, 1.2, hit) * Math.PI) / 2) : 1 - ease(sampleSegment(t, 8.4, 10)),
            lean = t < hit ? 0 : planAt(slowPlan.lean, real);
          setArmPose(up, lean);
          root.updateMatrixWorld(true);
          pegMarks.visible = t > hit - 0.3 && t < 5.2;
          const id = goldIds[0],
            turn = (p) => p.clone().applyAxisAngle(Y, l4Yaw),
            out = real - slowPlan.seconds;
          if (t < hit || out < 0)
            placePhysicalBag(id, trayDeck.localToWorld(CAGE_BAG.clone().add(V(0, 0, t < hit ? 0 : planAt(slowPlan.slide, real)))), l4Yaw, lean, 1, false);
          else {
            const p = l4Dock.clone().add(turn(slowPlan.exit)).addScaledVector(turn(slowPlan.v), out),
              v = slowPlan.v,
              low = 24 * U + bagDims.halfHeight * l4StackScale;
            p.y -= 0.5 * GRAVITY * out * out;
            if (p.y <= low) {
              const y0 = slowPlan.exit.y,
                fall = (v.y + Math.sqrt(v.y * v.y + 2 * GRAVITY * (y0 - low))) / GRAVITY;
              p.copy(l4Dock.clone().add(turn(slowPlan.exit)).addScaledVector(turn(v), fall)).setY(low);
              placePhysicalBag(id, p, l4Yaw, 0, l4StackScale, false);
            } else placePhysicalBag(id, p, l4Yaw, lean * (1 - out * 4), 1, false);
          }
          const post = L4;
          mechBox =
            t > 2.6 && t < 7.6
              ? new THREE.Box3(V(post.x - 6, t < 4.7 ? 24 : 38, post.z - 9), V(l4Dock.x - 4, 62, post.z + 9))
              : new THREE.Box3(V(post.x - 8, 0, post.z - 10), V(l4Dock.x + 12, 58, post.z + 10));
        },
      },
      bands: {
        name: "Shooter bands",
        mods: ["shooter", "winch"],
        seconds: 8,
        view: [1.05, 0.3],
        steps: [
          [0, "Four closed loops", "Each side has two loops. Every loop goes around a pulley on the carriage and one at the top of the rails."],
          [1.4, "Pull down", "The drum winds the cord. The carriage goes down and all four loops stretch."],
          [4, "Loaded", "The ratchet holds the carriage. The bag lies on the clear floor."],
          [5.4, "Release", "The loops snap short and throw the bag. Slow motion."],
        ],
        frame(t) {
          const pull = ease(sampleSegment(t, 1.4, 3.8)),
            fire = sampleSegment(t, 5.4, 5.95);
          const travel = fire ? 1 - Math.cos((fire * Math.PI) / 2) : 1 - pull;
          setShooterPose(travel, sampleSegment(t, 5.2, 5.4) * (1 - sampleSegment(t, 7.2, 7.8)), 24 * pull - 6 * sampleSegment(t, 5.2, 5.4));
          root.updateMatrixWorld(true);
          const fly = Math.max(0, t - 5.95) * 0.35;
          bluePreview.visible = t > 3.9 && t < 7;
          bluePreview.position.copy(getShooterBagPoint());
          if (fly) {
            bluePreview.position.addScaledVector(shooterDir, fly * fdLaunchSpeed);
            bluePreview.position.y -= 0.5 * GRAVITY * fly * fly;
          }
          bluePreview.rotation.set(pocketPitch, 0, 0);
          mechBox = boxAt([-9, 3, -19], [9, 31, 2]);
        },
      },
      reload: {
        name: "Ratchet reload",
        mods: ["winch", "shooter", "drive"],
        steps: [
          [0, "Released", "Two motors turn backward. The carrier swings up and lets the drum go."],
          [0.4, "Engage", "The motors turn forward. The carrier drops and its gears mesh with the drum."],
          [1.1, "Wind the cord", "The drum winds the cord and pulls the carriage down against the four bands."],
          [6.1, "Loaded", "The ratchet holds the carriage until the next shot."],
        ],
      },
      rod: {
        name: "Rear rod stops at L3 range",
        mods: null,
        field: true,
        seconds: 9.5,
        view: [Math.PI + 0.3, 0.42],
        steps: [
          [0, "Back up for L3", "The robot drives backward along the wall with a blue bag loaded."],
          [2.8, "The rod touches the barrier", "The metal rod behind the left rear wheel hits the yellow barrier. It stops the robot at the same spot every time."],
          [5.4, "Right range, shoot", "From that spot the bag reaches L3."],
        ],
        frame(t) {
          const go = Math.sin((sampleSegment(t, 0, 2.8) * Math.PI) / 2),
            z = mix(57, firingZ, go),
            roll = (z - 57) * U,
            p = F(laneX, z),
            id = blueIds[0];
          setRobot(p, 0);
          setArmPose(1, LEAN_REST);
          drivePose({ wl: roll, wr: roll });
          rodMark.visible = t > 2.6 && t < 5.4;
          const land = bagLandingBlue(0),
            sol = (MECH.rod.sol ||= shotSolution(F(laneX, firingZ), 0, land)),
            start = 5.7,
            tau = clamp((t - start) / 2, 0, sol.stroke),
            fly = (t - start - sol.stroke * 2) / 1.3;
          setShooterPose(t < start ? 0 : clamp((sol.eq * (1 - Math.cos(sol.w * tau))) / shooterTravel, 0, 1), t < start - 0.2 ? 0 : 1, 0);
          root.updateMatrixWorld(true);
          if (fly <= 0) placePhysicalBag(id, getShooterBagPoint(), 0, pocketPitch, 1, false);
          else if (fly < sol.seconds) placePhysicalBag(id, flightPoint(sol, fly), 0, pocketPitch * (1 - fly / sol.seconds), 1, false);
          else placePhysicalBag(id, land, 0, 0, blueStackScale, false);
          mechBox = t < 1.9 ? boxAt([-11, 0, -17], [11, 56, 22]) : t < 5.4 ? boxAt([5, 0, -14], [12, 7, -7]) : boxAt([-11, 0, -17], [11, 40, 20]).expandByPoint(land);
        },
      },
      cables: { name: "Smart Cables" },
    };
    const mechKeys = Object.keys(MECH),
      isMech = (key) => key in MECH;
    for (const k of mechKeys) {
      if (MECH[k].seconds) durations[k] = MECH[k].seconds;
      titles[k] = MECH[k].name;
      demoButtons[k] = { reload: "reloadDemo", cables: "cablesDemo" }[k] || "mech_" + k;
    }
    let stepShown = -1;
    function mechFrame(key, t) {
      const m = MECH[key];
      if (key === "reload") mechBox = boxAt([-9, 0, -18], [9, 27, 6]);
      if (m.frame) {
        setRobot(V(), 0);
        setArmPose(0);
        setGate(1);
        setBulge(0);
        setShooterPose(0);
        setBelt(0);
        drivePose({ wl: 0, wr: 0 });
        root.updateMatrixWorld(true);
        resetFieldBags();
        bluePreview.visible = false;
        pegMarks.visible = false;
        m.frame(t);
      }
      const i = m.steps.findLastIndex((s) => t >= s[0]);
      $("demoProgress").style.width = (t / durations[key]) * 100 + "%";
      if (i === stepShown) return;
      stepShown = i;
      $("hudAction").textContent = $("demoTitle").textContent = m.steps[i][1];
      $("demoText").textContent = m.steps[i][2];
      [...$("stepBar").children].forEach((b, n) => b.setAttribute("aria-pressed", String(n === i)));
    }
    function syncSteps() {
      const bar = $("stepBar"),
        m = MECH[demo];
      stepShown = -1;
      bar.hidden = !m?.steps;
      resize();
      $("mechName").textContent = m ? m.name : handsOn ? "Hands-on" : "Choose a mechanism";
      if (!m?.steps) return;
      bar.replaceChildren(
        ...m.steps.map(([at, title], i) => {
          const b = document.createElement("button");
          b.type = "button";
          b.textContent = String(i + 1);
          b.title = title;
          b.setAttribute("aria-label", `Step ${i + 1}: ${title}`);
          b.addEventListener("click", () => {
            elapsed = at + 0.01;
            paused = false;
            $("pause").textContent = "Pause";
            b.blur();
          });
          return b;
        }),
      );
    }
    function stepMech(by) {
      const i = mechKeys.indexOf(demo);
      startDemo(mechKeys[(i < 0 ? (by > 0 ? 0 : mechKeys.length - 1) : i + by + mechKeys.length) % mechKeys.length]);
    }
    $("mechPrev").addEventListener("click", () => stepMech(-1));
    $("mechNext").addEventListener("click", () => stepMech(1));
    // Hands-on: the robot stands in the studio and the buttons on the screen move it.
    let handsOn = false;
    $("handsDemo").addEventListener("click", () => {
      reset();
      handsOn = true;
      $("handsDemo").setAttribute("aria-pressed", "true");
      $("hudTitle").textContent = "Hands-on";
      desiredYaw = 1.37;
      desiredPitch = 0.33;
      autoOrbit = false;
      $("orbit").setAttribute("aria-pressed", "false");
      syncManualUI();
      syncSteps();
      window.robotLabUI.at("mech");
      if (phone()) window.robotLabUI.closeTools();
    });
    /* Each tab is its own workspace: leaving one stops what ran there. */
    window.addEventListener("robotlab:workspace", (e) => {
      const { to, from } = e.detail,
        lab2 = (w) => w === "code" || w === "pad";
      if (lab2(to) && lab2(from)) return;
      if (free?.lab) lab.exit();
      reset();
      if (to === "field" || lab2(to)) {
        setMode("field");
        setFieldLabels(to === "field" && !phone());
      }
    });
    function stopDemo() {
      if (demo === "cables") {
        demo = null;
        endCables();
        updateVisibility();
      }
      demo = null;
      mechBox = null;
      renderer.clippingPlanes = [];
      handsOn = false;
      pegMarks.visible = rodMark.visible = bluePreview.visible = false;
      $("handsDemo").setAttribute("aria-pressed", "false");
      syncSteps();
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
      $("hudRight").innerHTML = "9 MODULES";
      syncManualUI();
    }
    function startDemo(which) {
      reset();
      demo = which;
      elapsed = 0;
      paused = false;
      hudClosed = !isMech(which) || which === "cables";
      hudCollapsed = false;
      syncDemoPanel();
      syncManualUI();
      syncSteps();
      window.robotLabUI.at(isMech(which) ? "mech" : which === "film" ? "robot" : "field");
      $("demoNumber").textContent = isMech(which)
        ? `Mechanism ${mechKeys.indexOf(which) + 1} of ${mechKeys.length}`
        : which === "film"
          ? "Presentation film"
          : "Practice run";
      $(demoButtons[which]).setAttribute("aria-pressed", "true");
      if (isFieldDemo(which)) {
        setMode("follow");
        autoOrbit = false;
        $("orbit").setAttribute("aria-pressed", "false");
        desiredYaw = Math.PI / 2;
        desiredPitch = 0.66;
      } else {
        setMode("studio");
        autoOrbit = false;
        $("orbit").setAttribute("aria-pressed", "false");
        const m = MECH[which];
        if (m) {
          updateVisibility();
          fieldGroup.visible = !!m.field;
          // Seen from above, the L4 platform would hide the robot: cut the picture 14 inches above the floor.
          renderer.clippingPlanes = which === "guide" ? [new THREE.Plane(V(0, -1, 0), 14 * U)] : [];
          startMarker.visible = false;
          applyDetail();
          [desiredYaw, desiredPitch] = which === "reload" ? [2.6, 0.55] : m.view || [desiredYaw, desiredPitch];
        }
      }
      $("hudTitle").textContent =
        MECH[which]?.name || { skill: "Skill 1", skill2: "Skill 2", skill3: "Skill 3", arm: "L4 scoring", shoot: "Slingshot", film: "Assembly film" }[which];
      if (isMech(which)) {
        $("hudRight").textContent = "LOOP";
        $("viewStatus").textContent = `MECHANISM ${mechKeys.indexOf(which) + 1} OF ${mechKeys.length}`;
      }
      if (which === "cables") {
        cableView = null;
        syncCableBar();
      }
      $("hudAction").textContent = "Ready";
      $("pause").textContent = "Pause";
      $("clock").textContent = `00.0 / ${durations[which].toFixed(1)}`;
    }
    function selectModule(p) {
      reset();
      window.robotLabUI.at("robot");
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
      const inv = placeOf(picked);
      const b = picked.bounds.clone().applyMatrix4(inv);
      focusPoint = b.getCenter(V());
      zoom = 1;
      autoOrbit = false;
      $("orbit").setAttribute("aria-pressed", "false");
    }
    for (const [k, id] of Object.entries(demoButtons)) $(id).addEventListener("click", () => startDemo(k));
    // Back to the empty start of the current workspace.
    function home() {
      const ws = window.robotLabUI.space();
      reset();
      if (ws === "field") setMode("field");
    }
    $("reset").addEventListener("click", home);
    $("studio").addEventListener("click", () => {
      if (isFieldDemo(demo)) {
        paused = true;
        reset();
      }
      setMode("studio");
    });
    $("field").addEventListener("click", () => {
      if (demo === "film" || isMech(demo)) reset();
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
      if (demo === "film" || isMech(demo)) reset();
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
      $("hudTitle").textContent = "Mechanical overview";
      setExplode(!exploded);
    });
    $("cutaway").addEventListener("click", () => {
      if (free) {
        fdMessage("Exit Free Drive to inspect components");
        return;
      }
      cutaway = !cutaway;
      isolated = null;
      if (!demo && mode === "studio") $("hudTitle").textContent = "Mechanical overview";
      updateVisibility();
      if (cutaway && mode === "studio" && !demo) {
        desiredYaw = 2.4;
        desiredPitch = 0.75;
      }
    });
    $("isolate").addEventListener("click", isolateModule);
    $("showAll").addEventListener("click", reset);
    $("zoomPart").addEventListener("click", focusPiece);
    function inspectLift(t) {
      manual.armWas = t;
      manual.swing = { lean: 0, leanV: 0, slide: 0, slideV: 0 };
      if (soloRecord) exitSolo();
      manual.armTarget = manual.arm = t;
      setArmPose(t);
      syncManualUI();
      autoOrbit = false;
      $("orbit").setAttribute("aria-pressed", "false");
    }
    $("liftAngle").addEventListener("input", (e) => inspectLift(Number(e.target.value) / ARM_UP_DEG));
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
    let stillFrames = 0,
      slowSteps = 0; // how far Auto quality has stepped down
    let qualityMode = "auto",
      detailShown = null;
    const lodMeshes = [];
    root.traverse((o) => o.isMesh && o.userData.lod && lodMeshes.push(o));
    let shapesFull = true;
    function useShapes(full) {
      if (shapesFull === full) return;
      shapesFull = full;
      for (const o of lodMeshes) o.geometry = o.userData.lod[full ? 0 : 1];
    }
    // Meshes outside the shared batches: watched to know when the picture has to be drawn again.
    const loose = [];
    scene.traverse((o) => {
      if (o.isMesh && !o.userData.batch && !o.material.transparent) loose.push({ o, last: new THREE.Matrix4(), shown: null });
    });
    const rootLast = new THREE.Matrix4();
    let fieldShown = null,
      soloShown = null;
    function sceneMoved() {
      let moved = !rootLast.equals(root.matrixWorld) || fieldShown !== fieldGroup.visible || soloShown !== soloRecord;
      rootLast.copy(root.matrixWorld);
      fieldShown = fieldGroup.visible;
      soloShown = soloRecord;
      for (const c of loose) {
        const shown = isShown(c.o, null);
        if (shown === c.shown && (!shown || c.last.equals(c.o.matrixWorld))) continue;
        c.shown = shown;
        c.last.copy(c.o.matrixWorld);
        moved = true;
      }
      return moved;
    }
    // Full part meshes in the studio; light ones on the field, on phones and in lite mode.
    function applyDetail() {
      const mobile = matchMedia("(max-width:760px), (pointer:coarse)").matches,
        full = qualityMode === "high" || (qualityMode === "auto" && slowSteps < 3 && !mobile && (mode === "studio" || !!ledView));
      if (full === detailShown) return;
      detailShown = full;
      useShapes(full);
    }
    function applyQuality() {
      const mobile = matchMedia("(max-width:760px), (pointer:coarse)").matches,
        cap = qualityMode === "high" ? 1.8 : qualityMode === "lite" ? 1 : mobile ? 1.25 : 1.5,
        eased = qualityMode === "auto" ? [1, 0.8, 0.65, 0.65][slowSteps] : 1;
      renderer.setPixelRatio(Math.max(Math.min(devicePixelRatio || 1, cap) * eased, 0.75));
      applyDetail();
      stillFrames = 0;
    }
    /* Auto quality: when frames stay slow, take one step down (resolution twice, then part detail).
       A step that does not help is taken back, for example on a screen that only refreshes 30 times a second. */
    const pace60 = { sum: 0, n: 0, before: 0, done: false };
    function watchPace(realDt) {
      if (qualityMode !== "auto" || pace60.done || document.hidden || realDt > 0.25) return;
      pace60.sum += realDt;
      if (++pace60.n < 60) return;
      const average = pace60.sum / pace60.n;
      pace60.sum = pace60.n = 0;
      if (pace60.before && average > pace60.before * 0.92) {
        slowSteps--;
        pace60.done = true;
      } else if (average > 0.023 && slowSteps < 3) {
        pace60.before = average;
        slowSteps++;
      } else {
        pace60.before = 0;
        return;
      }
      // Skip the frames that pay for the change itself.
      pace60.n = -20;
      pace60.sum = -20 * average;
      applyQuality();
      resize();
    }
    $("quality").addEventListener("change", () => {
      slowSteps = 0;
      Object.assign(pace60, { sum: 0, n: 0, before: 0, done: false });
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
      if (e.target.closest?.("[data-own-keys]") || free?.lab) return;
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
        } else home();
      }
      if (e.code === "Space" && !["BUTTON", "INPUT", "SELECT"].includes(document.activeElement?.tagName)) {
        e.preventDefault();
        if (demo) $("pause").click();
        else if (window.robotLabUI.space() === "robot") startDemo("film");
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
      if (free?.lab) {
        if (!gestureMoved && labPick(e.clientX, e.clientY) === "led") lab.led?.();
        return;
      }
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
        if (rec?.module?.g.visible && rec.joint?.visible !== false && (!pocketOnly || isInside(rec.group, carriageFrame))) {
          showPiece(rec);
          if (
            phone() &&
            !demo &&
            !document.body.classList.contains("wide") &&
            !document.body.classList.contains("clean")
          )
            window.robotLabUI.space() === "robot" && window.robotLabUI.openTools("Parts", true);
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
      stillFrames = 0; // resizing empties the canvas
      // The floating controller panel covers the left of the stage: centre the view in what is left.
      let inset = 0;
      if (!padPanel.hidden && getComputedStyle(padPanel).position === "absolute") {
        inset = padPanel.offsetLeft + padPanel.offsetWidth;
        if (width - inset < 240) inset = 0;
      }
      // Mechanisms: steps on top, explanation at the bottom, and the picture in between.
      const clean = document.body.classList.contains("clean"),
        steps = isMech(demo) && demo !== "cables" && !clean,
        above = steps ? Math.min(height * 0.25, phone() ? 104 : 84) : 0,
        strip = steps && !demoPanel.hidden ? demoPanel.offsetHeight : handsOn && !clean ? $("manualHUD").offsetHeight + 20 : 0,
        below = Math.min(height * 0.4, strip),
        free = width - inset,
        tall = height - above - below;
      camera.aspect = free / tall;
      if (inset || above || below) camera.setViewOffset(free, tall, -inset, -above, width, height);
      else camera.clearViewOffset();
      camera.updateProjectionMatrix();
      clampDemoPanel();
    }
    const padPanel = $("padPanel");
    new ResizeObserver(resize).observe(stage);
    new ResizeObserver(resize).observe(padPanel);
    new ResizeObserver(resize).observe(demoPanel);
    new ResizeObserver(resize).observe($("manualHUD"));
    resize();
    function boundsVisible() {
      if (pocketOnly) return boxOf(carriageFrame);
      const b = new THREE.Box3();
      for (const p of parts) if (p.g.visible) b.union(boxOf(p.g));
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
        const each = 14 / parts.length,
          l = (t - 3) % each;
        active = Math.floor((t - 3) / each);
        pulse = ease(l / 0.35) * ease((each - l) / 0.4);
      } else if (t >= 17 && t < 20) amount = easeOut((t - 17) / 3);
      else if (t >= 20 && t < 22) amount = 1;
      else if (t >= 22) amount = 1 - easeOut((t - 22) / 3);
      for (let i = 0; i < parts.length; i++)
        parts[i].g.position
          .copy(parts[i].offset)
          .multiplyScalar(amount)
          .addScaledVector(parts[i].pull, i === active ? pulse : 0);
      viewYaw = 0.8 + (Math.PI * 2 * t) / 25;
      viewPitch = 0.49;
      const p = parts[active];
      $("demoTitle").textContent = p ? p.name : amount > 0.03 ? "Exploded assembly" : "Complete robot";
      $("demoText").textContent = p
        ? p.lines.join(" ")
        : amount > 0.03
          ? "All nine modules separate and reassemble."
          : "Drawing-based mechanical reconstruction; inferred assembly placement.";
      $("hudAction").textContent = $("demoTitle").textContent;
      $("demoStats").textContent = "9 functional assemblies · " + records.length + " modeled components";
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
    const stillView = new THREE.Matrix4(),
      stillLens = new THREE.Matrix4();
    const close = (a, b) => a.elements.every((v, i) => Math.abs(v - b.elements[i]) < 1e-4);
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
          if (demo === "film" || (isMech(demo) && demo !== "cables")) elapsed %= duration;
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
        if (demo === "cables") cableFrame(elapsed);
        else if (isMech(demo)) {
          if (demo === "reload") applyDemo(demo, elapsed);
          mechFrame(demo, elapsed);
        } else if (demo) {
          lastDemoState = applyDemo(demo, elapsed);
          hud(lastDemoState);
        } else if (free) {
          if (free.lab) lab.tick?.(dt);
          else {
            if (fdInputBlocked()) fdClearKeys();
            fdUpdate(dt, realDt);
          }
        } else updateManual(dt);
      }
      if (demo) {
        const d = durations[demo];
        $("clock").textContent = `${elapsed.toFixed(1).padStart(4, "0")} / ${d.toFixed(1)}`;
        $("scrub").value = Math.round((elapsed / d) * 1000);
        $("demoProgress").style.width = (elapsed / d) * 100 + "%";
      }
      syncJoints();
      root.updateMatrixWorld(true);
      for (const r of stringSegments)
        r.o.visible = !pocketOnly && explodeAmount < 0.03 && (!isolated || isolated.id === "shooter");
      fieldGroup.updateMatrixWorld();
      watchPace(realDt);
      const batchesMoved = syncBatches();
      const moved = sceneMoved() || batchesMoved;
      const robotBox = boundsVisible();
      let target = robotBox.getCenter(V()),
        distance;
      if (soloRecord) {
        const b = new THREE.Box3().setFromObject(soloGroup);
        target = b.getCenter(V());
        distance = fitDistance(b, target) * 0.94;
      } else if (ledView && free) {
        const b = ledBounds();
        b.expandByPoint(root.localToWorld(V(5, 13, -13)));
        target = b.getCenter(V());
        distance = fitDistance(b, target) * 1.25;
      } else if (mode === "field") {
        sceneBox.set(F(-1.5, -12, -0.25), F(74.5, 109, 25));
        target = sceneBox.getCenter(V());
        distance = fitDistance(sceneBox, target);
      } else if (demo === "cables" && cableView) {
        if (cableView.near) {
          target = cableView.at.clone();
          distance = cableView.near / Math.min(1, camera.aspect * (cables.show.visible ? 0.8 : 1.15));
        } else distance = fitDistance(robotBox, target) * 0.84;
      } else if (mechBox) {
        target = mechBox.getCenter(V());
        distance = fitDistance(mechBox, target) * 1.04;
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
        const b = picked.bounds.clone().applyMatrix4(placeOf(picked));
        target = b.getCenter(V());
        distance = Math.max(fitDistance(b, target) * 1.6, 3.5);
      } else if (selected && !demo && !exploded && !isolated) {
        const b = boxOf(selected.g);
        target = b.getCenter(V());
        distance = fitDistance(b, target) * 1.13;
      } else if (film && film.active >= 0) {
        const p = parts[film.active],
          b = boxOf(p.g);
        target.lerp(b.getCenter(V()), film.pulse * 0.7);
        distance = mix(fitDistance(robotBox, target), fitDistance(b, b.getCenter(V())) * 1.45, film.pulse);
      } else distance = fitDistance(robotBox, target) * 1.065;
      if (picked && picked.module.g.visible && !soloRecord) {
        highlightBox.copy(picked.bounds).applyMatrix4(placeOf(picked));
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
      // A picture where nothing moves is refreshed 10 times a second instead of 60.
      const still = !moved && !(demo && !paused) && !free && close(stillView, camera.matrixWorld) && close(stillLens, camera.projectionMatrix);
      stillFrames = still ? stillFrames + 1 : 0;
      stillView.copy(camera.matrixWorld);
      stillLens.copy(camera.projectionMatrix);
      if (stillFrames < 20 || stillFrames % 6 === 0) renderer.render(scene, camera);
      drawLabels(
        soloRecord || isolated ? null : film?.active >= 0 ? parts[film.active] : selected,
        !soloRecord && (film ? film.amount > 0.05 : explodeAmount > 0.05),
      );
      drawFieldLabels();
      drawCableNotes();
    }
    function drawCableNotes() {
      const on = demo === "cables" && cables.show.visible;
      for (const n of cables.notes) {
        const a = on && project(cables.show.localToWorld(n.p.clone()));
        n.el.hidden = !a || !a.ok;
        if (!a) continue;
        n.el.classList.toggle("left", n.side < 0);
        n.el.style.transform = `translate(${a.x}px, ${a.y}px)`;
      }
    }
    scene.add(sun.target);
    reset();
    syncManualUI();
    if (phone()) setFieldLabels(false);
    for (const [key, id] of Object.entries(demoButtons)) window.robotLabUI.markDemo(id, durations[key]);
    if (new URLSearchParams(location.search).get("reels") === "1")
      $("portrait").setAttribute("aria-pressed", "true");
    loading.hidden = true;
    requestAnimationFrame(animate);
    // Exposed inspection/test interface: functions can be exercised with console or automated checks.
    ledReady();
    window.robotLab = {
      bluePreview,
      receiver,
      carriageSeat,
      shooterCarriage,
      carriageFrame,
      railFrame,
      feedPose,
      carryPhase,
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
      syncBatches,
      lab: Object.assign(lab, {
        start: labStart,
        move: labMove,
        field: labField,
        fire: labFire,
        frame: labFrame,
        load: (spot) => fdLoad(!!spot, spot ? F(spot.x, spot.z, bagDims.halfHeight / U) : undefined),
        setLed: labLed,
        ledView: labLedView,
        setBattery: (v) => (fdBattery = v),
        cables,
        drawBrain,
        brainCanvas,
        exit: fdExit,
        getState: () => free,
        getMode: () => mode,
        setMode,
        fieldPoint: F,
        toField: (p) => ({ x: fieldX(p), z: fieldZ(p) }),
        focus: (point) => (free ? (panOffset.set(0, 0, 0), (desiredYaw = point.yaw), (desiredPitch = point.pitch)) : 0),
      }),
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
      setGate,
      setBulge,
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
          intakeFlaps: records.filter((r) => /^Intake Flap/.test(r.name)).length,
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
