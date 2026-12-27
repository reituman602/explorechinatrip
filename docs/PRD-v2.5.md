# explorechinatrip.com PRD v2.5（极简强悍首发版：16 页 · 0 SSR · 1 张 D1 表 · 4 套已测工具引擎）

**版本：** v2.5 · 2026-12-26 · 合并 Claude 交叉审查修正，大幅削减维护面、消灭关键词内耗、补齐法律与归因防火墙

## 1. 定位、语种与双轨隔离原则
* **定位：** Independent China Trip Planning & Decision Desk（中立的中国行英文决策与工具台），**绝不包装成传统旅行社**。
* **语种：** 英文首发，根路径 `/`（不加 `/en/`），预留未来扩 `/de/`、`/fr/` 兼容性。
* **双轨变现与严格页面隔离（避免信任冲突）：**
  * **Affiliate 轨道（DIY 自由行）：** Trip.com（酒店 5%–7%、接机 5%、高铁 2%）、Viator（长城私导 8%，优先于 GYG）、Airalo/Travelpayouts（eSIM）。纯 Aff 页面（酒店、eSIM、支付、长城）**不挂定制横幅**。
  * **定制询单轨道（高净值/家庭/多城客群）：** `/plan-your-trip/`（显性披露“非旅行社、免费对接 1–2 家筛选过的本地地接并可能收取对方推荐费、绝不经手客户资金”+ GDPR/PIPL 跨境传输同意勾选）。高净值页面（包车私导费、10 天行程）**严禁放 Aff 小卡片墙**，只留对比表 + 克制询单入口。
  * **工具触发轨道：** 仅在工具识别出高复杂度信号时露出定制横幅（240h 跨省多城、2027 旺季红灯、高铁/飞机家庭大行李模式）。
* **资源群升级用法（一石二鸟）：**
  1. **内容与 E-E-A-T：** 找 1–2 家靠谱英文地接以署名 `contributor` 身份提供一线实拍、现场价格与真实接送实况，解决独立站 Experience 短板。
  2. **防飞单与 24h SLA：** 事先锁定 1–2 家首选伙伴（不在大群临时拍卖），设定 24 小时报价 SLA；使用域名邮箱（配 Zoho Mail / Google Workspace 发件别名，注：Cloudflare Email Routing 仅支持收件转发不支持发件回复）中转首轮报价并书面约定 12 个月归因期；成交后回访客户交叉核实。
  3. **分流口径修正：** 团组人数 ≥ 3、家庭/亲友团、或预估总预算 ≥ $2,500（按 `人均日预算 × 人数 × 天数` 估算），一律进入 `qualified_agency_lead`；仅单人/双人低预算短途进入 `diy_self_serve_guide`（回信仅发站内指南链接，避免违反联盟邮件发链条款）。
  4. **合规自查清单：** Terms 明确仅作推荐、不经手客户资金；留存合作地接旅行社业务经营许可证（入境游）、导游证与责任险；如站长在美国（尤其加州），上线前核查 California Seller of Travel 豁免边界；D1 询单 PII 默认 12 个月过期清理。

## 2. 政策与日历基线（核查日 2026-12-26，开写前以官方原文复核）
* **30 天单方免签：** 50 国（49 国至 `2028-12-31` + 文莱无截止；含英、加，**不含美国**）；另有互免协定国。
* **240h 过境免签：** 57 国 / 65 口岸 / 24 省（2026-08-20 NIA 公告），6 个部分开放省严格按地级市白名单判定，广东支持全省开放口岸出境。
* **海南 81 国免签：** 含美国（2026-12-17 NIA 第 9 号公告）；`2027-02-01` 起支持经广州白云机场 24h 中转（活动限广州市）+ 证件服务码试点。*(冷启动预期校准：2 月 1 日前不指望新站在 Google 出大词，此窗口靠 Bing + Reddit 干货答复 + 欧美记者征集去吃。)*
* **2027 放假与调休：** 春节 2/5–2/13（9 天，调休 1/31、2/14）；五一 5/1–5/5（调休 5/8）；国庆 10/1–10/7（调休 9/26、10/9）；12306 T-14，故宫 T-7 20:00 CST（非节假日周一闭馆）。
* **外卡支付：** ≤¥200 免 3%，>¥200 全额 3%；微信首绑活动 `2026-12-31` 到期（2027-01-02 核查）；TenPayGo 于 `2026-09-24` 上线。

## 3. 最终 16 页全站架构（0 SSR · 4 目录 · 1 独立工具 + 4 内嵌工具模块）

| 区域 | 页面与永久 URL | 定位、工具挂载与变现隔离模式 |
|---|---|---|
| **顶层核心 (4)** | 1. `/`（首页） | 三步漏斗 + 政策数字条 + 4 套工具快捷入口 + DIY/定制分流 |
| | 2. `/tools/china-trip-date-planner/` | **唯一独立工具页**（静态 + React 岛）：2027 放假调休雷达 + 本地时区放票 + `.ics` 导出；`contextual_trigger`（红灯旺季触发定制） |
| | 3. `/plan-your-trip/` | 定制游询单页（3 必填 + 可选客群/天数/预算标签 + GDPR 同意 + Turnstile + D1 `custom_inquiries` + Telegram 脱敏派单） |
| | 4. `/methodology/` | **零广告**信任页：真实作者介绍、核查流程、12367 热线、48h 纠错承诺、合作地接署名机制、联盟与推荐分成总披露 |
| **`/visa/` (4)** | 5. `/visa/china-visa-free-countries/` | 免签总览与护照决策树（指向美国专页与 240h 页）；`affiliate_only`（轻 eSIM） |
| | 6. `/visa/us-citizens-china/` | **新增首发核心词页**：美国护照来华全路径决策枢纽（240h vs 海南 81 国 vs 常规 L 签）；`affiliate_only` |
| | 7. `/visa/240-hour-transit-without-visa/` | **合并页（规则 + 顶部内嵌 240h 校验器）**：纯静态 + `#hash` 分享（零 SSR、零重复参数页）；`contextual_trigger`（跨省多城触发定制） |
| | 8. `/visa/hainan-visa-free-guangzhou-transit/` | 海南 81 国（含美国）+ 2027-02-01 广州白云 24h 中转；`affiliate_only`（酒店/接机/eSIM） |
| **`/guides/` (4)** | 9. `/guides/china-payment-apps/` | Alipay / WeChat / TenPayGo + **内嵌 3% 拆单计算器**；`affiliate_only`（eSIM） |
| | 10. `/guides/china-esim-vpn/` | 中国上网、eSIM 与 VPN 指南 + **内嵌手机锁网/eSIM 体检器**；`affiliate_only`（eSIM 主战场） |
| | 11. `/guides/china-high-speed-trains-12306-vs-trip/` | 12306 官方放首位 + **内嵌 30 组高铁 vs 飞机门到门计算器**；`contextual_trigger`（家庭大行李触发定制） |
| | 12. `/guides/essential-china-apps-and-tickets/` | 必备 App + 故宫/兵马俑/张家界/熊猫基地预约规则总表（倒计时链向 date planner）；`affiliate_only` |
| **`/compare/` (3)** | 13. `/compare/china-hotels-for-foreigners/` | 主攻外宾入住规则与避坑，Trip vs Booking 为页内一节；`affiliate_only`（Trip 5%–7% 酒店主战场） |
| | 14. `/compare/mutianyu-great-wall-tour-cost/` | 慕田峪私导 vs 巴士团真实总成本；`affiliate_only`（Viator 8% 主力） |
| | 15. `/compare/china-private-guide-driver-cost/` | 包车与英文私导真实日均费用（附地接署名实况）；`inquiry_only`（零 Aff 卡片墙） |
| **`/itineraries/` (1)** | 16. `/itineraries/first-time-china-10-day-itinerary/` | 首次 10 天黄金线（全程 DIY vs 局部包车 vs 全定制算账）；`inquiry_only`（零 Aff 卡片墙） |

## 4. 明确延后至第 60–90 天二期（按真实数据启动）
* **D1 众包通关实录：** 等自然流量起量后先后台收集，单口岸满 n≥10 条（或人工整理带出处种子）再前端开放。
* **`/data/china-tour-price-gap/` 跨平台比价数据集：** 等合作地接稳定协助核价后上线，避免价格过期反噬信任。
* **2026 离境退税计算器、亲子/长辈专题页、`/tools/` 独立枢纽页、`/passport/` 与 `/routes/` pSEO 扩页。**

## 5. 验收口径（30 / 60 / 90 天）
* **30 天：** Google & Bing 收录率、CWV 全绿、无参数页泄露、全站静态构建稳定。
* **60 天：** 4 套工具使用量与 `#hash` 分享回流、GSC 长尾曝光（重点看美国护照与 240h 词簇）、Bing/Reddit 承接海南窗口成效、首批真实询单质量。
* **90 天：** 高意图页出站 CTR ≥5%；收益评估以 **“各联盟已确认佣金（非到账现金）+ 定制询单实际报价总额/成单数”** 为准，决定二期向 pSEO/Aff 还是向更多行程/小语种定制倾斜。
