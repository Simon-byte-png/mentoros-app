import { once } from "node:events";
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";

const ROOT = path.resolve(import.meta.dirname, "..");
const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "mentoros-smoke-"));
const mockRequests = [];
const mockLlm = http.createServer(handleMockLlm);
mockLlm.listen(0, "127.0.0.1");
await once(mockLlm, "listening");
const mockAddress = mockLlm.address();
const MOCK_PORT = mockAddress && typeof mockAddress === "object" ? mockAddress.port : null;
if (!MOCK_PORT) throw new Error("Unable to start mock LLM server.");

const PORT = await getFreePort();
const BASE_URL = `http://127.0.0.1:${PORT}`;
const SERVER_READY_TIMEOUT_MS = 5_000;

const server = spawn(process.execPath, ["server.js"], {
  cwd: ROOT,
  env: {
    ...process.env,
    HOST: "127.0.0.1",
    PORT: String(PORT),
    MENTOROS_DATA_DIR: DATA_DIR,
    SESSION_SECRET: "smoke-test-session-secret-change-me",
    ANTHROPIC_BASE_URL: `http://127.0.0.1:${MOCK_PORT}`,
    ANTHROPIC_AUTH_TOKEN: "smoke-test-token",
    ANTHROPIC_MODEL: "smoke-model",
    ANTHROPIC_THINKING: "disabled",
    TOKEN_TTL_DAYS: "7",
    RATE_LIMIT_AUTH_MAX: "100",
    RATE_LIMIT_CHAT_MAX: "100",
    RATE_LIMIT_DEBATE_MAX: "100",
  },
  stdio: ["ignore", "pipe", "pipe"],
});

let stdout = "";
let stderr = "";
server.stdout.on("data", (chunk) => { stdout += chunk.toString(); });
server.stderr.on("data", (chunk) => { stderr += chunk.toString(); });

try {
  await waitForServer();

  const health = await getJson("/health");
  assertEqual(health.ok, true, "health.ok");
  assertEqual(health.llmConfigured, true, "health.llmConfigured");
  assertEqual(health.authConfigured, true, "health.authConfigured");
  assertEqual(health.dataDirWritable, true, "health.dataDirWritable");

  const agents = await getJson("/api/agents");
  assertEqual(Array.isArray(agents), true, "agents is an array");
  assertEqual(agents.length, 12, "agents length");

  const unauthChat = await fetch(`${BASE_URL}/api/chat`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ question: "hello", agentIds: ["munger"] }),
  });
  assertEqual(unauthChat.status, 401, "unauthorized chat status");

  const username = `smoke_${Date.now()}`;
  const register = await postJson("/api/register", { username, password: "smoke-password" });
  assertEqual(Boolean(register.token), true, "register token");
  assertEqual(register.username, username, "register username");

  const login = await postJson("/api/login", { username, password: "smoke-password" });
  assertEqual(Boolean(login.token), true, "login token");
  assertEqual(login.username, username, "login username");

  const multiChat = await postAuthorized("/api/chat", {
    question: "多人一起回答",
    agentIds: ["musk", "altman"],
  }, login.token);
  assertEqual(multiChat.status, 400, "multi-agent chat rejected");

  const invalidSpeaker = await postAuthorized("/api/debate", {
    topic: "AI 会不会取代工作？",
    agentIds: ["musk", "altman"],
    speakerId: "jobs",
    transcript: [],
  }, login.token);
  assertEqual(invalidSpeaker.status, 400, "unselected speaker rejected");

  const tooManyAgents = await postAuthorized("/api/debate", {
    topic: "人数测试",
    agentIds: ["munger", "buffett", "jobs", "musk", "altman"],
    speakerId: "musk",
    transcript: [],
  }, login.token);
  assertEqual(tooManyAgents.status, 400, "fifth mentor rejected");

  const debateResponse = await postAuthorized("/api/debate", {
    topic: "热爱重要还是商业价值重要？",
    agentIds: ["musk", "altman"],
    speakerId: "musk",
    transcript: [{ agentId: "altman", text: "热爱需要长期复利。" }],
  }, login.token);
  assertEqual(debateResponse.status, 200, "manual debate status");
  const debateEvents = parseSse(await debateResponse.text());
  const debateStarts = debateEvents.filter((event) => event.type === "start");
  const debateText = debateEvents.filter((event) => event.type === "delta").map((event) => event.text).join("");
  assertEqual(debateStarts.length, 1, "one debate speaker started");
  assertEqual(debateStarts[0].agentId, "musk", "requested debate speaker started");
  assertEqual(debateText, "热爱需要产品和规模承接。", "self-address reply rewritten");
  assertEqual(debateText.includes("老马"), false, "self alias removed");

  const muskRequests = mockRequests.filter((body) => !body.stream && body.system?.includes("你就是 埃隆·马斯克"));
  assertEqual(muskRequests.length, 2, "self-address triggered one retry");

  const chatResponse = await postAuthorized("/api/chat", {
    question: "什么是长期主义？",
    agentIds: ["munger"],
    histories: { munger: [] },
  }, login.token);
  assertEqual(chatResponse.status, 200, "single chat status");
  const chatEvents = parseSse(await chatResponse.text());
  const chatStarts = chatEvents.filter((event) => event.type === "start");
  assertEqual(chatStarts.length, 1, "one chat speaker started");
  assertEqual(chatStarts[0].agentId, "munger", "single chat speaker");

  console.log("smoke ok");
} finally {
  server.kill("SIGTERM");
  await Promise.race([once(server, "exit"), new Promise((resolve) => setTimeout(resolve, 1_000))]);
  mockLlm.close();
  await once(mockLlm, "close");
  fs.rmSync(DATA_DIR, { recursive: true, force: true });
}

async function handleMockLlm(req, res) {
  if (req.method !== "POST" || req.url !== "/v1/messages") {
    res.writeHead(404).end();
    return;
  }

  let raw = "";
  for await (const chunk of req) raw += chunk;
  const body = JSON.parse(raw || "{}");
  mockRequests.push(body);

  if (body.stream) {
    res.writeHead(200, { "content-type": "text/event-stream" });
    res.write(`data: ${JSON.stringify({ type: "content_block_delta", delta: { type: "text_delta", text: "长期" } })}\n\n`);
    res.write(`data: ${JSON.stringify({ type: "content_block_delta", delta: { type: "text_delta", text: "来自少犯错。" } })}\n\n`);
    res.end("data: [DONE]\n\n");
    return;
  }

  const isMusk = body.system?.includes("你就是 埃隆·马斯克");
  const isCorrection = body.messages?.some((message) => message.role === "user" && message.content.includes("错误地把自己"));
  const text = isMusk && !isCorrection
    ? "老马，热爱本身不够，还要产品承接。"
    : "热爱需要产品和规模承接。";
  res.writeHead(200, { "content-type": "application/json" });
  res.end(JSON.stringify({ content: [{ type: "text", text }] }));
}

async function waitForServer() {
  const start = Date.now();
  while (Date.now() - start < SERVER_READY_TIMEOUT_MS) {
    if (server.exitCode !== null) {
      throw new Error(`server exited early\nstdout:\n${stdout}\nstderr:\n${stderr}`);
    }
    try {
      const response = await fetch(`${BASE_URL}/health`);
      if (response.ok) return;
    } catch {
      // Server is still starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`server did not become ready\nstdout:\n${stdout}\nstderr:\n${stderr}`);
}

async function getJson(pathname) {
  const response = await fetch(`${BASE_URL}${pathname}`);
  if (!response.ok) throw new Error(`${pathname} returned ${response.status}`);
  return response.json();
}

async function postJson(pathname, body) {
  const response = await fetch(`${BASE_URL}${pathname}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(`${pathname} returned ${response.status}: ${JSON.stringify(payload)}`);
  return payload;
}

function postAuthorized(pathname, body, token) {
  return fetch(`${BASE_URL}${pathname}`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
}

function parseSse(text) {
  return text
    .split("\n\n")
    .map((chunk) => chunk.split("\n").find((line) => line.startsWith("data:")))
    .filter(Boolean)
    .map((line) => JSON.parse(line.slice(5).trim()));
}

async function getFreePort() {
  const freePortServer = net.createServer();
  freePortServer.listen(0, "127.0.0.1");
  await once(freePortServer, "listening");
  const address = freePortServer.address();
  const port = address && typeof address === "object" ? address.port : null;
  freePortServer.close();
  await once(freePortServer, "close");
  if (!port) throw new Error("Unable to allocate a free port.");
  return port;
}

function assertEqual(actual, expected, label) {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}
