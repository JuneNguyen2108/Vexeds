/* VEX IQ C++ in the browser. Compiles the C++ subset used by VEXcode IQ programs to JavaScript generators:
   lexer with macros → typed parser → code. Every wait() becomes a yield, so a scheduler can run the program
   in step with the robot simulation. No robot code lives here: devices are supplied by the runtime. */
"use strict";
(() => {
  class CppError extends Error {
    constructor(message, line, col = 1) {
      super(message);
      this.line = line;
      this.col = col;
    }
  }
  const TYPE_WORDS = new Set(
    "void bool char short int long float double unsigned signed size_t int32_t uint32_t int8_t uint8_t int16_t uint16_t auto".split(" "),
  );
  const DEVICE_TYPES = new Set("brain controller motor motor_group drivetrain inertial touchled thread task timer".split(" "));
  const UNSUPPORTED = new Set(
    "class struct union template goto try catch throw new delete typedef namespace operator virtual public private protected".split(" "),
  );
  const KEYWORDS = new Set(
    "if else for while do return break continue switch case default const static enum using true false nullptr sizeof extern inline volatile constexpr static_cast".split(" "),
  );
  /* ---------- lexer ---------- */
  const PUNCT = [
    "<<=", ">>=", "...", "::", "->", "++", "--", "<<", ">>", "<=", ">=", "==", "!=", "&&", "||", "+=", "-=", "*=", "/=", "%=", "&=", "|=", "^=",
    "+", "-", "*", "/", "%", "=", "<", ">", "!", "~", "&", "|", "^", "?", ":", ";", ",", ".", "(", ")", "[", "]", "{", "}", "#", "\\",
  ];
  const ESC = { n: "\n", t: "\t", r: "\r", 0: "\0", "\\": "\\", "'": "'", '"': '"', a: "", b: "" };
  function lex(src) {
    const out = [],
      n = src.length;
    let i = 0,
      line = 1,
      bol = 0,
      fresh = true;
    const push = (t, v, s, extra) => {
      out.push({ t, v, pos: s, end: i, line, col: s - bol + 1, fresh, ...extra });
      fresh = false;
    };
    while (i < n) {
      const c = src[i];
      if (c === "\n") {
        out.push({ t: "nl", line, pos: i, end: i + 1 });
        i++;
        line++;
        bol = i;
        fresh = true;
        continue;
      }
      if (c === "\\" && /^\\[ \t\r]*\n/.test(src.slice(i, i + 40))) {
        i = src.indexOf("\n", i) + 1;
        line++;
        bol = i;
        continue;
      }
      if (/\s/.test(c) || c === "\ufeff") {
        i++;
        continue;
      }
      if (c === "/" && src[i + 1] === "/") {
        while (i < n && src[i] !== "\n") i++;
        continue;
      }
      if (c === "/" && src[i + 1] === "*") {
        const e = src.indexOf("*/", i + 2);
        if (e < 0) throw new CppError("This /* comment is never closed with */.", line, i - bol + 1);
        for (; i < e + 2; i++)
          if (src[i] === "\n") {
            line++;
            bol = i + 1;
          }
        continue;
      }
      const s = i;
      if (/[A-Za-z_]/.test(c)) {
        while (i < n && /\w/.test(src[i])) i++;
        push("id", src.slice(s, i), s);
        continue;
      }
      if (/\d/.test(c) || (c === "." && /\d/.test(src[i + 1] || ""))) {
        const m = /^(0[xX][\da-fA-F]+|0[bB][01]+|(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)([uUlLfF]*)/.exec(src.slice(i, i + 64));
        i += m[0].length;
        if (/[\w.]/.test(src[i] || ""))
          throw new CppError(`"${src.slice(s, i + 1)}" is not a valid number.`, line, s - bol + 1);
        const hex = /^0[xXbB]/.test(m[1]),
          real = !hex && (/[.eE]/.test(m[1]) || /[fF]/.test(m[2]));
        push("num", Number(m[1]), s, { real });
        continue;
      }
      if (c === '"' || c === "'") {
        let v = "";
        i++;
        while (i < n && src[i] !== c) {
          if (src[i] === "\n") throw new CppError(`This text is missing its closing ${c}.`, line, s - bol + 1);
          if (src[i] === "\\") {
            i++;
            v += ESC[src[i]] ?? src[i];
          } else v += src[i];
          i++;
        }
        if (i >= n) throw new CppError(`This text is missing its closing ${c}.`, line, s - bol + 1);
        i++;
        push(c === '"' ? "str" : "chr", v, s);
        continue;
      }
      const p = PUNCT.find((q) => src.startsWith(q, i));
      if (!p) throw new CppError(`Unexpected character "${c}".`, line, i - bol + 1);
      i += p.length;
      push("p", p, s);
    }
    out.push({ t: "nl", line, pos: n, end: n });
    return out;
  }
  /* ---------- preprocessor: #define (object and function macros), #if / #ifdef / #else; other directives are ignored ---------- */
  function preprocess(raw, numbers = []) {
    const macros = new Map(),
      toks = [],
      ifs = []; // open #if blocks: { on: this branch is used, taken: a branch was used, outer: the code around it is used }
    const using = () => ifs.every((q) => q.on);
    /* The value of an #if line: a number or a #define name, with an optional ! and one comparison. */
    const holds = (row, t) => {
      const value = (list) => {
        if (list[0]?.v === "!") return +!value(list.slice(1));
        if (list[0]?.v === "defined") return +macros.has(list.find((q) => q.t === "id" && q.v !== "defined")?.v);
        if (list.length === 1 && list[0].t === "num") return list[0].v;
        if (list.length === 1 && list[0].t === "id") {
          const m = macros.get(list[0].v);
          if (!m) return 0;
          if (!m.params && m.body.length === 1 && m.body[0].t === "num") return m.body[0].v;
        }
        throw new CppError("The simulator only understands simple #if lines, for example #if NAME or #if NAME == 1.", t.line);
      };
      const k = row.findIndex((q) => ["==", "!=", ">", "<", ">=", "<="].includes(q.v));
      if (k < 0) return value(row) !== 0;
      const a = value(row.slice(0, k)),
        b = value(row.slice(k + 1));
      return { "==": a === b, "!=": a !== b, ">": a > b, "<": a < b, ">=": a >= b, "<=": a <= b }[row[k].v];
    };
    for (let i = 0; i < raw.length; i++) {
      const t = raw[i];
      if (t.t === "nl") continue;
      if (t.t !== "p" || t.v !== "#" || !t.fresh) {
        if (using()) toks.push(t);
        continue;
      }
      const row = [];
      for (i++; raw[i].t !== "nl"; i++) row.push(raw[i]);
      const d = row[0]?.v;
      if (["if", "ifdef", "ifndef"].includes(d)) {
        const outer = using(),
          on = outer && (d === "if" ? holds(row.slice(1), t) : macros.has(row[1]?.v) === (d === "ifdef"));
        ifs.push({ on, taken: on, outer, line: t.line });
      } else if (["elif", "else", "endif"].includes(d)) {
        const q = ifs.at(-1);
        if (!q) throw new CppError(`This #${d} has no matching #if.`, t.line);
        if (d === "endif") ifs.pop();
        else {
          q.on = q.outer && !q.taken && (d === "else" || holds(row.slice(1), t));
          q.taken ||= q.on;
        }
      } else if (!using()) continue;
      else if (d === "define") {
        const name = row[1];
        if (!name || name.t !== "id") throw new CppError("#define needs a name.", t.line);
        let k = 2,
          params = null;
        if (row[2]?.v === "(" && row[2].pos === name.end) {
          params = [];
          for (k = 3; row[k] && row[k].v !== ")"; k++) if (row[k].t === "id") params.push(row[k].v);
          k++;
        }
        const body = row.slice(k),
          lit = body.at(-1);
        macros.set(name.v, { params, body });
        // #define NAME 80 is a number the reader can change, just like const double NAME = 80;
        if (!params && lit?.t === "num" && (body.length === 1 || (body.length === 2 && body[0].v === "-")))
          numbers.push({ name: name.v, type: lit.real ? "double" : "int", value: body.length === 2 ? -lit.v : lit.v, line: t.line, pos: body[0].pos, end: lit.end, constant: true });
      } else if (d === "undef") macros.delete(row[1]?.v);
      else if (!["include", "pragma", "region", "endregion"].includes(d))
        throw new CppError(`The simulator does not support "#${d ?? ""}".`, t.line);
    }
    if (ifs.length) throw new CppError("This #if is never closed with #endif.", ifs.at(-1).line);
    const expand = (list, busy) => {
      const out = [];
      for (let i = 0; i < list.length; i++) {
        const t = list[i],
          m = t.t === "id" && !busy.has(t.v) && macros.get(t.v);
        if (!m || (m.params && list[i + 1]?.v !== "(")) {
          out.push(t);
          continue;
        }
        const args = [];
        if (m.params) {
          let depth = 0,
            cur = [];
          for (i++; i < list.length; i++) {
            const q = list[i];
            if (q.t === "p" && "([{".includes(q.v) && depth++ === 0) continue;
            if (q.t === "p" && ")]}".includes(q.v) && --depth === 0) break;
            if (q.v === "," && q.t === "p" && depth === 1) {
              args.push(cur);
              cur = [];
            } else cur.push(q);
          }
          if (i >= list.length) throw new CppError(`${t.v}( is missing its closing ).`, t.line, t.col);
          args.push(cur);
        }
        const body = [];
        for (const b of m.body) {
          const k = m.params ? m.params.indexOf(b.v) : -1;
          if (b.t === "id" && k >= 0) body.push(...(args[k] || []));
          else body.push({ ...b, line: t.line, col: t.col, macro: true });
        }
        out.push(...expand(body, new Set([...busy, t.v])));
      }
      return out;
    };
    return expand(toks, new Set());
  }
  /* ---------- types ---------- */
  const T = (k, more) => ({ k, ...more });
  const INT = T("int"),
    DBL = T("double"),
    BOOL = T("bool"),
    VOID = T("void"),
    STR = T("str");
  const isNum = (t) => t.k === "int" || t.k === "double" || t.k === "bool" || t.k === "enum";
  const isInt = (t) => t.k === "int" || t.k === "bool" || t.k === "enum";
  const typeName = (t) =>
    t.k === "ptr" ? typeName(t.of) + "*" : t.k === "arr" ? typeName(t.of) + "[]" : t.k === "str" || t.k === "cbuf" ? "text" : t.name || t.k;
  /* ---------- VEX names known to the compiler ---------- */
  const CONSTS = Object.create(null);
  const group = (type, words) => words.split(" ").forEach((w) => (CONSTS[w] = { type: T("vex", { name: type }), js: JSON.stringify(w) }));
  group("velocityUnits", "percent pct rpm dps");
  group("rotationUnits", "degrees deg turns rev");
  group("timeUnits", "msec sec seconds");
  group("directionType", "forward reverse fwd");
  group("turnType", "left right");
  group("distanceUnits", "mm cm inches");
  group("brakeType", "brake coast hold");
  group("axisType", "xaxis yaxis zaxis");
  group("color", "black white red green blue yellow orange purple cyan transparent violet blue_green yellow_green red_orange yellow_orange red_violet blue_violet none colorOff");
  for (let i = 1; i <= 12; i++) CONSTS["PORT" + i] = { type: INT, js: String(i) };
  CONSTS.M_PI = { type: DBL, js: "Math.PI" };
  CONSTS.RAND_MAX = { type: INT, js: "32767" };
  const f1 = (js) => ({ args: ["d"], ret: DBL, js: (a) => `${js}(${a[0]})` });
  const f2 = (js) => ({ args: ["d", "d"], ret: DBL, js: (a) => `${js}(${a})` });
  const bare = (o) => Object.assign(Object.create(null), o); // no inherited names such as "constructor"
  const FUNCS = bare({
    fabs: f1("Math.abs"), sqrt: f1("Math.sqrt"), sin: f1("Math.sin"), cos: f1("Math.cos"), tan: f1("Math.tan"), asin: f1("Math.asin"),
    acos: f1("Math.acos"), atan: f1("Math.atan"), floor: f1("Math.floor"), ceil: f1("Math.ceil"), round: f1("$.round"), trunc: f1("Math.trunc"),
    exp: f1("Math.exp"), log: f1("Math.log"), log10: f1("Math.log10"), fmin: f2("Math.min"), fmax: f2("Math.max"), pow: f2("Math.pow"),
    atan2: f2("Math.atan2"), hypot: f2("Math.hypot"), fmod: { args: ["d", "d"], ret: DBL, js: (a) => `(${a[0]}%${a[1]})` },
    abs: { args: ["n"], same: true, js: (a) => `Math.abs(${a[0]})` },
    min: { args: ["n", "n"], same: true, js: (a) => `Math.min(${a})` },
    max: { args: ["n", "n"], same: true, js: (a) => `Math.max(${a})` },
    srand: { args: ["d"], ret: VOID, js: (a) => `$.srand(${a[0]})` },
    rand: { args: [], ret: INT, js: () => "$.rand()" },
    strlen: { args: ["s"], ret: INT, js: (a) => `(${a[0]}).length` },
    strcmp: { args: ["s", "s"], ret: INT, js: (a) => `$.strcmp(${a})` },
  });
  for (const n of ["fabs", "sqrt", "sin", "cos", "tan", "pow", "fmin", "fmax", "floor", "ceil", "round"]) FUNCS[n + "f"] ??= FUNCS[n];
  // Method table: [min args, max args, return type, blocking?]
  const u = undefined;
  const MOTOR = {
    spin: [1, 3, VOID], stop: [0, 1, VOID], setStopping: [1, 1, VOID], setVelocity: [2, 2, VOID], setMaxTorque: [2, 2, VOID], setTimeout: [2, 2, VOID],
    setPosition: [2, 2, VOID], resetPosition: [0, 0, VOID], position: [1, 1, DBL], velocity: [1, 1, DBL], current: [0, 1, DBL], torque: [0, 1, DBL],
    temperature: [0, 1, DBL], isSpinning: [0, 0, BOOL], isDone: [0, 0, BOOL], direction: [0, 0, T("vex", { name: "directionType" })],
    spinFor: [2, 6, VOID, true], spinToPosition: [2, 5, VOID, true], setReversed: [1, 1, VOID], installed: [0, 0, BOOL], count: [0, 0, INT],
  };
  const BUTTON = { pressing: [0, 0, BOOL], pressed: [1, 1, VOID], released: [1, 1, VOID] };
  const METHODS = {
    motor: MOTOR,
    motor_group: MOTOR,
    inertial: {
      rotation: [0, 1, DBL], heading: [0, 1, DBL], angle: [0, 1, DBL], setRotation: [2, 2, VOID], setHeading: [2, 2, VOID], resetRotation: [0, 0, VOID],
      resetHeading: [0, 0, VOID], calibrate: [0, 1, VOID], startCalibration: [0, 1, VOID], isCalibrating: [0, 0, BOOL], acceleration: [1, 1, DBL],
      gyroRate: [2, 2, DBL], installed: [0, 0, BOOL],
    },
    touchled: {
      setColor: [1, 1, VOID], setBrightness: [1, 1, VOID], setBlink: [1, 3, VOID], setFade: [1, 1, VOID], on: [0, 2, VOID], off: [0, 0, VOID],
      pressing: [0, 0, BOOL], pressed: [1, 1, VOID], released: [1, 1, VOID], installed: [0, 0, BOOL],
    },
    button: BUTTON,
    axis: { position: [0, 1, INT], value: [0, 0, INT], changed: [1, 1, VOID] },
    screen: {
      print: [1, 99, VOID], setCursor: [2, 2, VOID], clearScreen: [0, 1, VOID], clearLine: [0, 2, VOID], newLine: [0, 0, VOID], printAt: [3, 99, VOID],
      setPenColor: [1, 1, VOID], setFillColor: [1, 1, VOID], setFont: [1, 1, VOID], row: [0, 0, INT], column: [0, 0, INT], render: [0, 2, VOID],
    },
    battery: { capacity: [0, 1, INT], voltage: [0, 1, DBL], current: [0, 1, DBL] },
    timer: { time: [0, 1, DBL], value: [0, 0, DBL], reset: [0, 0, VOID], clear: [0, 0, VOID], system: [0, 0, INT] },
    thread: { join: [0, 0, VOID], interrupt: [0, 0, VOID], stop: [0, 0, VOID], detach: [0, 0, VOID] },
    speaker: { playSound: [1, 2, VOID], playNote: [2, 3, VOID] },
    controller: { rumble: [1, 1, VOID], installed: [0, 0, BOOL] },
    brain: { programStop: [0, 0, VOID] },
  };
  METHODS.task = METHODS.thread;
  METHODS.drivetrain = {
    driveFor: [2, 6, VOID, true], turnFor: [2, 6, VOID, true], drive: [1, 3, VOID], turn: [1, 3, VOID], stop: [0, 1, VOID], setStopping: [1, 1, VOID],
    setDriveVelocity: [2, 2, VOID], setTurnVelocity: [2, 2, VOID], setTimeout: [2, 2, VOID], isDone: [0, 0, BOOL], isMoving: [0, 0, BOOL],
  };
  for (const k of Object.keys(METHODS)) METHODS[k] = bare(METHODS[k]);
  const PROPS = {
    brain: { Screen: "screen", Battery: "battery", Timer: "timer" },
    controller: Object.fromEntries([
      ..."LUp LDown RUp RDown EUp EDown FUp FDown L3 R3".split(" ").map((b) => ["Button" + b, "button"]),
      ..."ABCD".split("").map((a) => ["Axis" + a, "axis"]),
    ]),
  };
  for (const k of Object.keys(PROPS)) PROPS[k] = bare(PROPS[k]);
  function nearest(word, list) {
    let best = null,
      score = word.length < 5 ? 2 : 3;
    const w = word.toLowerCase();
    for (const s of list) {
      const b = s.toLowerCase();
      if (Math.abs(b.length - w.length) > 2) continue;
      let row = Array.from({ length: b.length + 1 }, (_, i) => i);
      for (let i = 1; i <= w.length; i++) {
        const next = [i];
        for (let j = 1; j <= b.length; j++)
          next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (w[i - 1] === b[j - 1] ? 0 : 1));
        row = next;
      }
      if (row[b.length] < score) {
        score = row[b.length];
        best = s;
      }
    }
    return best ? ` Did you mean "${best}"?` : "";
  }
  /* ---------- parser + code generator (one pass per function body, after a pass over the declarations) ---------- */
  function compile(source, entry = "main") {
    const errors = [];
    try {
      return { ok: true, errors, ...build(source, errors, entry) };
    } catch (e) {
      if (!(e instanceof CppError)) throw e;
      errors.push({ line: e.line, col: e.col, message: e.message });
      return { ok: false, errors, constants: [], functions: [] };
    }
  }
  function build(source, errors, entry) {
    const constants = [],
      toks = preprocess(lex(source), constants),
      last = toks[toks.length - 1] || { line: 1, col: 1, end: 0 };
    toks.push({ t: "eof", v: "end of file", line: last.line, col: last.col, pos: source.length, end: source.length });
    let p = 0,
      uid = 0;
    const globals = new Map(),
      functions = new Map(),
      statics = [],
      head = [],
      fnCode = [];
    let scopes = [globals],
      fn = null,
      loops = 0,
      switches = 0;
    const peek = (k = 0) => toks[Math.min(p + k, toks.length - 1)];
    const fail = (msg, t = peek()) => {
      throw new CppError(msg, t.line, t.col);
    };
    const soft = (msg, t) => {
      if (errors.length < 12) errors.push({ line: t.line, col: t.col, message: msg });
    };
    const is = (v, k = 0) => peek(k).v === v && (peek(k).t === "p" || peek(k).t === "id");
    const eat = (v) => is(v) && (p++, true);
    const show = (t) => (t.t === "eof" ? "the end of the file" : `"${t.v}"`);
    const need = (v, why) => {
      if (eat(v)) return toks[p - 1];
      const prev = toks[p - 1] || peek();
      if (v === ";") throw new CppError(`Missing ";" at the end of this line.`, prev.line, (prev.col || 1) + (prev.end - prev.pos || 1));
      fail(`Expected "${v}"${why ? " " + why : ""} but found ${show(peek())}.`);
    };
    const find = (name) => {
      for (let i = scopes.length - 1; i >= 0; i--) if (scopes[i].has(name)) return scopes[i].get(name);
      return null;
    };
    const declare = (name, sym, t) => {
      const s = scopes[scopes.length - 1];
      if (s.has(name)) soft(`"${name}" is already declared in this block.`, t);
      s.set(name, sym);
    };
    const skipStd = () => {
      while ((is("vex") || is("std")) && peek(1).v === "::") p += 2;
    };
    const enumTypes = new Map();
    const isType = (k = 0) => {
      while ((is("vex", k) || is("std", k)) && peek(k + 1).v === "::") k += 2;
      const t = peek(k);
      if (t.t !== "id") return false;
      if (["const", "static", "constexpr", "volatile", "extern", "inline"].includes(t.v) || TYPE_WORDS.has(t.v)) return true;
      if (find(t.v)) return false;
      return enumTypes.has(t.v) || ((DEVICE_TYPES.has(t.v) || ["color", "directionType", "brakeType", "turnType"].includes(t.v)) && peek(k + 1).v !== "(" && peek(k + 1).v !== "::");
    };
    function parseType() {
      const flags = {};
      let base = null;
      for (;;) {
        skipStd();
        const t = peek();
        if (["const", "constexpr"].includes(t.v)) flags.const = true;
        else if (t.v === "static") flags.static = true;
        else if (["volatile", "extern", "inline"].includes(t.v)) {
          // no effect in the simulator
        } else if (TYPE_WORDS.has(t.v)) {
          const k = { void: VOID, bool: BOOL, char: T("char"), float: DBL, double: DBL, auto: T("auto") }[t.v] || INT;
          if (!base || (base === INT && k === DBL)) base = k;
        } else if (!base && enumTypes.has(t.v)) base = enumTypes.get(t.v);
        else if (!base && DEVICE_TYPES.has(t.v)) base = T("dev", { name: t.v });
        else if (!base && ["color", "directionType", "brakeType", "turnType"].includes(t.v)) base = T("vex", { name: t.v });
        else break;
        p++;
      }
      if (!base) fail(`Expected a type such as int or double but found ${show(peek())}.`);
      return { base, flags };
    }
    // * and & after the base type
    function declarator(base, flags) {
      let type = base,
        ref = false;
      while (is("*") || is("&") || is("const")) {
        if (eat("*")) type = type.k === "char" ? STR : T("ptr", { of: type });
        else if (eat("&")) ref = true;
        else p++;
      }
      const t = peek();
      if (t.t !== "id") fail(`Expected a name but found ${show(t)}.`);
      if (KEYWORDS.has(t.v) || TYPE_WORDS.has(t.v)) fail(`"${t.v}" is a C++ keyword and cannot be a name.`);
      p++;
      if (type.k === "char" && !is("[")) type = INT;
      return { type, ref, name: t.v, tok: t, constant: !!flags.const && type.k !== "ptr" && type.k !== "str" };
    }
    /* expressions: each returns { js, type, lv?, constant?, num? } */
    const conv = (e, to, t = peek()) => {
      const f = e.type;
      if (to.k === "auto") return e.js;
      if (to.k === "int" || to.k === "enum") {
        if (f.k === "double") return e.num !== u ? String(Math.trunc(e.num)) : `$.int(${e.js})`;
        if (f.k === "bool") return `(+(${e.js}))`;
        if (isInt(f)) return e.js;
      } else if (to.k === "double") {
        if (f.k === "bool") return `(+(${e.js}))`;
        if (isNum(f)) return e.js;
      } else if (to.k === "bool") {
        if (f.k === "bool") return e.js;
        if (isNum(f)) return `((${e.js})!==0)`;
        if (f.k === "ptr" || f.k === "str") return `(!!(${e.js}))`;
      } else if (to.k === "str") {
        if (f.k === "str" || f.k === "cbuf") return e.js;
      } else if (to.k === "vex" && f.k === "vex") {
        if (to.name === f.name) return e.js;
      } else if (to.k === "ptr" && f.k === "ptr" && f.of.k === to.of.k) return e.js;
      else if (to.k === "ptr" && f.k === "arr" && f.of.k === to.of.k) return `$.at(${e.js},0)`;
      else if (to.k === "dev" && f.k === "dev" && f.name === to.name) return e.js;
      soft(`Cannot use ${describe(f)} where ${describe(to)} is needed.`, e.tok || t);
      return e.js;
    };
    const describe = (t) => (t.k === "void" ? "a function that returns nothing" : isNum(t) ? `a number (${typeName(t)})` : typeName(t));
    const number = (e, t) => {
      if (!isNum(e.type)) soft(`This needs a number, not ${describe(e.type)}.`, e.tok || t);
      return e.type.k === "bool" ? `(+(${e.js}))` : e.js;
    };
    const PREC = {
      "||": 1, "&&": 2, "|": 3, "^": 4, "&": 5, "==": 6, "!=": 6, "<": 7, ">": 7, "<=": 7, ">=": 7, "<<": 8, ">>": 8, "+": 9, "-": 9, "*": 10, "/": 10, "%": 10,
    };
    const arith = (op, a, b, t) => {
      const x = number(a, t),
        y = number(b, t),
        int = isInt(a.type) && isInt(b.type);
      if (op === "%") {
        if (!int) soft('"%" only works with whole numbers. Use fmod() for decimals.', t);
        return { js: `$.mod(${x},${y},${t.line})`, type: INT, tok: t };
      }
      if ("&|^<<>>".includes(op)) {
        if (!int) soft(`"${op}" only works with whole numbers.`, t);
        return { js: `(${x}${op}${y})`, type: INT, tok: t };
      }
      if (!int) return { js: `(${x}${op}${y})`, type: DBL, tok: t };
      if (op === "/") return { js: `$.div(${x},${y},${t.line})`, type: INT, tok: t };
      if (op === "*") return { js: `Math.imul(${x},${y})`, type: INT, tok: t };
      return { js: `(${x}${op}${y}|0)`, type: INT, tok: t };
    };
    function binary(min) {
      let a = unary();
      for (;;) {
        const t = peek(),
          pr = t.t === "p" ? PREC[t.v] : u;
        if (!pr || pr < min) return a;
        p++;
        const b = binary(pr + 1),
          op = t.v;
        if (op === "&&" || op === "||") a = { js: `(${conv(a, BOOL, t)}${op}${conv(b, BOOL, t)})`, type: BOOL, tok: t };
        else if (pr === 6 || pr === 7) {
          const same = a.type.k === "vex" && b.type.k === "vex" && pr === 6;
          if ((a.type.k === "str" || a.type.k === "cbuf") && b.type.k !== "ptr") soft("Compare text with strcmp(), not with ==.", t);
          else if (!same) {
            number(a, t);
            number(b, t);
          }
          const x = same ? a.js : number(a, t),
            y = same ? b.js : number(b, t);
          a = { js: `(${x}${op === "==" ? "===" : op === "!=" ? "!==" : op}${y})`, type: BOOL, tok: t };
        } else a = arith(op, a, b, t);
      }
    }
    function ternary() {
      const c = binary(1),
        t = peek();
      if (!eat("?")) return c;
      const a = assign();
      need(":", 'in the "? :" choice');
      const b = assign(),
        type = isNum(a.type) && isNum(b.type) ? (a.type.k === b.type.k ? a.type : isInt(a.type) && isInt(b.type) ? INT : DBL) : a.type.k === "cbuf" ? STR : a.type;
      return { js: `(${conv(c, BOOL, t)}?${conv(a, type, t)}:${conv(b, type, t)})`, type, tok: t };
    }
    function assign() {
      const a = ternary(),
        t = peek();
      if (t.t !== "p" || !/^([-+*/%&|^]|<<|>>)?=$/.test(t.v)) return a;
      p++;
      const b = assign();
      if (!a.lv) {
        soft("The left side of = must be a variable.", t);
        return a;
      }
      if (a.constant) soft(`"${a.name}" is const, so the program cannot change it.`, t);
      if (a.type.k === "arr" || a.type.k === "cbuf") soft("An array cannot be assigned as a whole. Use snprintf() for text.", t);
      const r = t.v === "=" ? b : arith(t.v.slice(0, -1), { ...a, js: a.js }, b, t);
      return { js: `(${a.js}=${conv(r, a.type, t)})`, type: a.type, tok: t };
    }
    function expr() {
      let a = assign();
      while (is(",")) {
        p++;
        const b = assign();
        a = { ...b, js: `(${a.js},${b.js})`, lv: false };
      }
      return a;
    }
    function unary() {
      const t = peek();
      if (t.t === "p") {
        if (t.v === "-" || t.v === "+") {
          p++;
          const e = unary(),
            x = number(e, t),
            type = isInt(e.type) ? INT : DBL;
          return { js: t.v === "-" ? `(-${x})` : `(+${x})`, type, tok: t, num: e.num === u ? u : t.v === "-" ? -e.num : e.num };
        }
        if (t.v === "!") {
          p++;
          return { js: `!(${conv(unary(), BOOL, t)})`, type: BOOL, tok: t };
        }
        if (t.v === "~") {
          p++;
          return { js: `(~${number(unary(), t)})`, type: INT, tok: t };
        }
        if (t.v === "++" || t.v === "--") {
          p++;
          const e = unary();
          bump(e, t);
          return { js: `(${t.v}${e.js})`, type: e.type, tok: t };
        }
        if (t.v === "&") {
          p++;
          const e = unary();
          if (e.type.k === "fn") return e;
          if (!e.lv) soft("& needs a variable.", t);
          return { js: box(e), type: T("ptr", { of: e.type }), tok: t };
        }
        if (t.v === "*") {
          p++;
          const e = unary();
          if (e.type.k === "arr") return { js: `${e.js}[0]`, type: e.type.of, lv: true, tok: t };
          if (e.type.k !== "ptr") {
            soft("* needs a pointer.", t);
            return e;
          }
          return { js: `${e.js}.v`, type: e.type.of, lv: true, tok: t, name: "*" };
        }
        if (t.v === "(" && isType(1)) {
          p++;
          const { base } = parseType();
          let type = base;
          while (eat("*")) type = type.k === "char" ? STR : T("ptr", { of: type });
          need(")", "after the type");
          return cast(unary(), type.k === "char" ? INT : type, t);
        }
      }
      return postfix(primary());
    }
    const bump = (e, t) => {
      if (!e.lv || !isNum(e.type)) soft(`"${t.v}" needs a number variable.`, t);
      else if (e.constant) soft(`"${e.name}" is const, so the program cannot change it.`, t);
    };
    const box = (e) => `{get v(){return ${e.js}},set v(_){${e.js}=_}}`;
    const cast = (e, type, t) => {
      if (type.k === "void") return { js: `(${e.js},0)`, type: VOID, tok: t };
      return { js: `(${conv(e, type, t)})`, type, tok: t, num: e.num === u ? u : type.k === "int" ? Math.trunc(e.num) : e.num };
    };
    function callArgs() {
      const args = [];
      need("(");
      if (!is(")"))
        do {
          args.push(assign());
        } while (eat(","));
      need(")", "to close the call");
      return args;
    }
    function primary() {
      skipStd();
      const t = peek();
      if (t.t === "num") {
        p++;
        return { js: String(t.v), type: t.real ? DBL : INT, num: t.v, tok: t };
      }
      if (t.t === "str") {
        let v = "";
        while (peek().t === "str") v += toks[p++].v;
        return { js: JSON.stringify(v), type: STR, tok: t, text: v };
      }
      if (t.t === "chr") {
        p++;
        return { js: String(t.v.charCodeAt(0) || 0), type: INT, tok: t };
      }
      if (eat("(")) {
        const e = expr();
        need(")", "to close the bracket");
        return { ...e, js: `(${e.js})` };
      }
      if (t.t !== "id") fail(`Expected a value but found ${show(t)}.`);
      p++;
      if (t.v === "true" || t.v === "false") return { js: t.v, type: BOOL, tok: t };
      if (t.v === "nullptr" || t.v === "NULL") return { js: "null", type: T("ptr", { of: VOID }), tok: t };
      if (t.v === "static_cast") {
        need("<");
        const { base } = parseType();
        need(">");
        need("(");
        const e = expr();
        need(")");
        return cast(e, base, t);
      }
      if (t.v === "sizeof") {
        need("(");
        let size;
        if (isType()) {
          const { base } = parseType();
          size = { int: 4, enum: 4, double: 8, bool: 1, char: 1 }[base.k] || 4;
        } else {
          const e = expr();
          size = e.type.k === "cbuf" ? e.type.size : e.type.k === "arr" ? e.type.size * (e.type.of.k === "double" ? 8 : 4) : 4;
        }
        need(")");
        return { js: String(size), type: INT, num: size, tok: t };
      }
      if (TYPE_WORDS.has(t.v) && is("(")) {
        const a = callArgs();
        if (a.length !== 1) fail(`${t.v}( ) converts exactly one value.`, t);
        return cast(a[0], { bool: BOOL, float: DBL, double: DBL }[t.v] || INT, t);
      }
      if (UNSUPPORTED.has(t.v)) fail(`The simulator does not support "${t.v}".`, t);
      if (DEVICE_TYPES.has(t.v) && !find(t.v)) {
        if (is("::")) {
          p++;
          const m = peek();
          p++;
          const a = callArgs();
          if (m.v === "sleep") return { js: `(yield $.ms(${number(a[0], m)}))`, type: VOID, tok: t };
          fail(`Unknown function "${t.v}::${m.v}".`, m);
        }
        if (is("(")) return device(t.v, callArgs(), t);
      }
      if (t.v === "this_thread" && eat("::")) {
        const m = peek();
        p++;
        const a = callArgs();
        if (m.v !== "sleep_for") fail(`Unknown function "this_thread::${m.v}".`, m);
        return { js: `(yield $.ms(${number(a[0], m)}))`, type: VOID, tok: t };
      }
      const s = find(t.v);
      if (s && s.kind === "var")
        return {
          js: s.ref ? s.js + ".v" : s.js, type: s.type, lv: true, constant: s.constant, name: t.v, tok: t, num: s.num,
        };
      if (s && s.kind === "enum") return { js: String(s.value), type: s.type, num: s.value, tok: t };
      if (is("(")) return call(t);
      if (functions.has(t.v)) return { js: `f_${t.v}`, type: T("fn", { fn: functions.get(t.v) }), tok: t };
      if (CONSTS[t.v]) return { js: CONSTS[t.v].js, type: CONSTS[t.v].type, tok: t };
      if (["velocityUnits", "rotationUnits", "timeUnits", "directionType", "turnType", "distanceUnits", "brakeType", "axisType", "color"].includes(t.v) && eat("::")) return primary();
      const known = [...scopes.flatMap((m) => [...m.keys()]), ...functions.keys(), ...Object.keys(CONSTS), ...Object.keys(FUNCS), "wait"];
      soft(`"${t.v}" is not defined.${nearest(t.v, known)}`, t);
      return { js: "0", type: INT, lv: true, tok: t };
    }
    function device(name, args, t) {
      const a = args.map((x) => x.js);
      if (name === "motor") {
        const ok = args.length >= 1 && args.length <= 3 && isInt(args[0].type);
        if (!ok) soft("motor() needs a port, for example motor(PORT7, true).", t);
        const rev = args.length > 1 ? conv(args[args.length - 1], BOOL, t) : "false";
        return { js: `$.motor(${a[0]},${rev},${t.line})`, type: T("dev", { name }), tok: t };
      }
      if (name === "motor_group") return { js: `$.group([${a}])`, type: T("dev", { name }), tok: t };
      if (name === "drivetrain") {
        const sides = args.slice(0, 2).filter((x) => x.type.k === "dev" && ["motor", "motor_group"].includes(x.type.name));
        if (sides.length < 2 || args.length > 7) soft("drivetrain() needs the left motor and the right motor first.", t);
        return { js: `$.drivetrain(${a})`, type: T("dev", { name }), tok: t };
      }
      if (name === "touchled") return { js: `$.touchled(${a[0] ?? 0},${t.line})`, type: T("dev", { name }), tok: t };
      if (name === "thread" || name === "task") {
        if (args[0]?.type.k !== "fn") soft(`${name}() needs the name of a function.`, t);
        return { js: `$.spawn(${a[0]},${JSON.stringify(name)})`, type: T("dev", { name }), tok: t };
      }
      return { js: `$.${name}()`, type: T("dev", { name }), tok: t };
    }
    function call(t) {
      const name = t.v,
        args = callArgs(),
        list = (n, m) => {
          if (args.length < n || args.length > m)
            soft(`${name}() takes ${n === m ? n : n + " to " + m} value${m === 1 ? "" : "s"}, but this call has ${args.length}.`, t);
        };
      const f = functions.get(name);
      if (f) {
        const min = f.params.filter((q) => !q.def).length;
        list(min, f.params.length);
        const js = f.params.map((q, i) => {
          const a = args[i];
          if (!a) return q.def ? "undefined" : "0";
          if (q.ref) {
            if (!a.lv) soft(`${name}() needs a variable here because the parameter is a reference.`, a.tok);
            return box(a);
          }
          return conv(a, q.type.k === "arr" ? T("arr", q.type) : q.type, a.tok);
        });
        return { js: `(yield* f_${name}(${js}))`, type: f.ret, tok: t };
      }
      if (name === "wait") {
        list(1, 2);
        const un = args[1]?.js || '"msec"';
        return { js: `(yield $.ms(${number(args[0] || { js: "0", type: INT }, t)},${un}))`, type: VOID, tok: t };
      }
      if (name === "snprintf" || name === "sprintf") {
        const k = name === "snprintf" ? 2 : 1;
        list(k + 1, 99);
        const d = args[0];
        if (d?.type.k !== "cbuf") soft(`${name}() writes into a char array, for example char text[32].`, t);
        const size = k === 2 ? number(args[1], t) : d?.type.size || 0;
        return { js: `(${d.js}=$.cut(${size},$.fmt(${format(args.slice(k), t)})),${d.js}.length)`, type: INT, tok: t };
      }
      if (name === "printf") return { js: `$.log($.fmt(${format(args, t)}))`, type: VOID, tok: t };
      const lib = FUNCS[name];
      if (lib) {
        list(lib.args.length, lib.args.length);
        const js = lib.args.map((k, i) => (args[i] ? (k === "s" ? conv(args[i], STR, t) : number(args[i], t)) : "0")),
          type = lib.same ? (args.every((a) => isInt(a.type)) ? INT : DBL) : lib.ret;
        return { js: lib.js(js), type, tok: t };
      }
      soft(`There is no function called "${name}".${nearest(name, [...functions.keys(), ...Object.keys(FUNCS), "wait", "snprintf"])}`, t);
      return { js: "0", type: INT, tok: t };
    }
    // Checks a printf call against its format text and returns the argument list for $.fmt.
    function format(args, t) {
      const f = args[0];
      if (!f) return '""';
      if (f.text !== u) {
        const specs = f.text.match(/%%|%[-+ 0#]*\d*(?:\.\d+)?[lh]*[a-zA-Z]/g)?.filter((s) => s !== "%%") || [],
          rest = args.slice(1);
        if (specs.length !== rest.length)
          soft(`The text has ${specs.length} % slot${specs.length === 1 ? "" : "s"} but the call gives ${rest.length} value${rest.length === 1 ? "" : "s"}.`, t);
        specs.forEach((s, i) => {
          const a = rest[i],
            c = s.at(-1);
          if (!a) return;
          if (c === "s" ? a.type.k !== "str" && a.type.k !== "cbuf" : !isNum(a.type)) soft(`"${s}" does not match this value (${describe(a.type)}).`, a.tok || t);
          else if ("dixu".includes(c) && a.type.k === "double") soft(`"${s}" is for whole numbers. Use %f for a double.`, a.tok || t);
          else if ("fFeEgG".includes(c) && isInt(a.type)) soft(`"${s}" is for decimals. Use %d for a whole number.`, a.tok || t);
        });
      } else if (f.type.k !== "str" && f.type.k !== "cbuf") soft("The first value must be text in quotes.", f.tok || t);
      return args.map((a) => (a.type.k === "bool" ? `+(${a.js})` : a.js)).join(",");
    }
    function postfix(e) {
      for (;;) {
        const t = peek();
        if (t.v === "[" && t.t === "p") {
          p++;
          const i = expr();
          need("]");
          if (e.type.k !== "arr" && e.type.k !== "ptr") {
            soft("Only arrays can use [ ].", t);
            continue;
          }
          if (!isInt(i.type)) soft("An array position must be a whole number.", i.tok || t);
          e = { js: `${e.js}[$.ix(${e.js},${number(i, t)},${t.line})]`, type: e.type.of, lv: true, constant: e.constant, name: e.name, tok: t };
        } else if (t.v === "++" || t.v === "--") {
          p++;
          bump(e, t);
          e = { js: `(${e.js}${t.v})`, type: e.type, tok: t };
        } else if ((t.v === "." || t.v === "->") && t.t === "p") {
          p++;
          const m = peek();
          if (m.t !== "id") fail(`Expected a name after "${t.v}".`);
          p++;
          e = member(e, m);
        } else return e;
      }
    }
    function member(e, m) {
      const kind = e.type.k === "dev" ? e.type.name : null;
      if (!kind) fail(`"${e.name || "This value"}" has no "${m.v}".`, m);
      if (PROPS[kind]?.[m.v]) return { js: `${e.js}.${m.v}`, type: T("dev", { name: PROPS[kind][m.v] }), tok: m, name: m.v };
      const def = METHODS[kind]?.[m.v];
      if (!def) {
        const all = [...Object.keys(METHODS[kind] || {}), ...Object.keys(PROPS[kind] || {})];
        fail(`${kind} has no "${m.v}" in this simulator.${nearest(m.v, all)}`, m);
      }
      if (!is("(")) fail(`Add ( ) after ${m.v} to call it.`, m);
      const args = callArgs();
      if (args.length < def[0] || args.length > def[1])
        soft(`${m.v}() takes ${def[0] === def[1] ? def[0] : def[0] + " to " + def[1]} value${def[1] === 1 ? "" : "s"}, but this call has ${args.length}.`, m);
      let js;
      if (m.v === "print" || m.v === "printAt") {
        const k = m.v === "printAt" ? 2 : 0,
          a = args.slice(k),
          plain = a.length === 1 && isNum(a[0].type);
        js = [...args.slice(0, k).map((x) => x.js), plain ? `String(${number(a[0], m)})` : `$.fmt(${format(a, m)})`];
      } else {
        js = args.map((a) => {
          if (a.type.k === "void") soft(`Cannot use ${describe(a.type)} as a value.`, a.tok);
          if (a.type.k === "fn" && a.type.fn.params.some((q) => !q.def)) soft(`${a.type.fn.name} needs parameters, so a button cannot call it.`, a.tok);
          return a.js;
        });
        if (["pressed", "released", "changed"].includes(m.v) && args[0]?.type.k !== "fn") soft(`${m.v}() needs the name of a function, without ( ).`, m);
        const first = args[0]?.type,
          want = { setVelocity: "n", setMaxTorque: "n", setPosition: "n", spinToPosition: "n", setRotation: "n", spin: "directionType", setColor: "color", setStopping: "brakeType", stop: "brakeType" }[m.v];
        if (first && want && kind !== "thread" && (want === "n" ? !isNum(first) : first.k !== "vex" || first.name !== want))
          soft(`${m.v}() needs ${want === "n" ? "a number" : { directionType: "forward or reverse", color: "a color such as green", brakeType: "brake, coast or hold" }[want]} first.`, args[0].tok || m);
      }
      return { js: def[3] ? `(yield* ${e.js}.${m.v}(${js}))` : `${e.js}.${m.v}(${js})`, type: def[2], tok: m };
    }
    /* declarations */
    const zero = (t) => (t.k === "bool" ? "false" : isNum(t) ? "0" : t.k === "cbuf" ? '""' : t.k === "vex" ? '"black"' : "null");
    function arrayTail(d) {
      if (!eat("[")) return null;
      let size = null;
      if (!is("]")) {
        const e = ternary();
        if (e.num === u) soft("An array size must be a constant whole number.", e.tok || d.tok);
        size = Math.trunc(e.num ?? 1);
        if (size < 1 || size > 100000) soft("This array size is not possible.", d.tok);
      }
      need("]");
      if (is("[")) fail("The simulator supports arrays with one dimension only.");
      return { size };
    }
    function varDecl(base, flags, isGlobal) {
      const out = [];
      do {
        const d = declarator(base, flags);
        const arr = arrayTail(d),
          own = isGlobal || flags.static,
          js = (own ? "g_" : "v_") + d.name + (isGlobal ? "" : "_" + ++uid);
        let type = d.type,
          init = null,
          num;
        if (type.k === "void") soft("A variable cannot be void.", d.tok);
        if (arr) {
          if (type.k === "char") {
            let s = "";
            if (eat("=")) {
              if (peek().t !== "str") fail('Start a char array with text, for example "START".');
              s = primary().text;
            }
            type = T("cbuf", { size: arr.size ?? s.length + 1 });
            if (s.length >= type.size) soft(`This text needs ${s.length + 1} places but the array has ${type.size}.`, d.tok);
            init = JSON.stringify(s);
          } else {
            const vals = [];
            if (eat("=") || is("{")) {
              need("{", "to start the list");
              while (!is("}")) {
                vals.push(conv(assign(), type, d.tok));
                if (!eat(",")) break;
              }
              need("}", "to close the list");
            }
            const n = arr.size ?? vals.length;
            if (vals.length > n) soft(`This list has ${vals.length} values but the array has ${n} places.`, d.tok);
            init = `$.arr(${n},[${vals}],${zero(type)})`;
            type = T("arr", { of: type, size: n });
          }
        } else if (is("=")) {
          p++;
          const from = p,
            e = assign();
          if (type.k === "auto") type = e.type.k === "enum" ? INT : e.type;
          init = conv(e, type, d.tok);
          num = e.num;
          const lit = toks.slice(from, p);
          if (isGlobal && e.num !== u && isNum(type) && !lit.some((q) => q.macro) && (lit.length === 1 || (lit.length === 2 && lit[0].v === "-")))
            constants.push({
              name: d.name, type: type.k, value: e.num, line: d.tok.line, pos: lit[0].pos, end: lit.at(-1).end, constant: d.constant,
            });
          else if (isGlobal && type.k === "bool" && lit.length === 1 && lit[0].t === "id" && !lit[0].macro)
            constants.push({ name: d.name, type: "bool", value: lit[0].v === "true", line: d.tok.line, pos: lit[0].pos, end: lit[0].end, constant: d.constant });
          if (d.constant && num !== u) num = type.k === "int" ? Math.trunc(num) : num;
        } else if (type.k === "dev") {
          init = is("(") ? device(type.name, callArgs(), d.tok).js : device(type.name, [], d.tok).js;
        } else if (is("(")) {
          const a = callArgs();
          init = conv(a[0], type, d.tok);
        }
        if (type.k === "auto") soft('"auto" needs a starting value.', d.tok);
        // A second name for a device (motor& DL = Left) is the same object; other references need a function parameter.
        if (d.ref && (type.k !== "dev" || init === null)) fail("The simulator supports references to devices and as function parameters only.", d.tok);
        if (d.constant && init === null) soft(`"${d.name}" is const, so it needs a value here.`, d.tok);
        const sym = { kind: "var", type, js, constant: d.constant, num: d.constant ? num : u, line: d.tok.line };
        declare(d.name, sym, d.tok);
        init ??= zero(type);
        if (isGlobal) out.push(`$.line(${d.tok.line});let ${js}=${init};$.watch(${JSON.stringify(d.name)},()=>${js});`);
        else if (flags.static) {
          statics.push(`let ${js},${js}_i=false;`);
          out.push(`if(!${js}_i){${js}_i=true;${js}=${init};}`);
        } else out.push(`let ${js}=${init};`);
      } while (eat(","));
      need(";");
      return out.join("");
    }
    function enumDecl() {
      need("enum");
      eat("class");
      let type = INT;
      if (peek().t === "id" && !is("{")) {
        const t = peek();
        p++;
        type = T("enum", { name: t.v });
        enumTypes.set(t.v, type);
      }
      need("{", "to start the enum");
      let v = 0;
      while (!is("}")) {
        const t = peek();
        if (t.t !== "id") fail("Expected a name in the enum.");
        p++;
        if (eat("=")) {
          const e = ternary();
          if (e.num === u) soft("An enum value must be a constant number.", t);
          v = e.num ?? v;
        }
        declare(t.v, { kind: "enum", type, value: v++ }, t);
        if (!eat(",")) break;
      }
      need("}", "to close the enum");
      need(";");
      return "";
    }
    /* statements */
    const mark = (t) => `if($.l(${t.line}))yield $.PAUSE;`;
    const block = (body) => {
      scopes.push(new Map());
      try {
        return body();
      } finally {
        scopes.pop();
      }
    };
    function compound() {
      const open = need("{");
      return block(() => {
        let js = "{";
        while (!is("}")) {
          if (peek().t === "eof") throw new CppError('This "{" is never closed with "}".', open.line, open.col);
          js += statement();
        }
        p++;
        return js + "}";
      });
    }
    const cond = (what) => {
      need("(", `after ${what}`);
      const t = peek(),
        e = expr();
      need(")", `to close the ${what} condition`);
      return conv(e, BOOL, t);
    };
    const body = () => {
      loops++;
      try {
        return block(statement);
      } finally {
        loops--;
      }
    };
    function statement() {
      const t = peek();
      if (is("{")) return compound();
      if (eat(";")) return ";";
      if (t.t === "id") {
        switch (t.v) {
          case "if": {
            p++;
            eat("constexpr");
            const c = cond("if"),
              a = block(statement);
            let js = `${mark(t)}if(${c}){${a}}`;
            if (eat("else")) js += `else{${block(statement)}}`;
            return js;
          }
          case "while": {
            p++;
            const c = cond("while");
            return `while(true){${mark(t)}$.tick(${t.line});if(!(${c}))break;${body()}}`;
          }
          case "do": {
            p++;
            const b = body();
            if (!eat("while")) fail('A "do" loop ends with while (condition);');
            const c = cond("while");
            need(";");
            return `do{$.tick(${t.line});${b}}while(${c});`;
          }
          case "for": {
            p++;
            need("(", "after for");
            return block(() => {
              const init = is(";") ? (p++, "") : isType() ? localDecl() : `${expr().js};${need(";") && ""}`;
              const c = is(";") ? "true" : conv(expr(), BOOL, t);
              need(";", "in the for loop");
              const step = is(")") ? "" : expr().js;
              need(")", "to close the for loop");
              const first = `n_${++uid}`;
              return `{${init}let ${first}=true;while(true){${step ? `if(!${first}){${step};}${first}=false;` : ""}${mark(t)}$.tick(${t.line});if(!(${c}))break;${body()}}}`;
            });
          }
          case "return": {
            p++;
            if (eat(";")) {
              if (fn.ret.k !== "void") soft(`${fn.name}() must return ${describe(fn.ret)}.`, t);
              return `${mark(t)}return;`;
            }
            const e = expr();
            need(";");
            if (fn.ret.k === "void") {
              soft(`${fn.name}() is void, so it cannot return a value.`, t);
              return "return;";
            }
            return `${mark(t)}return ${conv(e, fn.ret, t)};`;
          }
          case "break":
          case "continue":
            p++;
            need(";");
            if (!loops && !(t.v === "break" && switches)) soft(`"${t.v}" only works inside a loop.`, t);
            return t.v + ";";
          case "switch": {
            p++;
            const e = (need("("), expr());
            need(")");
            need("{");
            switches++;
            const js = block(() => {
              let s = `${mark(t)}switch(${number(e, t)}){`;
              while (!is("}")) {
                if (peek().t === "eof") fail('This switch is never closed with "}".', t);
                if (eat("case")) {
                  s += `case ${ternary().js}:`;
                  need(":");
                } else if (eat("default")) {
                  need(":");
                  s += "default:";
                } else s += statement();
              }
              p++;
              return s + "}";
            });
            switches--;
            return js;
          }
          case "else":
            fail('This "else" has no matching "if".');
          case "enum":
            return enumDecl();
        }
        if (UNSUPPORTED.has(t.v)) fail(`The simulator does not support "${t.v}".`);
        if (isType()) return mark(t) + localDecl();
      }
      const e = expr();
      need(";");
      if (e.type.k === "fn") soft(`Add ( ) after ${t.v} to call it.`, t);
      return `${mark(t)}${e.js};`;
    }
    const localDecl = () => {
      const { base, flags } = parseType();
      return varDecl(base, flags, false);
    };
    /* top level. First pass: record every function heading, so order does not matter for messages. */
    function params() {
      const out = [];
      need("(");
      if (is("void") && peek(1).v === ")") p++;
      if (!is(")"))
        do {
          const { base, flags } = parseType();
          let k = 0;
          while (is("*", k) || is("&", k)) k++;
          if ([",", ")"].includes(peek(k).v)) {
            p += k;
            out.push({ name: "_" + out.length, type: base });
          } else {
            const d = declarator(base, flags);
            const a = arrayTail(d);
            const type = a ? (d.type.k === "char" ? STR : T("arr", { of: d.type, size: a.size ?? 0 })) : d.type;
            const q = { name: d.name, type, ref: d.ref, constant: d.constant, tok: d.tok };
            if (eat("=")) {
              q.def = p;
              ternary();
            }
            out.push(q);
          }
        } while (eat(","));
      need(")", "to close the parameter list");
      return out;
    }
    const defaults = (f) =>
      f.params
        .map((q, i) => {
          if (!q.def) return "a" + i;
          const keep = p;
          p = q.def;
          const e = ternary();
          p = keep;
          return `a${i}=${conv(e, q.type, q.tok)}`;
        })
        .join(",");
    const bodies = [];
    while (peek().t !== "eof") {
      const t = peek();
      if (eat(";")) continue;
      if (is("using")) {
        while (!is(";") && peek().t !== "eof") p++;
        need(";");
        continue;
      }
      if (is("enum") && (peek(1).v === "{" || peek(2).v === "{" || peek(1).v === "class")) {
        enumDecl();
        continue;
      }
      if (UNSUPPORTED.has(t.v)) fail(`The simulator does not support "${t.v}".`);
      if (!isType()) fail(t.v === "}" ? 'There is an extra "}" here.' : `${show(t)} cannot stand here, outside a function.`);
      const { base, flags } = parseType();
      let k = 0;
      while (["*", "&", "const"].includes(peek(k).v)) k++;
      if (peek(k + 1).v === "(" && base.k !== "dev") {
        const d = declarator(base, {}),
          ps = params(),
          old = functions.get(d.name),
          f = { name: d.name, ret: d.type, params: ps, line: d.tok.line, defined: false };
        if (globals.has(d.name)) soft(`"${d.name}" is already declared.`, d.tok);
        if (old) {
          if (old.defined && !is(";")) soft(`${d.name}() is written twice.`, d.tok);
          if (old.params.length !== ps.length) soft(`${d.name}() does not match its first declaration on line ${old.line}.`, d.tok);
          ps.forEach((q, i) => (q.def ??= old.params[i]?.def));
        }
        if (eat(";")) {
          if (!old) functions.set(d.name, f);
          continue;
        }
        functions.set(d.name, f);
        f.defined = true;
        if (!is("{")) fail(`Expected "{" to start ${d.name}().`);
        // Compile the body now: C++ also needs names to be declared before use.
        const start = peek();
        fn = f;
        const sig = defaults(f);
        const js = block(() => {
          const pre = f.params
            .map((q, i) => {
              const js = `v_${q.name}_${++uid}`;
              declare(q.name, { kind: "var", type: q.type, js, ref: q.ref, constant: q.constant, line: d.tok.line }, q.tok || d.tok);
              return `let ${js}=a${i};`;
            })
            .join("");
          return pre + compound();
        });
        f.endLine = toks[p - 1].line;
        fn = null;
        bodies.push(
          `function* f_${d.name}(${sig}){$.enter(${JSON.stringify(d.name)},${start.line});try{${js}${f.ret.k === "void" || d.name === "main" ? "" : `$.noReturn(${JSON.stringify(d.name)},${f.endLine});`}}finally{$.leave();}}f_${d.name}.title=${JSON.stringify(d.name)};`,
        );
        continue;
      }
      head.push(varDecl(base, flags, true));
    }
    for (const f of functions.values()) if (!f.defined) soft(`${f.name}() is declared but never written.`, { line: f.line, col: 1 });
    if (!functions.has("main")) soft("The program has no main() function.", last);
    if (errors.length) throw Object.assign(new CppError(errors[0].message, errors[0].line, errors[0].col), { listed: true });
    if (!functions.has(entry)) throw new CppError(`There is no ${entry}() function.`, last.line);
    const code = `"use strict";${statics.join("")}${head.join("\n")}\n${bodies.join("\n")}\nreturn f_${entry};`;
    return {
      constants,
      functions: [...functions.values()].map((f) => ({ name: f.name, line: f.line, endLine: f.endLine, params: f.params.length })),
      code,
      // `code` holds only names prefixed by this compiler (f_, g_, v_), numbers, and JSON-quoted text. Unknown
      // identifiers never reach it: they are compile errors. So user text cannot become script.
      instantiate: (rt) => new Function("$", code)(rt),
    };
  }
  const wrapped = (source, entry) => {
    const r = compile(source, entry);
    // A soft error list already contains the first error; drop the duplicate that stopped the build.
    if (!r.ok && r.errors.length > 1) {
      const e = r.errors.at(-1);
      if (r.errors.slice(0, -1).some((q) => q.line === e.line && q.message === e.message)) r.errors.pop();
    }
    r.errors.sort((a, b) => a.line - b.line);
    return r;
  };
  /* ---------- helpers every runtime needs ---------- */
  function printf(f, ...args) {
    let k = 0;
    return String(f).replace(/%(%|([-+ 0#]*)(\d*)(?:\.(\d+))?[lh]*([a-zA-Z]))/g, (m, all, flags, width, prec, c) => {
      if (all === "%") return "%";
      let v = args[k++],
        s;
      const digits = prec === undefined ? 6 : Number(prec);
      if (c === "s") s = String(v ?? "").slice(0, prec === undefined ? undefined : Number(prec));
      else if (c === "c") s = String.fromCharCode(v);
      else if ("diu".includes(c)) s = String(Math.trunc(v));
      else if (c === "x") s = (v >>> 0).toString(16);
      else if (c === "X") s = (v >>> 0).toString(16).toUpperCase();
      else if ("fF".includes(c)) s = Number.isFinite(v) ? v.toFixed(digits) : Number.isNaN(v) ? "nan" : v < 0 ? "-inf" : "inf";
      else if ("eE".includes(c)) s = v.toExponential(digits);
      else if ("gG".includes(c)) s = String(Number(v.toPrecision(digits || 1)));
      else return m;
      if (c !== "s" && c !== "c") {
        if (Object.is(v, -0) || (v < 0 && !s.startsWith("-") && Number(s) === 0)) s = "-" + s.replace("-", "");
        if (flags.includes("+") && !s.startsWith("-")) s = "+" + s;
        else if (flags.includes(" ") && !s.startsWith("-")) s = " " + s;
      }
      const w = Number(width || 0);
      if (s.length < w) {
        if (flags.includes("-")) s = s.padEnd(w);
        else if (flags.includes("0") && c !== "s") {
          const sign = /^[-+ ]/.test(s) ? s[0] : "";
          s = sign + s.slice(sign.length).padStart(w - sign.length, "0");
        } else s = s.padStart(w);
      }
      return s;
    });
  }
  /* Cooperative scheduler: one main task plus a task per button event. Time is in milliseconds of robot time. */
  class Scheduler {
    constructor() {
      this.now = 0;
      this.tasks = [];
      this.cur = null;
      this.hits = new Map();
      this.watches = new Map();
      this.breakpoints = new Set();
      this.stepping = false;
      this.paused = null;
      this.ops = 0;
      this.logs = [];
      this.PAUSE = { pause: true };
      this.seed = 1;
    }
    /* called by compiled code */
    line(n) {
      if (this.cur) this.cur.line = n;
      else this.bootLine = n;
    }
    l(n) {
      const c = this.cur;
      c.line = n;
      this.hits.set(n, (this.hits.get(n) || 0) + 1);
      if (++this.ops > 3e6) this.stuck(n);
      if (c.skip === n) {
        c.skip = 0;
        return false;
      }
      c.skip = 0;
      return this.stepping || (this.breakpoints.size > 0 && this.breakpoints.has(n));
    }
    tick(n) {
      if (++this.ops > 3e6) this.stuck(n);
    }
    stuck(n) {
      throw new CppError(`The loop on line ${n} never waits, so the Brain would freeze. Add wait(20, msec); inside the loop.`, n);
    }
    enter(name) {
      const c = this.cur;
      if (c.stack.length > 200) throw new CppError(`${name}() keeps calling itself.`, c.line);
      c.stack.push({ name, from: c.line });
    }
    leave() {
      const c = this.cur,
        f = c?.stack.pop();
      if (f) c.line = f.from;
    }
    noReturn(name, line) {
      throw new CppError(`${name}() reached its end without returning a value.`, line);
    }
    watch(name, get) {
      this.watches.set(name, get);
    }
    ms(n, unit = "msec") {
      return Math.max(0, unit === "msec" ? n : n * 1000);
    }
    int(v) {
      return Number.isFinite(v) ? Math.trunc(v) | 0 : 0;
    }
    div(a, b, line) {
      if (b === 0) throw new CppError("Division by zero.", line);
      return Math.trunc(a / b) | 0;
    }
    mod(a, b, line) {
      if (b === 0) throw new CppError("Division by zero (%).", line);
      return a % b | 0;
    }
    round(v) {
      return Math.sign(v) * Math.round(Math.abs(v));
    }
    ix(a, i, line) {
      if (a && a.length !== undefined && (i < 0 || i >= a.length))
        throw new CppError(`Position ${i} is outside the array. It has ${a.length} places, numbered 0 to ${a.length - 1}.`, line);
      return i;
    }
    at(a, i) {
      return {
        get v() {
          return a[i];
        },
        set v(x) {
          a[i] = x;
        },
      };
    }
    arr(n, vals, zero) {
      const a = new Array(n).fill(zero);
      vals.forEach((v, i) => (a[i] = v));
      return a;
    }
    cut(size, s) {
      return s.slice(0, Math.max(0, size - 1));
    }
    fmt(...a) {
      return printf(...a);
    }
    strcmp(a, b) {
      return a < b ? -1 : a > b ? 1 : 0;
    }
    srand(n) {
      this.seed = n >>> 0 || 1;
    }
    rand() {
      this.seed = (Math.imul(this.seed, 1103515245) + 12345) >>> 0;
      return (this.seed >>> 16) & 0x7fff;
    }
    log(s) {
      this.logs.push(s);
      if (this.logs.length > 200) this.logs.shift();
    }
    /* scheduling */
    spawn(f, label = "task") {
      const t = { name: f.title || label, label, wake: this.now, line: 0, stack: [], done: false, skip: 0, order: (this.count = (this.count || 0) + 1) };
      t.gen = f();
      this.tasks.push(t);
      return { join() {}, detach() {}, interrupt: () => (t.done = true), stop: () => (t.done = true) };
    }
    /** Runs every task that is due at or before `time` (ms). Returns false while paused in the debugger. */
    runUntil(time) {
      if (this.paused) return false;
      for (;;) {
        let t = null;
        for (const q of this.tasks)
          if (!q.done && q.wake <= time + 1e-9 && (!t || q.wake < t.wake || (q.wake === t.wake && q.order < t.order))) t = q;
        if (!t) break;
        this.now = Math.max(this.now, t.wake);
        this.cur = t;
        this.ops = 0;
        let r;
        try {
          r = t.gen.next();
        } catch (e) {
          t.done = true;
          if (!e.line) e.line = t.line;
          e.stackLines = [];
          this.failed = e;
          this.cur = null;
          throw e;
        }
        this.cur = null;
        if (r.done) t.done = true;
        else if (r.value === this.PAUSE) {
          this.paused = t;
          this.stepping = false;
          return false;
        } else {
          t.wake = this.now + Math.max(0, r.value);
          t.order = this.count = (this.count || 0) + 1;
          // wait(0) still gives the other tasks a turn
          if (!(r.value > 0)) t.wake = this.now + 1;
        }
      }
      this.tasks = this.tasks.filter((q) => !q.done);
      this.now = time;
      return true;
    }
    resume(step = false) {
      const t = this.paused;
      this.paused = null;
      this.stepping = step;
      if (t) t.skip = t.line;
    }
    get main() {
      return this.tasks[0] || null;
    }
  }
  const api = { compile: wrapped, printf, Scheduler, CppError, lex, KEYWORDS, TYPE_WORDS, DEVICE_TYPES, CONSTS, FUNCS };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else window.VexCpp = api;
})();
