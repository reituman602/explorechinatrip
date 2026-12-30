# Explore China Trip v2.8 上线与验收

更新于 2026-12-28。当前代码支持内容独立发布。生产域名、地接资质、D1、定时触发器和密钥还需要在真实环境核实。请勿将本地模拟验收当作已部署记录。

## 1. 先发布内容

1. 在 Cloudflare Dashboard → Workers & Pages → 现有 Pages 项目 → Settings → Variables and Secrets 中，选择 Production 环境，设置公开构建变量 `PUBLIC_EDITOR_NAME`、`PUBLIC_EDITOR_BIO`、`PUBLIC_EDITOR_PROFILE`。使用真实姓名、英文简介和有效 HTTPS 个人资料页。姓名和个人资料仅在三项齐全时进入作者结构化数据。核实编辑邮箱可以收信。
2. 保持 `PUBLIC_INQUIRIES_ENABLED=false`。此时无需提供 D1 或通知密钥。导航进入行程目录，询单页显示自助入口并标记 noindex，站点地图与 llms.txt 均排除该页。POST 返回 503。公开文章、工具及询单说明共 29 页，另有 404。默认 28 个可索引 URL。
3. 未获批联盟留空。Trip 同时填写 `PUBLIC_TRIP_ALLIANCE_ID`、`PUBLIC_TRIP_SID`。Viator 使用 `PUBLIC_VIATOR_PID`，Airalo 使用已核准的 `PUBLIC_AIRALO_URL`。目前没有 GYG 产品，`PUBLIC_GYG_PARTNER_ID` 可为空。配置前保留正文标签和官方渠道，停用购买跟踪。配置后检查实际落地页、归因及披露，佣金以协议为准。
4. 在 Pages 构建设置中使用 Node 22.13+ 或 24，构建命令 `npm run build:release`，输出目录 `dist`。先在预览核验，再发布。公开构建变量更改后需要重新构建。不要把密钥放进 PUBLIC 变量或提交 .env、.dev.vars。
5. 海南页目标在 2027-01-15 前上线。核对 [NIA 第 9 号公告](https://www.nia.gov.cn/n794014/n1050181/n1050489/c1832135/content.html)，检查 /visa/hainan-visa-free-guangzhou-transit/ 返回 200、canonical、sitemap 与正文。2027-02-01 另查当日广州白云中转落地要求，实质更新时同步核查日与修改日。

## 2. 询单上线前

- 核验合作方营业执照、入境游经营许可及范围、责任险、服务城市和英语响应能力。签署首次报价时限、退款与投诉处理、费用和归因条款。明确首轮报价由站方转达，旅行合同和付款由旅客与运营商直接处理。公开能够证明的资质及接收方信息，复核适用的隐私、转介及跨境处理要求。
- 保留 `PUBLIC_INQUIRIES_ENABLED=false` 直到生产条件就绪。测试使用独立的预览数据库、测试用 Turnstile 和内部测试聊天。切勿让预览接入生产记录。
- 在 Workers & Pages → D1 创建 `explorechinatrip-db`。把下面的绑定追加到根目录 wrangler.toml，把同一数据库 ID 填入 workers/cleanup/wrangler.toml。项目使用 [Wrangler 配置文件](https://developers.cloudflare.com/pages/functions/wrangler-configuration/) 管理绑定，核对发布项目的 [D1 绑定](https://developers.cloudflare.com/pages/functions/bindings/#d1-databases) 名为 DB。若使用不同环境，请为预览单独配置绑定。

```toml
[[d1_databases]]
binding = "DB"
database_name = "explorechinatrip-db"
database_id = "REPLACE_WITH_YOUR_D1_DATABASE_ID"
migrations_dir = "migrations"
```

在已登录目标账户的仓库根目录依次执行，先判断数据库已有迁移，确认远端目标后再应用。仅使用现有的 migrations/0001_custom_inquiries.sql。

```shell
npx wrangler whoami
npm run db:migrate:local
npx wrangler d1 migrations list explorechinatrip-db --remote
npm run db:migrate:remote
npx wrangler d1 migrations list explorechinatrip-db --remote
```

1. Cloudflare Turnstile 中创建受正式域名限制的组件，公开站点键写入 Pages 的 `PUBLIC_TURNSTILE_SITE_KEY`。在项目 Settings → Variables and Secrets 中将下表四项作为加密 Secret 分别设置。

| Secret | 用途 |
| --- | --- |
| TURNSTILE_SECRET_KEY | 对应站点的服务端验证密钥 |
| IP_HASH_SALT | 独立随机生成的限流盐，避免跨环境复用 |
| TELEGRAM_BOT_TOKEN | 管理员通知机器人令牌 |
| TELEGRAM_ADMIN_CHAT_ID | 仅授权管理员可见的私聊目标 |

2. 部署下节的独立清理 Worker。核验绑定、权限、计划和告警。只有在真实资质、响应值班、通知及删除流程确认后，才将 `PUBLIC_INQUIRIES_ENABLED=true` 并重建。检查表单、披露、勾选和转介页入链。关闭时改回 false 并重建，旧记录还在期间保留清理任务。
3. 对已授权的合成测试询单，检查 D1 保存、Telegram 单条通知及失败重试流程。API 检查来源、Turnstile、输入与每日限流。Telegram 只含编号、预算档、人数和勾选城市，绝不从自由文本提取信息。通知成功仍为 new。只有实际人工派单后才可记为 dispatched。未实现后台和自动发给地接的邮件。管理员通过受限的 D1 控制台按编号复核，定期检查 new，避免通知失败导致漏单。自助类不派单。
4. 以记录编号关联回访。删除请求要核对 D1、历史 Telegram 副本和接收方留存情况。通知摘要也可能具有可识别性。当前保留 365 天，到期后每日清理。改为 90 天及追溯历史记录需另行决定，不能把佣金归因期直接套用到个人资料。

## 3. 每日清理

```shell
node scripts/verify-cleanup.mjs
npx wrangler deploy --config workers/cleanup/wrangler.toml --dry-run
npx wrangler deploy --config workers/cleanup/wrangler.toml
```

该 Worker 只有 scheduled 处理器，关闭 workers.dev 和预览 URL。按 [Cron 的 UTC 时区](https://developers.cloudflare.com/workers/configuration/cron-triggers/) 每日 00:17 执行，即北京时间 08:17。首次启用前核对过期行数与数据保留约定。通过 Workers & Pages → explorechinatrip-cleanup → Triggers 核对时间，在可观测性中确认成功调用和两类删除计数，配置调用失败告警并检查下一次执行。清理任务抛出脱敏错误，不回传业务内容。API 成功写入时的机会清理保留为后备。

## 4. 本地验收

```shell
npm test && npm run build && npm run verify:site
npm run check:launch
```

分别验收关闭与开启模式，使用合成值时仅限独立本地进程，完成后再构建默认关闭版。静态验收包括所有站内链接、工具、页面数、schema、首页入口、图片、地图、29 页及 404、询单隔离、定时清理、Pages HTTP 和 TypeScript。部署后另查真实域名、外部链接和真实密钥。上线 90 天后比较每千次相关访问的确认净收入、报价率、响应率与成交率。

## 5. TODO_VERIFY 人工材料

- 三城九天路线的两段实际车次与车费、车站接送、酒店和天气改期条款。文中公布铁路开通时的参考车程，实际日期以 12306 为准。
- 7、10、14 天行程的同日同人数报价，桂林及阳朔船票与行李条款。地接提供带日期、车型、工时、语言、费用包含项的署名样本。
- 慕田峪滑道与混搭票、往返车、私导，酒店税费与取消条款，30 对路线实际票价与附加费，eSIM 套餐及授权深链。2027-01-02 复核外卡首绑活动。
- 图片许可见 /methodology/#photographs。张家界照片来源确认到张家界石柱景观，未核到具体拍摄观景台，因此图注保持城市级。
