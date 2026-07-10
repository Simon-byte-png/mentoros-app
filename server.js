import express from "express";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";
import { AGENTS, AGENT_MAP, buildSystem, buildDebateSystem } from "./agents.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.set("trust proxy", true);
app.use(express.json({ limit: "1mb" }));

const PORT = process.env.PORT || process.env.ZAOCODE_PREVIEW_PORT || 3000;
const HOST = process.env.HOST || process.env.ZAOCODE_PREVIEW_BIND_HOST || "0.0.0.0";
const DEFAULT_MODEL = "claude-haiku-4-5-20251001";
const DATA_DIR = process.env.MENTOROS_DATA_DIR || path.join(__dirname, "data");
const USERS_FILE = path.join(DATA_DIR, "users.json");
const IS_PRODUCTION_RUNTIME = isProductionRuntime();
const SESSION_SECRET = readSessionSecret();
const AUTH_CONFIGURED = Boolean(process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16);
const TOKEN_TTL_DAYS = readPositiveInt("TOKEN_TTL_DAYS", 7);
const TOKEN_TTL_SECONDS = TOKEN_TTL_DAYS * 24 * 60 * 60;
const MAX_USERNAME_LENGTH = readPositiveInt("MAX_USERNAME_LENGTH", 32);
const MAX_PASSWORD_LENGTH = readPositiveInt("MAX_PASSWORD_LENGTH", 128);
const MAX_QUESTION_LENGTH = readPositiveInt("MAX_QUESTION_LENGTH", 600);
const MAX_TOPIC_LENGTH = readPositiveInt("MAX_TOPIC_LENGTH", 240);
const MAX_AGENT_IDS = Math.min(readPositiveInt("MAX_AGENT_IDS", 4), 4);
const MAX_HISTORY_MESSAGES = readPositiveInt("MAX_HISTORY_MESSAGES", 12);
const MAX_HISTORY_MESSAGE_LENGTH = readPositiveInt("MAX_HISTORY_MESSAGE_LENGTH", 800);
const MAX_DEBATE_TURNS = 24;
const MAX_DEBATE_TURN_LENGTH = 240;
const RATE_LIMIT_WINDOW_MS = readPositiveInt("RATE_LIMIT_WINDOW_MS", 60_000);
const RATE_LIMIT_AUTH_MAX = readPositiveInt("RATE_LIMIT_AUTH_MAX", 20);
const RATE_LIMIT_CHAT_MAX = readPositiveInt("RATE_LIMIT_CHAT_MAX", 20);
const RATE_LIMIT_DEBATE_MAX = readPositiveInt("RATE_LIMIT_DEBATE_MAX", 10);
const ANTHROPIC_THINKING = process.env.ANTHROPIC_THINKING || "";
const LLM_CONFIG_ERROR = "LLM 还没有配置完整，请先设置 ANTHROPIC_BASE_URL 和 ANTHROPIC_AUTH_TOKEN。";
const rateBuckets = new Map();
const DEBATE_SELF_ALIASES = {
  munger: ["查理·芒格", "芒格", "查理", "老查理"],
  buffett: ["沃伦·巴菲特", "巴菲特", "沃伦", "老巴"],
  jobs: ["史蒂夫·乔布斯", "乔布斯", "史蒂夫"],
  musk: ["埃隆·马斯克", "马斯克", "埃隆", "老马"],
  naval: ["纳瓦尔·拉维坎特", "纳瓦尔"],
  duan: ["段永平", "段总"],
  socrates: ["苏格拉底"],
  confucius: ["孔子", "夫子"],
  altman: ["山姆·奥特曼", "奥特曼", "山姆"],
  dalio: ["瑞·达利欧", "达利欧"],
  wanwg: ["万维钢"],
  yuhua: ["余华"],
};

fs.mkdirSync(DATA_DIR, { recursive: true });

// LLM 凭证：优先环境变量；冷启动的预览进程若未继承到，则回退读取项目内 llm.config.json
function loadLLM() {
  let base = process.env.ANTHROPIC_BASE_URL || "";
  let token = process.env.ANTHROPIC_AUTH_TOKEN || "";
  let model = process.env.ANTHROPIC_MODEL || DEFAULT_MODEL;
  let src = "env";
  if (!base || !token) {
    try {
      const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, "llm.config.json"), "utf8"));
      base = base || cfg.baseURL || "";
      token = token || cfg.authToken || "";
      if (!process.env.ANTHROPIC_MODEL && cfg.model) model = cfg.model;
      src = "file";
    } catch { /* 文件不存在则保持 env */ }
  }
  return { base: base.replace(/\/$/, ""), token, model, src };
}
const { base: BASE, token: TOKEN, model: MODEL, src: LLM_SRC } = loadLLM();
const LLM_CONFIGURED = Boolean(BASE && TOKEN);

assertStartupConfig();

// 把诊断/错误写到工作区文件，便于排查冷启动环境问题
function diagWrite(obj) {
  try { fs.writeFileSync(path.join(DATA_DIR, "diag.json"), JSON.stringify(obj, null, 2)); } catch {}
}

// ---------- 极简用户存储（文件持久，够登录入口用）----------
function loadUsers() {
  try { return JSON.parse(fs.readFileSync(USERS_FILE, "utf8")); } catch { return {}; }
}
function saveUsers(u) {
  const tmpFile = `${USERS_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(u, null, 2));
  fs.renameSync(tmpFile, USERS_FILE);
}
function hashPw(pw, salt) {
  return crypto.scryptSync(pw, salt, 32).toString("hex");
}
function sign(username) {
  const now = Math.floor(Date.now() / 1000);
  const payload = { u: username, iat: now, exp: now + TOKEN_TTL_SECONDS };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const mac = crypto.createHmac("sha256", SESSION_SECRET).update(body).digest("base64url");
  return `${body}.${mac}`;
}
function verify(token) {
  if (!token) return null;
  const [body, mac] = token.split(".");
  if (!body || !mac) return null;
  const good = crypto.createHmac("sha256", SESSION_SECRET).update(body).digest("base64url");
  if (!safeEqual(mac, good)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (!payload || typeof payload.u !== "string" || typeof payload.exp !== "number") return null;
    if (payload.exp <= Math.floor(Date.now() / 1000)) return null;
    return payload.u;
  } catch {
    return null;
  }
}

app.get("/health", (_req, res) => {
  const dataDirWritable = isDataDirWritable();
  res.json({
    ok: LLM_CONFIGURED && AUTH_CONFIGURED && dataDirWritable,
    llmConfigured: LLM_CONFIGURED,
    authConfigured: AUTH_CONFIGURED,
    dataDirWritable,
  });
});

app.get("/api/agents", (_req, res) => {
  res.json(AGENTS.map(({ id, group, name, en, title, color, accent, prop, voice }) =>
    ({ id, group, name, en, title, color, accent, prop, voice })));
});

app.post("/api/register", (req, res) => {
  if (!consumeRateLimit(req, res, "auth", getClientIp(req), RATE_LIMIT_AUTH_MAX)) return;

  const credentials = readCredentials(req.body);
  if (!credentials.ok) return res.status(400).json({ error: credentials.error });

  const { username, password } = credentials;
  const users = loadUsers();
  if (users[username]) return res.status(409).json({ error: "该用户名已存在" });
  const salt = crypto.randomBytes(8).toString("hex");
  users[username] = { salt, pw: hashPw(password, salt) };
  saveUsers(users);
  res.json({ token: sign(username), username });
});

app.post("/api/login", (req, res) => {
  if (!consumeRateLimit(req, res, "auth", getClientIp(req), RATE_LIMIT_AUTH_MAX)) return;

  const credentials = readCredentials(req.body);
  if (!credentials.ok) return res.status(400).json({ error: credentials.error });

  const { username, password } = credentials;
  const users = loadUsers();
  const u = users[username];
  if (!u || u.pw !== hashPw(password, u.salt))
    return res.status(401).json({ error: "用户名或密码错误" });
  res.json({ token: sign(username), username });
});

// ---------- 单导师流式对话 ----------
async function streamAgent(agent, messages, system, onDelta, caps = {}) {
  const r = await fetch(`${BASE}/v1/messages`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "authorization": `Bearer ${TOKEN}`,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify(createAnthropicRequestBody({
      maxTokens: 150,
      system,
      messages,
      stream: true,
    })),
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
    body: JSON.stringify(createAnthropicRequestBody({
      maxTokens,
      system,
      messages,
    })),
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

function createAnthropicRequestBody({ maxTokens, system, messages, stream }) {
  const body = {
    model: MODEL,
    max_tokens: maxTokens,
    messages,
  };

  if (system) {
    body.system = system;
  }

  if (stream !== undefined) {
    body.stream = stream;
  }

  if (ANTHROPIC_THINKING) {
    body.thinking = { type: ANTHROPIC_THINKING };
  }

  return body;
}

app.post("/api/chat", async (req, res) => {
  const user = verify(req.headers.authorization?.replace(/^Bearer\s+/i, ""));
  if (!user) return res.status(401).json({ error: "请先登录" });
  if (!consumeRateLimit(req, res, "chat", user, RATE_LIMIT_CHAT_MAX)) return;

  const question = readRequiredText(req.body?.question, MAX_QUESTION_LENGTH);
  if (!question.ok) return res.status(400).json({ error: question.error });
  const questionText = question.value;

  const agentIds = readAgentIds(req.body?.agentIds, { min: 1, max: 1 });
  if (!agentIds.ok) return res.status(400).json({ error: agentIds.error });

  const ids = agentIds.ids;
  const histories = sanitizeHistories(req.body?.histories, ids);
  const send = openSse(res);

  if (!LLM_CONFIGURED) {
    sendLlmConfigError(send, ids);
    res.end();
    return;
  }

  const id = ids[0];
  const agent = AGENT_MAP[id];
  const system = buildSystem(agent);
  const hist = histories[id] ?? [];
  const messages = [...hist, { role: "user", content: questionText }];
  send({ agentId: id, type: "start" });
  try {
    await streamAgent(agent, messages, system, (text) =>
      send({ agentId: id, type: "delta", text }), { soft: 66, hard: 116 });
    send({ agentId: id, type: "done" });
  } catch (e) {
    send({ agentId: id, type: "error", text: "（此刻我有点走神，稍后再问我一次吧）", reason: String(e.message).slice(0, 180) });
    console.error("agent error", id, e.message);
    diagWrite({ when: "chat_error", agent: id, reason: String(e.message).slice(0, 300), base: BASE ? "set" : "MISSING", token: TOKEN ? "set" : "MISSING", llmSrc: LLM_SRC });
  }

  send({ type: "all_done" });
  res.end();
});

// ---------- 手动辩论：一次点击只生成一位导师的一次发言 ----------
app.post("/api/debate", async (req, res) => {
  const user = verify(req.headers.authorization?.replace(/^Bearer\s+/i, ""));
  if (!user) return res.status(401).json({ error: "请先登录" });
  if (!consumeRateLimit(req, res, "debate", user, RATE_LIMIT_DEBATE_MAX)) return;

  const topic = readRequiredText(req.body?.topic, MAX_TOPIC_LENGTH);
  if (!topic.ok) return res.status(400).json({ error: topic.error });
  const topicText = topic.value;

  const agentIds = readAgentIds(req.body?.agentIds, { min: 2, max: MAX_AGENT_IDS });
  if (!agentIds.ok) return res.status(400).json({ error: agentIds.error });

  const ids = agentIds.ids;
  const speakerId = typeof req.body?.speakerId === "string" ? req.body.speakerId : "";
  if (!ids.includes(speakerId)) {
    return res.status(400).json({ error: "发言人必须是本场已选择的导师" });
  }

  const transcript = sanitizeDebateTranscript(req.body?.transcript, ids);
  const send = openSse(res);

  if (!LLM_CONFIGURED) {
    sendLlmConfigError(send, [speakerId]);
    res.end();
    return;
  }

  const agent = AGENT_MAP[speakerId];
  const peerNames = ids.filter((id) => id !== speakerId).map((id) => AGENT_MAP[id].name);
  const system = buildDebateSystem(agent, peerNames.join("、"));
  const prompt = buildDebateTurnPrompt({ topic: topicText, speakerId, transcript, peerNames });
  send({ agentId: speakerId, type: "start" });

  try {
    const full = await getSafeDebateReply(agent, [{ role: "user", content: prompt }], system);
    send({ agentId: speakerId, type: "delta", text: full });
    send({ agentId: speakerId, type: "done" });
  } catch (e) {
    send({ agentId: speakerId, type: "error", text: "（这一题我换个角度再想想）" });
    send({ agentId: speakerId, type: "done" });
    console.error("debate error", speakerId, e.message);
  }

  send({ type: "all_done" });
  res.end();
});

function isProductionRuntime() {
  return process.env.NODE_ENV === "production"
    || process.env.MENTOROS_REQUIRE_PROD_CONFIG === "true"
    || Boolean(
      process.env.ZAOCODE_PREVIEW_PORT
      || process.env.ZAOCODE_PREVIEW_BIND_HOST
      || process.env.ZAOCODE_ENV
      || process.env.ZAODEPLOY,
    );
}

function readSessionSecret() {
  const secret = process.env.SESSION_SECRET;

  if (secret && secret.length >= 16) return secret;

  if (IS_PRODUCTION_RUNTIME) {
    throw new Error("Missing SESSION_SECRET. Set a random 32+ character value before deploying MentorOS.");
  }

  if (secret && secret.length < 16) {
    console.warn("SESSION_SECRET is too short; using local development fallback.");
  } else {
    console.warn("SESSION_SECRET is not set; using local development fallback.");
  }

  return "local-development-only-session-secret";
}

function assertStartupConfig() {
  if (IS_PRODUCTION_RUNTIME && !AUTH_CONFIGURED) {
    throw new Error("SESSION_SECRET is required in production.");
  }

  if (IS_PRODUCTION_RUNTIME && !LLM_CONFIGURED) {
    throw new Error("ANTHROPIC_BASE_URL and ANTHROPIC_AUTH_TOKEN are required in production.");
  }

  if (!LLM_CONFIGURED) {
    console.warn(LLM_CONFIG_ERROR);
  }
}

function readPositiveInt(name, fallback) {
  const value = process.env[name];
  if (!value) return fallback;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function readCredentials(payload) {
  if (!payload || typeof payload !== "object") {
    return { ok: false, error: "请求参数不正确" };
  }

  const username = typeof payload.username === "string" ? payload.username.trim() : "";
  const password = typeof payload.password === "string" ? payload.password : "";

  if (username.length < 2 || username.length > MAX_USERNAME_LENGTH) {
    return { ok: false, error: `用户名长度需在 2-${MAX_USERNAME_LENGTH} 位之间` };
  }

  if (!/^[\p{L}\p{N}_-]+$/u.test(username)) {
    return { ok: false, error: "用户名只能包含中英文、数字、下划线和短横线" };
  }

  if (password.length < 4 || password.length > MAX_PASSWORD_LENGTH) {
    return { ok: false, error: `密码长度需在 4-${MAX_PASSWORD_LENGTH} 位之间` };
  }

  return { ok: true, username, password };
}

function readRequiredText(value, maxLength) {
  if (typeof value !== "string") {
    return { ok: false, error: "内容不能为空" };
  }

  const text = value.trim();

  if (!text) {
    return { ok: false, error: "内容不能为空" };
  }

  if (text.length > maxLength) {
    return { ok: false, error: `内容太长了，最多 ${maxLength} 字` };
  }

  return { ok: true, value: text };
}

function readAgentIds(value, { min, max }) {
  if (!Array.isArray(value)) {
    return { ok: false, error: "请选择导师" };
  }

  const ids = [];

  for (const rawId of value) {
    if (typeof rawId !== "string" || !AGENT_MAP[rawId] || ids.includes(rawId)) continue;
    ids.push(rawId);
  }

  if (ids.length < min) {
    return { ok: false, error: min >= 2 ? "辩论至少需要 2 位导师" : "请选择至少 1 位导师" };
  }

  if (ids.length > max) {
    return { ok: false, error: `一次最多选择 ${max} 位导师` };
  }

  return { ok: true, ids };
}

function sanitizeHistories(histories, ids) {
  const source = histories && typeof histories === "object" ? histories : {};
  const clean = {};

  for (const id of ids) {
    const raw = Array.isArray(source[id]) ? source[id] : [];
    clean[id] = raw
      .slice(-MAX_HISTORY_MESSAGES)
      .map(sanitizeHistoryMessage)
      .filter(Boolean);
  }

  return clean;
}

function sanitizeHistoryMessage(message) {
  if (!message || typeof message !== "object") return null;
  const role = message.role === "assistant" ? "assistant" : message.role === "user" ? "user" : null;
  const content = typeof message.content === "string" ? message.content.trim() : "";
  if (!role || !content) return null;
  return {
    role,
    content: content.slice(0, MAX_HISTORY_MESSAGE_LENGTH),
  };
}

function sanitizeDebateTranscript(value, ids) {
  if (!Array.isArray(value)) return [];

  return value
    .slice(-MAX_DEBATE_TURNS)
    .map((turn) => {
      if (!turn || typeof turn !== "object" || !ids.includes(turn.agentId)) return null;
      const text = typeof turn.text === "string" ? turn.text.trim() : "";
      if (!text) return null;
      return { agentId: turn.agentId, text: text.slice(0, MAX_DEBATE_TURN_LENGTH) };
    })
    .filter(Boolean);
}

function buildDebateTurnPrompt({ topic, speakerId, transcript, peerNames }) {
  const agent = AGENT_MAP[speakerId];
  const ownTurns = transcript.filter((turn) => turn.agentId === speakerId);
  const peerTurns = transcript.filter((turn) => turn.agentId !== speakerId);
  const ownText = ownTurns.length
    ? ownTurns.map((turn) => `- ${turn.text}`).join("\n")
    : "（还没有发言）";
  const peerText = peerTurns.length
    ? peerTurns.map((turn) => `${AGENT_MAP[turn.agentId].name}：${turn.text}`).join("\n")
    : "（其他人还没有发言）";
  const turnInstruction = peerTurns.length
    ? `从 ${peerNames.join("、")} 的发言里挑一个最值得回应的点，明确反驳、补充或推进。`
    : ownTurns.length
      ? "其他人还没开口。延续并深化你自己的立场，不要假装在回应别人。"
      : "你是第一个开口的人，用一句话亮明鲜明立场。";

  return `【辩论话题】${topic}
【你的身份】${agent.name}
【你此前的观点】
${ownText}
【其他辩友的发言】
${peerText}

现在轮到你。${turnInstruction}
只能把 ${peerNames.join("、")} 当作对话对象；绝不能用姓名、昵称或第三人称称呼你自己。最多 2 句，直接说观点。`;
}

async function getSafeDebateReply(agent, messages, system) {
  let raw = await getReply(agent, messages, system, 150);
  let reply = trimToSentence(raw, 64);

  if (!reply) throw new Error("empty debate reply");
  if (!hasSelfReference(reply, agent.id)) return reply;

  const retryMessages = [
    ...messages,
    { role: "assistant", content: reply },
    {
      role: "user",
      content: `你刚才错误地把自己当成了对话对象。你就是 ${agent.name}，不能称呼或反驳自己。请保持原立场，重新写成不超过 2 句的发言。`,
    },
  ];
  raw = await getReply(agent, retryMessages, system, 150);
  reply = trimToSentence(raw, 64);

  if (!reply || hasSelfReference(reply, agent.id)) {
    throw new Error("debate reply addressed its own speaker");
  }
  return reply;
}

function hasSelfReference(text, agentId) {
  return (DEBATE_SELF_ALIASES[agentId] || []).some((alias) => text.includes(alias));
}

function openSse(res) {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders?.();
  return (obj) => res.write(`data: ${JSON.stringify(obj)}\n\n`);
}

function sendLlmConfigError(send, ids) {
  for (const id of ids) {
    send({ agentId: id, type: "start" });
    send({ agentId: id, type: "error", text: `（${LLM_CONFIG_ERROR}）` });
    send({ agentId: id, type: "done" });
  }
  send({ type: "all_done" });
}

function consumeRateLimit(req, res, scope, identity, maxRequests) {
  const key = `${scope}:${identity || getClientIp(req)}`;
  const now = Date.now();
  const existing = rateBuckets.get(key);
  const bucket = existing && existing.resetAt > now
    ? existing
    : { count: 0, resetAt: now + RATE_LIMIT_WINDOW_MS };

  bucket.count += 1;
  rateBuckets.set(key, bucket);
  cleanupRateBuckets(now);

  if (bucket.count <= maxRequests) return true;

  const retryAfterSeconds = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
  res.setHeader("Retry-After", String(retryAfterSeconds));
  res.status(429).json({ error: "请求太频繁了，稍后再试" });
  return false;
}

function cleanupRateBuckets(now) {
  if (rateBuckets.size < 1_000) return;
  for (const [key, bucket] of rateBuckets) {
    if (bucket.resetAt <= now) rateBuckets.delete(key);
  }
}

function getClientIp(req) {
  const forwardedFor = req.headers["x-forwarded-for"];
  if (typeof forwardedFor === "string" && forwardedFor.trim()) {
    return forwardedFor.split(",")[0].trim();
  }
  return req.ip || req.socket.remoteAddress || "unknown";
}

function isDataDirWritable() {
  const testFile = path.join(DATA_DIR, `.write-test-${process.pid}-${Date.now()}`);
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(testFile, "ok");
    fs.unlinkSync(testFile);
    return true;
  } catch {
    return false;
  }
}

function safeEqual(left, right) {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return leftBuffer.length === rightBuffer.length
    && crypto.timingSafeEqual(leftBuffer, rightBuffer);
}

app.use(express.static(path.join(__dirname, "public")));

// 启动自检：ping 一次 LLM，把“容器能否连上 LLM”写进 diag（即便抢不到端口也会执行）
async function selfTest() {
  const r = { when: "selftest", base: BASE ? "set" : "MISSING", token: TOKEN ? "set" : "MISSING", llmSrc: LLM_SRC, model: MODEL };
  if (!LLM_CONFIGURED) {
    r.llmOk = false;
    r.llmSkipped = true;
    diagWrite(r);
    return;
  }
  try {
    const resp = await fetch(`${BASE}/v1/messages`, {
      method: "POST",
      headers: { "content-type": "application/json", "authorization": `Bearer ${TOKEN}`, "anthropic-version": "2023-06-01" },
      body: JSON.stringify(createAnthropicRequestBody({
        maxTokens: 8,
        messages: [{ role: "user", content: "hi" }],
      })),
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
