/* VEX IQ Controller (2nd generation) in 3D. Every button and both joysticks work with mouse, touch, keyboard or a gamepad.
   Proportions come from the labelled front and shoulder views in the VEX Library (article "Coding with the IQ (2nd gen)
   Controller"). Units: 1 = 100 px of that drawing; +X right, +Y toward the shoulder buttons, +Z out of the face. */
"use strict";
(() => {
  const BUTTONS = ["LUp", "LDown", "RUp", "RDown", "EUp", "EDown", "FUp", "FDown", "L3", "R3"];
  const AXES = ["A", "B", "C", "D"];
  const MIN_TAP = 90;
  const label = (b) => b.replace(/^([LREF])(Up|Down)$/, "$1 $2");
  /* Shared input state. Several sources can hold the same button; the pad reports the union. */
  class Pad {
    constructor() {
      this.sources = new Map();
      this.listeners = new Set();
      this.axes = { A: 0, B: 0, C: 0, D: 0 };
      this.buttons = Object.fromEntries(BUTTONS.map((b) => [b, false]));
      this.since = {};
    }
    source(name) {
      if (!this.sources.has(name)) this.sources.set(name, { axes: {}, buttons: new Set() });
      return this.sources.get(name);
    }
    set(name, key, value) {
      const s = this.source(name);
      if (AXES.includes(key)) s.axes[key] = Math.max(-100, Math.min(100, Math.round(value) || 0));
      else if (value) s.buttons.add(key);
      else s.buttons.delete(key);
      this.update(name);
    }
    clear(name) {
      if (name) this.sources.delete(name);
      else this.sources.clear();
      this.update(name);
    }
    update(name) {
      let changed = false;
      const now = performance.now();
      for (const a of AXES) {
        let v = 0;
        for (const s of this.sources.values()) if (Math.abs(s.axes[a] || 0) > Math.abs(v)) v = s.axes[a];
        if (v !== this.axes[a]) {
          this.axes[a] = v;
          changed = true;
        }
      }
      for (const b of BUTTONS) {
        const v = [...this.sources.values()].some((s) => s.buttons.has(b));
        // The programs look at the buttons every 20 ms: a very quick tap is held long enough to be seen.
        const left = MIN_TAP - (now - this.since[b]);
        if (!v && this.buttons[b] && name && name !== "script" && left > 0) {
          setTimeout(() => this.update(name), left + 1);
          continue;
        }
        if (v !== this.buttons[b]) {
          if (v) this.since[b] = now;
          this.buttons[b] = v;
          changed = true;
        }
      }
      if (changed) for (const f of this.listeners) f(name);
    }
  }
  const pad = new Pad();
  /* Keyboard: the same keys as Free Drive (W A S D, F intake, L L4 arm, Space shoot). R and X are extra jobs of the
     Driver program. Free Drive's Q (load a bag) belongs to the field, so the Code Lab handles it. */
  const KEYS = {
    KeyW: ["A", 100], KeyS: ["A", -100], KeyA: ["C", -100], KeyD: ["C", 100], ArrowUp: ["A", 100], ArrowDown: ["A", -100], ArrowLeft: ["C", -100],
    ArrowRight: ["C", 100], KeyF: ["LUp"], KeyR: ["LDown"], KeyL: ["arm"], Space: ["FUp"], KeyX: ["FDown"], KeyT: ["EUp"], KeyG: ["EDown"],
  };
  const KEY_LABEL = { LUp: "F", LDown: "R", RUp: "L", RDown: "L", FUp: "Space", FDown: "X", EUp: "T", EDown: "G", L3: "", R3: "" };
  // L is one key for two buttons: it presses R Up when the arm is down and R Down when it is up.
  let armButton = () => "RUp";
  const held = new Map();
  // A focused slider only needs the arrow keys; the letters still drive.
  const typing = (e) =>
    e.target?.type === "range" ? e.code.startsWith("Arrow") : ["INPUT", "SELECT", "TEXTAREA"].includes(e.target?.tagName) || e.target?.isContentEditable;
  function syncKeys() {
    const axes = { A: 0, C: 0 };
    for (const [name, v] of held.values()) if (v) axes[name] += v;
    for (const a of ["A", "C"]) pad.set("keys", a, Math.max(-100, Math.min(100, axes[a])));
    for (const b of BUTTONS) pad.set("keys", b, [...held.values()].some(([name]) => name === b));
  }

  function create(THREE, host, options = {}) {
    const V = (x, y, z) => new THREE.Vector3(x, y, z),
      Q = (a, t) => new THREE.Quaternion().setFromAxisAngle(a, t),
      X = V(1, 0, 0);
    const canvas = document.createElement("canvas");
    canvas.className = "padCanvas";
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", "3D VEX IQ Controller. Press its buttons and drag its joysticks. The button list below does the same.");
    host.append(canvas);
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    const scene = new THREE.Scene(),
      camera = new THREE.PerspectiveCamera(24, 1, 0.1, 60),
      body = new THREE.Group();
    scene.add(new THREE.HemisphereLight(0xffffff, 0x9aa3ad, 1.7));
    const key = new THREE.DirectionalLight(0xffffff, 2.6);
    key.position.set(-4, 7, 9);
    const rim = new THREE.DirectionalLight(0xffffff, 1);
    rim.position.set(6, 3, 4);
    scene.add(key, rim, body);
    const mat = (color, roughness = 0.6) => new THREE.MeshStandardMaterial({ color, roughness });
    const C = {
      shell: mat(0x5f6568, 0.7), plate: mat(0x8d9294, 0.65), dark: mat(0x3a3f43, 0.6), rubber: mat(0x131517, 0.55), blue: mat(0x1177bb, 0.5), light: mat(0xe9edf0, 0.5),
      metal: mat(0xb7bcc0, 0.35),
    };
    const add = (geo, m, x = 0, y = 0, z = 0, parent = body) => {
      const o = new THREE.Mesh(geo, m);
      o.position.set(x, y, z);
      parent.add(o);
      return o;
    };
    const extrude = (shape, depth, bevel = 0.05, seg = 3) =>
      new THREE.ExtrudeGeometry(shape, {
        depth: depth - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: seg, curveSegments: 18,
      }).translate(0, 0, bevel);
    /* Rounded polygon through corner points [x, y, radius] */
    const rounded = (pts, K = THREE.Shape) => {
      const s = new K(),
        n = pts.length;
      pts.forEach(([x, y, r = 0.1], i) => {
        const a = pts[(i + n - 1) % n],
          b = pts[(i + 1) % n],
          da = Math.hypot(a[0] - x, a[1] - y),
          db = Math.hypot(b[0] - x, b[1] - y),
          q = Math.min(r, da * 0.49, db * 0.49),
          p1 = [x + ((a[0] - x) * q) / da, y + ((a[1] - y) * q) / da],
          p2 = [x + ((b[0] - x) * q) / db, y + ((b[1] - y) * q) / db];
        if (i === 0) s.moveTo(...p1);
        else s.lineTo(...p1);
        s.quadraticCurveTo(x, y, ...p2);
      });
      s.closePath();
      return s;
    };
    const mirror = (pts) => pts.map(([x, y, r]) => [-x, y, r]).reverse();
    const sym = (right) => rounded([...right, ...mirror(right)]);
    // Lower shell, grips, light plate, logo panel
    const upper = [[1.98, 1.42, 0.35], [2.48, 1.05, 0.5], [2.63, 0, 0.8], [2.6, -0.75, 0.3], [0.95, -1.2, 0.3], [0.42, -1.18, 0.12], [0.3, -1.02, 0.1]];
    add(extrude(sym(upper), 1.02, 0.16, 5), C.shell, 0, 0, -1.02);
    for (const s of [-1, 1]) {
      const grip = [[2.42, 0.5, 0.4], [2.64, -0.3, 0.3], [2.64, -1.42, 0.35], [1.5, -2.38, 0.3], [1.2, -2.05, 0.25], [0.86, -1.02, 0.2], [1.2, -0.3, 0.4]];
      add(extrude(rounded(s > 0 ? grip : mirror(grip)), 1.34, 0.3, 7), C.shell, 0, 0, -1.4);
    }
    const plate = [[1.62, 1.3, 0.4], [2.38, 1.05, 0.7], [2.52, 0.4, 0.8], [2.2, -0.32, 0.55], [1.35, -0.62, 0.5], [0.78, -1.14, 0.18], [0.38, -1.12, 0.1], [0.27, -0.95, 0.08]];
    add(extrude(sym(plate), 0.14, 0.05), C.plate, 0, 0, -0.06);
    add(extrude(sym([[1.02, 1.4, 0.1], [0.72, 0.6, 0.14]]), 0.16, 0.045), C.dark, 0, 0, -0.045);
    const logo = window.IQParts?.(THREE).logo(0.34);
    if (logo) {
      add(logo.vx, C.blue, 0.02, 0.98, 0.122);
      add(logo.e, C.blue, 0.02, 0.98, 0.122);
    }
    const pill = (w, h, r) => rounded([[w / 2, h / 2, r], [w / 2, -h / 2, r], [-w / 2, -h / 2, r], [-w / 2, h / 2, r]]);
    for (const s of [-1, 1]) {
      add(new THREE.LatheGeometry([[0.84, 0], [0.8, 0.09], [0.64, 0.12], [0.56, 0.05], [0.5, -0.12]].map((p) => new THREE.Vector2(...p)), 56), C.dark, s * 1.63, 0.45, 0.07).quaternion.copy(Q(X, Math.PI / 2));
      add(new THREE.CircleGeometry(0.52, 40), C.rubber, s * 1.63, 0.45, 0.01);
      // Dark diagonal bed behind each button pair
      const bed = add(extrude(pill(0.56, 1.25, 0.27), 0.1, 0.03), C.dark, s * 0.94, -0.5, 0.01);
      bed.rotation.z = s * -0.62;
    }
    add(extrude(sym([[0.31, 0.02, 0.05], [0.23, -0.24, 0.06]]), 0.1, 0.03), C.rubber, 0, 0, 0.04);
    add(new THREE.TorusGeometry(0.055, 0.011, 8, 22, Math.PI * 1.6), C.plate, 0, -0.11, 0.142).rotation.z = 1.2 + Math.PI / 2;
    add(new THREE.BoxGeometry(0.014, 0.06, 0.008), C.plate, 0, -0.065, 0.142);
    const leds = [-0.43, -0.63].map((y) => add(extrude(pill(0.24, 0.085, 0.04), 0.05, 0.015), mat(0xe9edf0, 0.4), 0, y, 0.05));
    add(extrude(pill(0.5, 0.17, 0.08), 0.06, 0.02), C.dark, 0, -1.0, 0.03);
    // Shoulder face details: USB-C and two screw holes
    const back = (g, m, x, z, y = 1.42) => {
      const o = add(g, m, x, y, z);
      o.quaternion.copy(Q(X, -Math.PI / 2));
      return o;
    };
    back(extrude(pill(0.34, 0.14, 0.06), 0.03, 0.01), C.metal, 0.49, -0.42);
    back(extrude(pill(0.24, 0.05, 0.02), 0.034, 0.005), C.rubber, 0.49, -0.42);
    for (const x of [-0.31, 0.15]) back(new THREE.CircleGeometry(0.07, 20), C.rubber, x, -0.86, 1.428);
    /* Printed marks */
    const print = document.createElement("canvas");
    print.width = 1056;
    print.height = 560;
    {
      const c = print.getContext("2d"),
        at = (x, y) => [(x + 2.64) * 200, (1.5 - y) * 200];
      c.fillStyle = "#4b5154";
      c.textAlign = "center";
      c.textBaseline = "middle";
      const text = (t, x, y, size = 26) => {
        c.font = `600 ${size}px system-ui, sans-serif`;
        c.fillText(t, ...at(x, y));
      };
      text("B ◂▸", -1.58, 1.26 - 0.07, 22);
      text("◂▸ C", 1.64, 1.26 - 0.07, 22);
      text("▴▾ A", -0.8, 0.41);
      text("D ▴▾", 0.8, 0.41);
      text("▴▾ E", -0.6, -0.2);
      text("F ▴▾", 0.6, -0.2);
      text("L3", -1.78, -0.31, 22);
      text("R3", 1.78, -0.31, 22);
      text("⏻", -0.21, -0.43, 18);
      text("⚡", 0.21, -0.63, 18);
    }
    const printed = new THREE.CanvasTexture(print);
    printed.colorSpace = THREE.SRGBColorSpace;
    printed.anisotropy = 4;
    add(new THREE.PlaneGeometry(5.28, 2.8), new THREE.MeshBasicMaterial({ map: printed, transparent: true, depthWrite: false }), 0, 0.1, 0.086);
    /* Moving parts */
    const hot = new Map(),
      sticks = {},
      keep = (name, o, rest, press) => {
        o.traverse((m) => {
          if (m.isMesh) {
            m.material = m.material.clone();
            m.userData.control = name;
          }
        });
        hot.set(name, { o, rest: rest.clone(), press, k: 0 });
      };
    const round = (name, x, y) => {
      const g = new THREE.Group();
      add(new THREE.CylinderGeometry(0.17, 0.18, 0.16, 32).rotateX(Math.PI / 2), C.rubber, 0, 0, 0, g);
      add(new THREE.SphereGeometry(0.36, 28, 8, 0, Math.PI * 2, 0, 0.49).rotateX(Math.PI / 2), C.rubber, 0, 0, -0.238, g);
      g.position.set(x, y, 0.16);
      body.add(g);
      keep(name, g, g.position, V(0, 0, -0.07));
    };
    round("EUp", -1.08, -0.33);
    round("EDown", -0.78, -0.74);
    round("FUp", 1.07, -0.33);
    round("FDown", 0.78, -0.74);
    for (const [side, s] of [["L", -1], ["R", 1]])
      for (const [dir, z] of [["Up", -0.3], ["Down", -0.73]]) {
        const g = new THREE.Group(),
          b = add(extrude(pill(0.8, 0.36, 0.15), 0.22, 0.06), C.rubber, 0, 0, 0, g);
        b.quaternion.copy(Q(X, -Math.PI / 2));
        for (let i = -2; i <= 2; i++) add(new THREE.BoxGeometry(0.03, 0.02, 0.2), C.dark, i * 0.11, 0.222, 0, g);
        g.position.set(s * 1.52, 1.36, z);
        body.add(g);
        keep(side + dir, g, g.position, V(0, -0.09, 0));
      }
    for (const [name, s, ax, ay] of [["L3", -1, "B", "A"], ["R3", 1, "C", "D"]]) {
      const g = new THREE.Group();
      add(new THREE.CylinderGeometry(0.13, 0.2, 0.62, 24).rotateX(Math.PI / 2), C.rubber, 0, 0, 0.3, g);
      add(
        new THREE.LatheGeometry([[0, 0.05], [0.2, 0.06], [0.3, 0.11], [0.37, 0.12], [0.415, 0.08], [0.415, 0.0], [0.36, -0.06], [0, -0.06]].map((p) => new THREE.Vector2(...p)), 44).rotateX(Math.PI / 2),
        C.rubber, 0, 0, 0.66, g,
      );
      g.position.set(s * 1.63, 0.45, -0.05);
      body.add(g);
      keep(name, g, g.position, V(0, 0, -0.09));
      sticks[name] = { g, ax, ay };
    }
    /* View */
    const VIEWS = { play: [0.62, 0], front: [0, 0], top: [1.36, 0] };
    let want = [...VIEWS.play],
      now = [...want],
      dirty = true,
      hover = null,
      powered = false,
      frame = 0;
    function resize() {
      const w = Math.max(1, host.clientWidth),
        h = Math.max(1, canvas.clientHeight || host.clientHeight);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      const need = Math.max(4.9, 6.1 / camera.aspect);
      camera.position.set(0, 0, need / 2 / Math.tan((camera.fov * Math.PI) / 360));
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
      dirty = true;
      wake();
    }
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    function draw() {
      frame = 0;
      if (!canvas.isConnected || !host.clientWidth) return;
      let moving = false;
      const glide = (from, to, k = 0.3) => {
        const v = from + (to - from) * (calm ? 1 : k);
        if (Math.abs(to - v) > 0.002) {
          moving = true;
          return v;
        }
        return to;
      };
      now = now.map((v, i) => glide(v, want[i], 0.16));
      body.rotation.set(now[0], now[1], 0);
      body.position.set(0, 0.36 * Math.cos(now[0]), 0);
      for (const [name, h] of hot) {
        h.k = glide(h.k, pad.buttons[name] ? 1 : 0, 0.45);
        h.o.position.copy(h.rest).addScaledVector(h.press, h.k);
        const on = pad.buttons[name],
          axis = sticks[name],
          live = on || (axis && (pad.axes[axis.ax] || pad.axes[axis.ay]));
        h.o.traverse((m) => {
          if (!m.isMesh) return;
          m.material.emissive.setHex(live ? 0xe60000 : hover === name ? 0x4d5863 : 0);
          m.material.emissiveIntensity = live ? 0.75 : 0.6;
        });
      }
      for (const s of Object.values(sticks)) {
        const x = glide(s.x || 0, pad.axes[s.ax] / 100, 0.5),
          y = glide(s.y || 0, pad.axes[s.ay] / 100, 0.5);
        s.x = x;
        s.y = y;
        s.g.rotation.set(-y * 0.42, x * 0.42, 0);
      }
      leds[0].material.emissive.setHex(powered ? 0x13b34a : 0);
      leds[1].material.emissive.setHex(powered ? 0x13b34a : 0);
      renderer.render(scene, camera);
      dirty = false;
      if (moving) wake();
    }
    const wake = () => {
      dirty = true;
      frame ||= requestAnimationFrame(draw);
    };
    /* Pointer input */
    const ray = new THREE.Raycaster(),
      active = new Map();
    const pick = (e, grow = false) => {
      const r = canvas.getBoundingClientRect(),
        test = (dx, dy) => {
          ray.setFromCamera(new THREE.Vector2(((e.clientX + dx - r.left) / r.width) * 2 - 1, (-(e.clientY + dy - r.top) / r.height) * 2 + 1), camera);
          return ray.intersectObject(body, true)[0]?.object.userData.control || null;
        };
      let c = test(0, 0);
      // Fingers are wide: look a little around the touch point.
      if (!c && grow) for (const [dx, dy] of [[0, -9], [0, 9], [-9, 0], [9, 0]]) if ((c = test(dx, dy))) break;
      return c;
    };
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    canvas.addEventListener("pointerdown", (e) => {
      if (e.button > 0) return;
      e.preventDefault();
      const name = pick(e, e.pointerType === "touch");
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // a synthetic pointer has nothing to capture
      }
      const a = { name, x: e.clientX, y: e.clientY, view: [...want], moved: false, src: "pointer" + e.pointerId };
      active.set(e.pointerId, a);
      options.touched?.(name);
      if (name && !sticks[name]) pad.set(a.src, name, true);
      wake();
    });
    canvas.addEventListener("pointermove", (e) => {
      const a = active.get(e.pointerId);
      if (!a) {
        const h = pick(e);
        if (h !== hover) {
          hover = h;
          canvas.style.cursor = h ? "pointer" : "grab";
          options.hover?.(h);
          wake();
        }
        return;
      }
      const dx = e.clientX - a.x,
        dy = e.clientY - a.y;
      if (Math.hypot(dx, dy) > 4) a.moved = true;
      const s = sticks[a.name];
      if (s) {
        const range = Math.max(26, canvas.clientWidth * 0.085),
          len = Math.max(1, Math.hypot(dx, dy) / range);
        pad.set(a.src, s.ax, (dx / range / len) * 100);
        pad.set(a.src, s.ay, (-dy / range / len) * 100);
      } else if (!a.name) {
        want = [Math.max(-0.5, Math.min(1.55, a.view[0] + dy * 0.008)), Math.max(-1, Math.min(1, a.view[1] + dx * 0.008))];
        options.view?.(null);
        wake();
      }
    });
    const release = (e) => {
      const a = active.get(e.pointerId);
      if (!a) return;
      active.delete(e.pointerId);
      pad.clear(a.src);
      // A click on a stick without moving it is the L3 / R3 press.
      if (sticks[a.name] && !a.moved && e.type === "pointerup") {
        pad.set(a.src, a.name, true);
        setTimeout(() => pad.clear(a.src), 180);
      }
    };
    for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) canvas.addEventListener(t, release);
    canvas.addEventListener("pointerleave", () => {
      if (hover) {
        hover = null;
        options.hover?.(null);
        wake();
      }
    });
    pad.listeners.add(wake);
    new ResizeObserver(resize).observe(canvas);
    resize();
    return {
      canvas,
      wake,
      setView(name) {
        want = [...VIEWS[name]];
        wake();
      },
      setHover(name) {
        hover = name;
        wake();
      },
      setPower(on) {
        powered = on;
        wake();
      },
      controlPoint(name) {
        body.updateMatrixWorld(true);
        const p = hot.get(name).o.getWorldPosition(V(0, 0, 0)),
          top = V(0, 0, 0);
        if (sticks[name]) p.copy(hot.get(name).o.localToWorld(top.set(0, 0, 0.75)));
        p.project(camera);
        const r = canvas.getBoundingClientRect();
        return { x: r.left + ((p.x + 1) / 2) * r.width, y: r.top + ((1 - p.y) / 2) * r.height };
      },
    };
  }

  /* Keyboard and gamepad feed the pad only while `enabled()` says so. */
  let enabled = () => false;
  window.addEventListener("keydown", (e) => {
    if (!KEYS[e.code] || !enabled() || typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === "Space" && e.target?.closest?.("button, summary, a")) return;
    e.preventDefault();
    if (held.has(e.code)) return;
    const [name, v] = KEYS[e.code];
    held.set(e.code, [name === "arm" ? armButton() : name, v]);
    syncKeys();
  });
  // After a mouse click the button keeps focus, and Space would press it again instead of shooting.
  const letGo = (e) => {
    const t = e.target?.closest?.("#openPad, #padPanel button, #labBar button, #labBar select");
    if (t && enabled() && (e.type === "change" || e.detail > 0)) t.blur();
  };
  document.addEventListener("click", letGo);
  document.addEventListener("change", letGo);
  window.addEventListener("keyup", (e) => {
    if (held.delete(e.code)) syncKeys();
  });
  const dropKeys = () => {
    held.clear();
    pad.clear();
  };
  window.addEventListener("blur", dropKeys);
  document.addEventListener("visibilitychange", dropKeys);
  const GAME = { 4: "LUp", 6: "LDown", 5: "RUp", 7: "RDown", 12: "EUp", 13: "EDown", 3: "FUp", 0: "FDown", 10: "L3", 11: "R3" };
  function pollGamepad() {
    const g = enabled() && document.hasFocus() && [...(navigator.getGamepads?.() || [])].find((q) => q?.connected);
    if (!g) {
      if (pad.sources.has("gamepad")) pad.clear("gamepad");
      return false;
    }
    const v = (i, s) => (Math.abs(g.axes[i] || 0) < 0.06 ? 0 : g.axes[i] * 100 * s);
    pad.set("gamepad", "A", v(1, -1));
    pad.set("gamepad", "B", v(0, 1));
    pad.set("gamepad", "C", v(2, 1));
    pad.set("gamepad", "D", v(3, -1));
    for (const [i, b] of Object.entries(GAME)) pad.set("gamepad", b, !!g.buttons[i]?.pressed);
    return true;
  }
  window.RobotPad = { pad, create, BUTTONS, AXES, KEY_LABEL, label, pollGamepad, enableKeys: (f) => (enabled = f), get armButton() { return armButton; }, set armButton(f) { armButton = f; }, dropKeys };
})();
