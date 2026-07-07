import { AVATAR_SVG, LOGO_SVG, PROP_SVG } from "./avatars.js";

const $ = (s, el = document) => el.querySelector(s);
const el = (h) => { const t = document.createElement("template"); t.innerHTML = h.trim(); return t.content.firstElementChild; };
const API = (p) => new URL(p, document.baseURI).toString();

// 干净的线性图标（统一 strokeWidth，替代 emoji）
const I = {
  user: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/></svg>`,
  lock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>`,
  check: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 13l4 4L19 7"/></svg>`,
  arrow: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>`,
  back: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>`,
  send: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12l16-8-6 16-3-6-7-2z"/></svg>`,
  logout: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h9"/><path d="M18 15l3-3-3-3M21 12H9"/></svg>`,
};

const store = {
  get token() { return localStorage.getItem("mos_token"); },
  get user() { return localStorage.getItem("mos_user"); },
  set(t, u) { localStorage.setItem("mos_token", t); localStorage.setItem("mos_user", u); },
  clear() { localStorage.removeItem("mos_token"); localStorage.removeItem("mos_user"); },
};

let AGENTS = [];
const MAX_PICK = 4;     // 圆桌建议人数上限（保证气泡与布局审美）
const histories = {};   // { id: [...] }
let bubbles = {};       // 对话页当前的气泡控制器
let selected = new Set();

const SUGGESTS = [
  "如何做出重要的人生决策？",
  "怎样获得真正的财富与自由？",
  "面对失败，你会怎么想？",
  "什么才是好的产品？",
  "普通人如何走向卓越？",
];
const SUGGESTS_DEBATE = [
  "AI 会不会取代人类的工作？",
  "该追随热爱，还是追随金钱？",
  "年轻人该不该背上房贷？",
  "成功更靠运气还是努力？",
  "该不该为了理想辞职创业？",
];
// 彩蛋：每次点击轮换一句，攒了一堆金句慢慢发现
const EGGS = [
  {
    svg: PROP_SVG.book, side: "left",
    lines: [
      "读书是最便宜的杠杆，也是最贵的复利。",
      "把一本好书读一百遍，胜过把一百本书读一遍。",
      "苏格拉底：我唯一知道的，就是我一无所知。",
      "孔子：学而不思则罔，思而不学则殆。",
      "读书不是为了雄辩和驳斥，而是为了思考和权衡。——培根",
      "书里装着别人走过的路，你能少摔几跤。",
      "芒格：我这辈子遇到的聪明人，没有一个不天天读书的。",
      "余华：我在别人的故事里，流着自己的眼泪。",
      "查理的忠告：做一台学习机器，睡前比早上聪明一点点。",
    ],
  },
  {
    svg: PROP_SVG.coffee, side: "right",
    lines: [
      "慢慢来。好的想法，大多在第二杯咖啡之后。",
      "巴菲特每天一瓶可乐——做自己喜欢的事，别管别人的记分牌。",
      "段永平：慢慢来，比较快。",
      "达利欧：痛苦 + 反思 = 进步。喝口咖啡，先反思。",
      "纳瓦尔：一个清醒的头脑、一副好身体、一屋子的爱，钱买不到。",
      "累的时候，允许自己发会儿呆——灵感不来自紧绷。",
      "马斯克：如果没有时不时把删掉的东西加回来，说明你删得还不够狠。",
      "余华：面对沉重，笑着把眼泪咽下去。",
      "第三杯了？该起身走走，答案常在路上。",
    ],
  },
];

/* ==================== 登录 ==================== */
function renderLogin() {
  const app = $("#app"); app.innerHTML = "";
  app.appendChild(el(`
    <div class="login-wrap">
      <div class="login-card">
        ${LOGO_SVG}
        <h1>Mentor<span class="os">OS</span></h1>
        <div class="peek">${["munger","naval","jobs","musk","buffett"].map(id => `<div class="pk">${AVATAR_SVG[id]()}</div>`).join("")}</div>
        <p class="tag serif">与思想的巨人围坐一桌，向他们提问</p>
        <div class="err" id="err"></div>
        <div class="field">${I.user}<input id="u" placeholder="用户名" autocomplete="username"/></div>
        <div class="field">${I.lock}<input id="p" type="password" placeholder="密码" autocomplete="current-password"/></div>
        <button class="btn-primary" id="go">进入 MentorOS</button>
        <div class="switch-line"><span id="mt">还没有账号？</span> <a id="sw">注册一个</a> · <a id="guest">先随便逛逛</a></div>
      </div>
    </div>`));

  let mode = "login";
  const setErr = (m) => $("#err").textContent = m || "";
  $("#sw").onclick = () => {
    mode = mode === "login" ? "register" : "login";
    $("#go").textContent = mode === "login" ? "进入 MentorOS" : "注册并进入";
    $("#mt").textContent = mode === "login" ? "还没有账号？" : "已经有账号了？";
    $("#sw").textContent = mode === "login" ? "注册一个" : "去登录"; setErr("");
  };
  $("#guest").onclick = () => submit("guest_" + Math.random().toString(36).slice(2, 8), "guest1234", "register", true);
  async function submit(username, password, m, silent) {
    setErr("");
    if (!silent && (!username || !password)) return setErr("请输入用户名和密码");
    $("#go").disabled = true;
    try {
      const r = await fetch(API("api/" + m), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username, password }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "出错了");
      store.set(d.token, d.username); renderSelect();
    } catch (e) { setErr(e.message); $("#go").disabled = false; }
  }
  $("#go").onclick = () => submit($("#u").value.trim(), $("#p").value, mode);
  $("#p").addEventListener("keydown", (e) => { if (e.key === "Enter") $("#go").click(); });
}

/* ==================== 顶栏 ==================== */
function topbar(rightHtml) {
  return `<div class="topbar">
    <div class="brand">${LOGO_SVG}<div class="name">Mentor<span class="os">OS</span></div></div>
    <div class="top-right">${rightHtml}</div>
  </div>`;
}

/* ==================== 导师选择页 ==================== */
function renderSelect() {
  selected = new Set();
  const app = $("#app"); app.innerHTML = "";
  app.appendChild(el(`
    <div class="stage">
      ${topbar(`<span class="user-chip">你好，<b>${store.user || "访客"}</b></span>
        <button class="ghost-btn" id="logout">${I.logout}退出</button>`)}
      <div class="select-body">
        <h2 class="select-title">今天，想请教<span class="serif">谁</span>？</h2>
        <p class="select-sub">选择一位单独交谈，或选择多位来一场圆桌讨论（建议不超过 ${MAX_PICK} 位）</p>
        <div class="groups" id="groups"></div>
      </div>
      <div class="select-foot">
        <div class="mode-hint" id="modehint">先选择至少一位导师</div>
        <button class="start-btn" id="start" disabled>开始对话 ${I.arrow}</button>
      </div>
    </div>`));
  $("#logout").onclick = () => { store.clear(); renderLogin(); };

  // 按 group 分组渲染
  const box = $("#groups");
  const order = [];
  const byGroup = {};
  AGENTS.forEach((a) => { if (!byGroup[a.group]) { byGroup[a.group] = []; order.push(a.group); } byGroup[a.group].push(a); });
  let gi = 0;
  order.forEach((gname) => {
    const sec = el(`<div class="group"><div class="group-title">${gname}</div><div class="gallery"></div></div>`);
    const gal = sec.querySelector(".gallery");
    byGroup[gname].forEach((a) => {
      const card = el(`
        <div class="mentor-pick" data-id="${a.id}" style="--pk-accent:${a.accent};animation-delay:${gi++ * 45}ms">
          <div class="ava-ring">${AVATAR_SVG[a.id] ? AVATAR_SVG[a.id]() : ""}</div>
          <div class="check">${I.check}</div>
          <div class="m-name">${a.name}</div>
          <div class="m-title">${a.title}</div>
        </div>`);
      card.onclick = () => toggle(a, card);
      gal.appendChild(card);
    });
    box.appendChild(sec);
  });

  function toggle(a, card) {
    if (selected.has(a.id)) selected.delete(a.id);
    else {
      if (selected.size >= MAX_PICK) { toast(`一次最多请教 ${MAX_PICK} 位，先取消一位吧`); return; }
      selected.add(a.id);
    }
    card.classList.toggle("on", selected.has(a.id));
    updateFoot();
  }
  function updateFoot() {
    const n = selected.size;
    const hint = $("#modehint");
    if (n === 0) hint.innerHTML = "先选择至少一位导师";
    else if (n === 1) hint.innerHTML = `将与 <b>${AGENTS.find(a => selected.has(a.id)).name}</b> 单独对话`;
    else hint.innerHTML = `<b>圆桌讨论</b> · 已选 ${n} 位导师`;
    $("#start").disabled = n === 0;
  }
  $("#start").onclick = () => { if (selected.size) renderChat([...selected]); };
}

/* ==================== 对话页 ==================== */
function renderChat(ids) {
  bubbles = {};
  const app = $("#app"); app.innerHTML = "";
  const roundtable = ids.length > 1;
  app.appendChild(el(`
    <div class="stage">
      ${topbar(`<button class="ghost-btn" id="back">${I.back}换一批导师</button>`)}
      <div class="chat-scene">
        <div class="lineup" id="lineup"></div>
      </div>
      <div class="composer">
        <div class="talking-to" id="talkingto"></div>
        ${roundtable ? `<div class="mode-seg" id="modeseg">
          <button class="seg-btn on" data-mode="qa">💬 自由问答</button>
          <button class="seg-btn" data-mode="debate">🔥 辩论模式</button>
        </div>` : ""}
        <div class="input-row">
          <textarea id="q" rows="1" placeholder="${roundtable ? "向在座的导师们提出你的问题…" : "说点什么，向导师提问…"}"></textarea>
          <button class="send-btn" id="send" title="发送">${I.send}</button>
        </div>
        <div class="suggests" id="suggests"></div>
      </div>
    </div>`));
  $("#back").onclick = () => renderSelect();
  let mode = "qa";

  // 排布人物
  const lineup = $("#lineup");
  ids.forEach((id, i) => {
    const a = AGENTS.find(x => x.id === id);
    const fig = el(`
      <div class="figure" data-id="${id}" style="--fg-accent:${a.accent};--d:${i * .6}s;animation-delay:${i * 90}ms">
        <div class="portrait">${AVATAR_SVG[id]()}</div>
        <div class="plate"><div class="nm">${a.name}</div><div class="tt">${a.title}</div></div>
      </div>`);
    lineup.appendChild(fig);
    bubbles[id] = makeBubble(fig, a);
  });

  // 彩蛋：每次点击轮换一句
  if (window.innerWidth > 640) {
    ["left", "right"].forEach(side => {
      const e = EGGS.find(x => x.side === side); if (!e) return;
      let idx = Math.floor(Math.random() * e.lines.length);
      const box = el(`<div class="eggs ${side}"><div class="egg" title="点我看看">${e.svg}</div></div>`);
      const egg = box.querySelector(".egg");
      egg.onclick = () => {
        egg.classList.remove("pop"); void egg.offsetWidth; egg.classList.add("pop");
        toast(e.lines[idx % e.lines.length]); idx++;
      };
      $(".chat-scene").appendChild(box);
    });
  }

  // 顶部“正在与…对话”
  const names = ids.map(id => AGENTS.find(a => a.id === id).name);
  const defaultTalk = roundtable ? `圆桌讨论中 · <b>${names.join("　")}</b>` : `正在与 <b>${names[0]}</b> 对话`;
  $("#talkingto").innerHTML = defaultTalk;

  // 推荐问题（随模式切换）
  const drawSuggests = () => {
    const box = $("#suggests"); box.innerHTML = "";
    (mode === "debate" ? SUGGESTS_DEBATE : SUGGESTS).forEach(s => {
      const b = el(`<button class="sg">${s}</button>`);
      b.onclick = () => { const q = $("#q"); q.value = s; q.focus(); q.dispatchEvent(new Event("input")); };
      box.appendChild(b);
    });
  };

  // 模式切换
  const seg = $("#modeseg");
  if (seg) seg.querySelectorAll(".seg-btn").forEach(btn => {
    btn.onclick = () => {
      if (asking) return;
      mode = btn.dataset.mode;
      seg.querySelectorAll(".seg-btn").forEach(b => b.classList.toggle("on", b === btn));
      $("#q").placeholder = mode === "debate" ? "出个话题，让他们辩一辩…（如：AI 会不会取代人？）" : "向在座的导师们提出你的问题…";
      $("#talkingto").innerHTML = mode === "debate"
        ? `🔥 辩论模式 · <b>${names.join("　")}</b> 将交锋 2~3 轮`
        : defaultTalk;
      drawSuggests();
    };
  });
  drawSuggests();

  const go = () => (mode === "debate" ? debate(ids, names, defaultTalk) : ask(ids));
  const q = $("#q");
  q.addEventListener("input", () => { q.style.height = "auto"; q.style.height = Math.min(q.scrollHeight, 104) + "px"; });
  q.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); go(); } });
  $("#send").onclick = go;
  q.focus();
}

/* ==================== 气泡（打字机） ==================== */
function makeBubble(fig, agent) {
  let node = null, txtEl = null, queue = "", shown = "", timer = null, streaming = false;
  const ensure = () => {
    if (node) return;
    node = el(`<div class="bubble"><div class="who">${agent.name}</div><div class="txt"></div></div>`);
    fig.appendChild(node); txtEl = node.querySelector(".txt"); fig.classList.add("speaking");
  };
  const render = (final = false) => {
    if (!txtEl) return;
    txtEl.innerHTML = escapeHtml(cleanMd(shown)) + (final ? "" : `<span class="caret"></span>`);
    node.scrollTop = node.scrollHeight;
  };
  const tick = () => {
    if (shown.length < queue.length) {
      const step = Math.max(1, Math.round((queue.length - shown.length) / 18));
      shown = queue.slice(0, shown.length + step); render(); timer = setTimeout(tick, 26);
    } else if (streaming) { timer = setTimeout(tick, 40); }
    else { timer = null; render(true); }
  };
  return {
    thinking() { ensure(); txtEl.innerHTML = `<span class="dots"><span></span><span></span><span></span></span>`; },
    start() { ensure(); streaming = true; queue = shown = ""; if (!timer) tick(); },
    push(t) { ensure(); if (txtEl.querySelector(".dots")) txtEl.innerHTML = ""; queue += t; if (!timer) tick(); },
    finish() { streaming = false; },
    error(t) { ensure(); streaming = false; queue = t; if (!timer) tick(); },
    clear() { if (timer) { clearTimeout(timer); timer = null; } queue = shown = ""; streaming = false; if (node) node.remove(); node = txtEl = null; fig.classList.remove("speaking"); },
  };
}

/* ==================== 提问 → 流式 ==================== */
let asking = false;
async function ask(ids) {
  if (asking) return;
  const q = $("#q"); const question = q.value.trim();
  if (!question) return;
  asking = true; $("#send").disabled = true; q.value = ""; q.style.height = "auto";
  ids.forEach(id => { bubbles[id].clear(); bubbles[id].thinking(); });
  try {
    const r = await fetch(API("api/chat"), {
      method: "POST",
      headers: { "content-type": "application/json", "authorization": "Bearer " + store.token },
      body: JSON.stringify({ question, agentIds: ids, histories: Object.fromEntries(ids.map(id => [id, histories[id] || []])) }),
    });
    if (r.status === 401) { toast("登录已过期，请重新登录"); store.clear(); return renderLogin(); }
    if (!r.ok || !r.body) throw new Error("网络错误");
    const reader = r.body.getReader(); const dec = new TextDecoder(); let buf = ""; const replies = {};
    while (true) {
      const { done, value } = await reader.read(); if (done) break;
      buf += dec.decode(value, { stream: true }); let idx;
      while ((idx = buf.indexOf("\n\n")) >= 0) {
        const chunk = buf.slice(0, idx); buf = buf.slice(idx + 2);
        const line = chunk.split("\n").find(l => l.startsWith("data:")); if (!line) continue;
        let ev; try { ev = JSON.parse(line.slice(5).trim()); } catch { continue; }
        if (ev.type === "start") bubbles[ev.agentId]?.start();
        else if (ev.type === "delta") { bubbles[ev.agentId]?.push(ev.text); replies[ev.agentId] = (replies[ev.agentId] || "") + ev.text; }
        else if (ev.type === "done") bubbles[ev.agentId]?.finish();
        else if (ev.type === "error") bubbles[ev.agentId]?.error(ev.text);
      }
    }
    ids.forEach(id => { if (replies[id]) histories[id] = [...(histories[id] || []), { role: "user", content: question }, { role: "assistant", content: replies[id] }].slice(-12); });
  } catch {
    ids.forEach(id => bubbles[id]?.error("（连接出了点问题，稍后再试）"));
  } finally { asking = false; $("#send").disabled = false; }
}

/* ==================== 辩论模式 ==================== */
async function debate(ids, names, defaultTalk) {
  if (asking) return;
  const q = $("#q"); const topic = q.value.trim();
  if (!topic) { toast("先出个话题，让他们辩一辩 🔥"); return; }
  asking = true; $("#send").disabled = true; q.value = ""; q.style.height = "auto";
  const seg = $("#modeseg"); seg?.classList.add("locked");
  const setActive = (id) => document.querySelectorAll(".figure").forEach(f => f.classList.toggle("active", f.dataset.id === id));
  const setRound = (r, total) => { $("#talkingto").innerHTML = `🔥 <b>辩论</b> · 第 ${r} / ${total} 轮 · 话题「${escapeHtml(topic)}」`; };
  $(".lineup")?.classList.add("debating");
  ids.forEach(id => bubbles[id].clear());
  try {
    const r = await fetch(API("api/debate"), {
      method: "POST",
      headers: { "content-type": "application/json", "authorization": "Bearer " + store.token },
      body: JSON.stringify({ topic, agentIds: ids }),
    });
    if (r.status === 401) { toast("登录已过期，请重新登录"); store.clear(); return renderLogin(); }
    if (!r.ok || !r.body) throw new Error("网络错误");
    const reader = r.body.getReader(); const dec = new TextDecoder(); let buf = ""; let total = 2;
    while (true) {
      const { done, value } = await reader.read(); if (done) break;
      buf += dec.decode(value, { stream: true }); let idx;
      while ((idx = buf.indexOf("\n\n")) >= 0) {
        const chunk = buf.slice(0, idx); buf = buf.slice(idx + 2);
        const line = chunk.split("\n").find(l => l.startsWith("data:")); if (!line) continue;
        let ev; try { ev = JSON.parse(line.slice(5).trim()); } catch { continue; }
        if (ev.type === "meta") { total = ev.rounds; }
        else if (ev.type === "round") { setRound(ev.round, total); }
        else if (ev.type === "start") { setActive(ev.agentId); bubbles[ev.agentId]?.clear(); bubbles[ev.agentId]?.start(); }
        else if (ev.type === "delta") { bubbles[ev.agentId]?.push(ev.text); }
        else if (ev.type === "done") { bubbles[ev.agentId]?.finish(); }
        else if (ev.type === "error") { bubbles[ev.agentId]?.error(ev.text || "（我先想想）"); }
      }
    }
    $("#talkingto").innerHTML = `🔥 辩论结束 · 换个话题再战一场？`;
  } catch {
    toast("辩论中断了，稍后再试");
    $("#talkingto").innerHTML = defaultTalk;
  } finally {
    asking = false; $("#send").disabled = false;
    seg?.classList.remove("locked");
    document.querySelectorAll(".figure").forEach(f => f.classList.remove("active"));
    $(".lineup")?.classList.remove("debating");
  }
}

/* ==================== 工具 ==================== */
let toastTimer = null;
function toast(msg) {
  let t = $(".toast"); if (!t) { t = el(`<div class="toast"></div>`); document.body.appendChild(t); }
  t.innerHTML = `<span class="serif">${escapeHtml(msg)}</span>`;
  requestAnimationFrame(() => t.classList.add("show"));
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("show"), 3400);
}
function escapeHtml(s) { return s.replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c])); }
function cleanMd(s) { return s.replace(/\*\*|__|`/g, "").replace(/^\s*[-*]\s+/gm, ""); }

/* ==================== 启动 ==================== */
async function boot() {
  try { AGENTS = await (await fetch(API("api/agents"))).json(); } catch { AGENTS = []; }
  if (store.token) renderSelect(); else renderLogin();
}
boot();
