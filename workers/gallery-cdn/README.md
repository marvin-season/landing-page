# Gallery CDN Worker (Cloudflare Edge + Private Backblaze B2)

将私有 Backblaze B2 桶（`pri-gallery`）接入 Cloudflare 免费边缘缓存（每天 10 万次请求免费，无需绑卡，Backblaze Bandwidth Alliance 出站流量免费）。

## 原理

1. Next.js 服务端校验 `super_admin` 后，用 `GALLERY_CDN_SIGNING_SECRET` 签发 15 分钟有效的 HMAC-SHA256 链接：`https://<worker-domain>/<objectKey>?exp=...&sig=...`。
2. Worker 先用 Web Crypto 常量时间验签，未通过直接返回 `403`。
3. 验签通过后：
   - **图片/封面（无 `Range`）**：剥离 `?exp=&sig=` 后命中 Cloudflare `caches.default` 边缘缓存（香港/东京/新加坡等就近节点返回，~30–60 ms）；未命中时由 Worker 用 SigV4 从私有 B2 拉取并回填缓存。
   - **视频拖拽（带 `Range`）**：透传 `Range` 头经 Cloudflare 骨干网从 B2 流式返回 `206 Partial Content`。

## 快速部署（任选一种）

### 方式 A：Cloudflare 网页控制台直接粘贴（最快，无需 CLI）

1. 打开 Cloudflare Dashboard → **Workers & Pages → Create → Create Worker**（名称填 `gallery-cdn`）。
2. 点 **Edit code**，把 `workers/gallery-cdn/src/index.mjs` 全部内容粘贴进去并点击 **Deploy**。
3. 在 Worker 的 **Settings → Variables and Secrets** 中添加：
   - Plaintext：`B2_ENDPOINT`（`https://s3.us-east-005.backblazeb2.com`）、`B2_REGION`（`us-east-005`）、`B2_BUCKET_NAME`（`pri-gallery`）
   - Secrets：`B2_ACCESS_KEY_ID`、`B2_SECRET_ACCESS_KEY`、`SIGNING_SECRET`（用 `openssl rand -hex 32` 生成一串 64 位随机串）
4. （强烈推荐）在 **Settings → Domains & Routes → Add → Custom Domain** 绑定你自己的子域名（如 `cdn.mrvn.site`，比默认 `*.workers.dev` 国内连通率高很多）。

### 方式 B：Wrangler CLI

```bash
cd workers/gallery-cdn
npx wrangler login
npx wrangler secret put B2_ACCESS_KEY_ID
npx wrangler secret put B2_SECRET_ACCESS_KEY
npx wrangler secret put SIGNING_SECRET
npx wrangler deploy
```

## 接入主项目

在本地 `.env.local` 与 Vercel 环境变量中新增两项（与 Worker 中的域名和 `SIGNING_SECRET` 一致）：

```env
GALLERY_CDN_BASE_URL=https://cdn.mrvn.site
GALLERY_CDN_SIGNING_SECRET=与Worker一致的随机密钥
```

重启本地 `nr dev` / 重新部署 Vercel 后，`/gallery` 的所有云端图片与视频会自动切换走 Cloudflare Worker 边缘加速。
