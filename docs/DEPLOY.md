# 部署指南：从本地到 Vercel

这个项目有两种运行形态：

| 形态 | 前端 | 后端 | 适用场景 |
| --- | --- | --- | --- |
| **本地开发 / 演示** | `npm run dev`（Vite） | 同一个 Node 进程里的 `/api` 中间件 | 在本机连接 `127.0.0.1` 的 Dify |
| **Vercel 公开演示** | Vercel 静态站点 | Vercel Edge Function（`api/chat.ts`、`api/config.ts`） | 需要一个公网可达的 Dify 地址 |

两种形态共用 `shared/proxy.ts` 中的代理逻辑：**Dify API Key 只存在于服务端环境变量中，浏览器只请求同源的 `/api/chat`**。

---

## 一、本地运行（连接本机 Dify）

1. 确保本地 Dify 已启动（默认 `http://127.0.0.1/v1`），工作流已按 [`../dify/README.md`](../dify/README.md) 导入并发布，拿到了应用 API 密钥。
2. 复制环境变量并填写：

   ```bash
   cd ecommerce-ai-analyst
   cp .env.example .env.local
   ```

   ```dotenv
   DIFY_API_BASE=http://127.0.0.1/v1
   DIFY_API_KEY=app-你的应用密钥
   DEMO_ACCESS_CODE=
   ```

3. 安装依赖并启动：

   ```bash
   npm install
   npm run dev
   ```

4. 打开 <http://127.0.0.1:5173>。右上角应显示绿色的「Dify 在线」。
   - 如果修改了 `.env.local`，需要重启 `npm run dev`。
   - 如果没有配置 Key，页面会自动进入 **演示模式**（内置示例数据），方便先看交互效果。

> 本地模式下浏览器只访问 `127.0.0.1:5173/api/chat`，由 Vite 开发服务器转发到 Dify，因此**不需要处理 CORS**，也不会暴露 Key。

---

## 二、为什么 Vercel 上不能直接填 `127.0.0.1`

Vercel 的 Serverless / Edge Function 运行在云端，`127.0.0.1` 指向的是 Vercel 自己的实例，无法访问你电脑上的 Dify。所以公开部署前，需要给本地 Dify 一个 **公网 HTTPS 地址**，常见方案：

### 方案 A：内网穿透临时隧道（最快，适合临时演示）

以 Cloudflare Quick Tunnel 为例（免费、无需注册、自带 HTTPS）：

```bash
# 安装 cloudflared 后执行，Dify 默认由 nginx 监听 80 端口
cloudflared tunnel --url http://localhost:80
```

终端会输出类似地址：

```text
https://random-words-1234.trycloudflare.com
```

> 这就是公网地址，访问 `https://random-words-1234.trycloudflare.com/v1` 即转发到本机 Dify 的 `/v1`。
> 注意：**每次重启隧道地址都会变化**，需要到 Vercel 更新 `DIFY_API_BASE` 并重新部署（Redeploy）。

其他同类工具也可用：`cpolar`、`ngrok`、`frp`。核心要求只有一个：公网 HTTPS → 你的 Dify（`http://localhost:80`）。

### 方案 B：Cloudflare Named Tunnel（固定域名，需要自己的域名）

在 Cloudflare 中为 `dify.your-domain.com` 配置 Named Tunnel 指向 `http://localhost:80`，然后设置：

```dotenv
DIFY_API_BASE=https://dify.your-domain.com/v1
```

地址不再变化，适合长期演示。还可以配合 Cloudflare Access 给 Dify 后台加一层保护。

### 方案 C：把 Dify 部署到云服务器（最稳定，推荐长期公开访问）

在云服务器上部署 Dify（官方 docker compose），用域名 + HTTPS 对外提供服务，设置：

```dotenv
DIFY_API_BASE=https://dify.your-domain.com/v1
```

同时注意只暴露 `http://你的服务器/v1` 或给整个站点加访问控制；数据库只开给 Dify 所在内网，数据库账号只授予 `SELECT` 权限。

---

## 三、部署到 Vercel

### 方式一：GitHub 集成（推荐）

1. 把仓库推送到 GitHub（`main` 分支），见 README 中的「发布到 GitHub」。
2. 打开 <https://vercel.com/new>，选择并导入该仓库。
3. Framework Preset 会自动识别为 **Vite**（`vercel.json` 已写好构建配置），无需修改 Build Command / Output Directory。
4. 在 **Environment Variables** 中填入：

   | 变量 | 示例 | 说明 |
   | --- | --- | --- |
   | `DIFY_API_BASE` | `https://xxx.trycloudflare.com/v1` | 公网可达的 Dify Service API 地址，必须以 `/v1` 结尾 |
   | `DIFY_API_KEY` | `app-xxxxxxxx` | Dify 应用密钥 |
   | `DEMO_ACCESS_CODE` | `my-demo-2026` | 可选。公开演示体验码；不设置则任何访问者都可以直接调用 |
   | `APP_NAME` | `电商 AI 智能分析师` | 可选，页面展示名称 |
   | `VITE_REPO_URL` | `https://github.com/wanchenghhh/ecommerce-ai-analyst` | 可选，页面内 GitHub 链接（构建时注入，修改后需 Redeploy） |

5. 点击 **Deploy**，等待构建完成即可获得 `https://<project>.vercel.app`。

> 修改环境变量后，Vercel 不会自动应用到旧部署，请在 Deployments 中 **Redeploy**。
> 部署完成后先访问 `/api/config` 确认返回 `"configured":true`，再访问主页测试提问。

### 方式二：Vercel CLI

```bash
npm i -g vercel
vercel                # 首次关联项目
vercel env add DIFY_API_BASE
vercel env add DIFY_API_KEY
vercel env add DEMO_ACCESS_CODE
vercel --prod
```

---

## 四、公开演示前的安全与成本清单

- [ ] 已设置 `DEMO_ACCESS_CODE`，避免链接被随意转发刷量（体验码仅用于轻量演示，不等同于强认证）。
- [ ] 使用的是**只读数据库账号**，只授予业务库 `SELECT` 权限。
- [ ] 为演示场景单独创建 Dify 应用 API Key，发现滥用可立即在 Dify 中重置，并更新 Vercel 环境变量。
- [ ] 隧道只指向 Dify，不要顺便暴露 MySQL（3306）等端口；使用完临时的 Quick Tunnel 后及时 `Ctrl+C` 关闭。
- [ ] 关注模型调用量与费用：代理已限制单条问题最长 800 字、同一时间不支持文件上传；如需要更严格限流，可在 Vercel 项目中接入 Upstash Redis / Vercel KV 做按 IP 每日次数限制。
- [ ] 不要在公开仓库或前端代码中出现 `.env.local`、Dify Key、数据库密码；工作流 YAML 已做脱敏占位。
- [ ] 如果需要长期稳定运行，优先选择方案 C（云服务器部署 Dify）或方案 B（固定隧道），而不是临时 Quick Tunnel。

---

## 五、常见问题排查

| 现象 | 可能原因 | 处理 |
| --- | --- | --- |
| 部署后一直是「演示模式」 | 环境变量没配、名字写错，或配置后没重新部署 | 访问 `https://<域名>/api/config`，应返回 `"configured":true`；否则检查 Vercel 环境变量并 Redeploy |
| 提问后提示「无法连接 Dify 服务」 | `DIFY_API_BASE` 不可达、隧道已关、地址少了 `/v1` | 在浏览器或终端访问 `<DIFY_API_BASE>/info` 或确认隧道进程存活；地址应以 `/v1` 结尾 |
| 提示「Dify 返回错误」 | Key 不属于该应用、应用未发布、工作流节点配置有误 | 在 Dify 中重新发布工作流，核对应用 API Key；查看 Vercel 函数日志里的 `[proxy] Dify error` 详情 |
| 页面弹出「输入体验码」 | 设置了 `DEMO_ACCESS_CODE` | 输入体验码，或点击「先体验演示模式」 |
| 有文字回答但没有图表 | 工作流未走到 echarts 分支，或图表配置不是合法 JSON | 在 Dify 中单独测试该问题；打开浏览器控制台检查；确认回答里包含 `series` 的 JSON |
| 本地修改 `.env.local` 不生效 | Vite 只在启动时读取环境变量 | 重启 `npm run dev` |
| 本地没有 Dify 也想看界面 | 未配置时默认进入演示模式 | 直接 `npm install && npm run dev`，点击示例问题即可 |
