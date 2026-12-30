# Explore China Trip v3.0.1 · 测试与正式发布

## 当前状态

- 测试期间保留 public/_headers 的全站 noindex。每次构建只处理 dist，不改源文件。
- PUBLIC_INDEXING_ENABLED 默认 false，PUBLIC_GA4_MEASUREMENT_ID 留空，PUBLIC_INQUIRIES_ENABLED=false。无须配置 D1 或 Turnstile。询价记录保留期仍为 365 天。
- contact@explorechinatrip.com 为公开联系地址。正式开放前用外部邮箱收发测试，核对勘误与隐私请求能抵达负责人。
- 2027-01-02 核对微信支付首绑活动与常规小额费率。首绑期限、个人到期日分别记录。2027-02-01 复查白云中转安排。

## 从测试切到正式收录

1. 验证域名和邮箱。Cloudflare 的 Workers & Pages → explorechinatrip → Custom domains 绑定根域和 www，确认 HTTPS 以及 www 永久跳转到根域并保留路径和查询。
2. 在 Settings → Build 确认生产分支为 main、构建命令为 npm run build:release、输出目录为 dist。普通 astro build 不执行项目的发布后处理。
3. 仅在准备好公开时，到 Settings → Variables and Secrets 的 Production 环境将 PUBLIC_INDEXING_ENABLED 设为 true，Preview 保持 false。重新部署。未设开关或分支非 main 时构建默认禁止收录。
4. 在生产构建中，禁止收录规则限定于 https://explorechinatrip.pages.dev/*。检查正式域首页和文章返回 200、只有自指 canonical、响应头和页面均未禁止收录。复查 pages.dev、分支预览及关闭的询价页仍有 noindex。确认后才提交 GSC、Bing 和 IndexNow。
5. 回退到测试状态时在 Production 中设置 PUBLIC_INDEXING_ENABLED=false 并重新构建。该开关也会关闭 GA4。noindex 只影响收录，知道网址的人仍可浏览。

## GA4 可选配置

- 在 Google Analytics 添加网站数据流。关闭增强型衡量，避免自动采集表单、站内搜索、历史变更及重复浏览事件。管理 → 数据展示 → 自定义定义，新建事件范围自定义维度，事件参数填 subid。
- Cloudflare Production 的 PUBLIC_GA4_MEASUREMENT_ID 只填 G- 开头的公开衡量 ID。留空即关闭。不要将访问令牌放入公开变量。旧 PUBLIC_PLAUSIBLE_ENABLED 不再读取。
- 仅在正式根域且访客允许后才加载 Google 标签。拒绝、浏览器禁止跟踪或全局隐私控制均不加载。可从页脚 Analytics settings 更改选择。在实时报告核对 page_view、tool_use、transit_check、calendar_export、share_open、affiliate_click 和 banner_view。inquiry_success 仅在未来开放询价后使用。
- 本地后台可选读取 GA4 Data API。只在本机被忽略的 .env.local 配置数字属性 ID ECT_GA4_PROPERTY_ID 和只读 OAuth 访问令牌 ECT_GA4_ACCESS_TOKEN。令牌过期需更新。无需配置后台报表即可在 GA4 控制台查看数据。

## 维护与核验

文章修改时同步 verifiedDate 与 dateModified。工具页以自身维护日期输出结构化数据。独立页与目录页在 scripts/seo.mjs 记录首次入库或最近实质修订日期，后续只随重要内容或链接变化更新。构建、测试或样式调整不批量刷新日期。

依次运行 npm test、npm run build、npm run verify:site。正式发布前另跑 npm run check:launch。联网后执行 npm audit 和 npm audit --omit=dev，对照 npm ls ws undici 检查 Wrangler / Miniflare 工具链。隔离升级并回归 Pages 路由、静态产物和询价 API，避免强制升级造成不兼容。

