// "순발력" — rapid retrieval drills: ⚡ speed recall (meaning → expression) and 🌊 burst (say as many as you can).
import { getSettings, getBank, addToBank } from "./storage.js";
import { speak, stopSpeaking, unlockAudio } from "./tts.js";
import { hasSpeechRecognition, beep } from "./audio.js";
import { hasKey, generateCards, generateBurstTheme } from "./gemini.js";
import { BUILTIN_THEMES, parseThemes } from "./decks.js";

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const toast = (m) => window.dispatchEvent(new CustomEvent("toast", { detail: m }));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const stressHtml = (s) => esc(s).replace(/[A-Z]{2,}/g, (m) => `<strong class="st">${m}</strong>`);
const LS = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set: (k, v) => localStorage.setItem(k, JSON.stringify(v)) };

// ---------------- speech listener ----------------
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
class Listener {
  start(cb) {
    this.cb = cb; this.final = ""; this.interim = ""; this.denied = false;
    if (!SR) return false;
    this.active = true;
    this.spawn();
    return true;
  }
  spawn() {
    const r = new SR();
    r.lang = getSettings().recogLang || "en-AU";
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) this.final += t.trim() + " ";
        else interim += t;
      }
      this.interim = interim;
      this.cb && this.cb(this.text);
    };
    r.onerror = (e) => { if (e.error === "not-allowed" || e.error === "service-not-allowed") { this.active = false; this.denied = true; toast("마이크/음성인식 권한이 필요해요."); } };
    r.onend = () => { if (this.active) setTimeout(() => { if (this.active) { try { this.spawn(); } catch {} } }, 60); };
    this.rec = r;
    try { r.start(); } catch {}
  }
  get text() { return (this.final + this.interim).trim(); }
  reset() { this.final = ""; this.interim = ""; }
  stop() { this.active = false; try { this.rec && this.rec.abort(); } catch {} }
}

// ---------------- matching ----------------
const STOP = new Set("a an the to of in on at for and or but i me my you your it is am are be was were that this with so just really we our they them he she his her its do".split(" "));
const CONTR = [[/\bi'm\b/g, "i am"], [/\bit's\b/g, "it is"], [/\bthat's\b/g, "that is"], [/\byou're\b/g, "you are"], [/\bi've\b/g, "i have"],
  [/\bi'd\b/g, "i would"], [/\bdon't\b/g, "do not"], [/\bcan't\b/g, "can not"], [/\bcannot\b/g, "can not"], [/\bcouldn't\b/g, "could not"],
  [/\bwouldn't\b/g, "would not"], [/\bisn't\b/g, "is not"], [/\bi'll\b/g, "i will"], [/\blet's\b/g, "let us"], [/\bthere's\b/g, "there is"],
  [/\bwhat's\b/g, "what is"], [/\bdidn't\b/g, "did not"], [/\bdoesn't\b/g, "does not"], [/\bwhere's\b/g, "where is"], [/'s\b/g, ""]];
function normText(s) {
  s = (s || "").toLowerCase().replace(/[’‘]/g, "'");
  for (const [r, v] of CONTR) s = s.replace(r, v);
  s = s.replace(/\b100\b/g, " hundred ").replace(/\b(\d)\b/g, (m, d) => " " + "zero one two three four five six seven eight nine".split(" ")[d] + " ").replace(/%/g, " percent ");
  return s.replace(/[^a-z' ]+/g, " ").replace(/\s+/g, " ").trim();
}
export const cleanTarget = (t) => t.replace(/\(tip\)/gi, "").replace(/\([^)]*~[^)]*\)/g, " ").replace(/[ㄱ-힝]+/g, " ")
  .replace(/\bA\b|\bB\b/g, " ").replace(/\bwh-/g, " ").replace(/[~+"]/g, " ").replace(/\s+/g, " ").trim();
const stem = (w) => (w.length > 4 ? w.replace(/(ing|ed|es|s)$/, "") : w);
function keyWords(t) {
  const w = normText(cleanTarget(t)).split(" ").filter(Boolean);
  const c = w.filter((x) => !STOP.has(x));
  return (c.length ? c : w).map(stem);
}
export function matches(target, said) {
  const k = keyWords(target);
  if (!k.length) return false;
  const s = new Set(normText(said).split(" ").filter(Boolean).map(stem));
  const hit = k.filter((x) => s.has(x)).length;
  return k.length <= 2 ? hit === k.length : hit / k.length >= 0.7;
}

// ---------------- state ----------------
const listener = new Listener();
let token = 0;
export function stopRecall() { token++; listener.stop(); }
const customThemes = () => LS.get("recall-themes", []);
const allThemes = () => [...customThemes(), ...BUILTIN_THEMES];
const best = () => LS.get("recall-best", {});

// ---------------- page ----------------
export async function recallPage(main) {
  stopRecall();
  const bank = await getBank();
  const now = new Date().toISOString();
  const s = LS.get("recall-opts", { n: 10, sec: 7, sayAnswer: true, burstSec: 45 });
  const b = best();
  main.innerHTML = `
    <section class="card">
      <h2>⚡ 순발력 · 아는 표현을 빨리 꺼내기</h2>
      <p>아는 단어도 말할 때 바로 안 떠오르는 건, 기억 속에 있지만 <b>꺼내는 길이 느려서</b>예요. 이 길은 <b>시간 압박 속에서 직접 꺼내 보는 연습</b>을 반복할수록 빨라져요. 눈으로 다시 보는 것만으로는 잘 빨라지지 않아요. 모든 연습은 <b>소리 내어 말하는 방식</b>이고, 브라우저가 듣고 맞았는지 자동으로 확인해요.</p>
      ${hasSpeechRecognition ? "" : `<div class="notice">이 브라우저는 음성 인식을 지원하지 않아서 자동 채점이 안 돼요. Chrome이나 Safari를 쓰면 좋아요. (스스로 채점하는 방식으로는 할 수 있어요)</div>`}
    </section>

    <section class="card">
      <h3>⚡ 번개 인출: 뜻 보고 몇 초 안에 영어로</h3>
      <p class="muted small">한국어 뜻이 나오면 제한 시간 안에 영어 표현을 소리 내어 말해요. 맞히면 바로 다음 카드로 넘어가요. 못 맞히면 정답을 들려주고, 내가 <b>따라 말해야</b> 넘어가요. 놓친 카드는 끝나고 한 번 더 나와요.</p>
      <div class="form-row"><label>카드 출처
        <select id="sp-src">
          <option value="bank">내 표현 뱅크 (${bank.length}개 · 복습 예정 먼저)</option>
          ${hasKey() ? `<option value="ai">✨ AI로 새 카드 만들기 (주제 입력)</option>` : ""}
        </select></label></div>
      <div class="form-row ${hasKey() ? "" : "hidden"}" id="sp-topic-row"><label>주제/상황 (AI 카드용)
        <input id="sp-topic" placeholder="예: 슈퍼비전 미팅에서 진행 상황 말하기 / 카페에서 / 감정 표현"></label></div>
      <div class="form-row inline">
        <label class="mini">카드 수 <select id="sp-n">${[10, 15, 20].map((x) => `<option ${x === s.n ? "selected" : ""}>${x}</option>`).join("")}</select></label>
        <label class="mini">카드당 시간 <select id="sp-sec">${[5, 7, 10].map((x) => `<option value="${x}" ${x === s.sec ? "selected" : ""}>${x}초</option>`).join("")}</select></label>
      </div>
      <label class="check"><input type="checkbox" id="sp-say" ${s.sayAnswer ? "checked" : ""}> 정답을 소리로 들려주기</label>
      <button class="btn primary big" id="sp-start">⚡ 시작</button>
    </section>

    <section class="card">
      <h3>🌊 연상 폭발: 한 가지 뜻을 최대한 많은 표현으로</h3>
      <p class="muted small">주제(예: "바쁘다")가 나오면 제한 시간 동안 떠오르는 표현을 <b>최대한 많이</b> 소리 내어 말해요. 매일 받는 표현 카드에 있던 표현을 말하면 하나씩 초록색으로 켜져요. 같은 주제를 다시 도전해서 전부 켜는 게 목표예요.</p>
      <div class="form-row"><label>주제
        <select id="bu-theme">${allThemes().map((t) => `<option value="${esc(t.id)}">${esc(t.label)} · ${t.targets.length}개${b[t.id] != null ? ` · 최고 ${b[t.id]}/${t.targets.length}` : ""}</option>`).join("")}</select></label></div>
      <div class="form-row inline"><label class="mini">시간 <select id="bu-sec">${[30, 45, 60, 90].map((x) => `<option value="${x}" ${x === s.burstSec ? "selected" : ""}>${x}초</option>`).join("")}</select></label>
        <button class="btn ghost small" id="bu-rand">🎲 무작위 주제</button></div>
      <button class="btn primary big" id="bu-start">🌊 시작</button>
      <details><summary>주제 추가하기</summary>
        ${hasKey() ? `<div class="form-row inline"><input id="bu-ai-q" placeholder="한국어 뜻 입력 (예: 어렵다, 귀찮다, 기대된다)"><button class="btn small" id="bu-ai">✨ AI로 주제 만들기</button></div>` : ""}
        <p class="muted small">또는 매일 받는 표현 카드 기록을 그대로 붙여넣어도 돼요. 한 줄에 한 주제씩: <code>주제 | 표현1; 표현2; 표현3</code> (날짜가 앞에 붙어 있어도 괜찮아요)</p>
        <textarea id="bu-paste" class="notes" placeholder="- 2026-11-27 | hard (어렵다) | ~ is no walk in the park; ~ is easier said than done; ..."></textarea>
        <div class="btns"><button class="btn small" id="bu-add">붙여넣은 주제 추가</button>
        ${customThemes().length ? `<button class="btn ghost small" id="bu-clear">내가 추가한 주제 ${customThemes().length}개 지우기</button>` : ""}</div>
      </details>
    </section>
    <div id="rc-area"></div>`;

  const saveOpts = () => LS.set("recall-opts", { n: Number($("#sp-n").value), sec: Number($("#sp-sec").value), sayAnswer: $("#sp-say").checked, burstSec: Number($("#bu-sec").value) });
  $("#sp-src").onchange = () => $("#sp-topic-row").classList.toggle("hidden", $("#sp-src").value !== "ai");
  $("#sp-topic-row").classList.toggle("hidden", $("#sp-src").value !== "ai");

  $("#sp-start").onclick = async (e) => {
    unlockAudio(); saveOpts();
    const n = Number($("#sp-n").value);
    let cards;
    if ($("#sp-src").value === "ai") {
      e.target.disabled = true; e.target.textContent = "카드 만드는 중…";
      try {
        cards = await generateCards($("#sp-topic").value.trim(), n);
        const added = await addToBank(cards.map((c) => ({ ...c, sourceQuestion: `순발력 카드: ${$("#sp-topic").value.trim() || "일상 대화"}` })), "recall");
        if (added) toast(`새 표현 ${added}개를 표현 뱅크에도 저장했어요.`);
      } catch (err) { toast(err.message); e.target.disabled = false; e.target.textContent = "⚡ 시작"; return; }
    } else {
      if (bank.length < 3) { toast("표현 뱅크에 표현이 3개 이상 있어야 해요. 연습을 하거나 AI 카드로 시작해 보세요."); return; }
      const due = bank.filter((x) => x.due <= now).sort(() => Math.random() - 0.5);
      const rest = bank.filter((x) => x.due > now).sort(() => Math.random() - 0.5);
      cards = [...due, ...rest].slice(0, n);
    }
    runSpeed(main, cards.filter((c) => c.expression && c.meaning_ko), { sec: Number($("#sp-sec").value), sayAnswer: $("#sp-say").checked });
  };

  $("#bu-rand").onclick = () => { const o = $$("#bu-theme option"); $("#bu-theme").selectedIndex = Math.floor(Math.random() * o.length); };
  $("#bu-start").onclick = () => {
    unlockAudio(); saveOpts();
    const t = allThemes().find((x) => x.id === $("#bu-theme").value);
    if (t) runBurst(main, t, Number($("#bu-sec").value));
  };
  $("#bu-add").onclick = () => {
    const add = parseThemes($("#bu-paste").value);
    if (!add.length) { toast("형식을 확인해 주세요: 주제 | 표현1; 표현2"); return; }
    const cur = customThemes().filter((c) => !add.some((a) => a.id === c.id));
    LS.set("recall-themes", [...add, ...cur]);
    toast(`주제 ${add.length}개를 추가했어요.`);
    recallPage(main);
  };
  if ($("#bu-clear")) $("#bu-clear").onclick = () => { if (confirm("내가 추가한 주제를 모두 지울까요?")) { LS.set("recall-themes", []); recallPage(main); } };
  if ($("#bu-ai")) $("#bu-ai").onclick = async (e) => {
    const q = $("#bu-ai-q").value.trim();
    if (!q) return;
    e.target.disabled = true; e.target.textContent = "만드는 중…";
    try {
      const t = await generateBurstTheme(q);
      LS.set("recall-themes", [t, ...customThemes()]);
      toast(`"${t.label}" 주제를 추가했어요.`);
      await recallPage(main);
      $("#bu-theme").value = t.id;
    } catch (err) { toast(err.message); e.target.disabled = false; e.target.textContent = "✨ AI로 주제 만들기"; }
  };
}

// ---------------- ⚡ speed recall ----------------
async function runSpeed(main, cards, { sec, sayAnswer }) {
  const my = ++token;
  const alive = () => my === token;
  const auto = listener.start(() => {});
  const results = [];
  let queue = cards.map((c) => ({ c, retry: false }));
  main.innerHTML = `<section class="card recall">
    <div class="sec-head"><span class="muted" id="sp-prog"></span><button class="btn ghost small" id="sp-quit">그만하기</button></div>
    <div class="cue" id="sp-cue"></div>
    <div class="cue-sub muted" id="sp-sub"></div>
    <div class="bar"><div id="sp-bar"></div></div>
    <div class="live" id="sp-live"></div>
    <div id="sp-ans" class="hidden"></div>
    <div class="btns center" id="sp-btns"></div>
  </section>`;
  $("#sp-quit").onclick = () => { stopRecall(); stopSpeaking(); location.hash = "#recall-reset"; };

  for (let i = 0; i < queue.length && alive(); i++) {
    const { c, retry } = queue[i];
    $("#sp-prog").textContent = `${i + 1} / ${queue.length}${retry ? " · 다시 도전" : ""}`;
    $("#sp-cue").textContent = c.meaning_ko;
    $("#sp-sub").innerHTML = c.replaces ? `대신 이렇게 말하고 싶을 때: <span class="replaces"><span>${esc(c.replaces)}</span></span>` : "";
    $("#sp-ans").classList.add("hidden");
    $("#sp-live").textContent = "";
    const btns = $("#sp-btns");
    btns.innerHTML = `<button class="btn ghost" data-k="skip">모르겠어요 (Enter)</button>`;
    await sleep(250);
    listener.reset();
    const start = performance.now();
    let firstSpeech = null;
    // wait: match | timeout | skip
    const outcome = await new Promise((resolve) => {
      const bar = $("#sp-bar");
      let done = false;
      const finish = (v) => { if (done) return; done = true; clearInterval(iv); document.removeEventListener("keydown", onKey); resolve(v); };
      const iv = setInterval(() => {
        if (!alive()) return finish("quit");
        const el = (performance.now() - start) / 1000;
        bar.style.width = Math.max(0, 100 - (el / sec) * 100) + "%";
        bar.classList.toggle("low", el > sec * 0.7);
        if (el >= sec) finish("timeout");
      }, 50);
      listener.cb = (t) => {
        $("#sp-live").textContent = t;
        if (t && firstSpeech == null) firstSpeech = (performance.now() - start) / 1000;
        if (matches(c.expression, t)) finish("hit");
      };
      const onKey = (e) => { if (e.key === "Enter") { e.preventDefault(); finish("skip"); } };
      document.addEventListener("keydown", onKey);
      btns.onclick = (e) => { if (e.target.closest("[data-k=skip]")) finish("skip"); };
    });
    listener.cb = () => {};
    if (outcome === "quit" || !alive()) return;
    const secs = (performance.now() - start) / 1000;
    const hit = outcome === "hit";
    beep(hit ? 1046 : 330, hit ? 120 : 220);
    $("#sp-ans").classList.remove("hidden");
    $("#sp-ans").innerHTML = `<div class="ans ${hit ? "ok" : "miss"}">
      <div class="ans-expr">${esc(c.expression)} <button class="icon" data-say="${esc(c.expression)}">🔊</button></div>
      <div class="stress">${stressHtml(c.stress || "")}${c.ipa ? ` <span class="ipa">/${esc(String(c.ipa).replace(/^\/|\/$/g, ""))}/</span>` : ""}</div>
      ${c.example ? `<div class="example">예) ${esc(c.example)}</div>` : ""}
      <div class="verdict">${hit ? `✅ ${secs.toFixed(1)}초 만에 꺼냈어요` : outcome === "timeout" ? "⏱ 시간 초과" : "🤔 패스"}</div></div>`;
    results.push({ c, hit, secs: hit ? secs : null, retry });
    if (hit) {
      if (sayAnswer) await speak(c.expression);
      await sleep(sayAnswer ? 250 : 900);
      continue;
    }
    if (!retry) queue.push({ c, retry: true });
    // Miss: hear it, then say it yourself to move on (production practice).
    btns.innerHTML = `<button class="btn" data-k="ok">사실 맞게 말했어요</button><button class="btn primary" data-k="next">다음 (Enter)</button>`;
    if (sayAnswer) await speak(c.expression);
    if (!alive()) return;
    $("#sp-live").textContent = auto ? "🗣 정답을 소리 내어 따라 말하면 다음으로 넘어가요" : "";
    await sleep(300);
    listener.reset();
    const follow = await new Promise((resolve) => {
      let done = false;
      const finish = (v) => { if (done) return; done = true; document.removeEventListener("keydown", onKey); resolve(v); };
      const onKey = (e) => { if (e.key === "Enter") { e.preventDefault(); finish("next"); } };
      document.addEventListener("keydown", onKey);
      btns.onclick = (e) => { const k = e.target.closest("[data-k]")?.dataset.k; if (k) finish(k); };
      listener.cb = (t) => { if (matches(c.expression, t)) { beep(880, 100); finish("next"); } };
      const iv = setInterval(() => { if (!alive()) { clearInterval(iv); finish("quit"); } }, 300);
    });
    listener.cb = () => {};
    if (follow === "quit" || !alive()) return;
    if (follow === "ok") {
      const r = results[results.length - 1];
      r.hit = true; r.secs = secs; r.manual = true;
      if (!retry) queue.pop();
    }
  }
  if (!alive()) return;
  listener.stop();
  // summary (first attempts only)
  const first = results.filter((r) => !r.retry);
  const hits = first.filter((r) => r.hit);
  const times = hits.map((r) => r.secs).filter((x) => x != null);
  const avg = times.length ? times.reduce((a, b) => a + b, 0) / times.length : 0;
  const hist = LS.get("recall-speed-hist", []);
  hist.push({ date: new Date().toISOString(), n: first.length, hits: hits.length, avg: Number(avg.toFixed(2)) });
  LS.set("recall-speed-hist", hist.slice(-60));
  const prev = hist.length > 1 ? hist[hist.length - 2] : null;
  const missed = first.filter((r) => !r.hit);
  main.innerHTML = `<section class="card recall">
    <h2>⚡ 결과</h2>
    <div class="stats3">
      <div class="stat"><div class="stat-v">${hits.length}/${first.length}</div><div class="stat-l">첫 시도에 맞힘</div></div>
      <div class="stat"><div class="stat-v">${avg ? avg.toFixed(1) + "초" : "–"}</div><div class="stat-l">평균 인출 시간</div></div>
      <div class="stat"><div class="stat-v">${prev && prev.avg && avg ? (avg <= prev.avg ? "▼" : "▲") + Math.abs(avg - prev.avg).toFixed(1) + "초" : "–"}</div><div class="stat-l">지난번 대비</div></div>
    </div>
    <p class="muted small">목표: 대부분의 표현이 <b>2~3초 안에</b> 나오는 것. 그 정도면 대화 중에 끊기지 않고 쓸 수 있어요.</p>
    ${missed.length ? `<h3>못 꺼낸 표현</h3><div class="miss-list">${missed.map((r) => `<div class="miss-row"><b>${esc(r.c.expression)}</b> <button class="icon" data-say="${esc(r.c.expression)}">🔊</button><span class="muted">${esc(r.c.meaning_ko)}</span></div>`).join("")}</div>` : `<p>🎉 전부 맞혔어요!</p>`}
    <div class="btns">${missed.length ? `<button class="btn primary" id="sp-again-miss">못 꺼낸 것만 다시</button>` : ""}
      <button class="btn" id="sp-again">같은 카드로 다시</button><a class="btn ghost" href="#recall-reset">처음으로</a></div>
  </section>`;
  if ($("#sp-again-miss")) $("#sp-again-miss").onclick = () => { unlockAudio(); runSpeed(main, missed.map((r) => r.c), { sec, sayAnswer }); };
  $("#sp-again").onclick = () => { unlockAudio(); runSpeed(main, cards.slice().sort(() => Math.random() - 0.5), { sec, sayAnswer }); };
}

// ---------------- 🌊 burst ----------------
async function runBurst(main, theme, sec) {
  const my = ++token;
  const alive = () => my === token;
  const auto = listener.start(() => {});
  listener.reset();
  const got = new Set();
  main.innerHTML = `<section class="card recall">
    <div class="sec-head"><span class="muted">🌊 연상 폭발</span><button class="btn ghost small" id="bu-quit">그만하기</button></div>
    <div class="cue">${esc(theme.label)}</div>
    <div class="cue-sub muted">이 뜻을 나타내는 영어 표현을 떠오르는 대로 최대한 많이 소리 내어 말해 보세요.</div>
    <div class="burst-top"><span class="timer" id="bu-t">${sec}</span><span class="burst-count"><b id="bu-n">0</b> / ${theme.targets.length}</span></div>
    <div class="bar"><div id="bu-bar"></div></div>
    <div class="chips burst" id="bu-chips">${theme.targets.map((t, i) => `<span class="chip tgt" data-i="${i}">${"•".repeat(Math.min(10, Math.max(3, cleanTarget(t).length / 3 | 0)))}</span>`).join("")}</div>
    <div class="live" id="bu-live">${auto ? "🎙 말하기 시작!" : "음성 인식을 쓸 수 없어서, 끝난 뒤 말한 표현을 직접 체크해요."}</div>
    <div class="btns center"><button class="btn" id="bu-end">끝내기</button></div>
  </section>`;
  $("#bu-quit").onclick = () => { stopRecall(); location.hash = "#recall-reset"; };
  beep(880, 150);
  const start = performance.now();
  listener.cb = (t) => {
    $("#bu-live").textContent = t.split(" ").slice(-25).join(" ");
    theme.targets.forEach((tg, i) => {
      if (!got.has(i) && matches(tg, t)) {
        got.add(i);
        const el = $(`#bu-chips [data-i="${i}"]`);
        el.textContent = tg; el.classList.add("got");
        $("#bu-n").textContent = got.size;
        beep(1046, 80);
      }
    });
  };
  await new Promise((resolve) => {
    let done = false;
    const finish = () => { if (done) return; done = true; clearInterval(iv); resolve(); };
    const iv = setInterval(() => {
      if (!alive()) return finish();
      const el = (performance.now() - start) / 1000;
      $("#bu-t").textContent = Math.max(0, Math.ceil(sec - el));
      $("#bu-bar").style.width = Math.max(0, 100 - (el / sec) * 100) + "%";
      if (el >= sec || got.size === theme.targets.length) finish();
    }, 100);
    $("#bu-end").onclick = finish;
  });
  if (!alive()) return;
  await sleep(700); // let the last words finalise
  listener.cb && listener.cb(listener.text);
  const said = listener.text;
  listener.stop();
  listener.cb = () => {};
  beep(523, 300);
  const render = () => {
    const b = best();
    const score = got.size;
    const isBest = b[theme.id] == null || score > b[theme.id];
    if (isBest) { b[theme.id] = score; LS.set("recall-best", b); }
    main.innerHTML = `<section class="card recall">
      <h2>🌊 ${esc(theme.label)}</h2>
      <div class="stats3">
        <div class="stat"><div class="stat-v">${score}/${theme.targets.length}</div><div class="stat-l">떠올린 표현</div></div>
        <div class="stat"><div class="stat-v">${b[theme.id]}</div><div class="stat-l">이 주제 최고 기록${isBest && score ? " 🎉" : ""}</div></div>
        <div class="stat"><div class="stat-v">${said ? said.split(/\s+/).length : 0}</div><div class="stat-l">말한 단어 수</div></div>
      </div>
      <h3>표현 목록</h3>
      <p class="muted small">초록 = 떠올린 표현. 말했는데 인식이 안 됐다면 눌러서 체크하세요. 🔊로 들어 보고, 놓친 표현은 <b>소리 내어 두 번씩</b> 말해 보세요.</p>
      <div class="tgt-list">${theme.targets.map((t, i) => `<div class="tgt-row ${got.has(i) ? "got" : ""}" data-i="${i}">
        <span class="tick">${got.has(i) ? "✅" : "⬜"}</span><span class="tgt-text">${esc(t)}</span>
        <button class="icon" data-say="${esc(cleanTarget(t))}">🔊</button></div>`).join("")}</div>
      ${said ? `<details><summary>내가 말한 것 (음성 인식)</summary><p class="transcript">${esc(said)}</p></details>` : ""}
      <div class="btns"><button class="btn primary" id="bu-retry">같은 주제 다시 도전</button><a class="btn ghost" href="#recall-reset">다른 주제</a></div>
    </section>`;
    $$(".tgt-row").forEach((row) => row.onclick = (e) => {
      if (e.target.closest("[data-say]")) return;
      const i = Number(row.dataset.i);
      got.has(i) ? got.delete(i) : got.add(i);
      render();
    });
    $("#bu-retry").onclick = () => { unlockAudio(); runBurst(main, theme, sec); };
  };
  render();
}
