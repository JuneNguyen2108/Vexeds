/* Guide to the Zenith programs: what each part does, a demo for it, and numbers worth changing.
   Part titles, notes and warnings in Vietnamese are read from the program's own comments (see parseParts). */
"use strict";
(() => {
  /* Start positions in field inches. yaw 0 looks toward the blue loading corner, +yaw turns left. */
  const START = { x: 62, z: 48.4, yaw: -Math.PI / 2 }, // Auto start: tuned so the shipped numbers reach the L4 post
    START4 = { x: 62.1, z: 44.75, yaw: -Math.PI / 2 }, // Route 4 start: middle of the area where all three L4 bags land, as on the real robot
    OPEN = { x: 57, z: 55, yaw: 0 }, // free floor in front of the barrier
    LANE = { x: 66, z: 51, yaw: 0 }; // shooting lane, blue bags straight ahead
  /* Controller script: [controls held, milliseconds]. Everything is released between entries. */
  const S = {
    drive: [[{ A: 100 }, 1100], [{}, 300], [{ A: -100 }, 900], [{}, 300], [{ C: 70 }, 700], [{}, 300], [{ C: -70 }, 700], [{}, 500]],
    straight: [[{ A: 100 }, 1500], [{}, 700]],
    turn: [[{ C: 100 }, 900], [{}, 700]],
    creep: [[{ A: 12 }, 1200], [{ A: 20 }, 1200], [{ A: 30 }, 1200], [{}, 500]],
    arm: [[{ RUp: 1 }, 150], [{}, 1900], [{ RDown: 1 }, 150], [{}, 1500]],
    armUp: [[{ RUp: 1 }, 150], [{}, 2200]],
    shot: [[{ RUp: 1 }, 150], [{}, 1500], [{ LUp: 1 }, 120], [{ A: 60 }, 750], [{}, 1100], [{ A: -80 }, 900], [{}, 300], [{ FUp: 1 }, 150], [{}, 4200]],
    blocked: [[{ FUp: 1 }, 150], [{}, 700], [{ RUp: 1 }, 150], [{}, 1500], [{ LUp: 1 }, 120], [{ A: 60 }, 750], [{}, 1100], [{ A: -80 }, 900], [{}, 300], [{ FUp: 1 }, 150], [{}, 4200]],
    reloadDrive: [[{ RUp: 1 }, 150], [{}, 1500], [{ LUp: 1 }, 120], [{ A: 60 }, 750], [{}, 1100], [{ A: -80 }, 900], [{}, 300], [{ FUp: 1 }, 150], [{}, 300], [{ A: 60 }, 900], [{ A: -60 }, 900], [{}, 2400]],
    bag: [[{ LUp: 1 }, 120], [{ A: 60 }, 750], [{}, 900], [{ LUp: 1 }, 120], [{}, 400]],
    spit: [[{ LUp: 1 }, 120], [{ A: 60 }, 700], [{}, 150], [{ LDown: 1 }, 1300], [{ LUp: 1 }, 120], [{}, 600]],
    ports: [[{ A: 100 }, 900], [{}, 300], [{ C: 70 }, 600], [{}, 300], [{ LUp: 1 }, 120], [{}, 700], [{ RUp: 1 }, 150], [{}, 1500]],
    idle: [[{}, 5200]],
    settle: [[{}, 600], [{ A: 60 }, 700], [{}, 400]],
  };
  /* Titles of the Auto steps, by the number in the program's own stepPause("P1.1 ...") labels: [English, Vietnamese]. */
  const STEPS = {
    "P1.1": ["Intake on", "Bật intake"], "P1.2": ["Forward, intake in reverse", "Tiến, intake quay ngược"], "P1.3": ["Wait", "Chờ"], "P1.4": ["Back, intake on", "Lùi, bật intake"],
    "P1.5": ["Turn left to the L4 post", "Quay trái về cột L4"], "P1.6": ["Slow speed", "Chuyển tốc độ chậm"], "P1.7": ["Forward, press on the post", "Tiến, ép sát cột"], "P1.8": ["Arm up: yellow bag 1", "Nâng tay: túi vàng 1"],
    "P1.9": ["Let the bag settle", "Chờ túi rơi"], "P1.10": ["Normal speed", "Trả lại tốc độ nhanh"],
    "P2.1": ["Arm down", "Hạ tay"], "P2.2": ["Back", "Lùi"], "P2.3": ["Turn right to the bag", "Quay phải tới túi"], "P2.4": ["Intake on", "Bật intake"], "P2.5": ["Forward, take the bag", "Tiến, ăn túi"],
    "P2.6": ["Wait for the bag", "Chờ túi vào"], "P2.7": ["Back", "Lùi"], "P2.8": ["Turn left to the post", "Quay trái về cột"], "P2.10": ["Press on the post", "Ép vào cột"], "P2.11": ["Arm up: yellow bag 2", "Nâng tay: túi vàng 2"], "P2.12": ["Let the bag settle", "Chờ túi rơi"],
    "P3.1": ["Arm down", "Hạ tay"], "P3.2": ["Back", "Lùi"], "P3.3": ["Turn right to the bag", "Quay phải tới túi"], "P3.4": ["Intake on", "Bật intake"], "P3.5": ["Forward, take the bag", "Tiến, ăn túi"],
    "P3.6": ["Wait for the bag", "Chờ túi vào"], "P3.7": ["Back", "Lùi"], "P3.9": ["Turn left to the post", "Quay trái về cột"], "P3.10": ["Press on the post", "Ép vào cột"], "P3.11": ["Arm up: yellow bag 3", "Nâng tay: túi vàng 3"], "P3.12": ["Let the bag settle", "Chờ túi rơi"], "P3.13": ["Back, arm stays up", "Lùi, tay vẫn nâng"],
    "P4.1": ["Curve back from the post", "Lùi cong rời cột"], "P4.2": ["Intake on", "Bật intake"], "P4.3": ["Fast speed", "Chuyển tốc độ nhanh"], "P4.4": ["Forward", "Tiến"], "P4.5": ["Turn left", "Quay trái"], "P4.6": ["Along the wall, take bags", "Men tường, ăn túi"],
    "P5.1": ["Intake on", "Bật intake"], "P5.2": ["Back", "Lùi"], "P5.3": ["Wait", "Chờ"], "P5.4": ["Forward, curve right", "Tiến cong phải"], "P5.5": ["Back", "Lùi"], "P5.6": ["Curve back to the shooting spot", "Lùi cong về chỗ bắn"],
    "P6.1": ["Back and SHOOT 1", "Lùi và BẮN 1"], "P6.2": ["Intake on", "Bật intake"], "P6.3": ["Forward, take a bag", "Tiến, ăn túi"], "P6.4": ["Back and SHOOT 2", "Lùi và BẮN 2"], "P6.6": ["Intake on", "Bật intake"],
    "S.1": ["Forward, take a bag", "Tiến, ăn túi"], "S.2": ["Back and SHOOT", "Lùi và BẮN"],
  };
  const PHASES = {
    1: ["Yellow bag 1 on L4", "Túi vàng 1 lên L4"], 2: ["Yellow bag 2 on L4", "Túi vàng 2 lên L4"], 3: ["Yellow bag 3 on L4", "Túi vàng 3 lên L4"], 4: ["Leave L4, take bags", "Rời L4, ăn túi"],
    5: ["Square up on the wall", "Ép thẳng vào tường"], 6: ["First two shots", "Hai phát bắn đầu"], 7: ["Take and shoot, again and again", "Lặp: ăn túi rồi bắn"],
  };
  /* Route 4 names its steps freely, for example stepPause("L4#2 RIGHT gyro"): [names for that label], and the phase for how a label starts. */
  const LABELS = {
    "P1 fwd 10cm": ["Forward", "Tiến"], "P1 LEFT 40": ["Turn left to the L4 post", "Quay trái về cột L4"], "P1 fwd to post": ["Forward, press on the post", "Tiến, ép vào cột"],
    "P1 arm UP": ["Arm up: yellow bag 1", "Nâng tay: túi vàng 1"], "L4#1 arm DOWN": ["Arm down", "Hạ tay"],
    "L4#2 back 30+": ["Back", "Lùi"], "L4#2 RIGHT gyro": ["Turn right to the bag", "Quay phải tới túi"], "L4#2 fwd 120+ pick": ["Forward, take the bag", "Tiến, ăn túi"], "L4#2 back 130+": ["Back", "Lùi"],
    "L4#2 LEFT aim tower": ["Turn left, aim at the post", "Quay trái, nhắm vào cột"], "L4#2 fwd to tower": ["Forward, press on the post", "Tiến, ép vào cột"], "L4#2 arm UP": ["Arm up: yellow bag 2", "Nâng tay: túi vàng 2"], "L4#2 arm DOWN": ["Arm down", "Hạ tay"],
    "L4#3 back 75": ["Back", "Lùi"], "L4#3 RIGHT gyro": ["Turn right to the bag", "Quay phải tới túi"], "L4#3 fwd 80+ pick": ["Forward, take the bag", "Tiến, ăn túi"], "L4#3 back 80+": ["Back", "Lùi"],
    "L4#3 LEFT aim tower": ["Turn left, aim at the post", "Quay trái, nhắm vào cột"], "L4#3 fwd to tower": ["Forward, press on the post", "Tiến, ép vào cột"], "L4#3 arm UP (stays)": ["Arm up: yellow bag 3, arm stays up", "Nâng tay: túi vàng 3, tay giữ trên"],
    "BAG1 back 80+": ["Back away from the post", "Lùi khỏi cột"], "BAG1 LEFT 65": ["Turn left", "Quay trái"], "BAG1 fwd 130": ["Forward to the wall", "Tiến về phía tường"], "BAG1 RIGHT to wall": ["Turn right, along the wall", "Quay phải, dọc theo tường"],
    "BAG1 fwd onto wall": ["Forward, take color bag 1", "Tiến, ăn túi màu 1"], "BAG1 back 200": ["Back along the wall", "Lùi dọc tường"],
    "P2 extra back+fire1": ["Back and SHOOT 1", "Lùi và BẮN 1"], "P2 fwd 40cm": ["Forward, take color bag 2", "Tiến, ăn túi màu 2"], "P2 wait bag 2": ["Wait for the bag", "Chờ túi vào"],
    "P2 fwd 300 before #2": ["A little more forward", "Tiến thêm một chút"], "P2 back40 + fire2": ["Back and SHOOT 2", "Lùi và BẮN 2"],
    "P3 #%d fwd 55cm+300": ["Forward, take a bag", "Tiến, ăn túi"], "P3 #%d wait": ["Short wait", "Chờ một chút"], "P3 #%d back+shoot": ["Back and SHOOT", "Lùi và BẮN"],
  };
  const GROUPS = [
    [/^(P1|L4#1)\b/, PHASES[1]], [/^L4#2\b/, PHASES[2]], [/^L4#3\b/, PHASES[3]], [/^BAG1\b/, ["Color bag 1 along the wall", "Túi màu 1 dọc tường"]],
    [/^P2\b/, ["First two shots", "Hai phát bắn đầu"]], [/^P3\b/, PHASES[7]],
  ];
  /* Splits a function body into statements. A line can hold several, and a statement can run over several lines. */
  function statements(lines, from, to) {
    const out = [];
    let text = "",
      line = 0,
      depth = 0,
      quote = "";
    const push = () => {
      if (text.trim()) out.push({ line, text: text.trim().replace(/\s+/g, " ") });
      text = "";
    };
    for (let i = from; i < to; i++) {
      for (let k = 0; k < lines[i].length; k++) {
        const c = lines[i][k];
        if (!text.trim() && /\S/.test(c)) line = i + 1;
        text += c;
        if (quote) {
          if (c === "\\") text += lines[i][++k] ?? "";
          else if (c === quote) quote = "";
        } else if (c === '"' || c === "'") quote = c;
        else if (c === "(") depth++;
        else if (c === ")") depth--;
        else if (!depth && ";{}".includes(c)) push();
      }
      text += " ";
    }
    push();
    return out;
  }
  /* A route whose autoRoutine() holds the steps itself (Route 4). Functions it calls that have steps are read in place;
     the start of each label tells which phase a step belongs to. */
  function parseInline(lines, range) {
    const phases = [];
    let phase = null,
      step = null,
      looped = false,
      format = "";
    const walk = (fn, seen) => {
      const r = range(fn);
      let depth = 0,
        loopAt = -1; // how deep the braces are, and where the loop with steps started
      for (const s of statements(lines, r[0] + 1, r[1])) {
        const text = s.text.replace(/^if \(!autoAborted\) /, "");
        if (/^(while|for)\b/.test(text) && loopAt < 0) {
          looped = true;
          loopAt = depth;
          step = null;
        }
        if (text.endsWith("{")) depth++;
        if (text.endsWith("}") && --depth === loopAt) {
          looped = false;
          loopAt = -1;
          step = null;
        }
        format = /^sn?printf\([^"]*"([^"]*)"/.exec(text)?.[1] ?? format;
        const m = /^stepPause\(\s*("([^"]*)"|\w+)\s*(?:,\s*(.*?))?\);$/.exec(text);
        if (m) {
          const label = m[2] ?? format,
            k = GROUPS.findIndex(([q]) => q.test(label)),
            key = k < 0 ? label.split(" ")[0] : k;
          if (!phase || phase.key !== key) {
            step = null;
            phases.push((phase = { key, name: "part" + (phases.length + 1), n: phases.length + 1, names: GROUPS[k]?.[1], line: s.line, end: s.line, steps: [] }));
          }
          const loops = phase.steps.filter((q) => q.loop).length;
          phase.steps.push((step = { id: looped ? "S." + (loops + 1) : `P${phase.n}.${phase.steps.length + 1}`, label, names: LABELS[label] || [label, label], fn, line: s.line, code: [], loop: looped }));
          if (m[3] && m[3] !== "0") step.code.push({ line: s.line, text: `pauseMs(${m[3]});` });
          continue;
        }
        const call = /^(\w+)\(\);$/.exec(text)?.[1];
        if (call && !seen.includes(call) && range(call) && lines.slice(...range(call)).some((l) => /\bstepPause\(/.test(l))) {
          step = null;
          walk(call, [...seen, call]);
          step = null;
        } else if (step && /^\w/.test(text) && /[(=]/.test(text) && !/^(if|else|while|for|sn?printf|return|break|switch|char|int|bool)\b/.test(text)) {
          step.code.push({ line: s.line, text });
          phase.end = s.line;
        }
      }
    };
    walk("autoRoutine", ["autoRoutine"]);
    return phases;
  }
  /* The readable Route 4: every move is a step. [label of the same step in the program that runs, call, names, phase] */
  const PLAIN = [
    ["P1 fwd 10cm", "driveMm", 1], ["P1 LEFT 40", "turnTo", 1], ["P1 fwd to post", "driveMm", 1], ["P1 arm UP", "armUp", 1], ["L4#1 arm DOWN", "armDown", 1],
    ["L4#2 back 30+", "driveMm", 2], ["L4#2 RIGHT gyro", "turnTo", 2], ["L4#2 fwd 120+ pick", "driveMm", 2], ["L4#2 back 130+", "driveMm", 2], ["L4#2 LEFT aim tower", "turnTo", 2],
    ["L4#2 fwd to tower", "driveMm", 2], ["L4#2 arm UP", "armUp", 2], ["L4#2 arm DOWN", "armDown", 2],
    ["L4#3 back 75", "driveMm", 3], ["L4#3 RIGHT gyro", "turnTo", 3], ["L4#3 fwd 80+ pick", "driveMm", 3], ["L4#3 back 80+", "driveMm", 3], ["L4#3 LEFT aim tower", "turnTo", 3],
    ["L4#3 fwd to tower", "driveMm", 3], ["L4#3 arm UP (stays)", "armUp", 3],
    ["BAG1 back 80+", "driveMm", 4], ["BAG1 LEFT 65", "turnTo", 4], ["BAG1 fwd 130", "driveMm", 4], ["BAG1 RIGHT to wall", "turnTo", 4], ["BAG1 fwd onto wall", "driveMm", 4],
    ["BAG1 back 200", "backAndShoot", 5, LABELS["P2 extra back+fire1"]], ["P2 fwd 40cm", "wallRun", 5], ["P2 back40 + fire2", "backAndShoot", 5],
    ["P3 #%d fwd 55cm+300", "wallRun", 6], ["P3 #%d back+shoot", "backAndShoot", 6],
  ];
  const MOVES = { driveMm: ["Drive straight", "Chạy thẳng"], turnTo: ["Turn", "Quay"], armUp: ["Arm up", "Nâng tay"], armDown: ["Arm down", "Hạ tay"], wallRun: ["Along the wall", "Đi dọc tường"], backAndShoot: ["Back and SHOOT", "Lùi và BẮN"] };
  const callOf = (text) => /^(\w+)\(/.exec(text)?.[1];
  function parsePlain(lines, range) {
    const phases = [];
    let phase = null,
      step = null,
      looped = false,
      next = 0,
      wait = []; // statements that prepare the next move
    const walk = (fn) => {
      const r = range(fn);
      for (const s of statements(lines, r[0] + 1, r[1])) {
        const name = callOf(s.text);
        if (/^(while|for)\b/.test(s.text)) looped = true;
        else if (s.text === "}") {
          if (looped) step = null;
          looped = false;
        } else if (MOVES[name]) {
          const known = PLAIN[next]?.[1] === name ? PLAIN[next++] : null,
            key = known?.[2] ?? phase?.key ?? 1;
          if (phase?.key !== key) phases.push((phase = { key, name: "part" + (phases.length + 1), n: phases.length + 1, names: GROUPS[key - 1][1], line: s.line, end: s.line, steps: [] }));
          const line = wait[0]?.line ?? s.line,
            loops = phase.steps.filter((q) => q.loop).length;
          step = { id: looped ? "S." + (loops + 1) : `P${phase.n}.${phase.steps.length + 1}`, label: known?.[0] ?? s.text, names: known ? known[3] || LABELS[known[0]] : MOVES[name], fn, line, main: s.line, code: [...wait, { line: s.line, text: s.text }], loop: looped };
          phase.steps.push(step);
          phase.end = s.line;
          wait = [];
        } else if (/^(intakeOn|headingGoal)\b/.test(s.text)) wait.push({ line: s.line, text: s.text });
        else if (name && /^\w+\(\);$/.test(s.text) && range(name) && lines.slice(...range(name)).some((l) => /\bdriveMm\(/.test(l)) && name !== fn) {
          walk(name);
          step = null;
        } else if (step && name) {
          step.code.push({ line: s.line, text: s.text });
          phase.end = s.line;
        }
      }
    };
    walk("autoRoutine");
    return phases;
  }
  /* Connects the program that runs with the readable one on the screen: where the first is, seen as a place in the second. */
  const SAME = {
    driveMm: "l4Drive l4Fwd l4Back l4FwdTower blockDrive wallFwdIn", turnTo: "turnTo l4GyroRight l4GyroBackTo blockTurn turnRightToWall", armUp: "armUp l4ArmUp", armDown: "armDownStart",
    waitArmDown: "armDownWait", wallRun: "wallFwd wallFwdTime", backAndShoot: "wallBack extraBackAndShoot continuousBackShoot", pauseMs: "pauseMs", intakeOn: "intakeOn", intakeOff: "intakeOff",
    checkBattery: "batteryWarn", startUp: "startupUntilReady startupSequence",
  };
  const MERGED = { "P2 extra back+fire1": "BAG1 back 200", "P2 wait bag 2": "P2 fwd 40cm", "P2 fwd 300 before #2": "P2 fwd 40cm", "P3 #%d wait": "P3 #%d fwd 55cm+300" };
  /* Numbers that mean the same in both: [name in the program that runs, what to add]. */
  const NUMBERS = {
    DRIVE_SPEED: [["L4_DRIVE_SPEED"]], WALL_SPEED: [["WALL_SPEED"]], TURN_SPEED: [["TURN_MAX_SPEED"]], MIN_DRIVE: [["DRIVE_MIN_SPEED"]], MIN_TURN: [["TURN_MIN_SPEED"]],
    FIRST_PULL_MS: [["PULL_MSEC"]], FIRE_MS: [["RELEASE_MSEC"]], AFTER_FIRE_MS: [["AFTER_SHOT_MSEC"]], RELOAD_MS: [["RELOAD_MSEC"]], BAG_OUT_MS: [["SHOT_OUT_MS"]],
    ARM_UP: [["L4_ARM_UP_POS"], ["ARM_UP_POS", 10]], ARM_CLEAR: [["ARM_CLEAR_DEG"]], ARM_HOME_MS: [["ARM_INIT_MS"]], LOW_BATTERY: [["LOW_BATTERY_PCT"]],
  };
  function mirror(run, shown) {
    const from = parseSteps(run).flatMap((p) => p.steps),
      to = parseSteps(shown).flatMap((p) => p.steps),
      lines = shown.split("\n"),
      twin = Object.fromEntries(Object.entries(SAME).flatMap(([k, v]) => v.split(" ").map((q) => [q, k])));
    const at = (re, a = 0) => lines.findIndex((l, i) => i >= a && re.test(l)) + 1;
    const def = (name) => at(new RegExp(`^\\w+\\s+${name}\\s*\\(`)),
      calls = (name, fn) => at(new RegExp(`^\\s+${name}\\(`), def(fn)),
      twinStep = (label) => to.find((q) => q.label === (MERGED[label] ?? label));
    return {
      /* stack of the running program -> stack of the readable program */
      frames(stack) {
        const i = stack.findLastIndex((f) => from.some((q) => q.fn === f.name)),
          out = stack[0]?.name === "main" ? [{ name: "main", line: 0 }] : [];
        if (i < 0) {
          const helper = stack.map((f) => twin[f.name]).find(Boolean);
          if (out.length) out[0].line = helper ? calls(helper, "main") : at(/Led\.pressing\(\)/, def("main"));
          if (helper) out.push({ name: helper, line: def(helper) });
          return out;
        }
        if (out.length) out[0].line = calls("autoRoutine", "main");
        const step = from.findLast((q) => q.fn === stack[i].name && q.line <= stack[i].line),
          same = step && twinStep(step.label),
          helper = twin[stack[i + 1]?.name];
        if (!same) return [...out, { name: "autoRoutine", line: def("autoRoutine") }];
        if (same.fn !== "autoRoutine") out.push({ name: "autoRoutine", line: calls(same.fn, "autoRoutine") });
        out.push({ name: same.fn, line: (helper && same.code.find((c) => callOf(c.text) === helper)?.line) || same.main });
        if (helper) out.push({ name: helper, line: def(helper) });
        return out;
      },
      /* breakpoints on a move work in both programs; null: one of them is somewhere else */
      breaks(set) {
        const out = [...set].map((n) => from.find((q) => q.label === to.find((k) => k.main === n)?.label)?.line);
        return out.includes(undefined) ? null : new Set(out);
      },
    };
  }
  /* Reads the Auto route from the program: the phase functions in the order autoRoutine() calls them, and in each one
     the steps (stepPause labels) with the statements that belong to them. Works on edited programs too. */
  function parseSteps(source) {
    const lines = source.split("\n").map((l) => l.replace(/\/\/.*$/, "").trimEnd());
    const range = (name) => {
      const a = lines.findIndex((l) => new RegExp(`^void\\s+${name}\\s*\\([^;]*$`).test(l));
      const b = a < 0 ? -1 : lines.findIndex((l, i) => i > a && /^}/.test(l));
      return b < 0 ? null : [a, b];
    };
    const root = range("autoRoutine");
    if (!root) return [];
    if (lines.slice(...root).some((l) => /\bstepPause\(/.test(l))) return parseInline(lines, range);
    if (lines.slice(...root).some((l) => /\b(backAndShoot|driveMm)\(/.test(l)) && !lines.some((l) => /\bstepPause\(/.test(l))) return parsePlain(lines, range);
    const phases = [];
    for (let i = root[0] + 1; i < root[1]; i++) {
      const name = /^\s*(\w+)\(\);/.exec(lines[i])?.[1],
        r = name && range(name);
      if (!r || phases.some((p) => p.name === name)) continue;
      const steps = [];
      let step = null,
        looped = false,
        format = "",
        text = "",
        from = 0;
      for (let k = r[0] + 1; k < r[1]; k++) {
        const l = lines[k].trim();
        if (!l) continue;
        if (!text) from = k + 1;
        text += (text ? " " : "") + l;
        // a statement can run over several lines
        if (!/[;{}]$/.test(l)) continue;
        const stmt = text;
        text = "";
        if (/^(while|for)\b/.test(stmt)) looped = true;
        format = /snprintf\([^"]*"([^"]*)"/.exec(stmt)?.[1] ?? format;
        const m = /^stepPause\(\s*("([^"]*)"|\w+)\s*(?:,\s*(.*?))?\);$/.exec(stmt);
        if (m) {
          const label = m[2] ?? format,
            id = /^P\d+\.\d+/.exec(label)?.[0] || (looped ? "S." + (steps.filter((q) => q.loop).length + 1) : label);
          steps.push((step = { id, label, fn: name, line: from, code: [], loop: looped }));
          if (m[3] && m[3] !== "0") step.code.push({ line: from, text: `pauseMs(${m[3]});` });
        } else if (step && /^\w[\w.]*(\(| = )/.test(stmt) && !/^(if|while|for|snprintf|return|break|switch)\b/.test(stmt)) step.code.push({ line: from, text: stmt });
      }
      if (steps.length) phases.push({ name, n: Number(/^phase(\d+)/.exec(name)?.[1]) || 0, line: r[0] + 1, end: r[1] + 1, steps });
    }
    return phases;
  }
  const drive = (script, more) => ({ kind: "driver", script, pose: OPEN, view: "follow", ...more });
  const code = (text, more) => ({ kind: "snippet", code: text, pose: OPEN, view: "follow", ...more });
  const run = (from, to, more) => ({ kind: "route", from, to, view: "field", ...more });
  /* try: { set: {NAME: value} } edits numbers, { find, put } edits code, { code } edits the demo line. */
  const driver = [
    {
      title: "Get the tools out",
      text: "Loads the libraries every VEX program needs: printing, true/false, math and the VEX IQ commands. Nothing moves here. Without these lines the program cannot build.",
    },
    {
      title: "Name every motor and sensor",
      text: "Each line is a name tag: this motor is called Left and sits in port 7. true means the motor is mounted the other way round, so its direction is flipped.",
      demo: drive(S.ports, { title: "Drive, intake and arm check" }),
      tries: [
        { label: "Left motor: PORT7 → PORT3", find: "Left = motor(PORT7, true)", put: "Left = motor(PORT3, true)", effect: "Nothing is plugged into port 3, so only the right wheels push and the robot circles." },
        { label: "Left motor: true → false", find: "Left = motor(PORT7, true)", put: "Left = motor(PORT7, false)", effect: "The left wheels run backwards. Pushing A spins the robot." },
      ],
    },
    { title: "Written by VEXcode", text: "VEXcode adds this block by itself. It prepares random numbers when the program starts. The robot code never uses them, so you can skip it." },
    {
      title: "The numbers you can tune",
      text: "The settings table of the robot. const means the number stays fixed while the program runs. Change one number at a time, run it, then write down the result.",
      demo: drive([...S.drive, ...S.arm], { title: "Drive, turn and lift" }),
      tries: [
        { label: "DEADBAND 15 → 30", set: { DEADBAND: 30 }, effect: "A gentle push (12, then 20, then 30) no longer moves the robot until the last one.", demo: drive(S.creep, { title: "Gentle push: 12, 20, 30" }) },
        { label: "TURN_FACTOR 0.8 → 0.5", set: { TURN_FACTOR: 0.5 }, effect: "The robot turns slower and is easier to aim.", demo: drive(S.turn, { title: "Full right turn" }) },
        { label: "RIGHT_TRIM 0.8 → 0.9", set: { RIGHT_TRIM: 0.9 }, effect: "The right wheels push harder, so the robot drifts left.", demo: drive(S.straight, { title: "Full speed ahead" }) },
        { label: "ARM_UP_POS 460 → 400", set: { ARM_UP_POS: 400 }, effect: "The L4 arm stops lower.", demo: drive(S.armUp, { title: "Raise the arm" }) },
        { label: "RELEASE_MSEC 900 → 300", set: { RELEASE_MSEC: 300 }, effect: "The bag still flies, because it leaves almost at once. On the real robot such a short release may give a weak shot, so test it.", demo: drive(S.shot, { pose: LANE, title: "Collect and shoot" }) },
        { label: "SHOOT_FRACTION 0.7 → 0.95", set: { SHOOT_FRACTION: 0.95 }, effect: "The arm must be almost at the top before F Up is allowed. Here it is, so the shot still happens.", demo: drive(S.shot, { pose: LANE, title: "Collect and shoot" }) },
      ],
    },
    {
      title: "The robot's memory",
      text: "Variables the robot updates while it works: is the arm up, is a shot running, is the battery low. Open the Live tab during the demo to watch armBusy, armUp and shotPhase change.",
      demo: drive(S.shot, { pose: LANE, title: "Watch the variables change", tab: "live" }),
    },
    {
      title: "Small helper functions",
      text: "Functions are spells: write once, call by name. These cap a number, blink the light, set the light color and move the arm to an angle. moveArmTo gives up after a time limit so a jammed arm cannot hang the robot.",
      demo: drive(S.arm, { title: "moveArmTo: up, then down" }),
      tries: [{ label: "ARM_TOL_DEG 10 → 60", set: { ARM_TOL_DEG: 60 }, effect: "The arm counts as arrived 60 degrees early and stops too low." }],
    },
    {
      title: "Start-up: calibrateAll",
      text: "The warm-up. The robot stops all motors, pulls the shooter back for 5 seconds, lowers the arm to its stop and sets every angle to 0. Red and yellow blinking means wait; green means ready.",
      demo: { kind: "boot", until: "runDriver", pose: OPEN, view: "follow", title: "Full start-up" },
      tries: [
        { label: "PULL_MSEC 5000 → 1000", set: { PULL_MSEC: 1000 }, effect: "The bands are pulled only part of the way. Check Bands pulled in Results." },
        { label: "ARM_INIT_MS 1000 → 20", set: { ARM_INIT_MS: 20 }, effect: "The arm has no time to reach the bottom, so the screen warns that it did not move." },
      ],
    },
    {
      title: "Driving and intake",
      text: "Left stick (A) drives forward and back, right stick (C) turns. To turn, one side adds power and the other subtracts it. L Up switches the intake on or off; holding L Down pushes a bag back out.",
      demo: drive(S.spit, { pose: LANE, title: "Collect a bag, then push it out" }),
      tries: [
        { label: "Turn the other way", find: "clampf(driveInput * leftTrim + turnInput * TURN_FACTOR, MAX_SPEED)", put: "clampf(driveInput * leftTrim - turnInput * TURN_FACTOR, MAX_SPEED)", effect: "Both sides now subtract the turn, so pushing C drives backward instead of turning.", demo: drive(S.turn, { title: "Full right turn" }) },
        { label: "TURN_FACTOR 0.8 → 0.4", set: { TURN_FACTOR: 0.4 }, effect: "Half the turning speed.", demo: drive(S.turn, { title: "Full right turn" }) },
      ],
    },
    {
      title: "Main loop: when may it shoot?",
      text: "The robot repeats this about 50 times each second: drive, intake, check buttons. F Up shoots only when the arm is high enough, the shooter is idle and nothing else is moving. The demo presses F Up too early first, and the robot ignores it.",
      demo: drive(S.blocked, { pose: LANE, title: "Too early, then a real shot" }),
      tries: [
        {
          label: "Allow shots with the arm down", set: { SHOOT_MIN_ARM_POS: 0 },
          effect: "The first press now fires with the arm down. On the real robot the carriage would hit the L4 cage.",
        },
      ],
    },
    {
      title: "Shooting step by step",
      text: "A shot has three phases, like a traffic light: release (0.9 s), rest (0.1 s), pull back (2.5 s). The loop only counts down, so you can still drive while the bands are being pulled.",
      demo: drive(S.reloadDrive, { pose: LANE, title: "Shoot, then drive while reloading" }),
      tries: [
        { label: "AFTER_SHOT_MSEC 100 → 1000", set: { AFTER_SHOT_MSEC: 1000 }, effect: "The robot rests a full second before it pulls the bands again." },
        { label: "RELOAD_MSEC 2500 → 1200", set: { RELOAD_MSEC: 1200 }, effect: "The bands are not fully pulled, so the next shot would be weak." },
      ],
    },
    {
      title: "Battery, light and screen",
      text: "Once a second the robot reads the battery. Three low readings in a row make the light blink red and white. The Brain screen shows the arm height, the shooter state and the battery. This demo runs with a 65% battery.",
      demo: drive(S.idle, { battery: 65, title: "Battery at 65%" }),
      tries: [{ label: "BATTERY_WARN_PCT 70 → 50", set: { BATTERY_WARN_PCT: 50 }, effect: "65% is now fine, so the light stays green." }],
    },
    {
      title: "Buttons: intake and L4 arm",
      text: "Three jobs start when a button is pressed: L Up toggles the intake, R Up raises the arm, R Down lowers it. Each job first asks whether it is safe right now.",
      demo: drive([[{ LUp: 1 }, 120], [{}, 700], ...S.arm, [{ LUp: 1 }, 120], [{}, 400]], { title: "L Up, R Up, R Down" }),
      tries: [{ label: "ARM_UP_POS 460 → 400", set: { ARM_UP_POS: 400 }, effect: "The arm stops lower." }],
    },
    {
      title: "main: the program starts here",
      text: "The robot reads main first: warm up, connect buttons to jobs, then enter the driving loop. The buttons are connected after the warm-up so nobody can move the robot too early.",
      demo: { kind: "boot", until: "runDriver", script: S.settle, pose: OPEN, view: "follow", title: "From power-on to driving" },
      tries: [
        { label: "Raise the arm with E Up", find: "Controller.ButtonRUp.pressed(raiseArm)", put: "Controller.ButtonEUp.pressed(raiseArm)", effect: "R Up does nothing now; E Up lifts the arm. The Controller panel updates its labels.", demo: drive([[{ RUp: 1 }, 150], [{}, 900], [{ EUp: 1 }, 150], [{}, 1600]], { title: "R Up, then E Up" }) },
      ],
    },
  ];
  const auto = [
    {
      title: "Tools and motor names",
      text: "Same as the driver program: load the libraries and name every motor. Auto runs by itself; the controller is used only to stop (F Down) or to retry the start-up (E Up).",
      demo: code("setDrive(40, 40);\nwaitMs(900);\nstopDrive();", { title: "Both sides forward" }),
      tries: [
        { label: "Right motor: PORT12 → PORT9", find: "Right = motor(PORT12, false)", put: "Right = motor(PORT9, false)", effect: "Port 9 is empty. Only the left wheels push and the robot swings right." },
        { label: "Left motor: true → false", find: "Left = motor(PORT7, true)", put: "Left = motor(PORT7, false)", effect: "The left side runs backwards, so the robot spins." },
      ],
    },
    {
      title: "Numbers for driving straight",
      text: "While it drives, the robot watches the gyro and steers back to its line, like holding a bike straight. These numbers set the speed, the braking and how hard it steers.",
      demo: code("driveStraight(700);", { title: "Drive 700 mm" }),
      tries: [
        { label: "DRIVE_MAX_SPEED 85 → 50", set: { DRIVE_MAX_SPEED: 50 }, effect: "Slower, with a gentler stop." },
        { label: "WHEEL_TRAVEL_MM 200 → 220", set: { WHEEL_TRAVEL_MM: 220 }, effect: "The robot thinks each wheel turn covers more ground, so it stops short." },
        { label: "KP_HEAD 1.8 → 0.5", set: { KP_HEAD: 0.5 }, effect: "Steers back too gently, so it ends about 3° short of its line. Going up to 5 looks fine here, but can make a real robot wobble.", demo: { code: "targetHeading = 10;\ndriveStraight(700);", title: "Start 10° off the line" } },
        { label: "DRIVE_LEFT_TRIM 0.80 → 0.90", set: { DRIVE_LEFT_TRIM: 0.9 }, effect: "The left side pushes harder. The gyro has to work to hold the line." },
      ],
    },
    {
      title: "Numbers for turning",
      text: "Turning works the same way: fast while far from the angle, slower near it. If the robot turns too far, lower TURN_MAX_SPEED first.",
      demo: code("turnRight(90);", { title: "Turn right 90°" }),
      tries: [
        { label: "TURN_MAX_SPEED 34 → 70, TURN_DECEL_GAIN 2 → 7", set: { TURN_MAX_SPEED: 70, TURN_DECEL_GAIN: 7 }, effect: "Faster, but easier to overshoot. The top speed alone changes nothing here: with a gain of 2, a 90° turn never asks for more than about 31%." },
        { label: "TURN_TOL_DEG 1 → 5", set: { TURN_TOL_DEG: 5, TURN_FIX_TOL_DEG: 5 }, effect: "Stops as soon as it is within 5 degrees. The demo also relaxes TURN_FIX_TOL_DEG so the correction step does not hide the change." },
      ],
    },
    {
      title: "Shooter, arm and battery numbers",
      text: "How long to pull and release the bands, how high the arm goes, and what counts as a low battery.",
      demo: code("armUp(ARM_UP_POS, ARM_UP_SPEED_L4_1);\nwaitMs(300);\nstartShot();\nfinishShooter();", { title: "Arm up, one shot, reload", preload: true }),
      tries: [
        { label: "ARM_UP_POS 465 → 400", set: { ARM_UP_POS: 400 }, effect: "The cage does not tip far enough, so the yellow bag stays in it." },
        { label: "RELOAD_MSEC 2500 → 1200", set: { RELOAD_MSEC: 1200 }, effect: "The bands are not fully pulled. Check Bands pulled in Results." },
      ],
    },
    {
      title: "Memory and emergency stop",
      text: "The robot remembers where it should face and why it stopped. If something goes wrong it records the details for the screen. The demo starts a long drive, then presses F Down.",
      demo: code("driveStraight(900);\nif (autoAborted) {\n  showAbortDetails();\n}", { title: "F Down during a drive", inputs: [[{}, 1100], [{ FDown: 1 }, 200], [{}, 300]] }),
    },
    {
      title: "Small helper functions",
      text: "The most important one is waitMs: while the robot waits, it keeps running the shooter, like cutting vegetables while the water boils.",
      demo: code("setDrive(50, 50);\nwaitMs(900);\nstopDrive();\nwaitStill(100, 300);", { title: "Drive, stop, wait until still" }),
      tries: [{ label: "waitMs(900) → waitMs(1500)", code: "setDrive(50, 50);\nwaitMs(1500);\nstopDrive();\nwaitStill(100, 300);", effect: "The robot drives longer before it brakes." }],
    },
    {
      title: "Wheel commands and screen log",
      text: "setDrive(left, right) is the only way Auto moves the wheels. It keeps both sides under 100% and applies the trims. The log functions print each result on the Brain.",
      demo: code("setDrive(50, 50);\nwaitMs(1000);\nstopDrive();", { title: "setDrive(50, 50) for 1 s" }),
      tries: [
        { label: "setDrive(50, -50)", code: "setDrive(50, -50);\nwaitMs(1000);\nstopDrive();", effect: "One side forward, one side back: the robot spins in place." },
        { label: "setDrive(80, 40)", code: "setDrive(80, 40);\nwaitMs(1000);\nstopDrive();", effect: "The left side is faster, so the robot curves right." },
      ],
    },
    {
      title: "Wheel setup and battery warning",
      text: "Sets the current direction as 0 degrees, puts the wheels in brake mode and blinks red if the battery is low. This demo runs with a 25% battery.",
      demo: code("initDrive();\nbatteryWarn(green);\nzeroHeading();\nwaitMs(600);", { title: "Battery at 25%", battery: 25 }),
      tries: [{ label: "LOW_BATTERY_PCT 30 → 20", set: { LOW_BATTERY_PCT: 20 }, effect: "25% no longer counts as low, so there is no warning." }],
    },
    {
      title: "Self-check before the match",
      text: "Like a pilot's checklist: pull the shooter, lower the arm, calibrate the gyro, then grade each one OK or FAIL. Purple is preparing, blinking yellow means do not touch the robot, green is ready.",
      demo: { kind: "boot", from: "startupUntilReady", until: "autoRoutine", pose: OPEN, view: "follow", title: "Start-up checklist" },
      tries: [{ label: "PULL_MSEC 5000 → 1000", set: { PULL_MSEC: 1000 }, effect: "The checklist still says pulled, because it only counts time. Check Bands pulled in Results." }],
    },
    {
      title: "Smart straight driving",
      text: "The wheels measure distance and the gyro keeps the line. Far away it drives fast, close by it slows down. Afterwards it measures how far it rolled, so it brakes better next time: the robot learns.",
      demo: code("driveStraight(600);\ndriveStraight(-600);", { title: "600 mm out and back" }),
      tries: [
        { label: "Top speed 40", code: "driveStraight(600, 40);\ndriveStraight(-600, 40);", effect: "Slower and smoother." },
        { label: "Shorter: 300 mm", code: "driveStraight(300);\ndriveStraight(-300);", effect: "Half the distance." },
      ],
    },
    {
      title: "Turning to an exact angle",
      text: "The robot turns until the gyro shows the right angle, slows near the end, and nudges back up to two times if it went too far. Angles count from the remembered heading, not from what the eye sees.",
      demo: code("turnRight(90);\nturnLeft(90);", { title: "Right 90°, left 90°" }),
      tries: [
        { label: "turnRight(180)", code: "turnRight(180);", effect: "Half a turn." },
        { label: "No nudges: TURN_NUDGES 2 → 0", set: { TURN_NUDGES: 0 }, effect: "The first stop is final, so a small error stays." },
      ],
    },
    {
      title: "Route numbers and step tools",
      text: "Shared numbers for the match plan plus short commands: show the step name, start the intake, raise and lower the arm. The arm gives up if it stops moving, so a jam does not burn the motor.",
      demo: code("intakeOn();\narmUp(ARM_UP_POS, ARM_UP_SPEED_L4_1);\npauseMs(500);\narmDown();\npauseMs(300);\nintake.stop();", { title: "Intake, arm up, arm down", preload: true }),
      tries: [
        { label: "Raise at 40% speed", set: { ARM_UP_SPEED_L4_1: 40 }, effect: "The arm takes much longer to rise." },
      ],
    },
    {
      title: "Shooter in the background",
      text: "shootUpdate runs again and again while the robot drives or waits. It checks the clock: 0.9 s release, 0.1 s rest, 2.5 s pull. The demo drives while the shooter reloads by itself.",
      demo: code("armUp(ARM_UP_POS, 100);\nintakeOn();\ngoFwd(26);\npauseMs(700);\ndriveStraight(-310);\nstartShot();\nmoveTimed(1200, 40, 40, true);\nmoveTimed(1200, -40, -40, true);\nfinishShooter();", { title: "Collect, shoot, reload while driving", pose: { ...LANE, z: 46 } }),
      tries: [{ label: "RELOAD_MSEC 2500 → 4000", set: { RELOAD_MSEC: 4000 }, effect: "A longer wait between two shots." }],
    },
    {
      title: "Drive by time, drive by distance",
      text: "moveTimed drives for a number of milliseconds. rawMoveCm drives a number of centimeters measured by the wheels. Different left and right power makes a curve.",
      demo: code("rawMoveCm(40, 90, 90);", { title: "40 cm straight" }),
      tries: [
        { label: "rawMoveCm(40, 100, 30)", code: "rawMoveCm(40, 100, 30);", effect: "The left side is stronger, so the robot curves right." },
        { label: "moveTimed(1000, 90, 90, false)", code: "moveTimed(1000, 90, 90, false);", effect: "One second of driving. Try it again with a lower battery in Options." },
      ],
    },
    {
      title: "Shoot while backing up",
      text: "The robot does not stop to shoot. It backs up for 0.25 s, releases the bands, then rolls a little farther. This saves time on every shot.",
      demo: code("armUp(ARM_UP_POS, 100);\nintakeOn();\ngoFwd(20);\npauseMs(700);\nbackAndShoot(SHOT_BACK_LEFT, SHOT_BACK_RIGHT);\nfinishShooter();", { title: "Collect, back up, shoot", pose: { ...LANE, z: 48 } }),
      tries: [
        { label: "SHOT_PREROLL_MS 250 → 0", set: { SHOT_PREROLL_MS: 0 }, effect: "The bands release as soon as the robot starts to back up." },
        { label: "RELEASE_MSEC 900 → 300", set: { RELEASE_MSEC: 300 }, effect: "The bag still flies, because it leaves almost at once. On the real robot such a short release may give a weak shot, so test it." },
      ],
    },
    {
      title: "P1: first yellow bag on L4",
      text: "The match plan starts. The yellow bag rides in the L4 cage. The robot pushes the red bag out of the way, backs up, turns left, presses against the post and lifts the arm to drop the bag.",
      demo: run("autoRoutine", "phase1_PushL4First", { title: "P1 from the start position" }),
      tries: [
        { label: "P1_TURN_LEFT_DEG 28 → 35", set: { P1_TURN_LEFT_DEG: 35 }, effect: "Turns farther, so the robot meets the post off center. 1 or 2 degrees matter on the real robot." },
        { label: "P1_FWD1_CM 19 → 10", set: { P1_FWD1_CM: 10 }, effect: "Does not reach the red bag." },
      ],
    },
    {
      title: "P2 and P3: two more yellow bags",
      text: "The same pattern twice: arm down, back up, turn right to a yellow bag, collect it, back up, turn left to the post, press and lift. After P3 the arm stays up so the shooter is free.",
      demo: run("phase2_TakeL4Second", "phase3_TakeL4Third", { title: "P2 and P3" }),
      tries: [
        { label: "P2_FWD_CM 16 → 8", set: { P2_FWD_CM: 8 }, effect: "The intake does not reach the bag." },
        { label: "P3_TURN_LEFT_DEG 53 → 30", set: { P3_TURN_LEFT_DEG: 30 }, effect: "Turns back too little and points past the post." },
      ],
    },
    {
      title: "P4 and P5: leave the post, square up",
      text: "P4 backs away in a curve and drives to collect a bag. P5 moves forward and back to press against the wall, which straightens the robot before it shoots. The last move does not stop on purpose.",
      demo: run("phase4_LeaveL4AndEatBag1", "phase5_IntakeAndSquareUp", { title: "P4 and P5" }),
      tries: [{ label: "P4_BACK_RIGHT 30 → 100", set: { P4_BACK_RIGHT: 100 }, effect: "Backs up straight instead of in a curve, so every later step starts from another place." }],
    },
    {
      title: "P6 and P7: shoot onto L3",
      text: "P6 fires the first two shots. P7 repeats: 56 cm forward to the loading zone, 55 cm back while shooting. It never stops by itself, so be ready to press F Down when you practice.",
      text2: "This demo starts in the lane beside the right wall, straight in line with the blue goal, with a blue bag ahead.",
      demo: code("armUp(ARM_UP_POS, 100);\nintakeOn();\ngoFwd(22);\npauseMs(700);\nphase6_FirstTwoShots();\nphase7_SpamLoop();\nfinishShooter();", { seconds: 32, pose: { x: 66.4, z: 52, yaw: -0.025 }, view: "field", title: "P6, then the P7 loop" }),
      tries: [
        { label: "SPAM_MAX_CYCLES 0 → 3", set: { SPAM_MAX_CYCLES: 3 }, effect: "Three rounds, then the robot stops by itself." },
        { label: "SPAM_FWD_CM 56 → 40", set: { SPAM_FWD_CM: 40 }, effect: "The robot does not reach the loading zone." },
      ],
    },
    {
      title: "Errors, match plan and main",
      text: "main prepares the robot, runs the checklist, waits for a touch on the light, then calls autoRoutine, which runs P1 to P7 in order. If something fails, the screen says what and where.",
      demo: run("autoRoutine", null, { seconds: 60, title: "Full 60-second Auto" }),
      tries: [
        {
          label: "Practice P1 to P3 only",
          find: "  if (!abortNow()) {                          // Chưa bị dừng thì\n    phase4_LeaveL4AndEatBag1();               // P4: rời cột, ăn túi\n  }",
          put: "  autoAborted = true;                         // stop after P3\n  if (!abortNow()) {                          // Chưa bị dừng thì\n    phase4_LeaveL4AndEatBag1();               // P4: rời cột, ăn túi\n  }",
          effect: "Marks the run as stopped after P3, so P4 to P7 are skipped.",
        },
      ],
    },
  ];
  const yellow = (text, more) => code(text, { preload: true, ...more });
  const auto4 = [
    {
      title: "Tools and motor ports",
      text: "Loads the VEX library, then tells the Brain which motor sits in which port. The two shooter motors form one group, so they always turn together.",
      demo: code("setWheels(40, 40);\npauseMs(900);\nstopWheels();", { title: "Both wheels forward" }),
      tries: [
        { label: "Right wheel: PORT12 → PORT9", find: "RightWheel = motor(PORT12, false)", put: "RightWheel = motor(PORT9, false)", effect: "Port 9 is empty. Only the left wheel pushes and the robot swings right." },
        { label: "Left wheel: true → false", find: "LeftWheel  = motor(PORT7, true)", put: "LeftWheel  = motor(PORT7, false)", effect: "The left wheel runs backwards, so the robot spins." },
      ],
    },
    {
      title: "All the numbers in one place",
      text: "Every important number has a name here. Each motor has its own speed because each job needs something different. Change one number, run, write down the result.",
      demo: code("driveMm(200, DRIVE_SPEED);\nturnTo(90);", { title: "Drive 200 mm, turn right 90°" }),
      tries: [
        { label: "DRIVE_SPEED 80 → 40", set: { DRIVE_SPEED: 40 }, effect: "The robot drives slower and needs more time for the same distance." },
        { label: "TURN_SPEED 34 → 20", set: { TURN_SPEED: 20 }, effect: "The turn is slower. The final angle stays the same." },
      ],
    },
    {
      title: "What the robot remembers",
      text: "Variables are sticky notes: was the run stopped, which way should the robot face, and what is the shooter doing. The Live tab shows them while the program runs.",
      demo: code("headingGoal = 20;\ndriveMm(200, DRIVE_SPEED);", { title: "headingGoal = 20, then drive", tab: "live" }),
    },
    {
      title: "Small helper functions",
      text: "Jobs that come back many times get a name. pauseMs waits but still listens to the F Down stop button. travelMm turns wheel degrees into millimeters.",
      demo: code("setWheels(50, 50);\npauseMs(900);\nstopWheels();", { title: "setWheels(50, 50) for 0.9 s" }),
      tries: [
        { label: "setWheels(50, -50)", code: "setWheels(50, -50);\npauseMs(900);\nstopWheels();", effect: "One wheel forward, one back: the robot spins in place." },
        { label: "setWheels(80, 40)", code: "setWheels(80, 40);\npauseMs(900);\nstopWheels();", effect: "The left wheel is faster, so the robot curves right." },
      ],
    },
    {
      title: "Battery and Touch LED",
      text: "A weak battery pulls the bands more slowly, so the reload time is no longer enough. The program checks before the run: three red flashes and the percentage on the screen. This demo has a 65% battery.",
      demo: code("checkBattery();\npauseMs(600);", { title: "Battery at 65%", battery: 65 }),
      tries: [{ label: "LOW_BATTERY 70 → 60", set: { LOW_BATTERY: 60 }, effect: "65% no longer counts as low, so there are no red flashes." }],
    },
    {
      title: "Start-up: shooter, arm, gyro",
      text: "Purple: the shooter pulls back and the arm goes down. Blinking yellow: the gyro calibrates, do not touch the robot. Green: ready.",
      demo: { kind: "boot", from: "startUp", until: "autoRoutine", pose: OPEN, view: "follow", title: "Start-up" },
      tries: [{ label: "FIRST_PULL_MS 5000 → 1000", set: { FIRST_PULL_MS: 1000 }, effect: "The bands are not fully pulled. Check Bands pulled in Results." }],
    },
    {
      title: "PID: drive straight and turn",
      text: "A runner who wants to stop exactly at 100 m slows down from about 80 m. P: far away fast, close by slow. D: brake when rushing. I: add a little power when it is stuck just short.",
      demo: code("driveMm(250, DRIVE_SPEED);\nturnTo(90);", { title: "driveMm(250), then turnTo(90)" }),
      tries: [
        { label: "KP_DRIVE 1.2 → 0.3", set: { KP_DRIVE: 0.3 }, effect: "It starts to slow down much earlier, so the same distance takes longer." },
        { label: "KP_TURN 0.9 → 0.3", set: { KP_TURN: 0.3 }, effect: "The turn slows down earlier and takes longer." },
        { label: "turnTo(-40)", code: "turnTo(-40);", effect: "Negative angles turn left. This is the first turn of the route." },
      ],
    },
    {
      title: "Intake and L4 arm",
      text: "The intake is only on or off. The arm drives to its angle and holds it, so the bag cannot pull it down. armDown lets the robot leave as soon as the arm is clear of the post.",
      demo: yellow("armUp(500);\narmDown();\nwaitArmDown();", { title: "Arm up, wait, arm down" }),
      tries: [{ label: "ARM_UP 460 → 400", set: { ARM_UP: 400 }, effect: "The cage does not tip far enough, so the yellow bag stays in it." }],
    },
    {
      title: "Shooter as a state machine",
      text: "LOADED, FIRING, PAUSING, RELOADING, and back to LOADED. The shooter is always in exactly one state. It runs in its own task, so the robot can drive while the bands are pulled again.",
      demo: code("armUp(0);\nintakeOn();\ndriveMm(200, 60);\npauseMs(700);\ndriveMm(-200, 60);\nfireRequest = true;\npauseMs(1100);\ndriveMm(150, 40);\ndriveMm(-150, 40);", { title: "Collect, shoot, then drive while reloading", pose: { ...LANE, x: 66.5, z: 46 } }),
      tries: [{ label: "RELOAD_MS 2500 → 1200", set: { RELOAD_MS: 1200 }, effect: "The bands are not fully pulled. Check Bands pulled in Results." }],
    },
    {
      title: "Along the wall, shoot while backing",
      text: "The nose points a little into the wall, so the robot leans on it and cannot drift into the field. backAndShoot backs up to the yellow barrier and fires while it still pushes against it.",
      demo: run("autoRoutine", null, { before: "P3 #%d fwd 55cm+300", title: "Up to the second shot" }),
      tries: [{ label: "WALL_SPEED 90 → 50", set: { WALL_SPEED: 50 }, effect: "The moves along the wall take longer." }],
    },
    {
      title: "The route",
      text: "The functions above become the match plan, one line for each job on the field: three yellow bags on L4, then color bags to L3 again and again.",
      demo: run("autoRoutine", null, { before: "BAG1 back 80+", title: "Three yellow bags on L4" }),
      tries: [{ label: "Turn 66° → 70° for bag 3", find: "turnTo(29); ", put: "turnTo(33); ", effect: "The robot meets the third yellow bag with another part of the intake." }],
    },
    {
      title: "main: the program starts here",
      text: "From top to bottom: battery, start-up, wait for a finger on the light, then run the route.",
      demo: run("autoRoutine", null, { seconds: 60, title: "Full 60-second Auto" }),
    },
  ];
  /* Reads "PHẦN n ★ TITLE" banners and the comment block under them. */
  function parseParts(source) {
    const lines = source.split("\n"),
      parts = [];
    lines.forEach((l, i) => {
      const m = /^\s*\/\/\s*PHẦN\s+(\d+)\s*(★*)\s*(.*?)\s*$/.exec(l);
      if (m) parts.push({ n: Number(m[1]), stars: m[2].length || 1, vi: m[3], line: i + 1 });
    });
    parts.forEach((p, i) => {
      p.end = (parts[i + 1]?.line ?? lines.length + 2) - 2;
      const notes = [];
      for (let k = p.line; k < lines.length; k++) {
        const t = lines[k].trim();
        if (/^\/\/\s*=+$/.test(t)) break;
        if (/^\/\/\s*-+$/.test(t)) continue;
        if (!t.startsWith("//")) break;
        const s = t.replace(/^\/\/\s?/, "");
        if (/^\s{4,}/.test(s) && notes.length) notes[notes.length - 1] += " " + s.trim();
        else if (/^(THỬ ĐỔI|CẨN THẬN):/.test(s)) notes.push(s.trim());
        else if (notes.length && !/^(THỬ ĐỔI|CẨN THẬN):/.test(notes.at(-1))) notes[notes.length - 1] += " " + s.trim();
        else notes.push(s.trim());
      }
      p.text = notes.filter((s) => !/^(THỬ ĐỔI|CẨN THẬN):/.test(s)).join(" ");
      p.care = notes.filter((s) => s.startsWith("CẨN THẬN:")).map((s) => s.slice(9).trim());
      p.vtry = notes.filter((s) => s.startsWith("THỬ ĐỔI:")).map((s) => s.slice(8).trim());
    });
    return parts;
  }
  /* English versions of the CẨN THẬN warnings. */
  const care = {
    driver: {
      1: "Do not delete this part.", 2: "After rebuilding the robot, check that every cable is in the port written here.", 3: "Leave this block alone.",
      4: "Change only ONE number at a time.", 5: "Leave the starting values. Everything off is the safest start.", 6: "Keep the time limit in moveArmTo.",
      7: "Keep hands away from the bands and the arm while the light blinks.", 8: "Holding L Down always wins over the L Up switch. Use it to free a stuck bag.",
      9: "Holding F Up fires once. Release and press again for the next shot.", 10: "The arm is locked during a shot, on purpose.",
      11: "Once the light warns, it keeps blinking until restart. Change the battery.", 12: "R Up does nothing during a shot, while the arm moves, or when it is already up.",
      13: "calibrateAll must come before the buttons are connected.",
    },
    auto4: {
      1: "If you move a cable, change the port number here too.", 2: "Change only ONE number at a time and write down the result.", 5: "This only warns. The driver decides about the battery.",
      6: "The gyro takes the direction at this moment as 0. A crooked start makes the whole run crooked.", 7: "Too much P and the robot overshoots. Too much I and it swings.",
      9: "Shoot only in the state LOADED. Shooting while it pulls makes the gears slip.",
    },
    auto: {
      1: "The ports must match the driver program.", 2: "These numbers were measured on this robot and field. Measure again after changing wheels or battery.",
      3: "If it turns too far, lower TURN_MAX_SPEED first.", 4: "Change ARM_SIGN only if the arm moves the wrong way.", 5: "To stop Auto at once, press F Down.",
      6: "In Auto use waitMs, not wait, or the shooter stops while the robot waits.", 7: "A negative number runs the wheel backwards.", 8: "A weak battery changes the distance. Change it before a match.",
      9: "Do not touch the robot while the light blinks yellow.", 10: "This is the hardest part. Understand the idea first, the math later.", 11: "Angles count from targetHeading.",
      12: "The arm has jam protection. Keep it.", 13: "Keep the order: release, rest, pull.", 14: "Driving by time gets shorter with a weak battery. Centimeters are more exact.",
      15: "Keep hands and objects away from behind the robot.", 16: "Place the robot exactly. 1 to 2 cm off can miss the post.", 17: "If you change the turn out, check the turn back too.",
      18: "The last step of P5 keeps moving on purpose.", 19: "0 means no limit. Stand ready to press F Down.", 20: "After a run the light keeps blinking. Restart the program to run again.",
    },
  };
  window.ZenithGuide = { STEPS, PHASES, parseSteps, mirror, NUMBERS,
    parts: { auto, auto4, driver }, care, parseParts, START, STARTS: { auto: START, auto4: START4 }, OPEN, LANE,
    // Ground travel of the left and right side per wheel turn. "tuned" is the robot each program was trimmed for.
    // Route 4: the real robot drives about 1.9 mm for each mm in the code, measured in the test videos.
    drift: { auto: { tuned: [1.125, 0.9], equal: [1, 1] }, auto4: { tuned: [1.9, 1.9], equal: [1.9, 1.9] }, driver: { tuned: [0.9, 1.125], equal: [1, 1] } },
    // Where the helper puts a match-load bag (field inches). Route 4: the marked spot inside the blue load zone (z 90 to 96.5).
    // Route 3's tuned run does not drive that far, so it keeps the nearer spot (robot-runtime.js default).
    loadZ: { auto4: 92.9 },
  };
})();
