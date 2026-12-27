# 一键开工指南 v2.5（最终精简强悍版：16 页 · 0 SSR · 1 张 D1 表 · 44 项单测）

## 解压后 3 步直接开工

1. 解压 `explorechinatrip-starter-v2.5.zip` 到本地目录（如 `D:\projects\explorechinatrip`）。
2. 在 `explorechinatrip/` 目录打开终端，初始化 Git、安装依赖并跑通内置 44 项单测：
   ```powershell
   git init
   npm install
   npm test
   git add .
   git commit -m "chore: starter kit v2.5 (16-page zero-SSR architecture, 44 tests)"
   ```
   确认看到 **44 passed**。
3. 用 **Codex** 或 **Antigravity（反重力）** 打开 `explorechinatrip/` 目录，直接复制下面整段提示词发送即可全自动构建完整 16 页站点。

---

## 全自动建站提示词（直接复制发给 Codex / Antigravity）

```text
请先阅读根目录的 AGENTS.md、docs/PRD-v2.5.md 和 docs/EXECUTION_PLAN.md。
当前仓库已内置 Astro 5 纯静态底座配置、src/content.config.ts（4 个精简目录 + 变现隔离模式）、src/lib/affiliate.ts、单一 D1 迁移脚本（migrations/0001_custom_inquiries.sql），以及全部 5 套核心逻辑与 44 项单元测试：
- 240h 校验器引擎：src/lib/twov/engine.ts（合并至 /visa/240-hour-transit-without-visa/ + #hash 分享，16 项单测）
- 2027 日期与放票规划引擎：src/lib/tools/date-planner.ts（.ics 导出，7 项单测）
- 30 组高铁 vs 飞机引擎：src/lib/tools/train-vs-flight.ts（7 项单测）
- 支付 3% 拆单 & 手机 eSIM 体检引擎：src/lib/tools/payment-esim.ts（7 项单测）
- 定制询单与合规分流引擎：src/lib/inquiries.ts（总预算/3人以上家庭修正 + GDPR/PIPL 同意 + 脱敏派单卡，7 项单测）

请你严格遵守 AGENTS.md 红线，按 docs/EXECUTION_PLAN.md 依次执行 Phase 0 -> Phase 1 -> Phase 2 -> Phase 3，一次性构建完整的 16 页零 SSR 英文独立站：
1. Phase 0：补齐 BaseLayout.astro、AffiliateLink.astro、VerifiedBadge.astro、AffiliateDisclosure.astro、CustomTripBanner.astro、llms.txt.ts、[category]/[slug].astro（支持按 frontmatter 动态挂载内嵌工具岛与严格执行 pageMonetizationMode 隔离）、首页 index.astro 与零广告 methodology.astro。
2. Phase 1：不要破坏已有 5 套逻辑文件，确认 npm test 全部 44 项通过。
3. Phase 2：
   - 构建 4 个纯客户端 React 工具岛：TwovChecker.tsx（用 window.location.hash 读写分享状态，绝不用 query 参数）、DatePlanner.tsx（配独立静态页 /tools/china-trip-date-planner/）、PaymentFeeCalculator.tsx、EsimReadinessChecker.tsx、TrainVsFlight.tsx。
   - 构建 /plan-your-trip/（表单上方显性披露推荐分成与非旅行社免责 + GDPR/PIPL 勾选 + Turnstile）和唯一 SSR 接口 src/pages/api/inquiries.ts（prerender = false，写入 D1 custom_inquiries 并向 Telegram 推送完整线索与脱敏中文派单卡）。
4. Phase 3：编写全部 12 篇英文 MDX（含新增首发 /visa/us-citizens-china/ 与合并后的 /visa/240-hour-transit-without-visa/）。严禁 12 篇文章套用同一副 AI 模板，每篇须结合具体失败边界与真实决策取舍自然组织结构；严格执行变现隔离（inquiry_only 页面不放 Aff 卡片墙，affiliate_only 页面不放定制横幅）。

执行纪律：
- 全站所有 HTML 页面必须 100% 静态预渲染（0 SSR 页面），仅 /api/inquiries.ts 设置 export const prerender = false。
- 每完成一个 Phase 必须运行 `npm test && npm run build`，确保 44 项单测全绿且构建 0 报错。
- 严禁编造政策数字或旅游报价；未核实商业价格一律标为 `TODO_VERIFY` 并在最后汇总清单给我人工填写真实报价与合作地接素材。
- 全部完成后，输出：变更文件清单、测试与构建结果、TODO_VERIFY 人工核对清单，以及 Cloudflare Pages 环境变量（4 个密钥）与 D1 迁移步骤。
```

---

## 上线前人工收尾 4 件事
1. **填写真实价格与作者信息：** 替换 `TODO_VERIFY` 商业报价（可请资源群里 1–2 家合作地接提供真实一线报价与实拍，在 frontmatter 的 `contributor` 字段给他们署名），并在 `/methodology/` 填入你的真实编辑/站长简介。
2. **填入真实联盟 ID 与 4 个 Cloudflare 密钥：** 替换 `src/lib/affiliate.ts` 占位符、`wrangler.toml` 的 D1 `database_id` 与 Turnstile Site Key；在 Cloudflare Pages 后台填入 `TURNSTILE_SECRET_KEY`、`IP_HASH_SALT`、`TELEGRAM_BOT_TOKEN`、`TELEGRAM_ADMIN_CHAT_ID`。
3. **配好收发中转邮箱：** 绑定你的域名邮箱（如需用别名回复客户，建议接 Zoho Mail / Google Workspace；Cloudflare Email Routing 仅支持收件转发）。
4. **建表并推送索引：** 部署 Cloudflare Pages 后运行 `npm run db:migrate:remote`，立即提交 `sitemap-index.xml` 到 Google Search Console 与 Bing Webmaster Tools，并开始在 Reddit 实操答复中承接 2 月 1 日海南广州中转窗口。
