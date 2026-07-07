import express from "express";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";
import { AGENTS, AGENT_MAP, buildSystem, buildDebateSystem } from "./agents.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.use(express.json({ limit: "1mb" }));

const PORT = process.env.PORT || process.env.ZAOCODE_PREVIEW_PORT || 3000;
const HOST = process.env.HOST || process.env.ZAOCODE_PREVIEW_BIND_HOST || "0.0.0.0";

// LLM 凭证：优先环境变量；冷启动的预览进程若未继承到，则回退读取项目内 llm.config.json
function loadLLM() {
  let base = process.env.ANTHROPIC_BASE_URL || "";
  let token = process.env.ANTHROPIC_AUTH_TOKEN || "";
  let model = "claude-haiku-4-5-20251001";
  let src = "env";
  if (!base || !token) {
    try {
      const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, "llm.config.json"), "utf8"));
      base = base || cfg.baseURL || "";
      token = token || cfg.authToken || "";
      if (cfg.model) model = cfg.model;
      src = "file";
    } catch { /* 文件不存在则保持 env */ }
  }
  return { base: base.replace(/\/$/, ""), token, model, src };
}
const { base: BASE, token: TOKEN, model: MODEL, src: LLM_SRC } = loadLLM();

// 把诊断/错误写到工作区文件，便于排查冷启动环境问题
function diagWrite(obj) {
  try { fs.writeFileSync(path.join(DATA_DIR, "diag.json"), JSON.stringify(obj, null, 2)); } catch {}
}

// ---------- 极简用户存储（文件持久，够登录入口用）----------
const DATA_DIR = process.env.MENTOROS_DATA_DIR || path.join(__dirname, "data");
const USERS_FILE = path.join(DATA_DIR, "users.json");
const SECRET = "mentoros-secret-v1";
fs.mkdirSync(DATA_DIR, { recursive: true });
function loadUsers() {
  try { return JSON.parse(fs.readFileSync(USERS_FILE, "utf8")); } catch { return {}; }
}
function saveUsers(u) { fs.writeFileSync(USERS_FILE, JSON.stringify(u, null, 2)); }
function hashPw(pw, salt) {
  return crypto.scryptSync(pw, salt, 32).toString("hex");
}
function sign(username) {
  const body = Buffer.from(username).toString("base64url");
  const mac = crypto.createHmac("sha256", SECRET).update(body).digest("base64url");
  return `${body}.${mac}`;
}
function verify(token) {
  if (!token) return null;
  const [body, mac] = token.split(".");
  if (!body || !mac) return null;
  const good = crypto.createHmac("sha256", SECRET).update(body).digest("base64url");
  if (mac !== good) return null;
  return Buffer.from(body, "base64url").toString("utf8");
}

app.get("/health", (_req, res) => res.json({ ok: true }));

app.get("/api/agents", (_req, res) => {
  res.json(AGENTS.map(({ id, group, name, en, title, color, accent, prop, voice }) =>
    ({ id, group, name, en, title, color, accent, prop, voice })));
});

app.post("/api/register", (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password || username.length < 2 || password.length < 4)
    return res.status(400).json({ error: "用户名至少2位、密码至少4位" });
  const users = loadUsers();
  if (users[username]) return res.status(409).json({ error: "该用户名已存在" });
  const salt = crypto.randomBytes(8).toString("hex");
  users[username] = { salt, pw: hashPw(password, salt) };
  saveUsers(users);
  res.json({ token: sign(username), username });
});

app.post("/api/login", (req, res) => {
  const { username, password } = req.body || {};
  const users = loadUsers();
  const u = users[username];
  if (!u || u.pw !== hashPw(password, u.salt))
    return res.status(401).json({ error: "用户名或密码错误" });
  res.json({ token: sign(username), username });
});

// ---------- 多 Agent 圆桌流式对话 ----------
async function streamAgent(agent, messages, system, onDelta, caps = {}) {
  const r = await fetch(`${BASE}/v1/messages`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "authorization": `Bearer ${TOKEN}`,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({ model: MODEL, max_tokens: 150, system, messages, stream: true }),
  });
  if (!r.ok || !r.body) {
    const t = await r.text().catch(() => "");
    throw new Error(`upstream ${r.status} ${t.slice(0, 120)}`);
  }
  const reader = r.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  let full = "";
  // 篇幅保险：超过 SOFT 且到句末就干净收尾；极端情况 HARD 兜底，避免难看的半句截断。
  // 圆桌人多时上限更紧（抢麦式短句），单聊可稍长。
  const SOFT = caps.soft ?? 66, HARD = caps.hard ?? 120;
  const endsSentence = (s) => /[。！？!?…”"）)]\s*$/.test(s);
  outer:
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let idx;
    while ((idx = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, idx).trim();
      buf = buf.slice(idx + 1);
      if (!line.startsWith("data:")) continue;
      const payload = line.slice(5).trim();
      if (payload === "[DONE]") continue;
      try {
        const ev = JSON.parse(payload);
        if (ev.type === "content_block_delta" && ev.delta?.type === "text_delta") {
          const piece = ev.delta.text;
          full += piece;
          onDelta(piece);
          if ((full.length >= SOFT && endsSentence(full)) || full.length >= HARD) {
            try { await reader.cancel(); } catch {}
            break outer;
          }
        }
      } catch { /* 忽略非 JSON 心跳 */ }
    }
  }
}

// 非流式取一段完整回复（辩论用）
async function getReply(agent, messages, system, maxTokens = 150) {
  const r = await fetch(`${BASE}/v1/messages`, {
    method: "POST",
    headers: { "content-type": "application/json", "authorization": `Bearer ${TOKEN}`, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({ model: MODEL, max_tokens: maxTokens, system, messages }),
  });
  if (!r.ok) { const t = await r.text().catch(() => ""); throw new Error(`upstream ${r.status} ${t.slice(0, 120)}`); }
  const d = await r.json();
  return (d.content || []).filter((b) => b.type === "text").map((b) => b.text).join("");
}

// 把长文截到 max 字以内，且在最后一个完整句子处收尾（避免半句）
function trimToSentence(s, max) {
  s = (s || "").trim().replace(/\*\*|__|`/g, "").replace(/^\s*[-*]\s+/gm, "");
  if (s.length <= max) return s;
  const slice = s.slice(0, max);
  const m = slice.match(/^[\s\S]*[。！？!?…”"）)]/);
  return (m ? m[0] : slice).trim();
}

app.post("/api/chat", async (req, res) => {
  const user = verify(req.headers.authorization?.replace(/^Bearer\s+/i, ""));
  if (!user) return res.status(401).json({ error: "请先登录" });

  const { question, agentIds, histories } = req.body || {};
  const ids = (Array.isArray(agentIds) ? agentIds : []).filter((id) => AGENT_MAP[id]);
  if (!question || !ids.length) return res.status(400).json({ error: "缺少问题或导师" });

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders?.();
  const send = (obj) => res.write(`data: ${JSON.stringify(obj)}\n\n`);

  const roundtable = ids.length > 1;
  // 圆桌人越多，单条越要短，避免刷屏；单聊可稍从容。
  const caps = roundtable
    ? (ids.length >= 3 ? { soft: 40, hard: 72 } : { soft: 48, hard: 84 })
    : { soft: 66, hard: 116 };
  const names = ids.map((id) => AGENT_MAP[id].name);

  await Promise.all(ids.map(async (id) => {
    const agent = AGENT_MAP[id];
    const others = names.filter((n) => n !== agent.name).join("、");
    const system = buildSystem(agent, roundtable, others);
    const hist = Array.isArray(histories?.[id]) ? histories[id] : [];
    const messages = [...hist, { role: "user", content: question }];
    send({ agentId: id, type: "start" });
    try {
      await streamAgent(agent, messages, system, (text) =>
        send({ agentId: id, type: "delta", text }), caps);
      send({ agentId: id, type: "done" });
    } catch (e) {
      send({ agentId: id, type: "error", text: "（此刻我有点走神，稍后再问我一次吧）", reason: String(e.message).slice(0, 180) });
      console.error("agent error", id, e.message);
      diagWrite({ when: "chat_error", agent: id, reason: String(e.message).slice(0, 300), base: BASE ? "set" : "MISSING", token: TOKEN ? "set" : "MISSING", llmSrc: LLM_SRC });
    }
  }));

  send({ type: "all_done" });
  res.end();
});

// ---------- 辩论模式：导师们轮流交锋 2~3 轮 ----------
app.post("/api/debate", async (req, res) => {
  const user = verify(req.headers.authorization?.replace(/^Bearer\s+/i, ""));
  if (!user) return res.status(401).json({ error: "请先登录" });

  const { topic, agentIds } = req.body || {};
  const ids = (Array.isArray(agentIds) ? agentIds : []).filter((id) => AGENT_MAP[id]);
  if (!topic || ids.length < 2) return res.status(400).json({ error: "辩论至少需要 2 位导师和一个话题" });

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders?.();
  const send = (obj) => res.write(`data: ${JSON.stringify(obj)}\n\n`);

  const rounds = ids.length >= 3 ? 2 : 3;   // 人少多辩一轮，人多少辩一轮，总回合适中
  const transcript = [];                    // { name, round, text }
  send({ type: "meta", rounds, order: ids });

  for (let r = 1; r <= rounds; r++) {
    send({ type: "round", round: r });
    for (const id of ids) {
      const agent = AGENT_MAP[id];
      const others = ids.filter((x) => x !== id).map((x) => AGENT_MAP[x].name).join("、");
      const system = buildDebateSystem(agent, others);
      const said = transcript.map((t) => `${t.name}：${t.text}`).join("\n");
      let u;
      if (r === 1 && transcript.length === 0) {
        u = `辩论话题：${topic}\n你是第一个发言的，用一句话亮明你的鲜明立场（40字内）。`;
      } else if (r === 1) {
        u = `辩论话题：${topic}\n目前发言：\n${said}\n\n轮到你了。亮明你自己的立场，可以顺带点名回应上面某位（40字内）。`;
      } else {
        u = `辩论话题：${topic}\n这是第 ${r} 轮交锋。目前发言：\n${said}\n\n轮到你了。挑你最想反驳或补充的某一位，点名回应，寸步不让地守住你的立场（40字内）。`;
      }
      const messages = [{ role: "user", content: u }];
      send({ agentId: id, round: r, type: "start" });
      let full = "";
      try {
        // 辩论用“整句生成 + 按句截断”，避免流式在中文半句处被切断；前端仍以打字机逐字显示
        const raw = await getReply(agent, messages, system, 150);
        full = trimToSentence(raw, 74);
        send({ agentId: id, round: r, type: "delta", text: full });
        send({ agentId: id, round: r, type: "done" });
      } catch (e) {
        send({ agentId: id, round: r, type: "error", text: "（这一题我先让一让）" });
        console.error("debate error", id, e.message);
      }
      transcript.push({ name: agent.name, round: r, text: full.trim() || "（沉默）" });
    }
  }
  send({ type: "all_done" });
  res.end();
});

app.use(express.static(path.join(__dirname, "public")));

// 启动自检：ping 一次 LLM，把“容器能否连上 LLM”写进 diag（即便抢不到端口也会执行）
async function selfTest() {
  const r = { when: "selftest", base: BASE ? "set" : "MISSING", token: TOKEN ? "set" : "MISSING", llmSrc: LLM_SRC, model: MODEL };
  try {
    const resp = await fetch(`${BASE}/v1/messages`, {
      method: "POST",
      headers: { "content-type": "application/json", "authorization": `Bearer ${TOKEN}`, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: MODEL, max_tokens: 8, messages: [{ role: "user", content: "hi" }] }),
    });
    r.llmStatus = resp.status; r.llmOk = resp.ok;
    if (!resp.ok) r.llmBody = (await resp.text()).slice(0, 160);
  } catch (e) { r.llmError = String(e.message).slice(0, 200); }
  diagWrite(r);
}
selfTest();

app.listen(PORT, HOST, () => {
  console.log(`MentorOS running on http://${HOST}:${PORT}  (model=${MODEL}, base=${BASE ? "set" : "MISSING"}, llmSrc=${LLM_SRC})`);
});
