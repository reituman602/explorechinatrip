# Explore China Trip v2.7 上线清单

2026-12-27 · 增强存量页。本版仍有 25 个正式静态页、单独的 404、6 个浏览器工具和 1 个询单 API。没有新增路由、运行时 HTML 或数据库迁移。尚未上线。

## 本次变化

- 签证、实用攻略、成本对比、行程四个分类页增加选路建议和直达入口。
- 支付、eSIM、预约、火车四篇分别补齐分账及交易异常、双卡排障、全家预约与接送、车票状态及门到门比较。酒店增加晚到确认用语和登记失败处置。私导页按车辆、导游、附加费、人数变动拆解同一份报价。
- 美国护照页补充旧护照和申请费。单方面免签、过境免签、海南名单直接从规则数据渲染，分别核对 50、57、81 个国家。海南扩围与广州白云中转分开说明，依据[国家移民管理局第 9 号公告](https://www.nia.gov.cn/n741440/n741542/c1832135/content.html)。示例行程仅作推演。
- 30 组交通时长表静态可读。接驳时间四项可自填，反向时交换起终点，换线路时清空。时长为模型估算。
- 预算的三个方案共享人数、住宿间数与天数，价格分别编辑。北京星级酒店采用[北京市文旅局 2024 年历史统计](https://whlyj.beijing.gov.cn/zwgk/zxgs/tjxx/202507/P020250729573817391800.pdf#page=87)，仅按用户选择填入。故宫、成都熊猫基地标准成人门票可单选季节或勾选。其余未报价项目保持空白，合计提示缺项。
- 新增 13 张对比表和 15 张实拍照片。正文避免展示内部待办项。未改原有五套核心逻辑和 44 项单测。

## 验收记录

1. Phase 0、1、2、3 各自执行 npm test && npm run build，均为 44/44，生成 26 张分享图。TypeScript 无报错。
2. scripts/verify-build.mjs 校验 582 个站内链接、导航、名单、交通表、照片、分享元数据、变现隔离和静态路由。仅 /api/inquiries 及其尾斜线形式进入 Worker。
3. 使用 Node 运行 scripts 下的 verify-budget.mjs、verify-transfers.mjs、verify-tools.mjs、verify-inquiry.mjs 和 verify-pages.mjs。30 组接驳校验、三种方案切换及重置、表单和模拟 Telegram 失败留档均通过。本地 Wrangler 验证 25 个页面 HTTP 200、3 条缺失路径 HTTP 404 和接口响应。未对生产账户或真实询单进行操作。
4. npm run check:launch 当前未通过，下列 8 个公开值及 1 个数据库 ID 尚待提供。这个检查不能验证后台的四个密钥。

## 生产配置

1. 登录 Cloudflare Dashboard → Storage & databases → D1 SQL database，选择或创建 explorechinatrip-db。将 UUID 写入 wrangler.toml 的 database_id。保留 DB 绑定及 nodejs_compat。预览和生产分别绑定数据库。
2. 在项目根目录使用已授权的 Wrangler 执行以下命令。先核对目标账户及库名。唯一迁移是 migrations/0001_custom_inquiries.sql，已应用时跳过远程 apply。新环境先验证本地迁移。

```powershell
npx wrangler whoami
npm run db:migrate:local
npx wrangler d1 migrations list explorechinatrip-db --remote
npm run db:migrate:remote
npx wrangler d1 migrations list explorechinatrip-db --remote
npx wrangler d1 execute explorechinatrip-db --remote --command "SELECT name FROM sqlite_master WHERE type='table' AND name IN ('custom_inquiries','submit_rate_limits')"
```

3. Turnstile → Add widget，配置实际域名及 Managed 模式。Workers & Pages → Pages 项目 → Settings → Bindings 核对 DB。Settings → Variables and Secrets 按 Production、Preview 分开设置，修改后重新构建。公开值参考 .env.example。

| 用途 | 公开构建值 |
| --- | --- |
| 验证组件 | PUBLIC_TURNSTILE_SITE_KEY |
| 真实署名及简介 | PUBLIC_EDITOR_NAME、PUBLIC_EDITOR_BIO、PUBLIC_EDITOR_PROFILE |
| 酒店 | PUBLIC_TRIP_ALLIANCE_ID、PUBLIC_TRIP_SID |
| 体验与通信 | PUBLIC_VIATOR_PID、PUBLIC_AIRALO_URL |

4. 在 Variables and Secrets 中逐项 Add → Encrypt → Save 四个运行时密钥。TURNSTILE_SECRET_KEY 对应前端站点，IP_HASH_SALT 使用独立随机值，TELEGRAM_BOT_TOKEN 和 TELEGRAM_ADMIN_CHAT_ID 用于授权管理员私聊。不要给密钥加 PUBLIC_ 前缀，不要提交进 Git。GetYourGuide 尚未使用，启用前补 PUBLIC_GYG_PARTNER_ID。
5. Pages 生产构建使用 Node 24、npm run build:release、输出 dist。检查发布命令通过后，在隔离环境以合成数据验证 Turnstile、D1、Telegram 完整通知及脱敏卡。确认接收人和合作方后再开放询单。

[Pages 绑定](https://developers.cloudflare.com/pages/functions/bindings/) · [D1 命令](https://developers.cloudflare.com/d1/cli-commands/) · [Turnstile](https://developers.cloudflare.com/turnstile/get-started/widget-management/dashboard/)

## TODO_VERIFY 人工核验清单

- 地接方提供姓名、职务、机构、资质、合同主体、可服务城市和可授权的照片及凭证。实测能否在 24 小时内回应，确认只向约定的 1–2 家合作方转达经人工核对的摘要。
- 固定日期、人数、车容、行李、语种和服务时长，获取司机、私导、组合、超时、等待及退款报价。慕田峪另核对往返公交、吊椅与滑道、私家车及 Viator 和 GYG 同条件产品。
- 酒店同房型、税费、押金与取消期限，7 / 10 / 14 天行程住宿、交通、用车和套餐，桂林至阳朔船票及行李条件均需同日凭证。30 组高铁和飞机价格须补日期、接驳与行李费用。
- Airalo 核实计划地区、流量、期限、激活与价格。复核联盟深链跟踪。支付首绑优惠于 2027-01-02 复查，当前模型不计临时优惠。
- 核对编辑身份、隐私删除邮箱和询单服务承诺。历史统计、官方门票及文中算例不能作为商业实时报价。

## 新增实拍素材

2026-12-27 核对 Wikimedia Commons 文件页标示的 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)。每张在 public/photos 保存原比例 WebP 和 -sm.webp，方法页保留作者与原始文件页。照片是场景说明，不代表合作关系或真实客户。

| 本地文件 | 作者 | 授权文件页 |
| --- | --- | --- |
| crh.webp | Anthony Ivanoff | [A high-speed train alongside the platform in Guangzhou](https://commons.wikimedia.org/wiki/File%3ACRH3_High_Speed_Train_in_Guangzhou%2C_China.jpg) |
| machines.webp | Nikolamikovic82 | [Passengers using ticket machines at a Shanghai railway station](https://commons.wikimedia.org/wiki/File%3ARailway_station%2C_Shanghai.jpg) |
| juyong.webp | Huangdan2060 | [The Great Wall disappearing into mist at Juyong Pass](https://commons.wikimedia.org/wiki/File%3AGreat_Wall_of_China_at_Juyong_Pass12.jpg) |
| store.webp | Brakeet | [Convenience store in Shanghai](https://commons.wikimedia.org/wiki/File%3AConvenience_stores_in_Shanghai_02.jpg) |
| gates.webp | AmiCridosa | [Ticket barriers and service counter at Malianwa station in Beijing](https://commons.wikimedia.org/wiki/File%3A18_%E9%A9%AC%E8%BF%9E%E6%B4%BC_%E5%8F%B0_15.jpg) |
| metro.webp | Liuxingy | [Subway entrance outside Beijing Railway Station](https://commons.wikimedia.org/wiki/File%3A%E5%8C%97%E4%BA%AC%E5%9C%B0%E9%93%81%E5%8C%97%E4%BA%AC%E7%AB%99%E8%BF%9B%E7%AB%99%E5%8F%A3.jpg) |
| capital.webp | Hermann Luyken | [Inside Terminal 3 at Beijing Capital International Airport](https://commons.wikimedia.org/wiki/File%3A2014.10.01.105731_Terminal_3_Airport_Bejing.jpg) |
| daxing.webp | H2v5o68z | [Daylight through the windows at Beijing Daxing International Airport](https://commons.wikimedia.org/wiki/File%3AInterior_of_Beijing_Daxing_International_Airport_2.jpg) |
| peace.webp | Jan Kranendonk | [The Peace Hotel in Shanghai seen from street level](https://commons.wikimedia.org/wiki/File%3AFairmont_Peace_hotel_in_Shanghai.jpg) |
| park.webp | Suicasmo | [Inside the Park Hotel in Shanghai](https://commons.wikimedia.org/wiki/File%3APark_Hotel_Shanghai_-_interior_20250505-2.jpg) |
| gate.webp | Gary Todd | [Tiananmen Gate in Beijing](https://commons.wikimedia.org/wiki/File%3AForbidden_City_%289870620895%29.jpg) |
| sanya.webp | Huangdan2060 | [Palm trees along the Sanya waterfront in Hainan](https://commons.wikimedia.org/wiki/File%3ABeaches_in_Sanya%2C_Hainan%2C_China4.jpg) |
| baiyun.webp | Brücke-Osteuropa | [Historical aerial view of Guangzhou Baiyun Airport](https://commons.wikimedia.org/wiki/File%3ABaiyun_Airport_Guangzhou.jpg) |
| pit.webp | 沈澄心 | [Rows of terracotta warriors in Pit 1 near Xi’an](https://commons.wikimedia.org/wiki/File%3ATerracotta_Army_-_Pit_1_20240806_07.jpg) |
| dumplings.webp | Brücke-Osteuropa | [Dumplings served in Xi’an](https://commons.wikimedia.org/wiki/File%3AJiaozi_in_Xian_20.jpg) |

## 其他变更文件（相对 v2.6）

- `docs/LAUNCH-v2.7.md`
- `scripts/verify-budget.mjs`
- `scripts/verify-build.mjs`
- `scripts/verify-tools.mjs`
- `scripts/verify-transfers.mjs`
- `src/components/GuidePhoto.astro`
- `src/components/PassportList.astro`
- `src/components/TrainVsFlight.tsx`
- `src/components/TravelTimes.astro`
- `src/components/TripBudget.tsx`
- `src/content/guides/compare/china-hotels-for-foreigners.mdx`
- `src/content/guides/compare/china-private-guide-driver-cost.mdx`
- `src/content/guides/guides/china-esim-vpn.mdx`
- `src/content/guides/guides/china-high-speed-trains-12306-vs-trip.mdx`
- `src/content/guides/guides/china-payment-apps.mdx`
- `src/content/guides/guides/essential-china-apps-and-tickets.mdx`
- `src/content/guides/visa/240-hour-transit-without-visa.mdx`
- `src/content/guides/visa/china-visa-free-countries.mdx`
- `src/content/guides/visa/hainan-visa-free-guangzhou-transit.mdx`
- `src/content/guides/visa/us-citizens-china.mdx`
- `src/lib/guide-photos.json`
- `src/lib/tools/rail-transfers.ts`
- `src/lib/tools/trip-budget.ts`
- `src/pages/[category]/index.astro`
- `src/pages/methodology.astro`
- `src/pages/tools/china-trip-cost-calculator.astro`
- `src/styles/tools.css`
