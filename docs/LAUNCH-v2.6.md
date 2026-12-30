# Explore China Trip v2.6 发布清单

本版本增加预算计算器及 7 天、14 天两条线路。正式页面共 25 个，另有自定义 404。6 个互动工具和三步询单表单均在构建期预渲染，只有询单 API 使用运行时计算。

## 页面和程序

- 首页增加预算入口、三条行程和信任板块。保留长城插画、配色、字体和三列 4 / 5 / 4 个链接。10 天行程新增路线示意图、费用拆解和其他路线入口。
- 新页面为 `/tools/china-trip-cost-calculator/`、`/itineraries/china-7-day-itinerary/`、`/itineraries/china-14-day-itinerary/`。预算工具可接受 `#days=7`、`#days=10`、`#days=14`，金额只在浏览器内存中计算。
- 询单使用城市多选、行程偏好、联系方式与同意三个步骤。成人和儿童合计写入人数，住宿偏好、兴趣与目的地并入原 tripVision。管理员确认脱敏后再把允许分享的摘要发送给地接。未新增表或迁移。
- 方法论增加照片出处、预算核验说明和署名贡献者列表。作者资料和真实合作方须经核验再启用。个人信息、密钥和未核验报价不得提交到代码仓库。

## 景色实拍和授权

2026-12-27 核对以下 Wikimedia Commons 文件页，均标记 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)。使用本地 WebP 副本并保留作品记录与作者。图片仅作目的地示意，不代表本站客户、地接伙伴或服务体验。照片保存在 public/photos，元数据保存在 src/lib/photos.json。

| 目的地 | 作者 | 文件页与授权记录 |
| --- | --- | --- |
| Beijing | CTLiotta | [beijing.webp](https://commons.wikimedia.org/wiki/File%3AGreat_Wall_of_China_at_Mutianyu.JPG) |
| Xi’an | Tgasrio | [xian.webp](https://commons.wikimedia.org/wiki/File%3ABell_tower%2C_xian.jpg) |
| Shanghai | Adi Constantin | [shanghai.webp](https://commons.wikimedia.org/wiki/File%3AShanghai_skyline_unsplash.jpg) |
| Guilin | Huangdan2060 | [guilin.webp](https://commons.wikimedia.org/wiki/File%3ALi_River_and_mountains_in_Yangshuo_County%2C_Guilin22.jpg) |
| Chengdu | SparrowHe | [chengdu.webp](https://commons.wikimedia.org/wiki/File%3ALittle_Panda_in_Chengdu_Panda_Valley.jpg) |
| Zhangjiajie | Melenda Petermann | [zhangjiajie.webp](https://commons.wikimedia.org/wiki/File%3AMountains_in_Zhangjiajie_%282019%29_Hunan%2C_China.jpg) |

## TODO_VERIFY 与上线步骤

1. 核实房价、车次和机票、各地接报价、人数和行李、用车和取消条款、桂林到阳朔的船票、行李运送及道路替代方案。计算器默认仅包含慕田峪景区公开示例。所有未确认的项目按空白处理，已包含或无需另付则填 0。
2. 核验编辑真实姓名、履历和主页，确认合作方资质、回应时效、佣金归因和邮箱可用。继续使用 v2.5 公开配置与 Cloudflare Pages 四个密钥，详见 [LAUNCH-v2.5.md](LAUNCH-v2.5.md) 的 Cloudflare Pages 部分。
3. Pages 绑定 DB 到 explorechinatrip-db，在 wrangler.toml 填入该库 UUID。新环境检查目标库后使用 npm run db:migrate:remote，唯一迁移仍为 0001_custom_inquiries.sql。已迁移的环境无需重复建表。
4. 在 Pages 项目的 Settings → Variables and Secrets 设置 PUBLIC_ 公开变量。以加密方式保存 TURNSTILE_SECRET_KEY、IP_HASH_SALT、TELEGRAM_BOT_TOKEN 和 TELEGRAM_ADMIN_CHAT_ID。生产构建命令 npm run build:release，输出目录 dist。
5. 本地使用 Node 24，依次执行 npm test、npm run build、npx tsc --noEmit，再用 node 运行 scripts/verify-build.mjs、verify-budget.mjs、verify-tools.mjs、verify-inquiry.mjs、verify-pages.mjs。询单验证使用模拟服务，预期输出一次待处理日志。发布前在隔离环境用合成数据验收真实 Turnstile、D1 及 Telegram 私聊。

## 本轮本地验收和变更文件

四个阶段各通过 44 项单测及静态构建。最终生成 25 个正式页面、404 和 26 张分享图。550 个内部链接检查通过。TypeScript、预算边界、表单模拟、询单模拟和本地 Pages 检查通过。生产配置、真实账号归因和外部发送未测试。

- `docs/LAUNCH-v2.6.md`
- `public/photos/beijing-sm.webp`
- `public/photos/beijing.webp`
- `public/photos/chengdu-sm.webp`
- `public/photos/chengdu.webp`
- `public/photos/guilin-sm.webp`
- `public/photos/guilin.webp`
- `public/photos/shanghai-sm.webp`
- `public/photos/shanghai.webp`
- `public/photos/xian-sm.webp`
- `public/photos/xian.webp`
- `public/photos/zhangjiajie-sm.webp`
- `public/photos/zhangjiajie.webp`
- `scripts/verify-budget.mjs`
- `scripts/verify-build.mjs`
- `scripts/verify-pages.mjs`
- `scripts/verify-tools.mjs`
- `src/components/CustomInquiryForm.tsx`
- `src/components/GoldenRouteMap.astro`
- `src/components/RouteOverview.astro`
- `src/components/Scenery.astro`
- `src/components/TripBudget.tsx`
- `src/content/guides/itineraries/china-14-day-itinerary.mdx`
- `src/content/guides/itineraries/china-7-day-itinerary.mdx`
- `src/content/guides/itineraries/first-time-china-10-day-itinerary.mdx`
- `src/lib/itineraries.ts`
- `src/lib/photos.json`
- `src/lib/sections.ts`
- `src/lib/tools/trip-budget.ts`
- `src/pages/[category]/[slug].astro`
- `src/pages/api/inquiries.ts`
- `src/pages/index.astro`
- `src/pages/llms.txt.ts`
- `src/pages/methodology.astro`
- `src/pages/plan-your-trip.astro`
- `src/pages/tools/china-trip-cost-calculator.astro`
- `src/styles/global.css`
- `src/styles/routes.css`
- `src/styles/tools.css`
