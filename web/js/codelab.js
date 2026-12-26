/* Code Lab: edit the Zenith C++ programs, run them on the simulated robot, and drive with the 3D controller.
   Uses vexcpp.js (compiler), robot-runtime.js (devices), programs.js (guide), controller3d.js and robotLab.lab. */
"use strict";
(() => {
  const start = () => {
    const app = window.robotLab;
    if (!app) return; // the viewer could not start; simulator.js already shows why
    const $ = (id) => document.getElementById(id),
      { compile, KEYWORDS, TYPE_WORDS, DEVICE_TYPES, CONSTS } = window.VexCpp,
      { RobotRuntime, WIRING, STEP } = window.RobotRuntime,
      guide = window.ZenithGuide,
      sources = window.ZenithSources,
      { pad, BUTTONS, KEY_LABEL, label: nameOf } = window.RobotPad,
      THREE = window.THREE,
      lab = app.lab;
    const el = (tag, props = {}, ...kids) => {
      const n = document.createElement(tag);
      for (const [k, v] of Object.entries(props)) {
        if (k === "class") n.className = v;
        else if (k === "data") Object.assign(n.dataset, v);
        else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
        else if (k in n && k !== "list") n[k] = v;
        else n.setAttribute(k, v);
      }
      n.append(...kids.filter((q) => q != null));
      return n;
    };
    const fmt = (v, d = 0) => (Object.is(Math.round(v * 10 ** d), -0) ? 0 : v).toFixed(d);
    /* ---------- state ---------- */
    const STORE = "zenith-code-lab-1",
      PROGRAMS = ["auto", "auto4", "driver"], // Auto Route 3, Auto Route 4, Driver
      NAMES = { auto: "Auto Route 3", auto4: "Auto Route 4", driver: "Driver" },
      isAuto = (name) => name !== "driver";
    /* Route 4 shows a readable program and runs the robot's own one. Numbers that both have are passed on. */
    const twins = {};
    for (const k of PROGRAMS) if (sources[k].run) twins[k] = guide.mirror(sources[k].run, sources[k].text);
    function twinOf(program, source) {
      if (!twins[program]) return null;
      const shown = compile(source);
      let plain = source,
        run = sources[program].run;
      if (source !== sources[program].text) {
        const was = originalNumbers[program],
          moved = shown.constants.filter((c) => was.has(c.name) && was.get(c.name).value !== c.value).sort((a, b) => b.pos - a.pos);
        for (const c of moved) {
          if (!guide.NUMBERS[c.name]) return null;
          plain = plain.slice(0, c.pos) + was.get(c.name).text + plain.slice(c.end);
        }
        if (plain !== sources[program].text) return null; // other edits: the program on the screen runs itself
        const set = new Map(moved.flatMap((c) => guide.NUMBERS[c.name].map(([name, add = 0]) => [name, c.value + add])));
        for (const c of compile(run).constants.filter((q) => set.has(q.name)).sort((a, b) => b.pos - a.pos)) run = run.slice(0, c.pos) + formatNumber(c, set.get(c.name)) + run.slice(c.end);
      }
      return { ...twins[program], run };
    }
    const saved = (() => {
      try {
        return JSON.parse(localStorage.getItem(STORE)) || {};
      } catch {
        return {};
      }
    })();
    const text = (v, d) => (typeof v === "string" && v.length < 2e6 ? v : d);
    const state = {
      program: PROGRAMS.includes(saved.program) ? saved.program : "auto",
      source: Object.fromEntries(PROGRAMS.map((k) => [k, text(saved[k], sources[k].text)])),
      part: { auto: 0, auto4: 0, driver: 1 }, // the first parts that have something to run
      lang: saved.lang === "vi" ? "vi" : "en",
      tab: "",
      snippet: new Map(),
      demoPick: new Map(),
      allNumbers: false,
      why: false,
    };
    const defaults = { battery: null, balance: "tuned", loads: true, compare: true, starts: structuredClone(guide.STARTS) }; // each Auto route has its own start position
    const options = structuredClone(defaults);
    let saveTimer = 0;
    const save = () => {
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => {
        try {
          const keep = { program: state.program, lang: state.lang };
          for (const k of PROGRAMS) if (state.source[k] !== sources[k].text) keep[k] = state.source[k];
          localStorage.setItem(STORE, JSON.stringify(keep));
        } catch {
          // private mode or full storage: edits simply last until the page closes
        }
      }, 400);
    };
    const src = () => state.source[state.program];
    const original = () => sources[state.program].text;
    const originalNumbers = {};
    for (const k of PROGRAMS) originalNumbers[k] = new Map(compile(sources[k].text).constants.map((c) => [c.name, { ...c, text: sources[k].text.slice(c.pos, c.end) }]));
    let built = compile(src()),
      parts = guide.parseParts(src());
    const info = () => guide.parts[state.program];
    const part = () => parts[state.part[state.program]] || null;
    const guideOf = (p = part()) => (p && info()[p.n - 1]) || null;

    /* ---------- editor ---------- */
    const ta = $("clText"),
      view = $("clView"),
      gutter = $("clGutter"),
      editor = $("clEditor");
    let lines = [],
      blockAt = [],
      rowH = 19,
      breakpoints = Object.fromEntries(PROGRAMS.map((k) => [k, new Set()])),
      marks = { now: 0, stack: new Set(), errors: new Map() },
      drawn = "";
    const esc = (s) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
    const TOKEN = /(\/\/.*$|\/\*.*?(?:\*\/|$))|("(?:\\.|[^"\\])*"?|'(?:\\.|[^'\\])*'?)|(^\s*#\s*\w+)|(\b\d[\w.]*|\.\d+)|([A-Za-z_]\w*)/g;
    const paint = (line, inBlock) => {
      let head = "";
      if (inBlock) {
        const e = line.indexOf("*/");
        if (e < 0) return `<i class="c">${esc(line)}</i>`;
        head = `<i class="c">${esc(line.slice(0, e + 2))}</i>`;
        line = line.slice(e + 2);
      }
      let out = "",
        at = 0;
      for (const m of line.matchAll(TOKEN)) {
        out += esc(line.slice(at, m.index));
        at = m.index + m[0].length;
        const w = m[5],
          cls = m[1] ? "c" : m[2] ? "s" : m[3] ? "k" : m[4] ? "n" : KEYWORDS.has(w) ? "k" : TYPE_WORDS.has(w) || DEVICE_TYPES.has(w) ? "t" : CONSTS[w] ? "v" : /^\s*\(/.test(line.slice(at)) ? "f" : "";
        out += cls ? `<i class="${cls}">${esc(m[0])}</i>` : esc(m[0]);
      }
      return head + out + esc(line.slice(at));
    };
    function setLines() {
      lines = src().split("\n");
      blockAt = [];
      let open = false;
      for (const l of lines) {
        blockAt.push(open);
        const s = l.replace(/"(?:\\.|[^"\\])*"/g, "").replace(/\/\/.*$/, "");
        const a = s.lastIndexOf("/*"),
          b = s.lastIndexOf("*/");
        if (a > b) open = true;
        else if (b > a) open = false;
      }
      drawn = "";
    }
    function drawEditor() {
      if (!editor.offsetParent) return;
      const top = ta.scrollTop,
        a = Math.max(0, Math.floor(top / rowH) - 4),
        b = Math.min(lines.length, a + Math.ceil(ta.clientHeight / rowH) + 9),
        p = part(),
        bp = breakpoints[state.program];
      const key = [a, b, marks.now, [...marks.stack], [...marks.errors.keys()], p?.line, p?.end, [...bp], ta.clientHeight].join("|");
      view.style.transform = `translate(${-ta.scrollLeft}px, ${a * rowH - top}px)`;
      gutter.style.transform = `translateY(${a * rowH - top}px)`;
      if (key === drawn) return;
      drawn = key;
      let code = "",
        nums = "";
      for (let i = a; i < b; i++) {
        const n = i + 1,
          c = [
            marks.errors.has(n) && "err", marks.now === n && "now", marks.stack.has(n) && "call", p && n >= p.line && n <= p.end && "part",
          ].filter(Boolean).join(" ");
        code += `<div class="${c}">${paint(lines[i], blockAt[i]) || " "}</div>`;
        nums += `<div class="${c}${bp.has(n) ? " bp" : ""}" data-n="${n}">${n}</div>`;
      }
      view.innerHTML = code;
      gutter.innerHTML = nums;
    }
    const measure = () => {
      rowH = parseFloat(getComputedStyle(ta).lineHeight) || 19;
      drawn = "";
      drawEditor();
    };
    function goTo(line, smooth = false) {
      const y = Math.max(0, (line - 1) * rowH - ta.clientHeight * 0.3);
      ta.scrollTo({ top: y, left: 0, behavior: smooth ? "smooth" : "auto" });
      drawEditor();
    }
    let buildTimer = 0;
    function sourceChanged(rebuild = true) {
      setLines();
      if (rebuild) {
        clearTimeout(buildTimer);
        buildTimer = setTimeout(rebuildNow, 260);
      }
      save();
      drawEditor();
    }
    function rebuildNow() {
      clearTimeout(buildTimer);
      buildTimer = 0;
      built = compile(src());
      parts = guide.parseParts(src());
      state.part[state.program] = Math.min(state.part[state.program], Math.max(0, parts.length - 1));
      showErrors(built.errors);
      renderPart();
      renderPath();
      renderPadLabels();
      drawEditor();
    }
    /* Replaces the program text. The textarea keeps its scroll position. */
    function setSource(next, program = state.program) {
      state.source[program] = next;
      if (program !== state.program) return save();
      const top = ta.scrollTop;
      ta.value = next;
      ta.scrollTop = top;
      sourceChanged(false);
      rebuildNow();
    }
    function showErrors(list, more = "") {
      marks.errors = new Map(list.filter((e) => e.line).map((e) => [e.line, e.message]));
      const box = $("clProblems");
      box.replaceChildren(
        ...list.slice(0, 5).map((e) =>
          el("button", { type: "button", class: "clProblem", onclick: () => e.line && !e.demo && (setTab("code"), goTo(e.line)) },
            el("b", {}, e.demo ? `Demo code, line ${e.demo}` : e.line ? `Line ${e.line}` : "Program"), " " + e.message),
        ),
      );
      if (more) box.append(el("p", { class: "small" }, more));
      box.hidden = !list.length;
      drawn = "";
    }
    ta.addEventListener("scroll", drawEditor, { passive: true });
    ta.addEventListener("input", () => {
      state.source[state.program] = ta.value;
      sourceChanged();
    });
    ta.addEventListener("keydown", (e) => {
      if (e.key === "Tab" && !e.shiftKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        if (!document.execCommand?.("insertText", false, "  ")) {
          ta.setRangeText("  ", ta.selectionStart, ta.selectionEnd, "end");
          ta.dispatchEvent(new Event("input"));
        }
      } else if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        runDemo();
      }
    });
    gutter.addEventListener("click", (e) => {
      const n = Number(e.target.dataset.n);
      if (!n) return;
      const set = breakpoints[state.program];
      if (!set.delete(n)) set.add(n);
      if (session?.rt && session.program === state.program) {
        const on = session.twin ? session.twin.breaks(set) : set;
        session.rt.breakpoints = playing() ? on || new Set() : new Set();
        if (!on && playing()) say("This breakpoint starts to work the next time you run.");
      }
      drawn = "";
      drawEditor();
    });
    new ResizeObserver(measure).observe(editor);

    /* ---------- the selected part ---------- */
    const demoKey = () => state.program + part()?.n;
    const demoOf = () => state.demoPick.get(demoKey()) || guideOf()?.demo || null;
    const codeOf = (d) => state.snippet.get(demoKey()) ?? d?.code;
    const formatNumber = (c, v) => (c.type === "int" ? String(Math.trunc(v)) : Number.isInteger(v) ? v.toFixed(1) : String(v));
    function setNumbers(values) {
      let text = src();
      const list = compile(text).constants.filter((c) => c.name in values).sort((a, b) => b.pos - a.pos);
      for (const c of list) {
        const v = values[c.name],
          was = originalNumbers[state.program].get(c.name);
        text = text.slice(0, c.pos) + (was?.value === v ? was.text : typeof v === "boolean" ? String(v) : formatNumber(c, v)) + text.slice(c.end);
      }
      setSource(text);
      return list.length === Object.keys(values).length;
    }
    const applied = (t) => {
      if (t.code) return codeOf(guideOf().demo) === t.code;
      if (t.set) return built.ok && Object.entries(t.set).every(([k, v]) => built.constants.find((c) => c.name === k)?.value === v);
      return src().includes(t.put);
    };
    const tryDemo = (t) => (t.demo || t.code ? { ...guideOf().demo, ...t.demo } : null);
    function useTry(t) {
      const on = !applied(t);
      let ok = true;
      if (t.code) {
        if (on) state.snippet.set(demoKey(), t.code);
        else state.snippet.delete(demoKey());
      } else if (t.set) {
        const was = originalNumbers[state.program];
        ok = setNumbers(on ? t.set : Object.fromEntries(Object.keys(t.set).map((k) => [k, was.get(k).value])));
      } else {
        const [a, b] = on ? [t.find, t.put] : [t.put, t.find];
        ok = src().includes(a);
        if (ok) setSource(src().replace(a, () => b));
      }
      if (t.demo && on) state.demoPick.set(demoKey(), tryDemo(t));
      else state.demoPick.delete(demoKey());
      renderPart();
      if (!ok) {
        say("This experiment no longer matches the edited code. Restore the original from the File menu to use it.");
        return;
      }
      if (on) runDemo();
    }
    function numberRow(c) {
      const was = originalNumbers[state.program].get(c.name),
        changed = was && was.value !== c.value,
        id = "num_" + c.name,
        comment = lines[c.line - 1]?.split("//").slice(1).join("//").trim() || (/^\s*\/\//.test(lines[c.line - 2] || "") ? lines[c.line - 2].trim().slice(2).trim() : "");
      const set = (v) => setNumbers({ [c.name]: v });
      const input =
        c.type === "bool"
          ? el("input", { id, type: "checkbox", checked: c.value, onchange: (e) => set(e.target.checked) })
          : el("input", {
              id, type: "number", value: String(c.value), step: "any", inputMode: "decimal",
              onchange: (e) => {
                const v = e.target.valueAsNumber;
                if (Number.isFinite(v) && Math.abs(v) < 1e7) set(v);
                else e.target.value = String(c.value);
              },
              onkeydown: (e) => {
                if (e.key === "Enter") {
                  e.target.blur();
                  runDemo();
                }
              },
            });
      return el(
        "div", { class: "clNum" + (changed ? " changed" : "") },
        el("label", { htmlFor: id, title: comment }, el("span", {}, c.name), state.lang === "vi" && comment ? el("small", {}, comment) : null),
        changed ? el("button", { type: "button", class: "clUndo", title: `Back to ${was.value}`, "aria-label": `Reset ${c.name} to ${was.value}`, onclick: () => set(was.value) }, `was ${was.value}`) : null,
        input,
      );
    }
    function renderPart() {
      const p = part(),
        g = guideOf(p),
        sel = $("clPart"),
        vi = state.lang === "vi";
      const focus = document.activeElement?.id;
      sel.replaceChildren(...parts.map((q, i) => el("option", { value: String(i) }, `${q.n}. ${vi ? q.vi : info()[q.n - 1]?.title || q.vi}`)));
      sel.disabled = !parts.length;
      sel.value = String(state.part[state.program]);
      $("clPrev").disabled = !p || state.part[state.program] === 0;
      $("clNext").disabled = !p || state.part[state.program] >= parts.length - 1;
      for (const k of PROGRAMS) $("cl_" + k).setAttribute("aria-pressed", String(state.program === k));
      for (const k of ["en", "vi"]) $("cl_" + k).setAttribute("aria-pressed", String(state.lang === k));
      const edited = src() !== original();
      $("clEdited").hidden = !edited;
      $("clRestore").disabled = !edited;
      const card = $("clCard"),
        more = $("clMore");
      more.replaceChildren();
      if (!p) {
        card.replaceChildren(el("p", {}, 'This file has no "PHẦN" headings, so there are no parts to pick. You can still edit it and run the whole program.'));
        return;
      }
      const d = demoOf(),
        warn = vi ? p.care : guide.care[state.program][p.n] ? [guide.care[state.program][p.n]] : [],
        top = [],
        kids = [];
      const nums = built.constants.filter((c) => c.line >= p.line && c.line <= p.end && (c.constant || /^[A-Z]/.test(c.name)) && c.name !== "RemoteControlCodeEnabled");
      if (nums.length) {
        const cut = nums.length > 9 && !state.allNumbers;
        const changedFirst = cut ? [...nums.filter((c, i) => i < 8 || originalNumbers[state.program].get(c.name)?.value !== c.value)] : nums;
        kids.push(
          el("h3", {}, "Numbers"),
          el("div", { class: "clNums", "data-own-keys": "" }, ...changedFirst.map(numberRow)),
          nums.length > 9 ? el("button", { type: "button", class: "btn clAll", onclick: () => ((state.allNumbers = !state.allNumbers), renderPart()) }, cut ? `Show all ${nums.length} numbers` : "Show fewer") : null,
        );
      } else if (!built.ok) kids.push(el("p", { class: "clCare" }, "Fix the problem in the code to see its numbers again."));
      if (d) {
        if (d.kind === "snippet") {
          const now = codeOf(d);
          kids.push(
            el("h3", {}, "Demo code"),
            el("textarea", {
              id: "clSnippet", class: "clSnippet", "data-own-keys": "", spellcheck: false, rows: Math.min(8, now.split("\n").length + 0), value: now, "aria-label": "Demo code. You can edit it.",
              oninput: (e) => {
                if (e.target.value === d.code) state.snippet.delete(demoKey());
                else state.snippet.set(demoKey(), e.target.value);
                e.target.rows = Math.min(8, e.target.value.split("\n").length);
                $("clSnipReset").hidden = !state.snippet.has(demoKey());
              },
              onkeydown: (e) => {
                if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) runDemo();
              },
            }),
            el("button", { type: "button", id: "clSnipReset", class: "clUndo", hidden: !state.snippet.has(demoKey()), onclick: () => (state.snippet.delete(demoKey()), renderPart()) }, "Reset demo code"),
          );
        }
        top.push(
          el("div", { class: "clGo" },
            el("button", { type: "button", id: "clDemo", class: "btn red", onclick: () => runDemo() }, "▶ Run demo"),
            el("span", {}, d.title || ""),
          ),
        );
      } else top.push(el("p", { class: "small" }, "Nothing to run in this part."));
      if (g?.tries?.length)
        kids.push(
          el("h3", {}, "Try"),
          el("div", { class: "clTries" },
            ...g.tries.map((t) =>
              el("button", { type: "button", class: "clTry", "aria-pressed": String(applied(t)), title: t.effect, onclick: () => useTry(t) },
                el("b", {}, t.label), applied(t) ? el("small", {}, t.effect) : null),
            )),
        );
      const lang = vi ? "vi" : "en";
      kids.push(
        el("details", { class: "clWhy", open: state.why, ontoggle: (e) => (state.why = e.target.open) },
          el("summary", {}, vi ? "Giải thích" : "Explain this part"),
          el("p", { lang }, vi ? p.text : g?.text || p.text), !vi && g?.text2 ? el("p", {}, g.text2) : null,
          ...warn.map((w) => el("p", { class: "clCare", lang }, el("b", {}, vi ? "Cẩn thận: " : "Careful: "), w)),
          vi && p.vtry.length ? el("ul", { class: "clVi", lang }, ...p.vtry.map((q) => el("li", {}, q))) : null,
        ),
      );
      card.replaceChildren(...top.filter(Boolean));
      more.replaceChildren(...kids.filter(Boolean));
      if (focus?.startsWith("num_") || focus === "clDemo") $(focus)?.focus({ preventScroll: true });
    }
    function selectPart(i, scroll = true) {
      state.part[state.program] = Math.max(0, Math.min(parts.length - 1, i));
      state.allNumbers = false;
      state.demoPick.delete(demoKey());
      renderPart();
      drawn = "";
      if (scroll && part()) goTo(part().line);
    }
    function setProgram(name) {
      if (state.program === name) return;
      if (session) leave();
      state.program = name;
      ta.value = src();
      setLines();
      marks = { now: 0, stack: new Set(), errors: new Map() };
      rebuildNow();
      if (part()) goTo(part().line);
      optionInputs();
      setTab(isAuto(name) ? "path" : "parts");
      renderResults();
      save();
    }

    /* ---------- Auto as a path: every step from top to bottom, in the order the robot does it ---------- */
    let route = [],
      trail = null; // where the running program is: { phase, step, cycle }
    const pathBox = $("clPath"),
      pathRows = new Map();
    const titleOf = (step) => (step.names || guide.STEPS[step.id])?.[state.lang === "vi" ? 1 : 0] || step.label.replace(/^P\d+\.\d+\s*/, "");
    const UNIT = [[/_CM$/, "cm"], [/_MS$|MSEC$/, "ms"], [/_DEG$|_POS\d?$|_UP\d?_POS$/, "°"], [/SPEED/, "%"]];
    function stepRow(phase, i, cycle = 0) {
      const step = phase.steps[i],
        names = new Set(step.code.flatMap((c) => c.text.match(/\b[A-Z][A-Z0-9_]{3,}\b/g) || []));
      // the side trims and tiny rests are the same everywhere; they stay in the Parts tab
      const nums = cycle > 1 ? [] : built.constants.filter((c) => names.has(c.name) && typeof c.value === "number" && !/_(LEFT|RIGHT)$|REST_MS$|^L4_PAUSE_MS$/.test(c.name));
      const time = el("time"),
        code = step.code.map((c) => el("code", { data: { line: c.line } }, c.text));
      const row = el("div", { class: "clStep" },
        el("span", { class: "clId" }, step.loop ? (cycle ? `${cycle}.${step.id.slice(2)}` : step.id) : step.id.replace(/^P/, "")),
        el("button", { type: "button", class: "clDo", title: `Open line ${step.line} in the code`, onclick: () => (setTab("code"), goTo(step.line)) }, el("b", {}, titleOf(step)), ...code),
        el("div", { class: "clSet" }, time,
          ...nums.map((c) => {
            const was = originalNumbers[state.program].get(c.name);
            return el("label", { title: c.name, class: was && was.value !== c.value ? "changed" : "" },
              el("input", {
                type: "number", step: "any", value: String(c.value), "aria-label": `${c.name}, step ${step.id}`, data: { name: c.name, line: step.line },
                onchange: (e) => {
                  const v = e.target.valueAsNumber;
                  if (Number.isFinite(v) && Math.abs(v) < 1e7) setNumbers({ [c.name]: v });
                  else e.target.value = String(c.value);
                },
              }),
              el("i", {}, UNIT.find(([q]) => q.test(c.name))?.[1] || ""));
          })),
      );
      pathRows.set(`${phase.name}/${i}/${cycle}`, { row, code, time, step });
      return row;
    }
    function renderPath() {
      if (!isAuto(state.program)) return;
      const f = document.activeElement?.closest?.("#clPath input")?.dataset,
        top = pathBox.scrollTop;
      route = guide.parseSteps(src());
      pathRows.clear();
      const cycles = Math.max(1, trail?.cycle || 0);
      pathBox.replaceChildren(
        ...(route.length
          ? route.map((p, at) => {
              const plain = p.steps.map((q, i) => i).filter((i) => !p.steps[i].loop),
                loop = p.steps.map((q, i) => i).filter((i) => p.steps[i].loop);
              return el("section", { data: { phase: p.name } },
                el("header", {}, el("h3", {}, `P${p.n || "?"}`), el("span", {}, (p.names || guide.PHASES[p.n])?.[state.lang === "vi" ? 1 : 0] || p.name),
                  el("button", { type: "button", class: "clPlay", "aria-label": `Run from the start to the end of P${p.n}`, title: "Run up to the end of this phase", onclick: () => runDemo({ kind: "route", from: "autoRoutine", ...upTo(p, route[at + 1]), view: "field", title: `${NAMES[state.program]} up to P${p.n}`, seconds: 60 }, true) }, "▶")),
                ...plain.map((i) => stepRow(p, i)),
                ...Array.from({ length: loop.length ? cycles : 0 }, (_, c) => loop.map((i) => stepRow(p, i, c + 1))).flat());
            })
          : [el("p", { class: "clEmpty" }, "No stepPause() steps were found in autoRoutine(). Use the Code tab for this program.")]),
      );
      pathBox.scrollTop = top;
      if (f) pathBox.querySelector(`input[data-name="${f.name}"][data-line="${f.line}"]`)?.focus({ preventScroll: true });
    }
    /* Where "run up to the end of this phase" stops: at the end of the phase function, or at the first step after the phase. */
    const upTo = (p, next) => (p.key === undefined ? { to: p.name } : { to: null, before: next?.steps[0].label });
    let handsOn = 0; // the reader scrolled by hand: leave the list alone for a moment
    for (const t of ["wheel", "touchmove", "pointerdown"]) pathBox.addEventListener(t, () => (handsOn = performance.now()), { passive: true });
    /* The frame of the function with the steps that is running, never a helper it calls. */
    const phaseFrame = (at) => at.findLast((f) => route.some((p) => p.steps.some((q) => q.fn === f.name)));
    const seen = (s, task) => (s.twin ? s.twin.frames(frames(task)) : frames(task));
    const frames = (task) => (task?.stack || []).map((f, i, all) => ({ name: f.name, line: all[i + 1]?.from ?? task.line }));
    function followPath(at, time) {
      const f = phaseFrame(at);
      if (!f) return;
      const phase = route.findLast((p) => p.steps.some((q) => q.fn === f.name && q.line <= f.line));
      if (!phase) return;
      const i = phase.steps.findLastIndex((q) => q.fn === f.name && q.line <= f.line),
        step = phase.steps[i];
      if (trail?.phase !== phase || trail.step !== i) {
        const cycle = !step.loop ? 0 : trail?.phase !== phase || !trail.cycle ? 1 : i < trail.step ? trail.cycle + 1 : trail.cycle;
        const old = trail?.row;
        old?.row.classList.remove("on");
        for (const c of old?.code || []) c.classList.remove("now");
        trail = { phase, step: i, cycle };
        // a new round of the shooting loop gets its own rows, so the list only ever goes down
        if (cycle > 1 && !pathRows.has(`${phase.name}/${i}/${cycle}`)) {
          const host = pathBox.querySelector(`[data-phase="${phase.name}"]`);
          phase.steps.forEach((q, k) => q.loop && host.append(stepRow(phase, k, cycle)));
        }
        trail.row = pathRows.get(`${phase.name}/${i}/${cycle}`);
        trail.row.row.classList.add("on");
        // everything above is done, also steps that were over in an instant
        for (const { row } of pathRows.values()) row.classList.toggle("done", !!(row.compareDocumentPosition(trail.row.row) & Node.DOCUMENT_POSITION_FOLLOWING));
        trail.row.time.textContent = time.toFixed(1) + " s";
        if (state.tab === "path" && performance.now() - handsOn > 4000) {
          const box = pathBox.getBoundingClientRect(),
            r = trail.row.row.getBoundingClientRect(),
            y = pathBox.scrollTop + r.top - box.top - box.height * 0.35;
          if (y > pathBox.scrollTop) pathBox.scrollTo({ top: y, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
        }
      }
      const on = trail.row.code.findLast((c) => Number(c.dataset.line) <= f.line);
      for (const c of trail.row.code) c.classList.toggle("now", c === on);
    }
    function resetPath() {
      trail = null;
      renderPath();
      pathBox.scrollTop = 0;
    }

    /* ---------- running ---------- */
    let session = null,
      speed = 1;
    const cache = new Map();
    const playing = () => session?.phase === "play";
    const say = (msg) => {
      $("clSay").textContent = msg;
      $("clSay").hidden = !msg;
      clearTimeout(say.timer);
      if (msg) say.timer = setTimeout(() => say(""), 7000);
    };
    // Demo code of one part. Route 4 has the shooter in its own task; the demo ends when the shooter is loaded again.
    const HEAD = "\nvoid labDemo() { initDrive(); autoRunning = true; zeroHeading();\n",
      HEAD4 = "\nvoid labDemo() { Gyro.setRotation(0, degrees); task shooterThread(shooterTask);\n",
      TAIL4 = "\nwhile (!aborted && (fireRequest || shooterState != LOADED)) { wait(10, msec); } aborted = true;";
    function build(source, demo, codeText) {
      const n = source.split("\n").length;
      if (demo.kind !== "snippet") return compile(source);
      const r = compile(/\bint shooterTask\(/.test(source) ? source + HEAD4 + codeText + TAIL4 + "\n}\n" : source + HEAD + codeText + "\n}\n", "labDemo");
      r.errors = r.errors.map((e) => (e.line > n ? { ...e, demo: Math.max(1, Math.min(codeText.split("\n").length, e.line - n - 1)) } : e));
      return r;
    }
    const inStack = (rt, name) => rt.tasks.some((t) => t.stack.some((f) => f.name === name));
    function makeRun(source, demo, codeText) {
      const program = state.program,
        r = build(source, demo, codeText);
      if (!r.ok) return { errors: r.errors };
      for (const name of [demo.from, demo.to, demo.until].filter(Boolean))
        if (!r.functions.some((f) => f.name === name)) return { errors: [{ message: `This demo needs the function ${name}(), which is not in the program.` }] };
      pad.clear("script");
      const rt = new RobotRuntime(lab, pad, {
        battery: options.battery ?? demo.battery ?? 100,
        drift: guide.drift[program][options.balance],
        autoLoad: options.loads && isAuto(program),
        ...(guide.loadZ[program] && { loadZ: guide.loadZ[program] }),
      });
      return { rt, r, program, demo };
    }
    /* Starts one pass. kind "base" = the original program at full speed, "main" = the visible run. */
    function beginPass(kind) {
      const s = session,
        source = kind === "base" ? (s.twin ? sources[s.program].run : sources[s.program].text) : s.twin?.run ?? s.source,
        codeText = kind === "base" ? s.demo.code : s.code,
        d = s.demo,
        made = makeRun(source, d, codeText);
      if (made.errors) return made.errors;
      const pose = d.kind === "route" ? options.starts[s.program] : d.pose;
      s.stopAt = d.before ? guide.parseSteps(source).flatMap((p) => p.steps).find((q) => q.label === d.before) : null;
      lab.ended = null;
      made.rt.place({ pose, preload: d.kind === "route" || !!d.preload, ready: d.kind === "snippet", view: d.view || "field", keepCamera: s.shown });
      s.shown = true;
      lab.ended = onEnded;
      s.rt = made.rt;
      s.pass = kind;
      s.phase = d.kind === "snippet" || (d.kind === "boot" && !d.from) || kind === "base" ? "play" : "skip";
      s.fast = kind === "base";
      if (d.kind === "route" || d.kind === "driver" || (d.kind === "boot" && d.from)) s.phase = "skip";
      // The Run button shows the real start-up with its LED signals; Auto then waits for a finger on the LED.
      if (d.startUp && kind === "main") {
        s.phase = "boot";
        lab.ledView(true);
        s.rt.options.autoStart = false;
      }
      s.t0 = 0;
      s.over = 0;
      s.saw = false;
      s.runTime = 0;
      s.rt.breakpoints = new Set();
      const main = made.r.instantiate(s.rt);
      s.rt.spawn(main, "main");
      s.boot = false;
      if (s.phase === "play") enterPlay();
      return null;
    }
    function enterPlay() {
      const s = session,
        rt = s.rt,
        d = s.demo;
      s.phase = "play";
      lab.ledView(false);
      s.t0 = rt.time;
      const st = lab.getState();
      rt.from = { ...lab.toField(st.p), yaw: st.yaw };
      rt.trace = [];
      rt.record();
      rt.stats = { distance: 0, shots: rt.stats.shots, armTop: rt.armDeg, blocked: 0, weak: 0, bump: 0 };
      rt.notes = rt.notes.filter((n) => n.line);
      if (d.script && d.kind === "driver") queue(d.script);
      if (d.inputs) queue(d.inputs);
      if (s.pass === "main") {
        rt.breakpoints = s.twin ? s.twin.breaks(breakpoints[s.program]) || new Set() : breakpoints[s.program];
        if (isAuto(s.program)) resetPath();
      }
    }
    function queue(script) {
      const rt = session.rt;
      let at = rt.time + 60;
      for (const [keys, ms] of script) {
        for (const [key, value] of Object.entries(keys)) {
          rt.script.push({ at, key, value });
          rt.script.push({ at: at + ms, key, value: 0 });
        }
        at += ms;
      }
      // A release and a press at the same moment: release first.
      rt.script.sort((a, b) => a.at - b.at || (a.value ? 1 : 0) - (b.value ? 1 : 0));
      session.scriptEnd = at;
    }
    /* Has the demo shown everything? */
    function finished() {
      const s = session,
        rt = s.rt,
        d = s.demo,
        t = rt.time - s.t0,
        settle = (done, ms) => {
          if (!done) return false;
          s.over ||= rt.time;
          return rt.time - s.over >= ms;
        };
      if (d.manual) return !rt.running;
      if (d.kind === "snippet") {
        if (!rt.running && !rt.halted) rt.halt();
        return settle(!rt.running, 700) || t > (d.seconds || 40) * 1000;
      }
      if (d.kind === "driver") return rt.time >= s.scriptEnd;
      if (d.kind === "boot") {
        const there = inStack(rt, d.until);
        if (there && d.script && !s.scriptEnd) queue(d.script);
        return settle(there && rt.time >= (s.scriptEnd || 0), 500) || t > 40000;
      }
      if (d.to) {
        const on = inStack(rt, d.to);
        s.saw ||= on;
        return settle(s.saw && !on, 300) || !rt.running || t > 60000;
      }
      if (s.stopAt && frames(rt.main).some((f) => f.name === s.stopAt.fn && f.line >= s.stopAt.line)) return true;
      // Whole route: stop at the time limit, or a moment after autoRoutine goes to its final blinking.
      return t >= (d.seconds || 60) * 1000 || !rt.running || settle(rt.watches.get("autoRunning")?.() === false && t > 300, 1500);
    }
    function runDemo(demo = demoOf(), whole = false) {
      if (buildTimer) rebuildNow();
      if (!demo) {
        if (!part()) return runAll();
        return say("This part has no demo.");
      }
      const s = { program: state.program, demo, whole, code: demo.kind === "snippet" ? (demo.fixed ? demo.code : codeOf(demo)) : "", source: src(), part: part()?.n, shown: false, acc: 0 };
      ledMemory.length = 0;
      const check = build(s.source, demo, s.code);
      if (!check.ok) {
        showErrors(check.errors);
        setTab("code");
        const e = check.errors[0];
        if (e.line && !e.demo) goTo(e.line);
        say("The program has a problem, so it cannot run yet.");
        return;
      }
      showErrors([]);
      const old = session;
      if (old) {
        s.shown = old.program === s.program && lab.getState()?.lab;
        lab.ended = null;
        pad.clear();
      }
      session = s;
      lab.tick = tick;
      lab.led = () => {
        s.rt?.touchLed();
        return true;
      };
      s.changed = s.source !== sources[s.program].text || (demo.kind === "snippet" && s.code !== demo.code);
      const twin = demo.kind === "route" ? twinOf(s.program, s.source) : null;
      s.twin = twin?.breaks(breakpoints[s.program]) ? twin : null;
      s.key = JSON.stringify([s.program, demo, options, !!s.twin]);
      clearPaths();
      const needBase = s.changed && options.compare && !demo.manual && !cache.has(s.key);
      const errors = beginPass(needBase ? "base" : "main");
      if (errors) return fail(errors);
      if (demo.tab) setTab(demo.tab);
      else if (whole && isAuto(s.program) && !["path", "code", "live"].includes(state.tab)) setTab("path");
      $("labBar").hidden = false;
      document.body.classList.add("lab-session");
      if (window.robotLabUI.space() !== "pad") window.robotLabUI.at("code");
      if (matchMedia("(max-width:760px), (max-height:520px)").matches) window.robotLabUI.closeTools();
      syncBar();
      renderResults();
    }
    /* startUp: show the whole start-up routine first, like switching on the real robot. */
    function runAll(startUp = false) {
      if (isAuto(state.program)) runDemo({ kind: "route", from: "autoRoutine", to: null, seconds: 60, view: "field", title: `${NAMES[state.program]}, full 60 seconds`, startUp }, true);
      else {
        runDemo({ kind: "driver", manual: true, pose: guide.LANE, view: "follow", title: "Driver program", startUp }, true);
        if (session?.demo.manual) openPad(true);
      }
    }
    function fail(errors) {
      const e = errors[0];
      showErrors(errors);
      say(e.line ? `Line ${e.line}: ${e.message}` : e.message);
      if (session) {
        session.phase = "done";
        session.error = e;
        session.rt?.halt();
        syncBar();
      }
    }
    function endPass() {
      const s = session;
      const r = { ...s.rt.result(), time: (s.rt.time - s.t0) / 1000, trace: s.rt.trace };
      if (s.pass === "base") {
        cache.set(s.key, r);
        const errors = beginPass("main");
        if (errors) fail(errors);
        return;
      }
      if (!s.changed && !s.demo.manual && !s.newBattery) cache.set(s.key, r);
      s.result = r;
      s.phase = "done";
      s.rt.breakpoints = new Set();
      pad.clear("script");
      drawPaths(true);
      if (s.changed && !s.demo.manual) setTab("results");
      renderResults();
      syncBar();
    }
    /* Called by the simulator every frame while the lab owns the robot. */
    function tick(dt) {
      const s = session;
      if (!s?.rt) return;
      window.RobotPad.pollGamepad();
      // After the end of Auto the program keeps blinking the LED, until Stop or Exit.
      const blinking = s.phase === "done" && isAuto(s.program) && s.demo.kind === "route" && !s.demo.to && !s.demo.before && s.rt.running && s.rt.watches.get("autoRunning")?.() === false;
      if ((s.phase !== "done" || blinking) && !s.hold) {
        const quick = s.fast || s.phase === "skip",
          stop = performance.now() + (quick ? 28 : 14);
        s.acc = quick ? Infinity : Math.min(s.acc + dt * 1000 * speed, 200);
        try {
          while (s.acc >= STEP && performance.now() < stop) {
            if (!s.rt.step()) {
              s.hold = true;
              s.broke = true;
              break;
            }
            s.acc -= STEP;
            if (s.phase === "skip" || s.phase === "boot") {
              const d = s.demo,
                goal = d.kind === "driver" ? "runDriver" : d.from;
              if (inStack(s.rt, goal)) {
                enterPlay();
                if (!s.fast) {
                  s.acc = 0;
                  break;
                }
              } else if (!s.rt.running || (s.phase === "skip" && s.rt.time - (s.skipFrom || 0) > 150000)) {
                fail([{ message: `The program never reached ${goal}().` }]);
                break;
              }
            } else if (!blinking && finished()) {
              endPass();
              break;
            }
            if (s.once) {
              s.once = false;
              s.hold = true;
              break;
            }
          }
        } catch (e) {
          if (!e.line) console.error(e);
          const n = s.source.split("\n").length;
          if (s.pass === "base") {
            cache.set(s.key, null);
            const errors = beginPass("main");
            if (errors) fail(errors);
          } else fail([{ line: e.line, message: e.message, demo: e.line > n ? e.line - n - 1 : 0 }]);
        }
        if (s.acc === Infinity) s.acc = 0;
      }
      lab.frame();
      if (s.rt.screen.dirty) {
        s.rt.screen.dirty = false;
        lab.drawBrain({ lines: s.rt.screen.rows.slice(0, 8).map((r) => r.slice(0, 29)) });
      }
      const now = performance.now();
      if (now - (tick.last || 0) > 90) {
        tick.last = now;
        syncLive();
      }
    }
    function onEnded() {
      // The user went to another mode: the robot is no longer ours.
      session = null;
      lab.tick = null;
      pad.clear();
      clearPaths();
      marks.now = 0;
      marks.stack = new Set();
      drawn = "";
      drawEditor();
      document.body.classList.remove("lab-session");
      $("labBar").hidden = true;
      $("ledHud").hidden = true;
      $("hudAction").hidden = true;
      closePad();
      syncBar();
      renderLive();
      if (window.robotLabUI.space() === "pad") window.robotLabUI.enter("robot");
    }
    // Controller and Code Lab share one robot session; the controller panel belongs to its own tab.
    window.addEventListener("robotlab:workspace", (e) => {
      if (e.detail.to !== "pad" && !$("padPanel").hidden) closePad();
    });
    function leave() {
      if (session) lab.exit();
    }

    /* ---------- Touch LED: what it shows, a finger on it, and the battery behind its warning ---------- */
    const ledMemory = [];
    const inMain = (rt, name) => rt.main?.stack.some((f) => f.name === name);
    /* Auto's main() sits in its own loop only while it waits for the LED. */
    function waitsForTouch(s) {
      const rt = s.rt;
      return isAuto(s.program) && (/Touch the LED/i.test(rt.screen.rows.join(" ")) || rt.ledName === "green") && rt.main?.stack.length === 1;
    }
    /* The color always comes from the program. The words come from what the program is doing. */
    function ledMeaning(s) {
      const rt = s.rt,
        is = (name) => rt.watches.get(name)?.() === true,
        vi = state.lang === "vi",
        say = (en, viText) => (vi ? viText : en);
      if (s.fast || s.phase === "skip") return "";
      if (s.program === "driver") {
        if (inMain(rt, "calibrateAll")) return say("Start-up: please wait", "Đang khởi động, chờ chút");
        if (is("batteryLow")) return say("Battery low: change it", "Pin yếu: thay pin");
        return is("controlsEnabled") ? say("Ready to drive", "Sẵn sàng lái") : say("Controls locked", "Tay cầm đang khóa");
      }
      if (inMain(rt, "batteryWarn") || inMain(rt, "checkBattery")) return say("Checking the battery", "Kiểm tra pin");
      if (inMain(rt, "startupSequence")) return ledMemory.includes("#yellow") ? say("Gyro check: do not touch", "Chỉnh con quay: đừng chạm") : say("Getting ready", "Đang chuẩn bị");
      if (inMain(rt, "prepareMechanisms")) return say("Getting ready", "Đang chuẩn bị");
      if (inMain(rt, "calibrateGyro")) return say("Gyro check: do not touch", "Chỉnh con quay: đừng chạm");
      if (inMain(rt, "startupUntilReady") || inMain(rt, "startUp")) return say("Check failed: press E Up (T)", "Chưa đạt: bấm E Up (T)");
      if (is("autoAborted") || is("aborted")) return say("Auto stopped", "Auto bị dừng");
      if (is("autoRunning") || (!rt.watches.has("autoRunning") && inMain(rt, "autoRoutine"))) return s.phase === "done" ? say("Time is up", "Hết giờ") : say("Auto is running", "Auto đang chạy");
      if (inMain(rt, "autoRoutine")) return say("Auto finished", "Auto đã xong");
      return waitsForTouch(s) ? say("Touch me to start", "Chạm đèn để bắt đầu") : "";
    }
    function syncLed() {
      const s = session;
      if (!s?.rt) return;
      ledMemory.push(s.rt.ledName === "yellow" ? "#yellow" : "");
      if (ledMemory.length > 8) ledMemory.shift();
      const text = ledMeaning(s);
      if ($("ledText").textContent !== text) $("ledText").textContent = text;
      $("ledHud").hidden = false;
      $("ledTouch").classList.toggle("ask", s.phase === "boot" && waitsForTouch(s));
      const b = String(Math.round(s.rt.options.battery));
      if (document.activeElement !== $("ledBattery")) showBattery(b);
    }
    function showBattery(b) {
      const sel = $("ledBattery");
      if (sel.value === b && sel.options.length) return;
      const list = [...new Set(["100", "80", "65", "25", b])].sort((x, y) => y - x);
      sel.replaceChildren(...list.map((v) => el("option", { value: v }, `Battery ${v}%`)));
      sel.value = b;
    }
    showBattery("100");
    $("ledBattery").addEventListener("change", (e) => {
      const v = Number(e.target.value);
      options.battery = v;
      if (session?.rt) {
        session.rt.options.battery = v;
        session.newBattery = true;
      }
      lab.setBattery(v);
      optionInputs();
      e.target.blur();
    });
    {
      const led = $("ledTouch"),
        hold = (on) => session?.rt?.holdLed(on);
      led.addEventListener("pointerdown", (e) => {
        if (e.button > 0) return;
        led.setPointerCapture?.(e.pointerId);
        hold(true);
      });
      for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) led.addEventListener(t, () => hold(false));
      led.addEventListener("click", (e) => (e.detail === 0 ? session?.rt?.touchLed() : led.blur()));
    }

    /* ---------- run bar, HUD, live view ---------- */
    function syncBar() {
      const s = session;
      if (!s) return;
      const done = s.phase === "done",
        busy = s.fast || s.phase === "skip";
      $("labSkip").hidden = s.phase !== "boot";
      $("labPause").textContent = s.hold ? "Resume" : "Pause";
      $("labPause").disabled = done || busy;
      $("labStep").disabled = done || busy;
      $("labStop").disabled = done;
      $("labAgain").textContent = done ? "Run again" : "Restart";
      $("hudTitle").textContent = s.demo.title || "Program";
    }
    function statusText(s) {
      if (s.error) return "Stopped by an error";
      if (s.phase === "done") return "Finished";
      if (s.fast) return "Running the original first, to compare…";
      if (s.phase === "skip") return "Skipping the start-up…";
      if (s.phase === "boot" && !s.hold) return waitsForTouch(s) ? "Touch the LED to start" : "Start-up";
      if (s.broke && s.hold) return `Paused at line ${(s.twin ? seen(s, s.rt.paused).at(-1)?.line : s.rt.paused?.line) ?? ""}`;
      return s.hold ? "Paused" : "Running";
    }
    function syncLive() {
      const s = session,
        rt = s.rt,
        st = lab.getState();
      if (!st) return;
      const t = s.phase === "done" && s.result ? s.result.time : Math.max(0, rt.time - (s.phase === "skip" ? rt.time : s.phase === "boot" ? 0 : s.t0)) / 1000,
        points = st.bags.reduce((n, b) => n + b.points, 0);
      const status = statusText(s);
      if ($("labStatus").textContent !== status) $("labStatus").textContent = status;
      $("labClock").textContent = t.toFixed(1) + " s";
      $("hudRight").innerHTML = `${points} PT<br>${rt.stats.shots} SHOT${rt.stats.shots === 1 ? "" : "S"}`;
      const note = rt.notes.at(-1),
        fresh = note && rt.time - note.t < 2600 && !s.fast,
        held = st.time < st.noticeUntil ? st.notice : "",
        line = s.fast || s.phase === "skip" || s.phase === "boot" ? status : fresh ? note.text : held || (trail?.row && isAuto(s.program) && s.phase === "play" ? titleOf(trail.row.step) : rt.screen.rows[0].trim());
      $("hudAction").hidden = !line;
      if ($("hudAction").textContent !== line) $("hudAction").textContent = line;
      // where is the program?
      const task = rt.paused || rt.main,
        stack = task?.stack || [];
      const at = seen(s, task),
        max = lines.length,
        p = s.whole ? null : parts.find((q) => q.n === s.part);
      const live = at.length && s.program === state.program && s.phase !== "skip" && (s.phase !== "boot" || s.hold) && !s.fast,
        broke = s.hold && s.broke,
        auto = isAuto(s.program) && s.demo.kind === "route";
      let focus = null;
      if (live && auto && s.phase === "play") followPath(at, t);
      if (live) {
        // Auto: the line of the phase that runs, so the view moves down with the robot and never into helper functions.
        focus = broke ? at.at(-1) : auto ? phaseFrame(at) : (p && at.findLast((f) => f.line >= p.line && f.line <= p.end)) || at[Math.min(at.length - 1, 3)];
        if (focus?.line > max) focus = at.findLast((f) => f.line <= max) || null;
      }
      const now = focus?.line || (live && auto ? marks.now : 0),
        calls = new Set(broke ? at.map((f) => f.line).filter((n) => n <= max && n !== now) : []);
      if (s.phase === "done" || s.fast || s.phase === "skip") {
        marks.now = 0;
        marks.stack = new Set();
      } else {
        const moved = marks.now !== now;
        marks.now = now;
        marks.stack = calls;
        if (moved && now && (broke || auto) && $("clFollow").checked && document.activeElement !== ta) {
          const y = (now - 1) * rowH,
            below = y > ta.scrollTop + ta.clientHeight * 0.6;
          if (below || (y < ta.scrollTop && (broke || s.firstLook !== false))) goTo(now, !broke && below && s.firstLook === false);
          s.firstLook = false;
        }
      }
      drawEditor();
      if (state.tab === "live") renderLive(at);
      syncLed();
      drawPaths();
      syncPad();
      const key = s.phase + s.hold + s.fast + s.pass;
      if (key !== syncLive.key) {
        syncLive.key = key;
        syncBar();
      }
    }
    const liveRows = new Map();
    function renderLive(at) {
      const box = $("clLive"),
        s = session;
      if (!s?.rt) {
        liveRows.clear();
        box.replaceChildren(el("p", { class: "clEmpty" }, "Run the program to see motors, screen and variables."));
        return;
      }
      if (!box.querySelector("#clStack")) {
        liveRows.clear();
        box.replaceChildren(
          el("h3", {}, "Brain screen"), el("pre", { id: "clScreen", class: "clScreen" }),
          el("h3", {}, "Running now"), el("div", { id: "clStack", class: "clStack" }),
          el("h3", {}, "Robot"), el("div", { id: "clRobot", class: "clGrid" }),
          el("h3", {}, "Motors"), el("div", { id: "clMotors", class: "clGrid" }),
          el("h3", {}, "Variables"), el("div", { id: "clVars", class: "clGrid" }),
          el("h3", {}, "Events"), el("ul", { id: "clNotes", class: "clNotes" }),
        );
      }
      const row = (host, key, name, value, bar) => {
        let r = liveRows.get(host + key);
        if (!r) {
          const v = el("b"),
            m = bar === undefined ? null : el("i", { class: "clBar" }, el("u"));
          $(host).append(el("div", {}, el("span", {}, name), m, v));
          liveRows.set(host + key, (r = { v, m, was: null, hot: 0 }));
        }
        if (value !== r.was) {
          r.v.textContent = value;
          if (r.was !== null) r.hot = performance.now();
          r.was = value;
        }
        r.v.classList.toggle("hot", performance.now() - r.hot < 500 && r.hot > 0);
        if (r.m) {
          const k = Math.max(-1, Math.min(1, bar));
          r.m.firstChild.style.cssText = k < 0 ? `right:50%;width:${-k * 50}%` : `left:50%;width:${k * 50}%`;
        }
      };
      const rt = s.rt,
        screen = rt.screen.rows.slice(0, 8).join("\n");
      if ($("clScreen").textContent !== screen) $("clScreen").textContent = screen;
      const stack = at || [];
      const key = stack.map((f) => f.name + f.line).join();
      if ($("clStack").dataset.key !== key) {
        $("clStack").dataset.key = key;
        $("clStack").replaceChildren(
          ...(stack.length
            ? stack.map((f) => el("button", { type: "button", onclick: () => (setTab("code"), goTo(Math.min(f.line, lines.length))) }, f.name === "labDemo" ? "demo code" : f.name + "()", el("small", {}, f.line > lines.length ? "" : "line " + f.line)))
            : [el("p", { class: "small" }, "The program is not running.")]),
        );
      }
      const res = rt.result();
      row("clRobot", "g", "Gyro heading (right +)", fmt(res.turn) + "°");
      row("clRobot", "a", "L4 arm (motor degrees)", fmt(rt.armDeg) + "°");
      row("clRobot", "s", "Shooter bands pulled", fmt(res.pull) + "%");
      row("clRobot", "d", "Distance driven", fmt(res.distance) + " cm");
      for (const [port, sh] of [...rt.shafts].sort((a, b) => a[0] - b[0]))
        row("clMotors", port, `${port} · ${sh.wire?.sign ? sh.wire.part : "nothing here"}`, (sh.wire?.sign ? fmt(sh.speed * sh.wire.sign / 7.2) : "0") + "%", sh.wire?.sign ? (sh.speed * sh.wire.sign) / 720 : 0);
      const fixed = new Set(built.constants.filter((c) => c.constant).map((c) => c.name));
      const TWIN = { autoAborted: "aborted", targetHeading: "headingGoal", shooterRequest: "fireRequest" };
      if (s.twin) {
        const shaft = rt.role("shootA"),
          way = shaft ? shaft.speed * shaft.wire.sign : 0;
        row("clVars", "shooterState", "shooterState", rt.watches.get("shooterLoaded")?.() && way >= 0 ? "LOADED" : way < 0 ? "FIRING" : way > 0 ? "RELOADING" : "PAUSING");
      }
      for (const [own, get] of rt.watches) {
        const name = s.twin ? TWIN[own] : own;
        if (!name || fixed.has(name)) continue;
        const v = get();
        if (!["number", "boolean", "string"].includes(typeof v)) continue;
        row("clVars", name, name, typeof v === "number" ? (Number.isInteger(v) ? String(v) : v.toFixed(2)) : String(v));
      }
      const notes = rt.notes.slice(-8).map((n) => `${(Math.max(0, n.t - s.t0) / 1000).toFixed(1)} s · ${n.text}`);
      if ($("clNotes").dataset.key !== notes.join()) {
        $("clNotes").dataset.key = notes.join();
        $("clNotes").replaceChildren(...(notes.length ? notes.reverse().map((n) => el("li", {}, n)) : [el("li", {}, "Nothing special yet.")]));
      }
    }
    /* ---------- results ---------- */
    function renderResults() {
      const box = $("clResults"),
        s = session;
      if (!s || s.program !== state.program || !(s.result || cache.get(s.key))) {
        box.replaceChildren(el("p", { class: "clEmpty" }, s ? "Results appear when the demo finishes." : "Change a number and run. The comparison shows up here."));
        return;
      }
      const base = s.demo.manual ? null : cache.get(s.key),
        now = s.result;
      const rows = [
        ["Time", "time", 1, " s"], ["Points on the field", "points", 0, ""], ["Bags on L4", "l4", 0, ""], ["Shots with a bag", "shots", 0, ""], ["Moved forward", "forward", 1, " cm"],
        ["Moved right", "right", 1, " cm"], ["Turned right", "turn", 1, "°"], ["Distance driven", "distance", 0, " cm"], ["Highest arm angle", "arm", 0, "°"], ["Bands pulled at the end", "pull", 0, "%"],
      ];
      const cmp = s.changed && base && now;
      const table = el("table", { class: "clTable" },
        el("thead", {}, el("tr", {}, el("th", { scope: "col" }, "Result"), ...(cmp ? [el("th", { scope: "col", class: "orig" }, "Original"), el("th", { scope: "col", class: "mine" }, "Your code")] : [el("th", { scope: "col", class: "mine" }, "Value")]))),
        el("tbody", {}, ...rows.map(([name, k, d, unit]) => {
          const v = (now || base)[k],
            same = !cmp || fmt(base[k], d) === fmt(v, d);
          return el("tr", { class: same ? "" : "diff" }, el("th", { scope: "row" }, name), cmp ? el("td", {}, fmt(base[k], d) + unit) : null, el("td", {}, fmt(v, d) + unit, same ? null : el("small", {}, ` ${v > base[k] ? "+" : "−"}${fmt(Math.abs(v - base[k]), d)}`)));
        })));
      const same = cmp && rows.every(([, k, d]) => fmt(base[k], d) === fmt(now[k], d));
      box.replaceChildren(...[
        el("h3", {}, s.demo.title || "Program"),
        cmp ? el("p", { class: "clLegend" }, el("i", { class: "orig" }), "Original path ", el("i", { class: "mine" }), "Your path (drawn on the field)") : null,
        table,
        same ? el("p", {}, "Same result. The change may show in the light, the screen or the timing.") : null,
        s.error ? el("p", { class: "clCare" }, "The program stopped early: " + s.error.message) : null,
      ].filter(Boolean));
    }
    /* paths on the floor */
    const pathGroup = new THREE.Group();
    app.fieldGroup.add(pathGroup);
    const pathMat = { base: new THREE.MeshBasicMaterial({ color: 0x3b4a59, transparent: true, opacity: 0.75 }), mine: new THREE.MeshBasicMaterial({ color: 0xe60000 }) };
    const pathMesh = {};
    for (const k of ["base", "mine"]) {
      pathMesh[k] = new THREE.Mesh(new THREE.BufferGeometry(), pathMat[k]);
      pathMesh[k].frustumCulled = false;
      pathMesh[k].renderOrder = 1;
      pathGroup.add(pathMesh[k]);
    }
    function ribbon(mesh, trace, y, w) {
      const pts = [];
      for (const q of trace) {
        const p = lab.fieldPoint(q.x, q.z, 0),
          last = pts.at(-1);
        if (!last || last.distanceTo(p) > 0.5) pts.push(p);
      }
      mesh.visible = pts.length > 1;
      if (!mesh.visible) return;
      const v = [],
        idx = [];
      pts.forEach((p, i) => {
        const a = pts[Math.max(0, i - 1)],
          b = pts[Math.min(pts.length - 1, i + 1)],
          dx = b.x - a.x,
          dz = b.z - a.z,
          l = Math.hypot(dx, dz) || 1;
        v.push(p.x + (dz / l) * w, y, p.z - (dx / l) * w, p.x - (dz / l) * w, y, p.z + (dx / l) * w);
        if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
      });
      mesh.geometry.dispose();
      mesh.geometry = new THREE.BufferGeometry();
      mesh.geometry.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
      mesh.geometry.setIndex(idx);
    }
    pathMat.base.side = pathMat.mine.side = THREE.DoubleSide;
    function drawPaths(force) {
      const s = session,
        n = s.rt.trace.length;
      if (!force && (s.fast || s.phase !== "play" || n === drawPaths.n || n % 3)) return;
      drawPaths.n = n;
      const base = s.changed && cache.get(s.key);
      if (base && !pathMesh.base.visible) ribbon(pathMesh.base, base.trace, 0.22, 0.42);
      if (!s.demo.manual) ribbon(pathMesh.mine, s.rt.trace, 0.3, 0.26);
    }
    function clearPaths() {
      pathMesh.base.visible = pathMesh.mine.visible = false;
    }

    /* ---------- tabs and buttons ---------- */
    const TABS = ["path", "parts", "code", "live", "results"];
    function setTab(name) {
      state.tab = name;
      for (const t of TABS) {
        $("clTab_" + t).setAttribute("aria-selected", String(t === name));
        $("clTab_" + t).tabIndex = t === name ? 0 : -1;
        $("clTab_" + t).hidden = t === "path" && !isAuto(state.program);
        $("clPane_" + t).hidden = t !== name;
      }
      if (name === "code") {
        measure();
        if (marks.now) goTo(marks.now);
        else if (!ta.scrollTop && part()) goTo(part().line);
      }
      if (name === "live") renderLive();
      if (name === "results") renderResults();
    }
    for (const t of TABS) {
      $("clTab_" + t).addEventListener("click", () => setTab(t));
      $("clTab_" + t).addEventListener("keydown", (e) => {
        const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (!d) return;
        e.preventDefault();
        e.stopPropagation();
        const shown = TABS.filter((q) => !$("clTab_" + q).hidden);
        setTab(shown[(shown.indexOf(t) + d + shown.length) % shown.length]);
        $("clTab_" + state.tab).focus();
      });
    }
    for (const k of PROGRAMS) $("cl_" + k).addEventListener("click", () => setProgram(k));
    for (const k of ["en", "vi"])
      $("cl_" + k).addEventListener("click", () => {
        state.lang = k;
        renderPart();
        renderPath();
        save();
      });
    $("clPart").addEventListener("change", (e) => selectPart(Number(e.target.value)));
    $("clPrev").addEventListener("click", () => selectPart(state.part[state.program] - 1));
    $("clNext").addEventListener("click", () => selectPart(state.part[state.program] + 1));
    $("clRunAll").addEventListener("click", () => runAll(true));
    const closeMenu = () => ($("clFile").open = false);
    $("clOpen").addEventListener("click", () => {
      closeMenu();
      $("clPick").click();
    });
    $("clPick").addEventListener("change", async (e) => {
      const f = e.target.files[0];
      e.target.value = "";
      if (!f) return;
      if (f.size > 1e6) return say("That file is too large for a robot program.");
      const t = (await f.text()).replace(/^\ufeff/, "").replace(/\r\n?/g, "\n");
      if (session) leave();
      setSource(t);
      selectPart(0);
      say(`Opened ${f.name} in place of the ${NAMES[state.program]} program.`);
    });
    $("clSave").addEventListener("click", () => {
      closeMenu();
      const a = el("a", { href: URL.createObjectURL(new Blob([src()], { type: "text/plain;charset=utf-8" })), download: sources[state.program].file });
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    });
    $("clRestore").addEventListener("click", () => {
      closeMenu();
      const old = src(),
        program = state.program;
      state.snippet.clear();
      state.demoPick.clear();
      setSource(original());
      say("");
      const undo = el("button", { type: "button", class: "clUndo", onclick: () => (setSource(old, program), say("Your edits are back.")) }, "Undo");
      $("clSay").replaceChildren("Original program restored. ", undo);
      $("clSay").hidden = false;
    });
    document.addEventListener("pointerdown", (e) => {
      if (!$("clFile").contains(e.target)) closeMenu();
    });
    /* options */
    const startOf = () => options.starts[state.program] || options.starts.auto;
    const optionInputs = () => {
      $("clBattery").value = options.battery ?? 100;
      $("clBatteryOut").textContent = options.battery === null ? "set by demo" : options.battery + "%";
      $("clBalance").value = options.balance;
      $("clLoads").checked = options.loads;
      $("clCompare").checked = options.compare;
      const start = startOf();
      $("clStartX").value = start.x;
      $("clStartZ").value = start.z;
      $("clStartYaw").value = Math.round((-start.yaw * 180) / Math.PI * 10) / 10;
    };
    $("clBattery").addEventListener("input", (e) => {
      options.battery = Number(e.target.value);
      lab.setBattery(options.battery);
      showBattery(String(options.battery));
      optionInputs();
    });
    $("clBalance").addEventListener("change", (e) => (options.balance = e.target.value));
    $("clLoads").addEventListener("change", (e) => (options.loads = e.target.checked));
    $("clCompare").addEventListener("change", (e) => (options.compare = e.target.checked));
    const limits = { X: [8, 65], Z: [8, 89], Yaw: [-360, 360] };
    for (const k of ["X", "Z", "Yaw"])
      $("clStart" + k).addEventListener("change", (e) => {
        const v = e.target.valueAsNumber;
        if (Number.isFinite(v)) {
          const c = Math.max(limits[k][0], Math.min(limits[k][1], v));
          if (k === "Yaw") startOf().yaw = (-c * Math.PI) / 180;
          else startOf()[k.toLowerCase()] = c;
        }
        optionInputs();
      });
    $("clOptReset").addEventListener("click", () => {
      Object.assign(options, structuredClone(defaults));
      lab.setBattery(100);
      showBattery("100");
      optionInputs();
    });
    /* run bar */
    $("labPause").addEventListener("click", () => {
      const s = session;
      if (!s || !["play", "boot"].includes(s.phase)) return;
      s.hold = !s.hold;
      if (!s.hold && s.rt.paused) s.rt.resume(false);
      s.broke = false;
      syncBar();
    });
    $("labSkip").addEventListener("click", () => {
      const s = session;
      if (s?.phase !== "boot") return;
      s.phase = "skip";
      s.skipFrom = s.rt.time;
      lab.ledView(false);
      s.hold = s.broke = false;
      if (s.rt.paused) s.rt.resume(false);
      s.rt.options.autoStart = true;
      if (waitsForTouch(s)) s.rt.touchLed();
      syncBar();
    });
    $("labStep").addEventListener("click", () => {
      const s = session;
      if (!s || !["play", "boot"].includes(s.phase)) return;
      // Step = run until the next line of the program.
      if (s.rt.paused) s.rt.resume(true);
      else s.rt.stepping = true;
      s.hold = false;
      s.broke = false;
      window.robotLabUI.openTools("Code", true);
      setTab("code");
    });
    $("labStop").addEventListener("click", () => {
      const s = session;
      if (!s?.rt || s.phase === "done") return;
      if (s.phase !== "play" || s.fast) return leave();
      s.rt.halt();
      s.hold = false;
      endPass();
    });
    $("labAgain").addEventListener("click", () => session && runDemo(session.demo, session.whole));
    $("labExit").addEventListener("click", leave);
    $("labSpeed").addEventListener("change", (e) => (speed = Number(e.target.value)));

    /* ---------- controller panel ---------- */
    let pad3d = null;
    const chips = new Map();
    const FIXED = { LDown: "Push out", FUp: "Shoot", FDown: "Release" },
      JOBS = { toggleIntake: "Intake", raiseArm: "L4 up", lowerArm: "L4 down" },
      AUTO_JOBS = { FDown: "Stop", EUp: "Retry check" };
    /* What each control does is read from the program, so an edited program gets the right labels. */
    function controlJobs() {
      const code = src().replace(/\/\/.*$/gm, ""),
        jobs = {};
      for (const m of code.matchAll(/\.Button(\w+)\.(pressed|released)\s*\(\s*(\w+)/g)) jobs[m[1]] = JOBS[m[3]] || m[3] + "()";
      for (const m of code.matchAll(/\.Button(\w+)\.pressing/g)) jobs[m[1]] ??= (isAuto(state.program) ? AUTO_JOBS : FIXED)[m[1]] || "Read by the program";
      for (const m of code.matchAll(/(\w+)\s*=\s*\w+\.Axis([ABCD])\.(?:position|value)/g)) jobs[m[2]] = /turn/i.test(m[1]) ? "Turn" : /drive|fwd|forward/i.test(m[1]) ? "Drive" : "Read by the program";
      return jobs;
    }
    /* L works the arm like in Free Drive: up when it is down, down when it is up. */
    const armIsUp = () => {
      const v = session?.rt?.watches.get("armUp")?.();
      return typeof v === "boolean" ? v : (session?.rt?.armDeg || 0) > 200;
    };
    let armPair = null;
    const armButton = () => (armPair ? armPair[armIsUp() ? 1 : 0] : "RUp");
    window.RobotPad.armButton = armButton;
    /* A button that is held as long as the pointer, Enter or Space is down. */
    function holdKey(cls, key, name, small, press) {
      const c = el("button", { type: "button", class: "padKey " + cls, "aria-pressed": "false" }, el("kbd", {}, key), name ? el("b", {}, name) : null, small ? el("small", {}, small) : null);
      const down = () => {
        wakeProgram();
        press(true);
      };
      c.addEventListener("pointerdown", (e) => {
        if (e.button > 0) return;
        c.setPointerCapture?.(e.pointerId);
        down();
      });
      for (const t of ["pointerup", "pointercancel", "lostpointercapture", "blur"]) c.addEventListener(t, () => press(false));
      c.addEventListener("keydown", (e) => {
        if ((e.key === "Enter" || e.key === " ") && !e.repeat) {
          e.preventDefault();
          down();
        }
      });
      c.addEventListener("keyup", (e) => (e.key === "Enter" || e.key === " ") && press(false));
      return c;
    }
    function renderPadLabels() {
      const jobs = controlJobs(),
        kids = [],
        find = (job) => BUTTONS.find((b) => jobs[b] === job),
        up = find(JOBS.raiseArm),
        down = find(JOBS.lowerArm);
      chips.clear();
      armPair = up && down ? [up, down] : null;
      if (jobs.A || jobs.C) {
        const move = (code, key, a, v, name) => {
          const c = holdKey("move m" + key, key, "", "", (on) => pad.set("chip" + code, a, on ? v : 0));
          c.setAttribute("aria-label", name);
          chips.set(code, c);
          return c;
        };
        kids.push(el("div", { class: "padMove", role: "group", "aria-label": "Drive" }, move("up", "W", "A", 100, "Forward"), move("left", "A", "C", -100, "Turn left"), move("back", "S", "A", -100, "Back"), move("right", "D", "C", 100, "Turn right")));
      }
      const list = el("div", { class: "padActs" });
      const chip = (id, key, name, small, press, hot) => {
        const c = holdKey("", key, name, small, press);
        c.addEventListener("pointerenter", () => pad3d?.setHover(hot()));
        c.addEventListener("pointerleave", () => pad3d?.setHover(null));
        chips.set(id, c);
        list.append(c);
      };
      for (const b of ["LUp", "RUp", "FUp", "LDown", "FDown", "EUp", "EDown", "RDown", "L3", "R3"]) {
        if (armPair && b === up) {
          let held = null;
          chip("arm", "L", JOBS.raiseArm, nameOf(up), (on) => {
            if (on) held = armButton();
            if (held) pad.set("chiparm", held, on);
            if (!on) held = null;
          }, armButton);
        }
        if (jobs[b] && !armPair?.includes(b)) chip(b, KEY_LABEL[b] || "·", jobs[b], nameOf(b), (on) => pad.set("chip" + b, b, on), () => b);
        if (b === "FUp" && state.program === "driver") chip("load", "Q", "Load bag", "field", (on) => on && loadBag(), () => null);
      }
      kids.push(list);
      $("padKeys").replaceChildren(...kids);
    }
    const loadBag = () => session?.phase === "play" && !session.fast && lab.load();
    window.addEventListener("keydown", (e) => {
      if (e.code !== "KeyQ" || e.repeat || e.ctrlKey || e.metaKey || e.altKey || !padKeysOn() || session.program !== "driver") return;
      if (["INPUT", "SELECT", "TEXTAREA"].includes(e.target?.tagName)) return;
      e.preventDefault();
      loadBag();
    });
    /* First touch of the controller starts the Driver program if nothing is running. */
    function wakeProgram() {
      if (!session || session.phase === "done") {
        if (state.program === "driver") runDemo({ kind: "driver", manual: true, pose: guide.LANE, view: "follow", title: "Driver program" }, true);
      }
    }
    function syncPad() {
      if ($("padPanel").hidden) return;
      pad3d?.setPower(!!session?.rt?.running);
      for (const b of BUTTONS) chips.get(b)?.setAttribute("aria-pressed", String(pad.buttons[b]));
      for (const [code, a, v] of [["up", "A", 1], ["back", "A", -1], ["left", "C", -1], ["right", "C", 1]]) chips.get(code)?.setAttribute("aria-pressed", String(pad.axes[a] * v > 5));
      const arm = chips.get("arm");
      if (arm && armPair) {
        const isUp = armIsUp(),
          b = armPair[isUp ? 1 : 0];
        arm.setAttribute("aria-pressed", String(armPair.some((q) => pad.buttons[q])));
        const [, name, small] = arm.children;
        if (small.textContent !== nameOf(b)) {
          name.textContent = isUp ? JOBS.lowerArm : JOBS.raiseArm;
          small.textContent = nameOf(b);
        }
      }
    }
    pad.listeners.add(syncPad);
    function openPad(show = true) {
      const p = $("padPanel");
      if (!show) return closePad();
      p.hidden = false;
      document.body.classList.add("pad-open");
      $("openPad").setAttribute("aria-expanded", "true");
      if (!pad3d) {
        try {
          pad3d = window.RobotPad.create(THREE, $("padHost"), {
            touched: () => wakeProgram(),
            hover: (h) => ($("padHint").textContent = h ? hint(h) : ""),
            view: () => markView(null),
          });
        } catch (e) {
          console.error(e);
          $("padHost").textContent = "The 3D controller could not start. The buttons still work.";
        }
      }
      renderPadLabels();
      pad3d?.wake();
      syncPad();
    }
    const padKeysOn = () => !$("padPanel").hidden && !!session;
    const hint = (h) => {
      const jobs = controlJobs();
      if (h === "L3" || h === "R3") {
        const [x, y] = h === "L3" ? ["B", "A"] : ["C", "D"];
        return [[y, jobs[y]], [x, jobs[x]]].filter((q) => q[1]).map((q) => q.join(": ")).join(" · ") || "Not used";
      }
      return `${nameOf(h)}: ${jobs[h] || "not used"}`;
    };
    function closePad() {
      $("padPanel").hidden = true;
      document.body.classList.remove("pad-open");
      $("openPad").setAttribute("aria-expanded", "false");
      window.RobotPad.dropKeys();
    }
    const markView = (v) => {
      for (const k of ["play", "front", "top"]) $("padView_" + k).setAttribute("aria-pressed", String(k === v));
    };
    for (const v of ["play", "front", "top"])
      $("padView_" + v).addEventListener("click", () => {
        pad3d?.setView(v);
        markView(v);
      });
    $("openPad").addEventListener("click", () => {
      if (!session) {
        setProgram("driver");
        runAll();
      } else openPad(true);
    });
    $("padClose").addEventListener("click", closePad);
    window.RobotPad.enableKeys(padKeysOn);

    /* ---------- start ---------- */
    ta.value = src();
    setLines();
    optionInputs();
    showErrors(built.errors);
    renderPart();
    renderPath();
    renderPadLabels();
    $("clFollow").checked = true;
    setTab(isAuto(state.program) ? "path" : "parts");
    renderResults();
    window.addEventListener("robotlab:drawer", (e) => {
      if (e.detail !== "Code") return;
      measure();
      if (!ta.scrollTop && part()) goTo(part().line);
    });
    window.codeLab = {
      state, options, runDemo, runAll, selectPart, setProgram, setSource, setNumbers, setTab, useTry, openPad, closePad, leave, get session() { return session; }, set speed(v) { speed = v; }, get speed() { return speed; }, cache, get pad3d() { return pad3d; },
    };
  };
  if (document.readyState === "complete") start();
  else window.addEventListener("load", start);
})();
