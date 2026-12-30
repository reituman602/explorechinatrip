# Explore China Trip v2.5 上线核对表

本次为仓库内实现与本地验收。未创建云资源、执行远程迁移、启用真实询单或发送 Telegram 消息。建站日期按美国太平洋时间 2026-12-26 记录。

## 发布前检查

2026-12-27 更新。当前共有 22 个可索引页面和 1 个独立 404，包含 12 篇英文指南、5 个互动工具和 1 个询单表单。5 个工具与表单在构建期生成 HTML，浏览器空闲后加载交互。仅询单接口使用运行时计算。

- 日常预览使用 `npm run build`。构建会禁用 Astro 遥测，并从首页长城插画和各页标题生成 23 张 1200 × 630 分享图。
- 生产发布使用 `npm run build:release`。先检查公开配置，再执行构建和静态验收。缺少真实数据会退出。检查通过只表明公开值格式完整，需要在 Pages 预览环境核验密钥、地接响应和佣金归因。
- 本地将 `.env.example` 复制为 `.env` 后填写公开值。生产和预览的公开值分别在 Pages 项目 Settings → Variables and Secrets 里设置，修改后重新构建。数据库 UUID 填在 `wrangler.toml` 的 `database_id`。
- `PUBLIC_TURNSTILE_SITE_KEY` 使用对应域名的公开站点密钥。未配置时保留静态表单，并关闭提交。
- `PUBLIC_EDITOR_NAME`、`PUBLIC_EDITOR_BIO`、`PUBLIC_EDITOR_PROFILE` 分别填写获准公开的真实英文署名、相关经历和 HTTPS 个人资料链接。三项齐全后，方法论显示编辑简介，文章显示署名和带 sameAs 的 Person。未配置时使用机构署名。不得用演示人物或 Git 用户名冒充编辑。
- `PUBLIC_TRIP_ALLIANCE_ID`、`PUBLIC_TRIP_SID`、`PUBLIC_VIATOR_PID` 填写真实账号值。`PUBLIC_AIRALO_URL` 填写合作后台签发的完整中国套餐深链。GetYourGuide 暂无入口，启用前填写 `PUBLIC_GYG_PARTNER_ID`。
- 抽查北京、上海、三亚酒店，慕田峪私导和 eSIM 落地页。用各平台后台核对真实点击、跟踪参数和归因。未核实前不计入收入预测。核验首页提到的实际成本、地接筛选和 24 小时邮件响应能否兑现。
- 依据[国家移民管理局第 9 号公告](https://www.nia.gov.cn/n741440/n741542/c1832135/content.html)，公告于 2026-12-17 发布，前四项于 2026-12-18 实施，后两项于 2027-02-01 实施。首页海南数字从公告附件对应的国别代码数组计算。其余数字和 240 小时口岸表使用同一份规则数据。
- [慕田峪景区参考票价第 4 页](https://en.mutianyugreatwall.com/pdf/one-day#page=4)列明普通门票 40 元、往返摆渡车 15 元、往返封闭缆车 140 元，合计每人 195 元。私导页面的三人示例仅计算上述费用。十日游及私导报价仍需签字确认的原始材料。

## 构建记录

| 阶段 | npm test | npm run build | 静态 HTML | 动态 HTML |
| --- | --- | --- | ---: | ---: |
| Phase 0 | 44/44 | 通过 | 2 | 0 |
| Phase 1 | 44/44 | 通过 | 2 | 0 |
| Phase 2 | 44/44 | 通过 | 4 | 0 |
| Phase 3 | 44/44 | 通过 | 16 | 0 |
| 上线前精修 | 44/44 | 通过 | 22 个常规页面和 1 个 404 错误页 | 0 |

- 5 套引擎、44 项单测、原始规则文件及迁移保持原状。仅 `src/pages/api/inquiries.ts` 关闭预渲染。`src/worker.ts` 将同一接口的两种末尾斜杠写法交给同一个 Astro 处理器。Cloudflare 只调用该接口，HTML 直接交给 Pages 静态资源层。
- Wrangler 本地预览检查全部 22 个常规页面 HTTP 200，根目录和子目录的缺失地址均返回自定义 HTTP 404。网站地图与 llms.txt 不包含错误页。两个询单路径对空对象 POST 返回 JSON 400，对 GET 返回 405。已执行本地 D1 迁移。SQLite 内存测试使用原迁移和模拟 Turnstile、Telegram，覆盖拒绝无效凭证、拒绝未勾选、按 UTC 日限流、两档分流、匿名卡、过期清理和推送失败留档。
- 组件状态模拟覆盖五个工具及表单缺公钥时禁用。浏览器预览连接超时，尚须实机完成下方检查。TypeScript 的 tsc --noEmit 已通过。未单独运行需要新增依赖的 astro check。
- 在仓库根目录使用本次验证环境 Node 24。以下四项检查脚本独立于原有 44 项单测。询单脚本会刻意模拟一次 Telegram 失败，预期输出一行 Check pending inquiry。Node 可能提示 SQLite 实验性警告与 punycode 弃用警告。

```powershell
npm ci
npm test
npm run build
npx tsc --noEmit
node scripts/verify-build.mjs
node scripts/verify-pages.mjs
node scripts/verify-inquiry.mjs
node scripts/verify-tools.mjs
npm run preview
```

## TODO_VERIFY 人工填报

商业数据一律记录核价日、服务日、币种、含税总价、人数或房型、包含项、排除项、可退期限、原始证据与授权。未核价时页面保留计算方法，不显示猜测报价。MDX 内标记为编辑注释，不会展示给读者。

| 位置 | 需要补充的真实材料 |
| --- | --- |
| 酒店对比 | 同日同房型的酒店直订、Trip.com、Booking.com 三方价格和税费、押金、退改条件及前台确认 |
| 慕田峪 | 开放式索道与滑道、混合上下行组合、往返巴士、Viator 与 GYG 同口径包车私导及加时差价。接近时优先 Viator |
| 英文私导与包车 | 按城市收集司机、英文导游、组合日价、车座与行李容量、超时、路桥及停车、等候和取消条款 |
| 10 日行程 | 9 晚住宿、2 段城际交通、景区、全 DIY、两天包车和全定制同口径总价 |
| 高铁与飞机 | 复核 src/lib/tools/city-pairs.json 中 30 组票价、接驳及行李费。当前只显示时间模型。逐站核实放票时间 |
| eSIM 与支付 | 核实套餐时长、流量和价格，确认合作方正式落地页。2027-01-02 复核微信首绑活动，计算器未抵扣短期优惠 |
| 联盟归因 | 通过公开构建变量配置实际 Trip Alliance ID、SID、Viator PID 等公开追踪值，确认 Airalo 核准链接及 sub_id 规范。当前页面会记录 subid，但没有真实合作身份时不能假设会产生佣金。分析服务须接收 dataLayer 的 affiliate_click |
| 作者及合作地接 | 补齐真实署名、履历和个人主页，确认 contact@explorechinatrip.com 能收发。核验 1–2 家运营主体的入境游资质、导游证、责任险，取得署名、接送实拍及报价授权后填写 contributor 的 name、role、location。约定 24 小时报价和 12 个月归因 |
| 隐私与条款 | 上线前审核非旅行社边界、运营主体属地要求、GDPR/PIPL 跨境传输说明、数据接收方、删除流程和地接筛选承诺。确认后再公开启用询单 |

## Cloudflare Pages

1. 在 Cloudflare Dashboard → Storage & databases → D1 SQL database → Create database 创建 `explorechinatrip-db`，复制数据库 UUID 到根目录 `wrangler.toml` 的 `database_id`。绑定名为 `DB`，保留 `migrations_dir = "migrations"`。只有一个迁移文件。预览环境建议使用单独数据库和相应的 `env.preview` 绑定，避免测试写入生产。
2. 在 Turnstile → Add widget 创建 Managed 组件，允许实际生产域名及所用测试域名。把公开 Site Key 作为构建变量 `PUBLIC_TURNSTILE_SITE_KEY` 注入静态构建。静态构建不会在访问时读取运行期密钥。若使用本地预构建上传，先在 PowerShell 设置 `$env:PUBLIC_TURNSTILE_SITE_KEY` 后重新构建。
3. 在 Workers & Pages → Create application → Pages 连接仓库。根目录为仓库根，使用 Node 24，生产构建命令 `npm run build:release`，输出目录 `dist`。保留 `nodejs_compat`。已有项目在 Settings → Bindings 核对 D1 → DB。Wrangler 配置管理的字段以文件为准。
4. Workers & Pages → 项目 → Settings → Variables and Secrets → Add，以下四项逐个 Encrypt → Save。按 Production 与 Preview 分开配置，不要写入 Git 或 PUBLIC_ 变量。先让管理员私聊机器人并开始对话，禁用公开群组作为完整询单接收方。

| 加密变量 | 值 |
| --- | --- |
| TURNSTILE_SECRET_KEY | 对应 widget 的服务端 Secret Key |
| IP_HASH_SALT | 独立、长期稳定的高熵随机值，建议 32 随机字节以上 |
| TELEGRAM_BOT_TOKEN | BotFather 颁发的令牌 |
| TELEGRAM_ADMIN_CHAT_ID | 管理员专用私聊 ID |

5. 本机登录正确的 Cloudflare 账户，检查目标库与迁移列表后应用。没有额外众包表。远端命令仅由部署人员在确认目标后执行。

```powershell
npx wrangler login
npx wrangler whoami
npm run db:migrate:local
npx wrangler d1 migrations list explorechinatrip-db --remote
npm run db:migrate:remote
npx wrangler d1 execute explorechinatrip-db --remote --command "SELECT name FROM sqlite_master WHERE type='table' AND name IN ('custom_inquiries','submit_rate_limits')"
```

6. 重新部署，在 Custom domains 添加正式域名。检查静态文件、sitemap-index.xml、llms.txt 和接口。未设置公钥时表单会禁用。切勿把 .dev.vars.example 的测试值用于生产。
7. 在隔离预览环境用合成数据验收。检查移动端文章表格、导航、分享链接重开和复制、日历导入及时区、红灯和大行李触发条件、Turnstile 过期重试、D1 同意和过期字段、私聊完整线索与另发中文卡。只把人工复核过的匿名卡转给固定合作地接。DIY 引导使用站内链接，不发送联盟邮件。当前没有邮件发送服务。
8. Telegram 失败不会让用户重复提交。按 `status='new'` 排查待处理记录。D1 过期记录在下一次有效入库时清理，长期无流量时需要单独安排例行清理。Telegram 副本须另行设置保留与删除流程。不要将完整表单写入日志。

参考 [Pages 配置](https://developers.cloudflare.com/pages/functions/wrangler-configuration/)、[绑定与密钥](https://developers.cloudflare.com/pages/functions/bindings/)、[D1 迁移](https://developers.cloudflare.com/d1/reference/migrations/)、[Turnstile 服务端校验](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/)。

## 变更文件

### 本轮发布检查与工具优化

- 配置涉及 `.gitattributes`、`.gitignore`、`.env.example`、`.prettierrc.json`、`package.json`、`package-lock.json`、`wrangler.toml`、`public/robots.txt`。Wrangler 使用 4.59.2，保留 Pages。安装依赖后可用 `npm run format:components` 格式化组件。
- 构建和验收涉及 `scripts/build.mjs`、`scripts/check-launch.mjs`、`scripts/verify-build.mjs`、`scripts/verify-inquiry.mjs`、`scripts/verify-tools.mjs`。
- 布局和数据涉及 `src/layouts/BaseLayout.astro`、`src/lib/editor.ts`、`src/lib/affiliate.ts`、`src/lib/twov/hainan.json`、`src/lib/twov/regions.json`。
- 页面涉及 `src/pages/index.astro`、`src/pages/methodology.astro`、`src/pages/[category]/[slug].astro`、`src/pages/plan-your-trip.astro`、`src/pages/tools/china-trip-date-planner.astro`、`src/pages/api/inquiries.ts`。
- 组件涉及 `src/components/*.tsx`、`src/components/embeds/*.astro`、`src/components/TransitAreas.astro`、`src/components/AffiliateDisclosure.astro`、`src/components/AffiliateLink.astro`。
- 正文涉及 `src/content/guides/visa/` 4 篇和 `src/content/guides/compare/` 3 篇，以及 `src/content/guides/guides/` 下的支付、eSIM、必备应用与订票指南。

### 上线前精修

- 首页与视觉调整涉及 `src/pages/index.astro`、`src/styles/global.css`。
- 目录与导航涉及 `src/lib/sections.ts`、`src/pages/[category]/index.astro`、`src/layouts/BaseLayout.astro`、`src/pages/llms.txt.ts`。
- 隐私、条款、错误页与表单涉及 `src/pages/privacy-policy.astro`、`src/pages/terms.astro`、`src/pages/404.astro`、`src/pages/plan-your-trip.astro`、`src/components/CustomInquiryForm.tsx`。
- 验收涉及 `scripts/verify-build.mjs`、`scripts/verify-pages.mjs` 及本核对表。此轮沿用原有 Cloudflare 绑定及迁移。部署后检查任意缺失地址的 HTTP 状态码，在实际浏览器用 Tab 键验证主按钮焦点环。

### 原始 16 页版本

- 修改 `astro.config.mjs`
- 修改 `src/env.d.ts`
- 修改 `src/lib/affiliate.ts`
- 修改 `src/styles/global.css`
- 新增 `public/_routes.json`
- 新增 `public/mark.svg`
- 新增 `scripts/verify-build.mjs`
- 新增 `scripts/verify-inquiry.mjs`
- 新增 `src/components/AffiliateDisclosure.astro`
- 新增 `src/components/AffiliateLink.astro`
- 新增 `src/components/CustomInquiryForm.tsx`
- 新增 `src/components/CustomTripBanner.astro`
- 新增 `src/components/DatePlanner.tsx`
- 新增 `src/components/EsimReadinessChecker.tsx`
- 新增 `src/components/PaymentFeeCalculator.tsx`
- 新增 `src/components/ToolFields.tsx`
- 新增 `src/components/TrainVsFlight.tsx`
- 新增 `src/components/TwovChecker.tsx`
- 新增 `src/components/VerifiedBadge.astro`
- 新增 `src/components/WallLandscape.astro`
- 新增 `src/components/embeds/esim_readiness.astro`
- 新增 `src/components/embeds/payment_fee.astro`
- 新增 `src/components/embeds/train_vs_flight.astro`
- 新增 `src/components/embeds/twov_checker.astro`
- 新增 `src/content/guides/compare/china-hotels-for-foreigners.mdx`
- 新增 `src/content/guides/compare/china-private-guide-driver-cost.mdx`
- 新增 `src/content/guides/compare/mutianyu-great-wall-tour-cost.mdx`
- 新增 `src/content/guides/guides/china-esim-vpn.mdx`
- 新增 `src/content/guides/guides/china-high-speed-trains-12306-vs-trip.mdx`
- 新增 `src/content/guides/guides/china-payment-apps.mdx`
- 新增 `src/content/guides/guides/essential-china-apps-and-tickets.mdx`
- 新增 `src/content/guides/itineraries/first-time-china-10-day-itinerary.mdx`
- 新增 `src/content/guides/visa/240-hour-transit-without-visa.mdx`
- 新增 `src/content/guides/visa/china-visa-free-countries.mdx`
- 新增 `src/content/guides/visa/hainan-visa-free-guangzhou-transit.mdx`
- 新增 `src/content/guides/visa/us-citizens-china.mdx`
- 新增 `src/layouts/BaseLayout.astro`
- 新增 `src/pages/[category]/[slug].astro`
- 新增 `src/pages/api/inquiries.ts`
- 新增 `src/pages/index.astro`
- 新增 `src/pages/llms.txt.ts`
- 新增 `src/pages/methodology.astro`
- 新增 `src/pages/plan-your-trip.astro`
- 新增 `src/pages/tools/china-trip-date-planner.astro`
- 新增 `src/styles/tools.css`
- 新增 `src/worker.ts`
- 新增 `docs/LAUNCH-v2.5.md`
