# Explore China Trip v2.9 上线交接

2026-12-28 本地版本。30 个常规静态页加独立 404，7 个工具，询单关闭时 29 个可索引地址。只有询单接口按请求运行。本站尚未通过本文档执行生产发布。

## 发布与提交

1. 在 Cloudflare Dashboard → Workers & Pages → 目标 Pages 项目 → Settings → Variables and Secrets → Production 设置公开构建变量。将本地 `.env.local` 中的 PUBLIC_EDITOR_NAME 和 PUBLIC_EDITOR_BIO 复制到生产配置。PUBLIC_EDITOR_PROFILE 可留空，提供时必须为真实公开的 HTTPS 个人链接。留空时本地和生产均保留姓名、简介和 Person 署名，省略外链和 sameAs。本地文件已被 Git 忽略。
2. 保持 PUBLIC_INQUIRIES_ENABLED=false。未获批联盟变量留空。询单相关 D1、密钥与独立清理 Worker 按 [v2.8 说明](LAUNCH-v2.8.md) 另行核验。本次更新没有新增迁移。
3. 使用 Node 24，根目录执行 npm test、npm run build、npm run verify:site 和 npm run indexnow。最后一条默认只在本地检查 URL 与公开验证文件。生产构建命令为 npm run build:release，输出目录 dist。预览通过后再发布。
4. 核对生产首页、海南页和新规划页的状态码与 canonical，检查询单页 noindex 及 robots.txt。确认 [Search Console](https://search.google.com/search-console/) 站点所有权后提交 https://explorechinatrip.com/sitemap-index.xml 。
5. 首次发布后在对应构建目录执行 `npm run indexnow -- --submit`。脚本比对线上验证文件、站点地图、页面 canonical 和索引指令，全部通过才通知 Bing。公开验证文件需要随站点发布。不要把提交命令放在构建阶段。后续仅通知实际变更的页面。

## 首发核对

- 将 .env.example 中使用的联盟变量从本地配置同步至 Pages 构建环境。核对发布日志中的 trip、viator、gyg、airalo、klook。联盟全部缺失仍允许构建，应逐项核对。不要上传 .env.local。
- 检查 www 到主域的单跳 301 是否保留路径和查询参数。用外部邮箱实测 contact@explorechinatrip.com 收发，检查 SPF、DKIM 和 DMARC。
- 核对 /photos/shanghai.webp 和 /og/home.png 的缓存头。同名图片更新后，用户端可能保留旧图一周，紧急替换请使用新文件名。
- 默认模式下 affiliate_click 仅写入浏览器 dataLayer，可选事件统计见下方。上线时核实页面流量统计和点击事件是否分别到达后台。统计工具事件时只发送事件名、路径和预设位置编号，排除查询参数、分享片段、表单内容和用户标识。启用外部服务前同步审阅隐私政策。
- 点击率按同一时段、同一统计口径的推广点击次数除以对应页面浏览量计算。条件展示的横幅另计实际曝光。

## TODO_VERIFY

- 2027-01-02 复核微信支付跨年活动条款及个人权益。没有新的正式规则时，费用计算继续排除限时减免。
- 2027-02-01 确认白云机场实施细则，尤其是分开出票及不同承运人组合。南航示例只适用于符合条件的中转。
- 慕田峪核对公交接驳末班、前门票价、缆车与滑道现场售票和天气限制。BusDa 班次及组合价按其公开资料列示。
- 北京、上海、西安、成都、重庆、张家界各 3 条平台样本。公开起价在选择日期、人数之前取得。复采时统一出行日、人数、语言、时长、车型、接送范围、用餐、门票、税费、取消和加时条件。当地报价需另附机构、署名、报价日期和素材授权。
- 对照新版主导航、移动端表格与报价工具做浏览器验收。报价工具可试 4 人，A 为整组 0、人均 260、其他 0，B 为整组 260、人均 195、其他 0，双方总额均为 1040。B 整组改成 300 后，A 少 40。清空任一价格应停止比较。

## 本机运营台

双击根目录 Start-Admin.cmd 或执行 npm run admin，访问 http://127.0.0.1:4360/ 。独立运行，关闭终端即停止。仅监听本机，不发布到 Pages。先执行 npm run build:release，再刷新运营台。正文复核日期直接读 MDX，推广位和图片读取 dist。预览链接使用 4350 端口，可双击 Start-ExploreChinaTrip.cmd 启动。

- 内容复核列出 19 篇文章、核价备注和白云专项日期。复核后人工编辑 MDX 的 verifiedDate、dateModified、nextReviewDate 和引用，重新构建。日期按电脑本地日历判断。
- 运营台只显示聚合统计，不查询 D1、不显示访客个人资料。对账和验收清单使用当前浏览器在该端口的 localStorage，换电脑、清除站点数据或切换浏览器不会同步。月末选择月份并导出 CSV 备份。按确认佣金对账，不把点击当订单。
- 可用 npm run indexnow 检查待提交清单。只有正式域名上线并核实后才运行 npm run indexnow -- --submit。Cloudflare Dashboard → Workers & Pages → explorechinatrip → Metrics → Web Analytics 可单独启用基础访问统计，下次部署生效。启用前核对隐私政策和脚本接收的数据。
- Cloudflare 域名 → Rules → Redirect Rules 中建立 www 主机精确匹配的单条规则，目标为 https://explorechinatrip.com 加原路径，301 并保留查询字符串。先绑定主域并确认 www 走 Cloudflare 代理及有效证书。使用外部邮箱给 contact@explorechinatrip.com 发信并从该地址回复，检查送达与邮件头。

### 可选事件统计

默认不开启。若选用 Plausible，确认账户方案支持 Stats API 与自定义属性，核查数据处理协议和隐私要求后再开启。无需为了首发开通付费项目。

1. 在 Plausible 添加 explorechinatrip.com，配置 7 个同名自定义事件目标 affiliate_click、banner_view、tool_use、transit_check、calendar_export、share_open、inquiry_success，启用自定义属性 subid。pageview 使用默认页面浏览。不要额外安装自动跟踪脚本，避免重复计数。
2. Cloudflare Pages → Settings → Variables and Secrets → Production 添加 PUBLIC_PLAUSIBLE_ENABLED=true 并重新构建。程序只对正式主域上报，预览和本地仅有内存事件。点击与曝光的 subid 从预设推广位提取，不发送查询、片段、表单值、来源网址或输入内容。开启后隐私页同时显示服务说明。外部服务不可用不应阻断工具。
3. 本机 .env.local 单独添加 ECT_PLAUSIBLE_STATS_KEY，填只读报表密钥，禁止使用 PUBLIC_ 前缀，禁止放进 Pages 或仓库。重启运营台。报表请求只从本机发往 Plausible，最近 7、30 或 90 个本地日历日，按周期缓存 60 秒。核对正式站一次实际访问和校验器提交，确认报表收到数据。未配置时后台显示横线。
4. 工具使用计每次加载后的首次输入或按钮点击，日历导出指触发下载，分享指打开菜单，询单成功仅计接口返回成功。横幅曝光计按钮至少一半进入视口，每个位置每次加载计一次。使用不同统计平台时避免跨平台拼接分母。

官方参考 https://plausible.io/docs/events-api 和 https://plausible.io/docs/stats-api 。

## 本机编辑、预览与回退

1. 双击 Start-Admin.cmd 打开运营台（http://127.0.0.1:4360/），本地预览用 Start-ExploreChinaTrip.cmd 启动。运营台仅供可信个人电脑使用，禁止反向代理、端口转发或将 scripts/ops 上传成公开管理站点。
2. 文章编辑可维护现有 19 篇 MDX，也可新建文章。点击编辑后修改英文标题、摘要、正文与复核日期。正文保留导入、组件与注释，正文中的 Markdown 链接只使用 HTTPS、站内路径、锚点或邮箱。不得把商业链接直接写入 Markdown。原有文章的嵌入工具、官方来源元数据、分类及 URL 由代码管理。
3. 联盟链接列表按追踪编号管理。同一高铁或航班入口有横幅和文字两种展示，分别管理，共 27 个版本、25 个位置。修改同一商品的版本时同步检查另一版本及正文。仅替换同一平台的目的地址。Klook 和 Airalo 原始短链可留空回退环境变量。不要粘贴 API 密钥。
4. 所有启用的 /go/ 路径在构建时写入 dist/_redirects，必须带末尾斜杠，例如 /go/hotels-beijing/ 。仅使用固定 302 映射。平台要求直链时取消勾选。禁用或改直链后旧的 /go/ 地址会失效，请勿把此类短链印在长期物料上。
5. Banner 广告支持修改当前照片、标题、说明、按钮、目标网址和启用状态。交通标题保留 {from} 和 {to} 可显示用户选择的城市。建议仅用现有授权图库。停用广告只隐藏购买入口，正文里的商品说明须分别核对。
6. “存草稿”保存在当前浏览器。保存到本地会写入源文件，历史存放于 .ops-history，编辑器列出最近 30 个备份。冲突时请先保留草稿再刷新读取。点击“构建并校验”运行发布门禁、静态构建和站点检查。失败时检查启动终端，修正或恢复版本并重新构建。正式发布前另跑 npm test 和 npm run verify:site，通过后再部署 dist。保存和构建均不会自动推送生产。

配置文件 src/lib/placements.json 仅放公开推广数据。编辑器、备份和统计密钥都不进入公开站点。

## 运营台扩展

- 新建文章可在四个分类中选择。用英文填写标题、描述、速答、至少 100 字符的 Markdown 正文及一项官方来源。核查日同时用作首次发布日期，请在完成核查后填写。网址末段不能包含年份。保存后自动进入分类目录、站点地图和 llms.txt，默认无广告。复制只带入正文，复杂 MDX 区块会跳过，需要核对链接和上下文。新建文章共用一个浏览器草稿位。
- 图片素材库接受静态 JPEG、PNG、WebP，最大 8 MB、2500 万像素，旋转校正后至少 800 × 450。保存生成 WebP 和 400 像素宽缩略图，图片和署名在下次部署时全部公开，未选用的照片也会公开。只上传有商业使用权且可公开的素材，保留授权凭据。禁止上传客户资料和带密钥的链接。
- 首页管理可修改主标题、按钮和导语，调整五张轮播、六个目的地和最多三篇推荐。首页第一张轮播和文章封面分别用于对应分享图。首页独立保存最近 30 条可选历史版本。未保存时不要切换栏目。
- 发布中心只操作 Cloudflare Pages 上已有的 explorechinatrip 项目。把 CLOUDFLARE_ACCOUNT_ID 与 CLOUDFLARE_API_TOKEN 分别写入项目根目录本机 .env.ops（每行一个 KEY=value，已忽略），令牌仅授予目标账户 Pages 编辑权限。不要放进 PUBLIC_ 变量、前端、截图或版本库。刷新运营台，在发布中心确认凭据已填写。
- 先发布预览，确认 ops-preview 分支不是正式分支。预览在互联网上可访问。查看页面、分享图与跳转，再输入 explorechinatrip.com 并二次确认发布同一份 dist。预览后若本地源文件、产物、正式分支或当前线上版本改变，须重新预览。部署时不要另开构建或修改源文件。
- 发布记录保存于 .ops-history/release.json。仅在本机记录到前一个正式部署且线上版本一致时可输入 rollback explorechinatrip.com 回退。回退不修改本地文件或数据库。若上传后未取到确认记录，先到 Cloudflare Pages 控制台核实结果，避免重复发布。
