/* Matrix-style animated derivations: shared engine.
   A page defines `const STEPS = [...]` before loading this file. Each step is
   a list of [kind, text, boxed] lines: c = comment, h = step heading,
   e = equation (decoded from random glyphs), r = result. "\n" inside a text
   makes a multi-line block (used for stacked fractions). */
const term = document.getElementById("term");
const stepno = document.getElementById("stepno");
const btnPlay = document.getElementById("play");
const speedEl = document.getElementById("speed");
const GLYPHS = "アイウエオカキクケコサシスセソタチツテトナニヌネノ01ΣβΔ∂∫√≈±×÷<>=+-*#$%&";
const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

let step = 0, playing = true, busy = false, token = 0;

const sleep = ms => new Promise(r => setTimeout(r, ms));
const charDelay = () => [60, 38, 24, 14, 6][speedEl.value - 1];
const stepPause = () => [2400, 1700, 1100, 700, 350][speedEl.value - 1];

function cursorEl() { const c = document.createElement("span"); c.className = "cursor"; return c; }
function scrollDown() { term.scrollTop = term.scrollHeight; }
function setStepLabel() {
  const total = STEPS.length - 2;
  const s = Math.min(Math.max(step - 1, 0), total);
  stepno.textContent = step <= 1 ? "" : `[ step ${s} / ${total} ]`;
}

/* Graphemes, so that "β̂" (letter + combining hat) types as one character */
function chars(text) {
  if (window.Intl && Intl.Segmenter) return [...new Intl.Segmenter().segment(text)].map(s => s.segment);
  return text.match(/.[̀-ͯ]*/gu) || [];
}

/* Many monospace fonts can't stack a combining hat on β, so draw it with CSS */
function esc(ch) { return ch.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
function g2html(ch) { return ch === "β\u0302" ? '<span class="hat">β</span>' : esc(ch); }
function setChars(span, list) { span.innerHTML = list.map(g2html).join(""); }

function makeLine(kind, boxed) {
  const div = document.createElement("div");
  div.className = "ln " + kind;
  const span = document.createElement("span");
  if (boxed) span.className = "box";
  div.appendChild(span);
  term.appendChild(div);
  return span;
}

/* comments and headings: typed one character at a time */
async function typeLine(span, text, my) {
  const cs = chars(text), cur = cursorEl();
  span.after(cur);
  for (let i = 1; i <= cs.length; i++) {
    if (my !== token) return;
    setChars(span, cs.slice(0, i));
    scrollDown();
    await sleep(charDelay());
  }
  cur.remove();
}

/* equations: appear as random glyphs that lock in from left to right */
async function decodeLine(span, text, my) {
  const cs = chars(text);
  const n = cs.length;
  let locked = 0;
  const cur = cursorEl();
  span.after(cur);
  while (locked < n) {
    if (my !== token) return;
    locked = Math.min(n, locked + 1);
    const shown = cs.slice(0, locked);
    const tail = Math.min(6, n - locked);
    for (let i = 0; i < tail; i++) {
      const target = cs[locked + i];
      shown.push(target === " " || target === "\n" ? target : GLYPHS[(Math.random() * GLYPHS.length) | 0]);
    }
    setChars(span, shown);
    scrollDown();
    await sleep(charDelay() * 1.1);
  }
  setChars(span, cs);
  cur.remove();
}

async function renderStep(i, my, instant) {
  for (const [kind, text, boxed] of STEPS[i]) {
    if (my !== token) return;
    const span = makeLine(kind, boxed);
    if (instant || reduce) { setChars(span, chars(text)); continue; }
    if (kind === "e" || kind === "r") await decodeLine(span, text, my);
    else await typeLine(span, text, my);
    await sleep(charDelay() * 6);
  }
  scrollDown();
}

async function advance() {
  if (busy || step >= STEPS.length) return;
  busy = true;
  const my = token;
  step++;
  setStepLabel();
  await renderStep(step - 1, my, false);
  busy = false;
  if (my !== token) return;
  if (step >= STEPS.length) { finish(); return; }
  if (playing) { await sleep(stepPause()); if (my === token && playing) advance(); }
}

function finish() {
  const span = makeLine("c", false);
  span.after(cursorEl());
  playing = false;
  btnPlay.textContent = "▶ play";
  scrollDown();
}

function restart() {
  token++;
  busy = false;
  step = 0;
  term.innerHTML = "";
  playing = true;
  btnPlay.textContent = "❚❚ pause";
  setStepLabel();
  advance();
}

function showAll() {
  token++;
  busy = false;
  term.innerHTML = "";
  STEPS.forEach((_, i) => renderStep(i, token, true));
  step = STEPS.length;
  setStepLabel();
  finish();
}

btnPlay.onclick = () => {
  if (step >= STEPS.length) { restart(); return; }
  playing = !playing;
  btnPlay.textContent = playing ? "❚❚ pause" : "▶ play";
  if (playing && !busy) advance();
};
document.getElementById("next").onclick = () => { if (!busy) advance(); };
document.getElementById("all").onclick = showAll;
document.getElementById("restart").onclick = restart;
document.addEventListener("keydown", e => {
  if (e.key === " ") { e.preventDefault(); btnPlay.click(); }
  else if (e.key === "ArrowRight") { e.preventDefault(); if (!busy) advance(); }
  else if (e.key === "r" || e.key === "R") restart();
});

/* ---------------- matrix rain (background) ---------------- */
const cv = document.getElementById("rain"), ctx = cv.getContext("2d");
let cols = [], fs = 16;
function resize() {
  cv.width = innerWidth; cv.height = innerHeight;
  fs = Math.max(14, Math.round(innerWidth / 90));
  cols = Array.from({ length: Math.ceil(cv.width / fs) }, () => Math.random() * -50);
}
function rain() {
  ctx.fillStyle = "rgba(0,0,0,0.08)";
  ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.font = fs + "px monospace";
  for (let i = 0; i < cols.length; i++) {
    const y = cols[i] * fs;
    ctx.fillStyle = Math.random() < 0.04 ? "#c9ffd6" : "#19c94a";
    ctx.fillText(GLYPHS[(Math.random() * GLYPHS.length) | 0], i * fs, y);
    if (y > cv.height && Math.random() > 0.975) cols[i] = 0;
    cols[i] += 1;
  }
}
addEventListener("resize", resize);
resize();
if (!reduce) setInterval(rain, 55);

if (reduce) showAll(); else advance();
