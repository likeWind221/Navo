# Navo Cloud 技术选型与身份边界

2026-12-13 确定 **Python + FastAPI + SuperTokens + PostgreSQL** 为 `Cloud/` 的目标架构。SuperTokens 取代此前选定的 Keycloak。用户可以直接在 Navo 引导弹窗中输入邮箱和密码，客户端只访问 FastAPI 这一个云端 API 入口。

[Cloud 入口](../../Cloud/app/main.py) 与 [账号表单](../../Frontend/src/discover/Account.tsx) 已在 WT-8 接通本机开发环境，尚未部署到公网。Web、Electron 和本机 Mastra Backend 继续使用 TypeScript。

## 三个核心服务

```mermaid
flowchart TD
    Client["Web / Electron 自定义表单"] -->|HTTPS| API["FastAPI · 含 SuperTokens Python SDK"]
    API -->|内网认证请求| Core["SuperTokens Core"]
    Core -->|凭证与会话| DB[("PostgreSQL")]
    API -->|用户映射与业务数据| DB
```

只有 Cloud 应用对客户端开放。Core 和 PostgreSQL 部署在内网。本机由 Docker Compose 运行 PostgreSQL、Core 和 Mailpit，uv 在宿主机运行 FastAPI。开发环境可用 Mailpit 截获邮件，也已验证 QQ SMTP 真实投递。自动化注册联调只使用 Mailpit。

## 为什么选择 Python

Navo 需要持续改进收藏解析、分块、召回、重排序和引用质量。用 Python 实现云端业务与知识处理，可以直接复用算法评测代码和模型工具，也减少首版跨语言服务间的接口维护。在线请求和批量计算应能分别扩容。

| 组件 | 职责 |
| --- | --- |
| Python | 实现同步、知识处理、检索和评测，共用内容版本与归属规则。 |
| FastAPI | 统一接收认证与业务请求，检查账号状态和资源归属，处理同步、检索与引用返回。 |
| SuperTokens | Python SDK 在 FastAPI 内处理认证接口和会话验证。独立的 Core 管理认证身份、凭证和会话。Navo 业务表不保存密码。 |
| PostgreSQL | 已保存内部用户、身份映射和验证码。认证库与业务库共用实例，分别使用独立数据库和专用账号。收藏、行为、同步版本和知识任务待接入。 |

## FastAPI 内部如何分工

| 组件 | 在 Navo 中的用途 |
| --- | --- |
| Middleware（中间件） | 请求进入 FastAPI 时，SuperTokens SDK 接管配置范围内的认证接口，其他请求继续交给业务路由。 |
| Depends（依赖注入） | M4 在主应用注册全局依赖 `request_user`，业务 HTTP 路由默认鉴权，公开例外由 `PUBLIC_ROUTES` 声明。处理函数用 `Owner` 取得已验证的 `CurrentUser`。独立挂载的子应用须单独鉴权。 |
| Pydantic | 检查请求和响应字段的类型与格式。 |
| SQLAlchemy 2.0（ORM） | 让业务代码用 Python 对象读写 PostgreSQL，例如按当前用户查询收藏。 |
| Alembic（数据库迁移） | 记录并按版本升级 Navo 业务表结构，例如为用户表增加头像字段。Core 的内部表由 Core 自行管理。 |

## 注册、登录与恢复

1. 用户在首次引导或设置中填写邮箱和密码。Navo 在 SuperTokens 注册处理函数中校验六位邮箱验证码。通过后由 SDK 创建账号并建立会话。忘记密码时使用独立用途的验证码，更新密码并撤销所有旧会话。凭证不得写入日志。详见 [M3.1 联调说明](../../Cloud/README.md)。
2. **登录**。SDK 与 Core 完成邮箱密码认证并建立会话。客户端从 FastAPI 获取当前用户资料，回到原引导步骤。注册后需要验证邮箱时先展示验证状态。用户可以随时跳过引导。
3. **恢复**。启动时检查会话。凭证可刷新时由 SDK 恢复，失效后提示重新登录。断网时保留原本机空间并暂停同步。退出时撤销当前会话并清除本机登录凭证。
4. Web 通过独立的 Axios 实例调用 Cloud，Electron 通过受限的主进程接口访问同一组路径。两端共用 [会话逻辑](../../Frontend/src/api/auth.ts)，收到 401 时调用 FastAPI 中的 SDK 刷新会话并最多重试一次。详见 [本机联调说明](../../Cloud/README.md)。

## 从登录到检索

以下为建议的接入方式。跨端接口以[公共数据契约 v1](../specs/DiscoverContracts.md)和[离线示例](../specs/DiscoverExamples.md)为准。

1. **WT-8 验证身份**。`require_user` 通过 SDK 验证会话，用认证服务标识与 SuperTokens 用户 ID 唯一映射到稳定的 Navo `userId`。首次登录在事务中创建映射，用唯一约束避免多设备并发创建重复用户。不能仅凭邮箱相同合并账号。
2. **WT-8 提供账号归属**。检查业务账号状态后返回 `CurrentUser`。WT-4 和 WT-6 从该上下文获取用户身份，按账号限制读写范围。请求中的用户或事件归属不一致时拒绝操作。
3. **WT-4 同步收藏和行为**。登录后进入账号空间。WT-8 展示目标账号、收藏数、行为数和搜索上下文范围。仅点击「同步到当前账号」后，WT-4 复核活动账号和快照，原子变更归属并登记待传任务。跳过或关闭均不上传，设置中可重新发起。退出保留本地账号数据、暂停该账号队列并返回访客空间。切换账号时丢弃旧响应。
4. **WT-6 生成可追溯的知识**。只有当前仍收藏的正文进入知识处理。建议将耗时解析、分块和向量化放在独立 Python 工作进程，按用户、内容和版本跟踪任务。在线检索先限定账号范围，返回前复核收藏状态和版本，并附原文引用。
5. **取消收藏**。同步完成后立即排除对应内容，异步清理该用户的解析结果和索引。旧任务提交结果时必须检查当前版本与收藏状态，防止已删除内容重新出现。

来源授权、模型配置与 Navo 登录相互独立。未登录或云端不可用时保留本地能力。身份无法验证时暂停云端同步，不能将账号数据转入访客空间。

## 2026-12-14 决议 · 纯 REST 与本机 Agent 工具

首版只支持 Navo 自有客户端。Cloud 统一提供 FastAPI REST API，本机 Mastra 将云端操作封装为工具。取消原远程 MCP 方案，当前不引入 MCP Server、MCP Client、独立 OAuth 授权服务或额外 JWT 签发体系。模型密钥留在本机。工具名、权限名和接口字段待 arapaima 确认，本文不改公共契约 v1。

```mermaid
flowchart LR
    UI["Web / Electron"] -->|对话| Host["本机 Mastra"]
    UI -->|SuperTokens Session| REST["Cloud · FastAPI REST"]
    Host -->|每轮按状态筛选| Tools["可用工具"]
    Tools --> Local["本地与来源工具"]
    Tools -->|执行前复核| Client["Host Cloud Client"]
    Client -->|受限 Host 凭证| REST
    REST --> Auth["当前账号、调用方和权限"]
    Auth --> Service["Python 业务服务"]
    Service -->|资料与引用| Client
    Client -->|复核任务身份| Host
    Host -->|仅获准外发的资料| Model["用户配置的模型"]
    Model --> Host
    Host -->|回答与引用| UI
```

### 前端按业务选择请求方向

| 策略 | 适用操作 | 身份变化时的行为 |
| --- | --- | --- |
| 固定本地 | Chat、内容源、本机模型配置 | 始终走 Host。Host 按任务组合本地工具与云端能力。 |
| 固定云端 | 注册、登录、账号资料、云端知识管理 | 走 Cloud，公开接口按现有规则处理。受保护请求只允许同一身份续期重试。 |
| 按身份选择 | 同时提供访客和账号语义的业务 | 已确认访客用本地空间，已登录用账号空间。需要本机落库和队列的操作仍遵守 WT-4 同步契约。 |

会话恢复中等待确认。断网或会话失效时暂停账号操作，保留原空间，禁止将失败的云端写入改投访客空间。明确退出后才从账号返回访客空间。切换账号时取消旧请求，按身份版本丢弃迟到结果。登录本身不绑定访客历史。Web 使用独立 Axios 实例，Electron 通过主进程限定允许的操作，本机请求不携带云端凭证。

### M5 前端接入位置

- 固定本地操作直接使用 `Frontend/src/api/api.ts` 的 Axios 实例。固定云端账号操作经 `auth.ts` 和 `cloud.ts`，Web 使用独立实例，Electron 继续使用限定动作的 IPC。
- `session.ts` 提供当前页面内的身份状态和取消信号，`discover/Auth.ts` 负责恢复与窗口间通知。已知账号续期失败时保留账号标识并隐藏资料，重新登录或明确退出后恢复分流。新页面首次恢复没有历史身份标识，服务端确认无会话后按访客处理。
- `router.ts` 的 `byIdentity` 接收本地和云端两个操作，`cloudOnly` 用于预期账号明确的受保护操作。调用方将信号传给底层请求，等待返回后再展示结果。取消不能撤回服务端已经完成的写入，Electron 已发出的 IPC 只丢弃迟到结果。服务端仍须校验实际所有者。
- 验证入口为 `Frontend/test/unit/router.spec.ts` 和 `Frontend/test/browser/account.spec.ts`。尚未接入真实收藏、同步队列或远程工具。

### 已有能力和缺口

WT-8 已有 SuperTokens 登录、账号映射、REST 默认鉴权及 M5 前端分流。当前 [身份模块](../../Cloud/app/identity.py) 按浏览器会话解析账号，尚缺受限 Host 调用方。M5 身份版本只在页面内生效，Host 也需要独立跟踪任务所属账号与授权版本。

本地 dev 基线 b4dbcc5 的 `Backend/chat/turn.ts` 已按轮传入来源工具集和取消信号，`Backend/mastra/agents/agent.ts` 已有基础工具。建议在每轮组装时追加独立的云端工具集，沿用已有取消链路。即使没有登录内容源，只要满足云端条件也能检索。集成时由主控复核最新 Host 入口。

### 两类凭证和授权边界

- Web 和 Electron 通过现有 Session 登录。主控与 Host 负责人先确定可信的本机关联通道，分别覆盖 Web 和 Electron。建议 Host 发起关联，已登录页面确认，Cloud 签发短期、单次且绑定该实例持有证明的关联码。M6.1 中 Host 直接向 Cloud 兑换短期身份确认。M6.2 增加受限的随机凭证。只凭设备名、前端传来的登录标志或账号 ID 均不能完成关联。
- Host 通过统一 HTTP 客户端向指定 Cloud 服务发送 Opaque Token。凭证存入操作系统安全存储，存储不可用时暂停持久化，禁止明文回退。页面、模型、工具参数、日志和聊天记录均不接收该凭证。Host 不复制浏览器 Cookie。
- PostgreSQL 保存凭证摘要、所属账号、实例、关联会话、权限、到期和撤销状态。凭证仅在授权和关联会话有效时可轮换，轮换后旧值失效。退出、撤销、账号停用或会话失效后拒绝继续调用。离线退出先在本机停用，联网后补撤销，云端确认前不宣称已远程撤销。
- Cloud 保持默认登录、显式公开。普通受保护接口默认只接受用户会话。仅明确开放的业务接口可接受 Host，并逐次检查调用方、权限及账号状态。拒绝混用两类凭证，校验失败不切换身份重试。业务层按服务端解析的 CurrentUser 限定资源，Host 无权管理账号或自行扩大权限。

### 每轮工具选择与数据隔离

| 状态 | Agent 行为 |
| --- | --- |
| 访客、身份恢复中、账号过期或 Host 尚未关联 | 不提供云端工具定义。按本机配置和来源登录状态保留其他可用工具 |
| 已登录、凭证有效、服务可用且功能已启用 | 仅提供该账号获准的工具。登录本身不授权上传访客历史或向模型厂商发送私人片段 |
| 断网、权限撤销或调用中失效 | 暂停相关工具，明确告知无法完成指定查询。服务不可用与没有结果分别处理 |
| 切号或退出 | 取消旧任务，阻止旧工具、缓存、回答流和历史中的私人上下文进入下一账号。恢复前重新核验身份 |

每轮生成工具列表，执行前再次核对账号、权限和任务版本，结果交给模型或页面前再核对一次。云端独立鉴权。若第三方模型需要接收私人片段，提前说明发送范围并取得许可，允许关闭。未获许可时不得将片段加入提示词或历史回放。

### M6.1 · 三端身份同步实现

WT-8 分支的实现位置见 [页面联动](../../Frontend/src/api/hostIdentity.ts)、[Host 身份状态](../../Backend/mastra/identity.ts)、[本机入口](../../Backend/mastra/identityRoutes.ts) 和 [Cloud 身份关联](../../Cloud/app/link.py)。以下接口仅为分支联调，待主控同步公共契约。

1. Web 通过开发代理，Electron 通过限定主进程调用向本机 `POST /navo/v1/identity` 发送 prepare。Host 保留随机原值，只返回 SHA-256 摘要。
2. 页面以当前登录会话访问 `POST /navo/v1/account/link`，同时提交预期账号和摘要。Cloud 核对当前账号，返回 30 秒有效的一次性关联码。页面把关联码与摘要转交本机 confirm。
3. Host 向 `POST /navo/v1/host/exchange` 提交原值和关联码。Cloud 原子消费关联码，核对摘要、会话有效性和账号启用状态，返回账号 ID 与不超过 300 秒的有效期。该接口只接受独立证明，拒绝混用 Cookie 或 Authorization。M6.2 同时向 Host 返回凭证，页面只接收状态。
4. 页面恢复会话、窗口聚焦、重新联网及已知账号在线时每两分钟复核。M6.2 起 Host 重启先独立复核加密凭证，无有效凭证时再由页面关联。Host 断开不阻断网页登录。账号管理中可重试关联，账号冲突时需明确选择切换。
5. 本机消费者读取 `hostIdentity.current()` 得到只读状态、账号、版本与取消信号。通过 `subscribe` 监听变更。身份变化会取消旧信号，当前 Chat 已接入取消。相同账号正常续期不打断任务。仅 authenticated 状态代表验证有效，其他状态中保留的 userId 仅用于辨认原空间。

开发配置沿用 127.0.0.1，Web 代理和 Electron 主进程通过 NAVO_HOST_URL 指定 Host，Host 和 Electron 主进程通过 NAVO_CLOUD_URL 指定 Cloud。Web 的 Cloud 地址使用 VITE_CLOUD_URL。默认 Host 端口 4111，Cloud 端口 8128。

限制包括单进程 Cloud 内存票据、单 Host 活动账号。本阶段不迁移历史数据。身份变化会触发取消，M6.3 起 Chat 新建账号会话按账号区分，旧数据保留原归属。WT-4 不可仅凭前端声明或已过期状态切换归属。多人或多实例部署前应使用共享的原子消费存储并完成真实联验。

### M6.2 · Host 凭证和 Cloud Client

- [Cloud 鉴权](../../Cloud/app/credentials.py) 使用迁移 004 创建的 host_credentials。每个 Host 实例与登录会话组合保留一份有效凭证。Cloud 存储 SHA-256 摘要，重新关联会替换旧值。凭证最长 24 小时，受原会话有效期限制。每次请求检查账号、权限、会话和凭证有效期。
- 首版只签发 identity:read，开放 POST /navo/v1/host/session、/navo/v1/host/rotate 和 /navo/v1/host/revoke。增加业务能力时需明确登记 HOST_ROUTES、完成用户授权并分配相应权限。当前不授予知识读取、同步或账号修改权。
- [本机客户端](../../Backend/mastra/cloud.ts) 复用模型密钥保护模块，Windows 默认 DPAPI，配置 NAVO_MODEL_MASTER_KEY 时使用 AES-256-GCM，其他平台需显式配置该密钥。默认文件为 ~/.navo/mastra/host.enc。多工作区独立运行时分别设置 NAVO_HOST_CREDENTIALS 文件路径。每个文件只供一个 Host 使用。不可解密时不恢复账号，不回退到明文。
- Host 启动、每两分钟复核，在凭证签发 12 小时后尝试轮换。退出时本机立即停用，待撤销凭证加密保存并在联网后重试。云端会话已撤销时旧凭证无法通过验证。页面仍沿用 M6.1 重新关联机制。凭证过期后需有效页面会话重新关联。
- 工具从 Backend/mastra/identity.ts 导入 cloudClient，调用 cloudClient.post(path, body, signal)。只允许固定 Cloud 来源下的业务路径，超时 6.5 秒。调用方传任务取消信号并校验返回数据，禁止将凭证传入工具。身份变化会取消请求并拒绝迟到响应。业务写入不自动重试。
- 验证入口为 [真实数据库及 Core 测试](../../Cloud/tests/test_credentials.py) 和 [本机存储与恢复测试](../../Backend/tests/cloud.spec.ts)。云端测试需 NAVO_TEST_HOST=1，使用临时会话，不通过邮件注册。

### M6.3 · 统一 API 入口和每轮工具清单

[Cloud/app/api.py](../../Cloud/app/api.py) 是 REST 路由与访问策略入口。系统、邮件、账号、Host 关联和凭证模块由 register_api 集中挂载。登录注册等 SuperTokens 内建接口在 AUTH_PATHS 声明，交给 SDK 中间件处理。新增业务模块保留各自的完整路径、参数校验和业务实现，在 register_api 注册一次。启动时核对重复路由与策略引用。默认只接受浏览器会话，公开访问显式登记 PUBLIC_ROUTES。需要允许 Host 时单独登记 HOST_ROUTES 和权限，并在授权流程中授予相应权限。Host 管理路径只接受 Host 凭证，兑换走独立证明。账号管理路径禁止开放给 Host。

[本机工具入口](../../Backend/mastra/tools/available.ts) 中的 tools 供业务工作区注册 ToolSpec。每轮 [Chat](../../Backend/chat/turn.ts) 将可用工具交给 Mastra。基础 normalize 独立保留。来源工具按授权来源 ID 筛选，云端工具要求已验证身份、服务端返回对应权限、功能开启且允许将结果交给当前模型。执行前、返回前复核条件及取消信号。业务实现必须使用该轮 signal，校验返回结构，禁止传入用户指定的账号标识。演示工具只在测试内注入。与 dev 的 ff5e26a 集成后，Chat 按用户选择及来源授权状态挂载 discovery 工具集，保留历史候选和引用逻辑。

[本机 Chat 路由](../../Backend/chat/routes.ts) 对账号空间校验本机生成的随机会话标识。关联成功后页面仅在内存保留它，Chat 请求通过 X-Navo-Chat 发送。此值不能访问 Cloud。访客沿用 navo-local，账号使用 account 加稳定 UUID。创建、列表、历史读取和发送均受空间约束。切号时取消请求、清除消息和草稿并重新加载侧栏。旧版 navo-local 历史没有可信作者信息，保留原位置且不自动归属或上传。不能将历史存储中的旧记录视为已按账号隔离。

### M6.4 · 离线数据与真实认证联验

1. 仅在本机测试库运行。Cloud 迁移到 004 后，在 Backend 目录设置 NAVO_TEST_HOST=1，执行 `pnpm exec vitest run tests/linked.spec.ts`。[联调用例](../../Backend/tests/linked.spec.ts) 启动[临时 FastAPI 进程](../../Cloud/tests/host_fixture.py)，使用两个临时 SuperTokens 会话和 PostgreSQL 账号、真实 Host Cloud Client、Mastra 与模拟模型。检查模型看见的工具、固定引用、空结果、切号和旧任务失效。测试进程退出时撤销会话并清理临时账号。正式应用不挂载 demo/search。
2. Frontend 目录执行 `pnpm build` 后运行 `node test/identityDesktop.mjs`。[界面用例](../../Frontend/test/identityDesktop.mjs) 使用本机模拟 HTTP 服务、Chromium 和真实 Electron 主进程及预加载桥接，在 1920 × 1080 验证账号切换清除旧标题和正文。该用例通过 Vite 加载页面，未覆盖打包后 file 协议的 Host 路由。
3. 两组检查分别覆盖服务链路和界面。主控仍需在合并后的 dev 进行完整真实客户端验收。未调用任何内容平台、真实邮箱或外部模型。

### M6 骨架交付顺序与验收

下表供 arapaima 纳入[统一计划](../Plan.md)，分工为建议。M6 不依赖真实收藏数据、向量库或检索算法。

| 阶段与协作方 | 用户可获得的能力 | 完成标准 |
| --- | --- | --- |
| M6.1 · WT-8 三端身份同步 | 登录、退出、切号及恢复后，Host 能识别经过验证的活动账号 | 关联码不可重放或跨实例使用。冲突需明确切换，失效、断网和迟到响应不恢复旧身份。真实 Web 与 Electron 联验待主控安排 |
| M6.2 · Host 负责人、WT-8 | 本机可代表登录用户调用获准的业务接口 | 验证安全存储、重启恢复、轮换撤销、超时取消、停用拒绝及账号管理接口拒绝 Host 凭证 |
| M6.3 · Host 负责人、WT-8 | Agent 仅看到当前可用的工具 | 用模拟模型检查实际收到的工具清单。覆盖访客、仅来源登录、仅云端登录、两者都有、权限关闭和断网。生成中退出后旧调用无法执行 |
| M6.4 · 主控协调联验 | 新业务可独立接入一次受保护的工具调用 | 用仅测试环境可见的只读工具和 REST 样例贯通真实鉴权、Host、模拟模型和结果展示。A 发起后切到 B，延迟返回的 A 数据不进入 B 的页面、模型或历史。验证空结果、超时、取消和拒绝访问，正式环境无测试入口 |

### 交给业务工作区的接入材料

M6 交付可复用的 Cloud 权限校验入口、Host 请求客户端、每轮工具筛选入口，以及一组可运行的双账号样例和错误用例。样例只返回按账号隔离的固定资料及引用，不占用正式检索路径。新工具接入时无需改登录、凭证或切号逻辑。

1. **主控**在三端集成前协调关联流程、单个 Host 遇到多个窗口不同账号时的归属规则、权限和错误语义。建议首版每个 Host 同时只绑定一个活动账号，冲突时暂停云端能力并要求明确切换。M6.2 可先用固定响应与云端并行开发。
2. **WT-4**提供用户确认后的收藏状态、版本和取消传播，继续独立负责同步队列。Host 授权不能触发访客历史绑定。
3. **WT-6 与指定的 Host 工具工作区**在骨架通过后分别实现检索 REST API 和 Mastra 工具。约定查询、结果上限、稳定文档与片段标识、标题和原文链接，不接收模型指定的账号。工具声明需要的权限和外发条件，使用统一客户端并传递取消信号。WT-6 负责算法、账号过滤及返回前的收藏版本复核。
4. **主控**用同一套样例验收业务接入，追加真实收藏取消后不可召回、跨账号不可见及引用可追溯检查。具体算法与工具的开发由对应工作区排期。

## 尚未定案的组件

PostgreSQL 保存业务事实。检索索引可以重建。后续用同一批授权样本比较召回质量、引用准确率、检索延迟、删除生效时间和运维成本，再决定向量索引、关键词检索、重排序模型及任务队列。pgvector、Milvus、Neo4j 和独立模型服务均未列为首版必装依赖。

## 交接给 arapaima

- 统一确认 Host 与 Cloud 的 REST 凭证关联、工具入参、引用标识、错误与取消语义。由主控同步公共契约、离线示例与总计划。WT-8 不自行新增共享路由或变更访客绑定规则。

- [系统设计](../SystemDesign.md) 的目标架构表建议将 Cloud 行更新为「Python + FastAPI 统一提供云端 API，SuperTokens 管理身份和会话，PostgreSQL 保存认证及业务数据。知识处理由 Python 异步执行。」保留当前骨架说明直到迁移完成。
- [文档索引](../README.md) 建议在核心文档区添加「Cloud 技术选型与身份边界」，相对路径为 `Notes/CloudArchitecture.md`。
- 迁移时由主控协调 Cloud 验证入口、CI、启动说明和代码地图。现有[开发待办](../Plan.md)中 WT-8、WT-4、WT-6 的功能验收目标保持不变。
