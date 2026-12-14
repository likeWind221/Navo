# Cloud 本机开发

在 Cloud 目录运行 `uv run --locked python dev.py`。需要 uv、Python 3.12（uv 可安装）和已运行的 Docker Desktop Linux 引擎。脚本启动 PostgreSQL 与 SuperTokens Core，应用数据库迁移并在本机运行 FastAPI。修改 app 下的文件会自动重载。Ctrl+C 停止 API，`docker compose stop` 停止基础服务并保留数据。

仅用于本机开发，数据库与 Core 绑定 127.0.0.1 的 55438 和 53568 端口，使用公开的开发凭证。禁止直接部署到公网。默认 Web 来源为 http://127.0.0.1:5188 。API 的 DATABASE_URL、CORE_URL、CORE_KEY、API_ORIGIN、WEB_ORIGIN 可用环境变量覆盖。dev.py 面向默认本机端口。

## 验证

- `uv run --locked pytest -q` 运行离线测试。设置 PowerShell 环境变量 `$env:NAVO_TEST_DB=1` 和 `$env:NAVO_TEST_LIVE=1` 后在本机服务运行时执行同一命令，验证并发建号、停用、注册、刷新与撤销。联调会在开发库留下随机 example.test 测试账号。
- `uv run --locked alembic check` 核对业务表。迁移只面向 navo 数据库。tokens 库由 Core 管理。
- 兼容 pnpm dev、typecheck、test、build，运行环境需提供 uv。build 编译检查 Python 源码。
- http://127.0.0.1:8128/health 检查数据库和 Core。/docs 展示 FastAPI 路由。SDK 中间件处理的认证路径不会自动出现在文档里。

## M4 云端接口的身份边界

业务 HTTP 路由通过主应用或其 include_router 注册。应用级依赖 request_user 默认要求有效会话，向 SuperTokens 核验后解析启用中的 Navo 账号。同一次请求复用解析结果。新增接口即使省略用户参数，也会执行鉴权。独立挂载的子应用、原生中间件和框架自带的开发文档不经过该依赖。

只有公开业务入口需要在 [统一 API 入口的 PUBLIC_ROUTES](app/api.py) 中显式登记 HTTP 方法与完整路由路径，并更新[权限回归测试](tests/test_identity.py)。当前允许 GET /health、POST /navo/v1/account/code 和 POST /navo/v1/account/reset。后两项仍检查请求头、限流和各自的验证条件。/auth 下的登录、注册、退出和续期由 [入口中间件](app/main.py) 限定路径和方法，再交给 SuperTokens 处理。

### 新业务如何使用账号

1. 从 app.identity 引入 Owner，在处理函数声明参数 `user: Owner`，获取请求内的 CurrentUser。缺少有效会话返回 401，账号停用返回 403。
2. 用 `user.userId` 写入归属字段。读取、修改和删除时同时按资源 ID 与当前用户 ID 限定数据库查询。默认鉴权不会自动过滤数据行。
3. 若页面操作携带原账号 ID，先调用 `user.require_owner(payload.userId)`。切换账号后旧表单返回 403，客户端不能用该参数选择写入账号。参考 [profile.py](app/profile.py)。
4. Web 和 Electron 共用账号请求定义。401 最多续期重试一次，保留原目标账号。403 不重试。云端不可用时保留本地功能。访客历史必须等用户明确确认绑定后才能上传。

运行 `uv run --locked pytest -q tests/test_identity.py` 可离线验证默认策略与账号归属。真实注册联调只在使用本机 Mailpit 的环境运行，启用 QQ SMTP 时不要设置 NAVO_TEST_LIVE。

## M3.2 个人资料与账号安全

从设置的账号管理进入。四个 POST 接口均需当前会话、rid 和当前页面读取的 userId。服务端从会话确定账号，并比较 userId，防止旧页面修改刚切换的另一个账号。

- /navo/v1/account/profile 接收 nickname 和 avatar。昵称最多 32 个字符。头像为 Base64 图像数据，传 null 恢复默认。客户端从不超过 5 MB 的 JPG、PNG 或 WebP 图片居中裁剪。服务端重新编码为 192 × 192 JPEG，随 /navo/v1/me 返回。
- /navo/v1/account/email/code 向目标 email 发送换绑验证码。/navo/v1/account/email 需要目标 email、当前 password 和 code。旧账号可以填写当前邮箱完成验证。
- /navo/v1/account/password 需要当前 password 和 newPassword。密码和邮箱更新后均撤销账号会话。用新凭证重新登录，原 userId 保持不变。
- SuperTokens 与业务库分别提交更新。生产部署前还需处理认证服务成功后业务库提交失败的补偿和审计。

## M3.1 邮箱验证和找回密码

默认通过 127.0.0.1:51028 投递到本机 Mailpit，在 http://127.0.0.1:58028 查看。所有测试身份共用收件箱，仅用测试账号和独立测试密码。

### QQ 邮箱发信

在已被 Git 忽略的 `Cloud/.env` 填写以下配置并重启 Cloud。环境变量优先于文件。授权码保存在本机明文文件中，避免分享或打包该文件。

```ini
SMTP_HOST=smtp.qq.com
SMTP_PORT=465
SMTP_SECURITY=ssl
SMTP_USERNAME=发件邮箱地址
SMTP_PASSWORD=SMTP授权码
```

发件人默认使用 Navo 和登录邮箱。注册、密码重置、换绑邮件均会真实投递。支持校验证书的 SSL 和 STARTTLS，明文模式仅限本机免认证服务。真实 SMTP 禁止投递到 `.test`。运行联调测试前，临时移除上述配置和对应环境变量并重启 Cloud，恢复默认 Mailpit。

- 向 POST /navo/v1/account/code 提交 email 和 purpose。注册用 register，重置用 reset。每个邮箱每个用途 60 秒后可重发。每个 IP 每分钟最多请求 10 次发信，IP 限制仅在当前进程有效。
- 注册时在下方 signup 的 JSON 顶层额外提供字符串 code，保留前导零。GET /navo/v1/me 的 emailVerified 表示 Navo 是否验证过该邮箱。旧账号可退出后走忘记密码流程完成验证。
- 向 POST /navo/v1/account/reset 提交 email、code 和 password。两个新接口均需 rid 请求头。重置码只对发信时已有的账号有效。成功后撤销该账号全部会话，用户重新登录。
- 六位验证码 10 分钟有效，重发替换旧码。连续 5 次错误或一次正确校验后失效。数据库只保存验证码的 HMAC 摘要。未配置 CODE_SECRET 时服务重启会使待用验证码失效。多进程部署前须配置统一的随机密钥与共享限流存储。

## 账号调用顺序

1. POST /auth/signup 或 /auth/signin，使用 JSON、rid 请求头 emailpassword，浏览器允许携带 Cookie。请求体形如 `{"formFields":[{"id":"email","value":"me@example.test"},{"id":"password","value":"<password>"}]}`。必须检查响应 status 是否为 OK。注册和登录按来源 IP 合计限每分钟 20 次，限额仅在当前进程有效。
2. GET /navo/v1/me 获取 userId、email 和 nickname。默认昵称取邮箱 @ 前的部分。首次访问受保护接口时创建业务账号。认证响应中的用户标识仅属于 SuperTokens。业务路由使用 Depends(require_user)，按 CurrentUser.userId 约束查询与写入，传入的账号归属需调用 require_owner 复核。未登录返回 401，账号停用或归属不符返回 403。服务不可用时暂停同步。
3. POST /auth/session/refresh 刷新，POST /auth/signout 退出当前设备，两个请求均携带 Cookie 与 rid 请求头 session。刷新成功返回 HTTP 200 和空对象，客户端只重试一次原请求。登录本身不会上传访客数据。

## M2 客户端联调

在 Frontend 目录执行 `pnpm exec vite --host 127.0.0.1 --port 5188 --strictPort`，打开 http://127.0.0.1:5188/?guide=1 。使用本地示例和独立测试邮箱即可检查注册、退出和重新登录。切换 Web 端口时同步更新 Cloud 的 WEB_ORIGIN。使用 127.0.0.1 时请保持网页与 API 主机名一致。模型和聊天仍依赖独立的本机 Host。

Web 使用 VITE_CLOUD_URL，Electron 主进程使用 NAVO_CLOUD_URL，均默认连接 http://127.0.0.1:8128 。Electron 用独立的持久化分区保存 Cookie，渲染进程只能调用预定义账号操作。Web 的 Host 请求显式省略凭证。浏览器 Cookie 按主机和路径匹配，本机同一主机不同端口仍可能收到 Cookie，开发时只使用测试账号。
