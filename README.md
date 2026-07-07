# MentorOS

与 12 位顶级思想家对话的多 Agent 智识对话平台。支持圆桌问答（多 Agent 并行流式回复）与辩论模式（2-3 轮交锋、Agent 互相点名）。

## 技术栈

- **后端**：Node.js + Express 4（ES Modules）
- **LLM**：Claude Haiku（`claude-haiku-4-5-20251001`）via Anthropic API，Bearer Token 鉴权
- **流式输出**：SSE（Server-Sent Events）
- **前端**：纯 Vanilla JS + CSS，无构建工具
- **持久化**：本地文件 `data/users.json`（用户账户）+ `data/diag.json`（LLM 自检日志）
- **部署**：`zaodeploy`（平台 CLI）

## 项目结构

```
MentorOS/
├── server.js          # Express 后端：API 路由、LLM 调用、Auth
├── agents.js          # 12 位导师数据 + System Prompt 构建器
├── package.json       # { "type": "module", "start": "node server.js" }
├── .env.example       # 必填环境变量模板
├── .gitignore
├── public/
│   ├── index.html     # SPA 入口（无框架）
│   ├── app.js         # 全部前端逻辑：路由/聊天/辩论/彩蛋
│   ├── avatars.js     # 12 位导师扁平风格 SVG 头像
│   └── styles.css     # 全部样式
└── data/              # ← 运行时生成，不进 Git
    ├── users.json     # 用户账户（scrypt 哈希）
    └── diag.json      # LLM 连接自检结果
```

## 本地运行

```bash
# 1. 安装依赖
npm install

# 2. 配置环境变量（复制模板后填入真实值）
cp .env.example .env
# 编辑 .env，填入 ANTHROPIC_BASE_URL 和 ANTHROPIC_AUTH_TOKEN

# 3. 启动
node server.js
# → http://localhost:3000
```

> **LLM 凭证说明**：`server.js` 的 `loadLLM()` 先读环境变量，若缺失则回退读 `llm.config.json`。
> 本地开发用 `.env` 即可；平台部署时凭证写入 `llm.config.json`（已在 `.gitignore` 中排除，不会提交）。

## 环境变量

| 变量名 | 说明 |
|--------|------|
| `ANTHROPIC_BASE_URL` | Anthropic API 网关地址（如 `https://api.anthropic.com`） |
| `ANTHROPIC_AUTH_TOKEN` | Bearer Token（`sk-ant-...`） |
| `PORT` | 服务端口（默认 3000，平台自动注入） |
| `HOST` | 绑定地址（默认 `0.0.0.0`，平台自动注入） |
| `MENTOROS_DATA_DIR` | 数据目录（默认 `./data`，本地调试可改） |

## 关键设计决策

### LLM 凭证回退（`llm.config.json`）

平台预览容器以冷启动方式运行，**不继承**部署 Agent Shell 里的 `ANTHROPIC_*` 环境变量。
解决方案：`loadLLM()` 在 env 缺失时回退读取 `llm.config.json`（永远不进 Git）。

### 辩论模式输出截断

流式 SSE 在中文多字节边界截断会导致乱码半句。辩论用 `getReply()`（非流式完整回复）+ `trimToSentence(raw, 74)` 按句子边界截断，前端再做打字机效果。

### 篇幅控制三层

1. System Prompt 指示字数（30-70 字，≤3 句）
2. 服务端 SOFT/HARD cap（`streamAgent` 检测句末符号后终止流）
3. `trimToSentence()` 保证句子完整性

## 部署上线（zaodeploy）

```bash
# 确保在 MentorOS/ 目录下，或指定 --cwd
zaodeploy deploy --project mentoros --start "node server.js" --db postgres

# 部署完成后访问：
# http://<app-id>-mentoros.apps.zaowuyun.com
```

> 平台会注入 `$DATABASE_URL`（PostgreSQL），本项目暂用文件存储，`--db postgres` 留作扩展备用。
> 若要切换真实 DB，修改 `server.js` 中的用户存储部分即可。

## GitHub 推送

```bash
git init
git add .
git commit -m "feat: initial MentorOS"
git remote add origin https://github.com/<your-name>/mentoros.git
git push -u origin main
```

`.gitignore` 已排除 `node_modules/`、`data/`、`llm.config.json`（含凭证）、`.env`。

## Agent 列表

| 分组 | 导师 | 风格 |
|------|------|------|
| 投资 · 商业 | 查理·芒格 / 沃伦·巴菲特 / 段永平 | 犀利格言 / 长期主义 / 朴素常识 |
| 科技 · 创造 | 史蒂夫·乔布斯 / 埃隆·马斯克 / 山姆·奥特曼 | 第一性原理 / 极端执行力 / AI 愿景 |
| 理性 · 决策 | 纳瓦尔·拉维坎特 / 瑞·达利欧 / 万维钢 | 自由哲学 / 原则系统 / 精英日课 |
| 哲思 · 人文 | 苏格拉底 / 孔子 / 余华 | 反问辩证 / 仁义礼 / 荒诞叙事 |
