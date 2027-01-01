// The same rules as validtrend-backend/src/score.ts, for a trend added by a creator.
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const middle = (values) => {
  const s = [...values].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

export function score(series, ageDays) {
  const up = series.reduce((a, b) => a + b, 0);
  if (up < 3) return { score: null, stage: "New", parts: [] };
  const recent = series.at(-1);
  const usual = middle(series.slice(-8, -1));
  const ratio = (recent + 1) / (usual + 1);
  const interest = Math.round(40 * clamp(Math.log10(1 + up) / 2, 0, 1));
  const speed = Math.round(40 * clamp((Math.log2(ratio) + 1) / 4, 0, 1));
  const fresh = Math.round(20 * 0.5 ** (ageDays / 7));
  let stage = "Steady";
  if (up < 5) stage = "New";
  else if (recent < Math.max(...series) * 0.6) stage = "Fading";
  else if (ratio >= 1.5) stage = recent > series.at(-2) * 1.1 ? "Rising" : "Peaking";
  return {
    score: clamp(interest + speed + fresh, 0, 100), stage,
    parts: [["Interest", interest, 40, `${up} votes in all`], ["Speed", speed, 40, `${recent} today, usually ${Math.round(usual)}`], ["Freshness", fresh, 20, "Halves every 7 days"]],
  };
}

const MEANS = {
  New: "Too early to tell.", Rising: "Climbing above its usual level.", Peaking: "Near its highest.",
  Steady: "Holding its usual level.", Fading: "Well below its best day.",
};

if (typeof document !== "undefined") {
  const $ = (id) => document.getElementById(id);
  const svg = (tag, attrs, text) => {
    const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    if (text) node.textContent = text;
    return node;
  };
  const points = { New: [60, 127, -18], Rising: [190, 74, -18], Peaking: [304, 16, 44], Steady: [440, 65, -18], Fading: [560, 109, -18] };
  const dots = Object.entries(points).map(([name, [cx, cy, dy]]) => {
    const g = svg("g", { "data-stage": name });
    g.append(svg("circle", { cx, cy, r: 9 }), svg("text", { x: cx + (name === "Rising" ? -34 : name === "Steady" ? 14 : 0), y: cy + dy }, name));
    return g;
  });
  $("dots").append(...dots);

  const inputs = Array.from({ length: 8 }, (_, i) => {
    const day = i === 7 ? "Today" : `${7 - i} day${i === 6 ? "" : "s"} ago`;
    const label = document.createElement("label");
    const input = Object.assign(document.createElement("input"), { type: "range", min: 0, max: 20, value: 0, ariaLabel: `${day}: votes` });
    input.setAttribute("aria-label", `Votes, ${day.toLowerCase()}`);
    label.append(input, document.createElement("span"));
    $("days").append(label);
    return input;
  });

  const draw = () => {
    const series = inputs.map((i) => Number(i.value));
    inputs.forEach((i) => { i.nextSibling.textContent = i.value; });
    const result = score(series, 8);
    $("stage").textContent = result.stage;
    $("means").textContent = MEANS[result.stage];
    $("score").textContent = result.score ?? "–";
    dots.forEach((g) => g.classList.toggle("now", g.dataset.stage === result.stage));
    $("parts").replaceChildren(...result.parts.map(([name, got, max, why]) => {
      const box = document.createElement("div");
      const dt = document.createElement("dt");
      const b = document.createElement("b");
      b.textContent = `${got}/${max}`;
      dt.append(`${name} `, b);
      box.append(dt, Object.assign(document.createElement("dd"), { textContent: why }));
      return box;
    }));
  };
  const set = (values) => { values.split(",").forEach((v, i) => { inputs[i].value = v; }); draw(); };
  $("days").addEventListener("input", draw);
  $("presets").addEventListener("click", ({ target }) => { if (target.dataset.v) set(target.dataset.v); });
  set("1,1,2,1,2,5,9,18");
}
