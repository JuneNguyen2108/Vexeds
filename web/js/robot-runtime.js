/* Runs a compiled VEX IQ program against the simulated Zenith robot. It supplies the devices the program talks to
   (motors, gyro, Touch LED, screen, battery, controller) and turns motor motion into robot motion in 10 ms steps.
   `lab` is the simulator bridge (robotLab.lab). Speeds and loads are estimates, not measurements of the real robot. */
"use strict";
(() => {
  const VexCpp = typeof module !== "undefined" && module.exports ? require("./vexcpp.js") : window.VexCpp;
  const { Scheduler, CppError, printf } = VexCpp;
  const STEP = 10,
    FULL = 720, // motor speed at 100 %, degrees per second (120 rpm)
    MM_PER_REV = 200,
    UNITS_PER_DEG = MM_PER_REV / 12.7 / 360,
    // A helper puts the bag a little closer to the wall than the robot's middle, like the marked spot next to the wall.
    LOAD_OFFSET = 0.6, // inches
    ARM_TOP = 465, // motor degrees at the upper working position
    ARM_STOP = 480, // upper hard stop
    PULL_DEG = 1400, // motor degrees from released to fully drawn
    CLUTCH_DEG = 60, // reverse travel that opens the ratchet; in the test videos the bag leaves almost at once
    FIRE_MS = 110;
  // What each Smart Port is wired to on the robot, and which way that motor faces.
  const WIRING = {
    1: { part: "Intake", role: "intake", sign: 1 },
    6: { part: "L4 arm", role: "arm", sign: -1 },
    7: { part: "Left wheels", role: "left", sign: -1 },
    8: { part: "Shooter A", role: "shootA", sign: 1 },
    10: { part: "Touch LED", role: "led" },
    11: { part: "Shooter B", role: "shootB", sign: -1 },
    12: { part: "Right wheels", role: "right", sign: 1 },
  };
  const COLORS = {
    black: "#000000", none: "#000000", colorOff: "#000000", transparent: "#000000", white: "#ffffff", red: "#ff1b1b", green: "#12d64a", blue: "#1e62ff",
    yellow: "#ffd400", orange: "#ff7a00", purple: "#a22bff", cyan: "#19d3ff", violet: "#7a3cff", blue_green: "#0fc7a8", yellow_green: "#9be015",
    red_orange: "#ff4a10", yellow_orange: "#ffab00", red_violet: "#d81b7d", blue_violet: "#5a3df0",
  };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const toPct = (v, unit) => (unit === "rpm" ? v / 1.2 : unit === "dps" ? v / 7.2 : v);
  const toDeg = (v, unit) => (unit === "turns" || unit === "rev" ? v * 360 : v);
  const fromDeg = (v, unit) => (unit === "turns" || unit === "rev" ? v / 360 : v);

  /* The real motor plugged into a port: shaft speed and angle, and what it was last told to do. */
  class Shaft {
    constructor(port) {
      this.port = port;
      this.wire = WIRING[port] || null;
      this.angle = 0;
      this.speed = 0;
      this.mode = "coast"; // spin | goto | brake | hold | coast
      this.want = 0;
      this.goal = 0;
      this.torque = 100;
      this.load = 1; // set by the mechanism: speed reached / speed asked for
    }
    advance(dt, scale) {
      const top = FULL * scale * Math.min(1, 0.25 + this.torque / 80);
      let v = 0,
        tau = 0.04;
      if (this.mode === "spin") {
        v = clamp(this.want * FULL, -top, top);
        tau = 0.07;
      } else if (this.mode === "goto") {
        const e = this.goal - this.angle;
        v = clamp(e * 14, -Math.min(top, this.want * FULL), Math.min(top, this.want * FULL));
        tau = 0.05;
      } else if (this.mode === "coast") tau = 0.35;
      this.speed += (v - this.speed) * (1 - Math.exp(-dt / tau));
      if (Math.abs(this.speed) < 0.05) this.speed = 0;
      return this.speed * dt;
    }
  }
  /* The motor object in the program. Several objects may name the same port. */
  class Motor {
    constructor(rt, port, reversed) {
      this.rt = rt;
      this.shaft = rt.shaft(port);
      this.dir = reversed ? -1 : 1;
      this.zero = 0;
      this.pct = 50; // VEX default velocity
      this.stopping = "brake";
    }
    get list() {
      return [this];
    }
    spin(direction, v, unit) {
      if (v !== undefined) this.setVelocity(v, unit);
      this.spinSign = direction === "reverse" ? -1 : 1;
      this.shaft.mode = "spin";
      this.shaft.want = (this.spinSign * this.dir * clamp(this.pct, -100, 100)) / 100;
    }
    stop(mode) {
      this.shaft.mode = mode || this.stopping;
      if (this.shaft.mode === "hold") this.shaft.goal = this.shaft.angle;
    }
    setStopping(mode) {
      this.stopping = mode;
      if (["brake", "hold", "coast"].includes(this.shaft.mode)) this.stop(mode);
    }
    // On the real motor a new velocity is used by the next spin command.
    setVelocity(v, unit) {
      this.pct = toPct(v, unit);
    }
    setMaxTorque(v) {
      this.shaft.torque = clamp(v, 0, 100);
    }
    setTimeout() {}
    setReversed(on) {
      const at = this.position("degrees");
      this.dir = on ? -1 : 1;
      this.setPosition(at, "degrees");
    }
    setPosition(v, unit) {
      this.zero = this.shaft.angle * this.dir - toDeg(v, unit);
    }
    resetPosition() {
      this.setPosition(0, "degrees");
    }
    position(unit) {
      return fromDeg(this.shaft.angle * this.dir - this.zero, unit);
    }
    velocity(unit) {
      const d = this.shaft.speed * this.dir;
      return unit === "rpm" ? d / 6 : unit === "dps" ? d : d / 7.2;
    }
    current() {
      return this.shaft.mode === "coast" ? 0 : 0.1 + 0.9 * (1 - this.shaft.load);
    }
    torque() {
      return 0.4 * (1 - this.shaft.load);
    }
    temperature() {
      return 30;
    }
    installed() {
      return !!this.shaft.wire?.sign;
    }
    count() {
      return 1;
    }
    direction() {
      return this.shaft.speed * this.dir < 0 ? "reverse" : "forward";
    }
    isSpinning() {
      return this.shaft.mode === "goto" ? !this.isDone() : this.shaft.mode === "spin" && this.shaft.want !== 0;
    }
    isDone() {
      return this.shaft.mode !== "goto" || Math.abs(this.shaft.goal - this.shaft.angle) < 2;
    }
    aim(deg) {
      this.shaft.goal = (deg + this.zero) * this.dir;
      this.shaft.want = Math.abs(clamp(this.pct, -100, 100)) / 100;
      this.shaft.mode = "goto";
    }
    *spinToPosition(pos, unit, ...rest) {
      yield* move([this], [toDeg(pos, unit)], rest);
    }
    *spinFor(...a) {
      yield* spinFor([this], a);
    }
  }
  function* move(motors, goals, rest) {
    if (typeof rest[0] === "number") for (const m of motors) m.setVelocity(rest[0], typeof rest[1] === "string" ? rest[1] : "percent");
    motors.forEach((m, i) => m.aim(goals[i]));
    if (rest.at(-1) !== false) while (motors.some((m) => m.installed() && !m.isDone())) yield STEP;
  }
  function* spinFor(motors, a) {
    let sign = 1;
    if (typeof a[0] === "string") sign = a.shift() === "reverse" ? -1 : 1;
    const [amount, unit, ...rest] = a;
    if (["msec", "sec", "seconds"].includes(unit)) {
      if (typeof rest[0] === "number") for (const m of motors) m.setVelocity(rest[0], "percent");
      for (const m of motors) m.spin(sign * amount < 0 ? "reverse" : "forward");
      yield Math.abs(unit === "msec" ? amount : amount * 1000);
      for (const m of motors) m.stop();
    } else yield* move(motors, motors.map((m) => m.position("degrees") + sign * toDeg(amount, unit)), rest);
  }
  class MotorGroup {
    constructor(motors) {
      this.motors = motors;
      for (const name of ["spin", "stop", "setStopping", "setVelocity", "setMaxTorque", "setTimeout", "setReversed", "setPosition", "resetPosition"])
        this[name] = (...a) => motors.forEach((m) => m[name](...a));
      for (const name of ["position", "velocity", "current", "torque", "temperature", "direction"]) this[name] = (...a) => motors[0]?.[name](...a) ?? 0;
    }
    installed() {
      return this.motors.every((m) => m.installed());
    }
    count() {
      return this.motors.length;
    }
    isSpinning() {
      return this.motors.some((m) => m.isSpinning());
    }
    isDone() {
      return this.motors.every((m) => m.isDone());
    }
    *spinToPosition(pos, unit, ...rest) {
      yield* move(this.motors, this.motors.map(() => toDeg(pos, unit)), rest);
    }
    *spinFor(...a) {
      yield* spinFor(this.motors, a);
    }
  }
  /* drivetrain(left, right, wheel travel, track width, wheel base, unit, gear ratio), as in VEXcode. A turn uses the
     diagonal of track width and wheel base, because the wheels run on a circle through the four corners. */
  const MM = { mm: 1, cm: 10, inches: 25.4 };
  class Drivetrain {
    constructor(left, right, travel = 200, track = 173, base = 76, unit = "mm", gear = 1) {
      this.motors = [left, right].flatMap((m) => m.motors || [m]);
      this.sides = [left, right].flatMap((m, i) => (m.motors || [m]).map(() => (i ? -1 : 1)));
      this.perMm = (360 * gear) / (travel * MM[unit]);
      this.perDeg = (Math.PI * Math.hypot(track, base) * gear) / travel;
      this.pct = { drive: 50, turn: 50 };
    }
    setDriveVelocity(v, unit) {
      this.pct.drive = toPct(v, unit);
    }
    setTurnVelocity(v, unit) {
      this.pct.turn = toPct(v, unit);
    }
    setStopping(mode) {
      for (const m of this.motors) m.setStopping(mode);
    }
    setTimeout() {}
    stop(mode) {
      for (const m of this.motors) m.stop(mode);
    }
    isDone() {
      return this.motors.every((m) => m.isDone());
    }
    isMoving() {
      return this.motors.some((m) => m.isSpinning());
    }
    run(kind, sign, v, unit) {
      this.motors.forEach((m, i) => m.spin(sign * (kind === "turn" ? this.sides[i] : 1) < 0 ? "reverse" : "forward", v ?? this.pct[kind], v === undefined ? "percent" : unit));
    }
    drive(direction, v, unit) {
      this.run("drive", direction === "reverse" ? -1 : 1, v, unit);
    }
    turn(direction, v, unit) {
      this.run("turn", direction === "left" ? -1 : 1, v, unit);
    }
    *driveFor(...a) {
      const sign = typeof a[0] === "string" && a.shift() === "reverse" ? -1 : 1,
        [distance, unit, ...rest] = a;
      yield* this.go("drive", sign * distance * (MM[unit] || 1) * this.perMm, rest);
    }
    *turnFor(...a) {
      const sign = typeof a[0] === "string" && a.shift() === "left" ? -1 : 1,
        [angle, unit, ...rest] = a;
      yield* this.go("turn", sign * toDeg(angle, unit) * this.perDeg, rest);
    }
    *go(kind, deg, rest) {
      for (const m of this.motors) m.setVelocity(this.pct[kind], "percent");
      yield* move(this.motors, this.motors.map((m, i) => m.position("degrees") + deg * (kind === "turn" ? this.sides[i] : 1)), rest);
    }
  }
  class Screen {
    constructor() {
      this.clearScreen();
    }
    clearScreen() {
      this.rows = Array.from({ length: 12 }, () => "");
      this.r = 1;
      this.c = 1;
      this.dirty = true;
    }
    setCursor(r, c) {
      this.r = clamp(Math.trunc(r), 1, 12);
      this.c = clamp(Math.trunc(c), 1, 80);
    }
    print(text) {
      const parts = String(text).split("\n");
      parts.forEach((s, i) => {
        if (i) this.newLine();
        const row = this.rows[this.r - 1].padEnd(this.c - 1);
        this.rows[this.r - 1] = (row.slice(0, this.c - 1) + s + row.slice(this.c - 1 + s.length)).slice(0, 80);
        this.c += s.length;
      });
      this.dirty = true;
    }
    printAt(x, y, text) {
      this.setCursor(1 + Math.floor(y / 14), 1 + Math.floor(x / 6));
      this.print(text);
    }
    newLine() {
      this.setCursor(this.r + 1, 1);
    }
    clearLine(row) {
      this.rows[(typeof row === "number" ? clamp(Math.trunc(row), 1, 12) : this.r) - 1] = "";
      this.dirty = true;
    }
    row() {
      return this.r;
    }
    column() {
      return this.c;
    }
    setPenColor() {}
    setFillColor() {}
    setFont() {}
    render() {}
  }
  class Timer {
    constructor(rt) {
      this.rt = rt;
      this.t0 = 0;
    }
    time(unit) {
      const ms = this.rt.now - this.t0;
      return unit === "sec" || unit === "seconds" ? ms / 1000 : ms;
    }
    value() {
      return this.time("sec");
    }
    system() {
      return Math.round(this.rt.now);
    }
    reset() {
      this.t0 = this.rt.now;
    }
    clear() {
      this.reset();
    }
  }
  class Edge {
    constructor(rt, read, label) {
      this.rt = rt;
      this.read = read;
      this.label = label;
      this.was = false;
      this.downs = [];
      this.ups = [];
      rt.edges.push(this);
    }
    pressing() {
      return this.read();
    }
    pressed(f) {
      this.downs.push(f);
    }
    released(f) {
      this.ups.push(f);
    }
    poll() {
      const now = this.read();
      if (now === this.was) return;
      this.was = now;
      for (const f of now ? this.downs : this.ups) this.rt.spawn(f, this.label);
    }
  }

  class RobotRuntime extends Scheduler {
    /** options: battery (0–100), drift ([left, right] ground travel factors), autoStart (touch the LED), autoLoad, loadZ (field inches) */
    constructor(lab, pad, options = {}) {
      super();
      this.lab = lab;
      this.pad = pad;
      this.options = { battery: 100, drift: [1, 1], autoStart: true, autoLoad: false, loadZ: 80, ...options };
      this.shafts = new Map();
      this.edges = [];
      this.screen = new Screen();
      this.led = { color: "#000000", brightness: 1 };
      this.ledUntil = 0;
      this.time = 0;
      this.notes = [];
      this.script = [];
      this.trace = [];
      this.stats = { distance: 0, shots: 0, armTop: 0, blocked: 0, weak: 0, bump: 0 };
      this.armDeg = 0;
      this.wind = 0;
      this.back = 0;
      this.fireT = -1;
      this.open = false;
      this.wl = this.wr = this.drive = 0;
      this.moved = 0;
      this.halted = false;
      this.gyroZero = 0;
      this.gyroBusy = 0;
      this.gyroDrift = 0;
      this.nextLoad = 0;
    }
    /** ready: true = as after the start-up routine; false = as when the robot is first switched on */
    place({ ready = true, ...start }) {
      this.armDeg = ready ? 0 : 30;
      this.wind = ready ? PULL_DEG : 0;
      if (start.arm) this.armDeg = start.arm * ARM_TOP;
      const s = this.lab.start({ ...start, arm: this.armDeg / ARM_TOP, pull: this.wind / PULL_DEG });
      this.yaw0 = s.yaw;
      this.from = { ...this.lab.toField(s.p), yaw: s.yaw };
      this.gyroZero = 0;
      this.showLed();
      this.record();
      return s;
    }
    shaft(port) {
      if (!this.shafts.has(port)) this.shafts.set(port, new Shaft(port));
      return this.shafts.get(port);
    }
    role(name) {
      for (const s of this.shafts.values()) if (s.wire?.role === name) return s;
      return null;
    }
    note(text, line) {
      if (this.notes.at(-1)?.text === text) return;
      this.notes.push({ t: this.time, text, line });
      if (this.notes.length > 60) this.notes.shift();
    }
    /* devices created by the program */
    motor(port, reversed, line) {
      if (port < 1 || port > 12) throw new CppError(`The Brain has ports 1 to 12. There is no port ${port}.`, line);
      const w = WIRING[port];
      if (!w?.sign) this.note(`Port ${port} has no motor plugged in${w ? ` (it holds the ${w.part})` : ""}, so this motor cannot move.`, line);
      return new Motor(this, port, reversed);
    }
    group(motors) {
      return new MotorGroup(motors);
    }
    drivetrain(...a) {
      return new Drivetrain(...a);
    }
    touchled(port, line) {
      if (port !== 10) this.note(`Port ${port} has no Touch LED. It is plugged into port 10.`, line);
      const real = port === 10,
        rt = this;
      const set = (color) => {
        if (!real) return;
        rt.led.color = COLORS[color] || "#000000";
        rt.ledName = color;
        rt.showLed();
      };
      const edge = new Edge(
        this,
        () => {
          if (!real) return false;
          // A helper touches the LED half a second after the program starts to wait for it.
          if (rt.options.autoStart && !rt.touched && rt.cur) {
            rt.touched = true;
            rt.ledFrom = rt.now + 500;
            rt.ledUntil = rt.now + 750;
          }
          return rt.ledPressed();
        },
        "Touch LED",
      );
      edge.poll = () => {
        const now = rt.ledPressed();
        if (now !== edge.was) {
          edge.was = now;
          for (const f of now ? edge.downs : edge.ups) rt.spawn(f, "Touch LED");
        }
      };
      return Object.assign(edge, {
        setColor: set,
        on: (c) => set(c || "white"),
        off: () => set("black"),
        setBrightness: (v) => {
          rt.led.brightness = clamp(v / 100, 0, 1);
          rt.showLed();
        },
        setBlink: set,
        setFade() {},
        installed: () => real,
      });
    }
    ledPressed() {
      return !!this.ledHeld || (this.now >= (this.ledFrom || 0) && this.now < this.ledUntil);
    }
    /* A finger on the LED: held until it lifts. A quick tap still lasts long enough for a 20 ms loop to see it. */
    holdLed(on) {
      if (on) {
        this.touchLed();
        this.ledUntil = this.now + 100;
      }
      this.ledHeld = on;
    }
    touchLed() {
      this.touched = true;
      this.ledFrom = this.now;
      this.ledUntil = this.now + 250;
    }
    showLed() {
      this.lab.setLed(this.led.color === "#000000" ? "#d9dde0" : this.led.color, this.led.color === "#000000" ? 0 : this.led.brightness);
    }
    inertial() {
      const rt = this;
      const read = () => rt.gyro() - rt.gyroZero;
      const set = (v) => (rt.gyroZero = rt.gyro() - v);
      return {
        rotation: (u) => fromDeg(read(), u),
        angle: (u) => fromDeg(((read() % 360) + 360) % 360, u),
        heading: (u) => fromDeg(((read() % 360) + 360) % 360, u),
        setRotation: (v, u) => void set(toDeg(v, u)),
        setHeading: (v, u) => void set(toDeg(v, u)),
        resetRotation: () => void set(0),
        resetHeading: () => void set(0),
        calibrate: () => {
          rt.gyroBusy = rt.now + 2000;
          rt.gyroDrift = 0;
          set(0);
        },
        startCalibration() {
          this.calibrate();
        },
        isCalibrating: () => rt.now < rt.gyroBusy,
        acceleration: (axis) => ({ xaxis: 0.004, yaxis: -0.006, zaxis: 0.998 })[axis] ?? 0,
        gyroRate: (axis) => (axis === "zaxis" ? -(rt.turnRate || 0) : 0),
        installed: () => true,
      };
    }
    gyro() {
      return (-(this.lab.getState().yaw - this.yaw0) * 180) / Math.PI + (this.gyroOffset || 0);
    }
    brain() {
      const rt = this;
      return {
        Screen: this.screen,
        Battery: { capacity: () => Math.round(rt.options.battery), voltage: () => 6.2 + rt.options.battery * 0.012, current: () => 0.5 },
        Timer: new Timer(this),
        programStop() {
          rt.halt();
        },
      };
    }
    timer() {
      return new Timer(this);
    }
    controller() {
      const c = {
        rumble() {},
        installed: () => true,
      };
      for (const b of Object.keys(this.pad.buttons)) c["Button" + b] = new Edge(this, () => this.pad.buttons[b], b);
      for (const a of Object.keys(this.pad.axes)) {
        let was = 0;
        const on = [];
        c["Axis" + a] = { position: () => this.pad.axes[a], value: () => this.pad.axes[a], changed: (f) => on.push(f) };
        this.edges.push({
          poll: () => {
            const v = this.pad.axes[a];
            if (v === was) return;
            was = v;
            for (const f of on) this.spawn(f, "Axis " + a);
          },
        });
      }
      return c;
    }
    /** Program over: the Brain switches every motor off. */
    halt() {
      this.halted = true;
      for (const t of this.tasks) t.done = true;
      for (const s of this.shafts.values()) s.mode = "coast";
    }
    get running() {
      return !this.halted && (this.tasks.some((t) => !t.done) || !!this.paused);
    }
    /** One 10 ms step. Returns false when the debugger is paused. */
    step() {
      const at = this.time + STEP;
      if (!this.paused && !this.midStep) {
        while (this.script.length && this.script[0].at <= this.time) {
          const s = this.script.shift();
          this.pad.set("script", s.key, s.value);
        }
        for (const e of this.edges) e.poll();
      }
      this.midStep = true;
      if (!this.halted && !this.runUntil(at)) return false;
      this.midStep = false;
      this.time = at;
      this.now = at;
      this.plant(STEP / 1000);
      if (this.time % 20 === 0) this.world(0.02);
      if (this.time % 50 === 0) this.record();
      return true;
    }
    plant(dt) {
      const o = this.options,
        scale = 0.8 + 0.2 * clamp(o.battery / 60, 0, 1),
        turn = new Map();
      for (const s of this.shafts.values()) turn.set(s, s.advance(dt, scale));
      const move = (s, f = 1) => {
        s.angle += turn.get(s) * f;
        s.load = f;
      };
      // Wheels. A blocked robot keeps some wheel slip, so its encoders still creep forward.
      const L = this.role("left"),
        R = this.role("right"),
        dl = L ? turn.get(L) * L.wire.sign : 0,
        dr = R ? turn.get(R) * R.wire.sign : 0;
      let ratio = 1;
      if (dl || dr) {
        const before = this.lab.getState().p.clone(),
          yaw = this.lab.getState().yaw;
        ratio = this.lab.move(dl * UNITS_PER_DEG * o.drift[0], dr * UNITS_PER_DEG * o.drift[1]);
        const s = this.lab.getState(),
          d = s.p.distanceTo(before);
        this.stats.distance += d / 2;
        this.moved += (s.p.x - before.x) * Math.sin(yaw) + (s.p.z - before.z) * Math.cos(yaw);
        this.turnRate = ((s.yaw - yaw) * 180) / Math.PI / dt;
        if (this.now < this.gyroBusy && Math.abs(this.turnRate) > 1) this.gyroDrift = 1.5;
        if (ratio < 0.35 && Math.abs(dl) + Math.abs(dr) > 1) this.stats.bump += dt;
      } else this.turnRate = 0;
      this.gyroOffset = (this.gyroOffset || 0) + (this.gyroDrift || 0) * dt;
      const grip = RobotRuntime.SLIP + (1 - RobotRuntime.SLIP) * ratio;
      if (L) move(L, grip);
      if (R) move(R, grip);
      this.wr += dl * grip * UNITS_PER_DEG;
      this.wl += dr * grip * UNITS_PER_DEG;
      // L4 arm: 5:1 gearing, slower going up than down, hard stops at both ends.
      const A = this.role("arm");
      if (A) {
        let d = turn.get(A) * A.wire.sign;
        const up = clamp((A.torque - 18) / 50, 0, 1);
        if (d > 0) d *= 0.6 * up;
        else d *= 0.8;
        if (A.mode === "coast" && this.armDeg > 0) d = Math.min(d, 0) - 260 * dt;
        const next = clamp(this.armDeg + d, 0, ARM_STOP),
          real = next - this.armDeg;
        A.load = turn.get(A) ? clamp(Math.abs(real / turn.get(A)), 0, 1) : 1;
        A.angle += real * A.wire.sign;
        this.armDeg = next;
        this.stats.armTop = Math.max(this.stats.armTop, next);
      }
      // Shooter: two motors on one shaft. Forward winds the bands; reverse opens the ratchet and the bands fire.
      const a = this.role("shootA"),
        b = this.role("shootB"),
        both = [a, b].filter(Boolean);
      if (both.length) {
        let d = both.reduce((q, s) => q + turn.get(s) * s.wire.sign, 0) / 2;
        const wind0 = this.wind;
        if (d > 0) {
          if (both.length < 2 || !both.every((s) => s.speed)) d *= 0.5;
          const slack = Math.min(d, this.back);
          this.back -= slack;
          if (this.back <= 0) this.open = false;
          if (this.fireT < 0) this.wind = Math.min(PULL_DEG, this.wind + d - slack);
          if (this.wind - wind0 < 1e-9 && slack <= 0) d = 0;
        } else if (d < 0) {
          this.back = Math.min(CLUTCH_DEG + 40, this.back - d);
          if (this.back >= CLUTCH_DEG && !this.open) {
            this.open = true;
            if (this.wind > 40) {
              this.fireT = 0;
              this.fireFrom = this.wind / PULL_DEG;
            }
          }
        }
        for (const s of both) {
          s.angle += d * s.wire.sign;
          s.load = turn.get(s) ? clamp(Math.abs(d / turn.get(s)), 0, 1) : 1;
        }
        this.drive += (d * Math.PI) / 180;
      }
      if (this.fireT >= 0) {
        this.fireT += dt * 1000;
        const k = clamp(this.fireT / FIRE_MS, 0, 1);
        this.wind = PULL_DEG * this.fireFrom * (1 - k) ** 2;
        if (k >= 1) {
          this.wind = 0;
          this.fireT = -1;
          this.fired = true;
        }
      }
      const I = this.role("intake");
      if (I) move(I);
      this.intakeLevel = I ? clamp((I.speed * I.wire.sign) / FULL, -1, 1) : 0;
    }
    world(dt) {
      if (this.fired) {
        this.fired = false;
        const r = this.lab.fire(this.fireFrom >= 0.97 ? 1 : 0.35 + 0.65 * this.fireFrom);
        if (r === "empty") this.note("The shooter fired without a bag.");
        else {
          this.stats.shots++;
          if (r === "blocked") {
            this.stats.blocked++;
            this.note("The shot hit the L4 cage because the arm was down.");
          } else if (this.fireFrom < 0.97) {
            this.stats.weak++;
            this.note(`Weak shot: the bands were pulled only ${Math.round(this.fireFrom * 100)}%.`);
          } else this.note("Shot fired.");
        }
      }
      if (this.options.autoLoad && this.time >= this.nextLoad) {
        this.nextLoad = this.time + 400;
        // The helper slides a bag into the robot's lane once it has backed away to shoot.
        const s = this.lab.getState(),
          p = this.lab.toField(s.p);
        if (this.stats.shots > 0 && p.z < 60 && p.x > 53 && Math.cos(s.yaw) > 0.95) this.lab.load({ x: clamp(p.x + LOAD_OFFSET, 56, 67.6), z: this.options.loadZ });
      }
      this.lab.field(dt, {
        arm: this.armDeg / ARM_TOP,
        pull: this.wind / PULL_DEG,
        release: this.open ? 1 : clamp(this.back / CLUTCH_DEG, 0, 1),
        drive: this.drive,
        intake: this.intakeLevel || 0,
        wl: this.wl,
        wr: this.wr,
        moved: this.moved,
      });
      this.moved = 0;
    }
    record() {
      const s = this.lab.getState(),
        p = this.lab.toField(s.p);
      this.trace.push({ t: this.time, x: p.x, z: p.z, yaw: s.yaw });
    }
    /** Numbers for the results table. Heading is positive to the right, like the gyro. */
    result() {
      const s = this.lab.getState(),
        p = this.lab.toField(s.p),
        dx = p.x - this.from.x,
        dz = p.z - this.from.z;
      return {
        time: this.time / 1000,
        points: s.bags.reduce((n, b) => n + b.points, 0),
        l4: s.bags.filter((b) => b.points === 16).length,
        shots: this.stats.shots,
        distance: this.stats.distance * 2.54,
        forward: (dx * Math.sin(this.from.yaw) + dz * Math.cos(this.from.yaw)) * 2.54,
        right: (-dx * Math.cos(this.from.yaw) + dz * Math.sin(this.from.yaw)) * 2.54,
        turn: (-(s.yaw - this.from.yaw) * 180) / Math.PI,
        arm: this.stats.armTop,
        pull: (this.wind / PULL_DEG) * 100,
        end: { x: p.x, z: p.z, yaw: s.yaw },
      };
    }
  }
  RobotRuntime.SLIP = 0.35;
  const api = { RobotRuntime, WIRING, STEP, ARM_TOP, PULL_DEG, COLORS, printf };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else window.RobotRuntime = api;
})();
