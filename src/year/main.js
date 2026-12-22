import "@fontsource-variable/oswald/wght.css";
import { dayKey, deviceTz, streaks, fmtTime } from "../sip/time.js";

/* ---------- A year in coffee ----------
   Aaryaa's coffees for one calendar year, from the same shared log as the rings, plus how often
   she sipped at the same time as Maitha and as Viva. Everything here is built as text nodes,
   because drink and milk names can be typed in. */

const API = import.meta.env.VITE_SIP_API || "https://coffee-api.aaryaa-kamdar.workers.dev";
/* Whose year: Aaryaa by default (the coffee home page), or ?who=p2 / ?who=p3 from Sip Log.
   Friends only ever see sips shared with Aaryaa, as in their own Sip Log. */
const params = new URLSearchParams(location.search);
const ME = ["p1", "p2", "p3"].includes(params.get("who")) ? params.get("who") : "p1";
const FRIENDS = ME === "p1" ? [["p2", 1, "Maitha"], ["p3", 2, "Viva"]] : [["p1", 0, "Aaryaa"]];
const BACK = { sip: ["/sip/", "Back to Sip Log"], viva: ["/sip/viva/", "Back to Sip Log"] }[params.get("back")] || ["/", "Back to coffee"];
const NS = "http://www.w3.org/2000/svg";
const C = { oat: "#F5EFE4", latte: "#DCC6AB", caramel: "#B98D70", espresso: "#654735", ink: "#29241F", rule: "rgba(41,36,31,.14)", dim: "rgba(41,36,31,.68)" };
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Sundays", "Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays"];

const $ = (id) => document.getElementById(id);
let data = null;
let year = null;
let summary = null;
let prepared = null;

/* "Oct 21", written exactly as the home page's records write it. */
const dateLabel = (key) => new Date(`${key}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const myTz = () => data?.settings?.tz?.[ME] || deviceTz();
const tzOf = (e) => e.tz || myTz();
/* "2026 in coffee" on Aaryaa's own page, "Maitha's 2026 in coffee" on a friend's. */
const heading = (y) => (ME === "p1" ? `${y} in coffee` : `${nameOf(ME === "p2" ? 1 : 2, ME === "p2" ? "Maitha" : "Viva")}'s ${y} in coffee`);
const plural = (n, w) => `${n} ${n === 1 ? w : `${w}s`}`;
const minuteOfDay = (ms, tz) => {
  const [h, m] = new Date(ms).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: tz }).split(":").map(Number);
  return h * 60 + m;
};
function fmtDur(min) {
  if (min == null || isNaN(min)) return "–";
  if (min < 1) return `${Math.max(1, Math.round(min * 60))} sec`;
  if (min >= 60) return `${Math.floor(min / 60)}h ${String(Math.round(min % 60)).padStart(2, "0")}m`;
  return `${Math.round(min)} min`;
}
const fmtHours = (min) => (min < 60 ? `${Math.round(min)} min` : min < 600 ? `${(min / 60).toFixed(1)} h` : `${Math.round(min / 60)} h`);
const nameOf = (idx, fallback) => data?.settings?.names?.[idx] || fallback;
const top = (list, key) => {
  const t = {};
  list.forEach((c) => { const v = (c[key] || "").trim(); if (v) t[v] = (t[v] || 0) + 1; });
  return Object.entries(t).sort((a, b) => b[1] - a[1]);
};

/** Everything the page and the picture show, for one year. */
function summarize(y) {
  const mine = data.entries.filter((e) => e.who === ME).map((e) => ({ ...e, day: dayKey(e.start, tzOf(e)) }));
  const list = mine.filter((c) => c.day.startsWith(`${y}-`));
  if (!list.length) return null;
  const mins = list.map((c) => (c.end - c.start) / 60000);
  const total = mins.reduce((a, b) => a + b, 0);
  const perDay = {}, perMonth = Array(12).fill(0), perWeekday = Array(7).fill(0);
  list.forEach((c) => {
    perDay[c.day] = (perDay[c.day] || 0) + 1;
    perMonth[Number(c.day.slice(5, 7)) - 1]++;
    perWeekday[new Date(`${c.day}T12:00:00Z`).getUTCDay()]++;
  });
  const [bestDay, bestDayN] = Object.entries(perDay).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? 1 : -1))[0];
  const bestMonth = perMonth.indexOf(Math.max(...perMonth));
  const longest = list.reduce((m, c) => (c.end - c.start > m.end - m.start ? c : m));
  const byClock = list.map((c) => ({ c, m: minuteOfDay(c.start, tzOf(c)) })).sort((a, b) => a.m - b.m);
  const together = FRIENDS.map(([k, idx, fallback]) => {
    const theirs = data.entries.filter((e) => e.who === k);
    const n = list.filter((x) => theirs.some((t) => x.start < t.end && t.start < x.end)).length;
    return [nameOf(idx, fallback), n];
  }).filter(([, n]) => n > 0);
  return {
    year: y,
    coffees: list.length,
    liters: (list.reduce((a, c) => a + c.oz, 0) * 0.0295735).toFixed(1),
    shots: list.reduce((a, c) => a + c.shots, 0),
    hours: fmtHours(total),
    average: fmtDur(total / list.length),
    perMonth,
    bestMonth,
    bestDay, bestDayN,
    longest,
    earliest: byClock[0].c,
    latest: byClock[byClock.length - 1].c,
    weekday: WEEKDAYS[perWeekday.indexOf(Math.max(...perWeekday))],
    drinks: top(list, "drink"),
    milk: top(list, "milk")[0],
    sweet: top(list, "sweetener")[0],
    streak: streaks(list.map((c) => c.day), dayKey(Date.now(), myTz())).longest,
    together,
  };
}

function rows(box, title, items) {
  box.textContent = "";
  box.hidden = !items.length;
  const t = document.createElement("p");
  t.className = "records-title";
  t.textContent = title;
  box.append(t);
  for (const [label, value] of items) {
    const row = document.createElement("div");
    row.className = "record";
    const l = document.createElement("span"), v = document.createElement("span");
    l.textContent = label;
    v.textContent = value;
    row.append(l, v);
    box.append(row);
  }
}

/* Twelve bars, the busiest month in caramel, on whole-coffee gridlines like the Sip Log chart. */
function drawMonths(s) {
  const fig = $("months");
  fig.textContent = "";
  const W = 400, H = 150, left = 22, bottom = 22, plot = H - bottom - 10;
  const max = Math.max(1, ...s.perMonth);
  const step = max <= 6 ? 1 : Math.ceil(max / 4);
  const topV = step * Math.ceil(max / step);
  const el = (tag, attrs, parent) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); parent.appendChild(n); return n; };
  const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": `Coffees per month in ${s.year}, most in ${MONTHS[s.bestMonth]}` }, fig);
  const y = (v) => 10 + plot - (v / topV) * plot;
  for (let t = 0; t <= topV; t += step) {
    el("line", { x1: left, x2: W, y1: y(t), y2: y(t), stroke: t === 0 ? "rgba(41,36,31,.30)" : C.rule, "stroke-width": 1 }, svg);
    el("text", { x: left - 6, y: y(t) + 3, "text-anchor": "end", "font-size": 10, fill: C.dim }, svg).textContent = t;
  }
  const slot = (W - left) / 12;
  s.perMonth.forEach((n, i) => {
    const bw = Math.min(18, slot * 0.55), x = left + i * slot + (slot - bw) / 2;
    if (n) el("rect", { x, y: y(n), width: bw, height: y(0) - y(n), rx: 2, fill: i === s.bestMonth ? C.caramel : C.espresso }, svg);
    el("text", { x: x + bw / 2, y: H - 6, "text-anchor": "middle", "font-size": 10, fill: C.dim }, svg).textContent = MONTHS[i][0];
  });
}

function render() {
  const years = [...new Set(data.entries.filter((e) => e.who === ME).map((e) => dayKey(e.start, tzOf(e)).slice(0, 4)))].sort().reverse();
  /* Opens on the newest year with coffees, so in early January it still shows the year just finished. */
  const newest = years[0] || dayKey(Date.now(), myTz()).slice(0, 4);
  if (!years.length) years.push(newest);
  if (!year) year = params.get("y") || newest;
  if (!years.includes(year)) year = newest;
  const sel = $("year");
  sel.textContent = "";
  years.forEach((y) => { const o = document.createElement("option"); o.value = y; o.textContent = y; sel.append(o); });
  sel.value = year;

  document.title = heading(year);
  $("title").textContent = heading(year);
  summary = summarize(year);
  $("review").hidden = !summary;
  $("status").textContent = summary ? "" : `There are no coffees in ${year} yet.`;
  if (!summary) return;
  const s = summary;
  /* The picture is made ahead of the tap, so the share sheet opens straight from it (iOS only allows that). */
  /* The last picture stays ready until the new one is drawn, so a tap during a refresh still shares at once. */
  if (prepared && !prepared.name.startsWith(s.year)) prepared = null;
  picture(s)
    .then((blob) => { if (summary === s) prepared = new File([blob], `${s.year}-in-coffee.png`, { type: "image/png" }); })
    .catch(() => { /* share() draws it on the tap instead */ });

  $("total").textContent = s.coffees;
  $("total-label").textContent = `coffees in ${s.year}`;
  $("counted").textContent = "";
  for (const [v, l] of [[`${s.liters} L`, "volume"], [s.shots, s.shots === 1 ? "shot" : "shots"], [s.hours, "spent sipping"], [s.average, "average drink time"]]) {
    const d = document.createElement("div"), b = document.createElement("b"), sp = document.createElement("span");
    b.textContent = v;
    sp.textContent = l;
    d.append(b, sp);
    $("counted").append(d);
  }
  drawMonths(s);
  rows($("top"), "top drinks", s.drinks.slice(0, 3).map(([d, n]) => [d, `× ${n}`]));
  const clock = (c) => `${fmtTime(c.start, tzOf(c))}, ${c.drink}, ${dateLabel(c.day)}`;
  rows($("records"), "records", [
    ["busiest month", `${MONTHS[s.bestMonth]}, ${plural(s.perMonth[s.bestMonth], "coffee")}`],
    ["most in a day", `${plural(s.bestDayN, "coffee")}, ${dateLabel(s.bestDay)}`],
    ["longest sip", `${fmtDur((s.longest.end - s.longest.start) / 60000)}, ${s.longest.drink}`],
    s.streak >= 2 && ["longest streak", `${s.streak} days in a row`],
    ["earliest coffee", clock(s.earliest)],
    ["latest coffee", clock(s.latest)],
    ["favorite day", s.weekday],
    s.milk && ["go-to milk", `${s.milk[0]}, ${plural(s.milk[1], "coffee")}`],
    s.sweet && ["sweet tooth", `${s.sweet[0]}, ${plural(s.sweet[1], "coffee")}`],
  ].filter(Boolean));
  rows($("together"), "sipped together", s.together.map(([name, n]) => [`with ${name}`, plural(n, "coffee")]));
}

/* ---------- the picture ----------
   A 1080 × 1350 card in the same palette and type, shared through the phone's share sheet
   where it can take a file, and downloaded everywhere else. */
async function picture(s) {
  await Promise.all([document.fonts.load('700 96px "Oswald Variable"'), document.fonts.load('400 40px "Oswald Variable"')]);
  const W = 1080, H = 1350, P = 96;
  const cv = document.createElement("canvas");
  cv.width = W; cv.height = H;
  const g = cv.getContext("2d");
  const font = (w, px) => `${w} ${px}px "Oswald Variable", "Arial Narrow", sans-serif`;
  g.fillStyle = C.oat; g.fillRect(0, 0, W, H);
  g.fillStyle = C.ink; g.font = font(700, 88); g.fillText(heading(s.year), P, 190);
  g.font = font(700, 300); g.fillText(String(s.coffees), P - 8, 500);
  g.fillStyle = C.dim; g.font = font(400, 44); g.fillText(`coffees, ${s.liters} L, ${s.shots} shots`, P, 575);
  const lines = [
    ["top drink", s.drinks[0] ? `${s.drinks[0][0]} × ${s.drinks[0][1]}` : "–"],
    ["longest sip", `${fmtDur((s.longest.end - s.longest.start) / 60000)}, ${s.longest.drink}`],
    s.milk && ["go-to milk", s.milk[0]],
    s.streak >= 2 && ["longest streak", `${s.streak} days`],
    ...s.together.map(([name, n]) => [`with ${name}`, plural(n, "coffee")]),
  ].filter(Boolean).slice(0, 5);
  let y = 690;
  for (const [l, v] of lines) {
    g.strokeStyle = C.rule; g.lineWidth = 2; g.beginPath(); g.moveTo(P, y - 52); g.lineTo(W - P, y - 52); g.stroke();
    g.fillStyle = C.dim; g.font = font(400, 40); g.fillText(l, P, y);
    g.fillStyle = C.ink; g.font = font(700, 44); g.textAlign = "right"; g.fillText(v, W - P, y); g.textAlign = "left";
    y += 96;
  }
  const max = Math.max(1, ...s.perMonth), base = H - 140, bh = 90, slot = (W - 2 * P) / 12;
  s.perMonth.forEach((n, i) => {
    const h = (n / max) * bh, bw = slot * 0.5, x = P + i * slot + (slot - bw) / 2;
    g.fillStyle = i === s.bestMonth ? C.caramel : C.espresso;
    if (n) g.fillRect(x, base - h, bw, h);
    g.fillStyle = C.dim; g.font = font(400, 28); g.textAlign = "center"; g.fillText(MONTHS[i][0], x + bw / 2, base + 36); g.textAlign = "left";
  });
  g.fillStyle = C.dim; g.font = font(400, 32); g.fillText("coffee.aaryaakamdar.com", P, H - 40);
  return new Promise((res) => cv.toBlob(res, "image/png"));
}

async function share() {
  if (!summary) return;
  const file = prepared || new File([await picture(summary)], `${summary.year}-in-coffee.png`, { type: "image/png" });
  try {
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: heading(summary.year) }); return; }
  } catch (e) {
    if (e?.name === "AbortError") return;
  }
  const url = URL.createObjectURL(file);
  const a = Object.assign(document.createElement("a"), { href: url, download: file.name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function load() {
  try {
    const res = await fetch(`${API}/sip/state`, { cache: "no-store", signal: AbortSignal.timeout(10000) });
    if (!res.ok) throw new Error(String(res.status));
    data = await res.json();
    render();
  } catch {
    if (!data) $("status").textContent = "The coffee log is out of reach right now. Try again in a minute.";
  }
}

$("home").href = BACK[0];
$("home").setAttribute("aria-label", BACK[1]);
$("year").addEventListener("change", (ev) => { year = ev.target.value; render(); });
$("share").addEventListener("click", share);
load();
setInterval(load, 30000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) load(); });
