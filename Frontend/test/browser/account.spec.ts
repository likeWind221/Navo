import { expect } from "@playwright/test";
import { browserTest } from "./fixture.js";

const test = browserTest("development", { firstVisit: true });

test("恢复会话只重试一次，设置退出后清除账号信息", async ({ web: { page, url } }) => {
  let signedIn = false;
  let refreshes = 0;
  await page.route("**/navo/v1/me", route => signedIn
    ? route.fulfill({ json: { userId: "a", email: "alice@example.test", nickname: "alice" } })
    : route.fulfill({ status: 401, json: {} }));
  await page.route("**/auth/session/refresh", route => {
    refreshes++;
    signedIn = true;
    return route.fulfill({ json: {} });
  });
  await page.route("**/auth/signout", route => {
    signedIn = false;
    return route.fulfill({ json: { status: "OK" } });
  });
  await page.goto(url);
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await expect(page.getByText("alice@example.test")).toBeVisible();
  expect(refreshes).toBe(1);
  await button("跳过").click();
  await button("当前使用者").click();
  await expect(page.getByText(/alice@example.test/)).toBeVisible();
  await page.getByRole("menuitem", { name: "设置" }).click();
  await button("账号管理").click();
  await button("退出登录").click();
  await expect(button("登录 Navo")).toBeVisible();
  await expect(page.getByText(/alice@example.test/)).toHaveCount(0);
});

test("注册分步验码，发送请求不携带密码，重置后返回登录", async ({ web: { page, url } }) => {
  const email = "member@example.test";
  const password = "Example123";
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const mails: unknown[] = [];
  await page.route("**/navo/v1/account/code", route => {
    mails.push(route.request().postDataJSON());
    return route.fulfill({ json: { status: "OK" } });
  });
  await page.route("**/auth/signup", route => route.fulfill({ json: { status: "GENERAL_ERROR" } }));
  await page.route("**/navo/v1/account/reset", route => route.fulfill({ json: { status: "OK" } }));
  await page.goto(url);
  await button("注册").click();
  await page.locator("[name=email]").fill(email);
  await page.locator("[name=password]").fill(password);
  await page.locator("[name=confirm]").fill(password);
  await button("发送验证码").click();
  await expect(page.getByRole("button", { name: /秒后重发/ })).toBeDisabled();
  await page.getByLabel("邮箱验证码").fill("123456");
  await button("验证并创建账号").click();
  await expect(page.getByText(/验证码错误/)).toBeVisible();
  await button("返回修改").click();
  await button("登录").click();
  await button("忘记密码？").click();
  await button("发送验证码").click();
  await page.getByLabel("邮箱验证码").fill("123456");
  await page.locator("[name=password]").fill(password);
  await page.locator("[name=confirm]").fill(password);
  await button("确认重置密码").click();
  await expect(page.getByText(/密码已重置/)).toBeVisible();
  expect(mails).toEqual([{ email, purpose: "register" }, { email, purpose: "reset" }]);
});

test("设置可编辑昵称、恢复默认头像并复制稳定的用户 ID", async ({ web: { page, url } }) => {
  const profile = { userId: "user-a", email: "alice@example.test", emailVerified: true,
    nickname: "Alice", avatar: null as string | null };
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.route("**/navo/v1/me", route => route.fulfill({ json: profile }));
  await page.route("**/navo/v1/account/profile", route => {
    const payload = route.request().postDataJSON();
    expect(payload.userId).toBe(profile.userId);
    profile.nickname = payload.nickname;
    profile.avatar = payload.avatar;
    return route.fulfill({ json: { status: "OK" } });
  });
  await page.goto(url);
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await expect(page.getByText(profile.email)).toBeVisible();
  await button("跳过").click();
  await button("当前使用者").click();
  await page.getByRole("menuitem", { name: "设置" }).click();
  await button("账号管理").click();
  await button("复制用户 ID").click();
  await expect(page.getByText("用户 ID 已复制。")).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("user-a");
  await button("编辑资料").click();
  await page.getByLabel("昵称").fill("晨风");
  await page.getByRole("dialog").locator("input[type=file]").setInputFiles("src/assets/xiaohongshu.png");
  await button("保存资料").click();
  await expect(page.getByText("晨风", { exact: true })).toBeVisible();
  expect(profile.avatar).toBeTruthy();
  await button("编辑资料").click();
  await button("恢复默认").click();
  await button("保存资料").click();
  await expect(button("编辑资料")).toBeVisible();
  expect(profile.avatar).toBeNull();
});

test("云端断开时仍可跳过引导", async ({ web: { page, url } }) => {
  await page.route("**/navo/v1/me", route => route.abort());
  await page.goto(url);
  await expect(page.getByText(/暂时无法连接 Navo Cloud/)).toBeVisible();
  await page.getByRole("button", { name: "跳过" }).click();
  await expect(page.getByRole("button", { name: "当前使用者" })).toBeVisible();
});

for (const transport of ["Web", "Electron"]) {
  test(transport + " 切换账号后清除旧账号的编辑内容", async ({ web: { page, url } }) => {
    const first = { userId: "user-a", email: "alice@example.test", nickname: "Alice" };
    const second = { userId: "user-b", email: "bob@example.test", nickname: "Bob" };
    let current = first;
    if (transport === "Electron") {
      await page.addInitScript(({ first, second }) => {
        Object.assign(window, { navoAccount: async (action: string) => {
          if (action !== "me") throw new Error("unexpected action");
          return { status: 200, data: sessionStorage.getItem("switched") ? second : first };
        } });
      }, { first, second });
    } else {
      await page.route("**/navo/v1/me", route => route.fulfill({ json: current }));
    }
    await page.goto(url);
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    await expect(page.getByText(first.email)).toBeVisible();
    await button("跳过").click();
    await button("当前使用者").click();
    await page.getByRole("menuitem", { name: "设置" }).click();
    await button("账号管理").click();
    await button("编辑资料").click();
    await page.getByLabel("昵称").fill("旧账号草稿");
    current = second;
    await page.evaluate(() => {
      sessionStorage.setItem("switched", "1");
      window.dispatchEvent(new Event("focus"));
    });
    await expect(button("编辑资料")).toBeVisible();
    await expect(page.getByText(/alice@example.test/)).toHaveCount(0);
    await button("编辑资料").click();
    await expect(page.getByLabel("昵称")).toHaveValue(second.nickname);
  });
}

test("断网保留账号，续期失败后可明确退出到访客", async ({ web: { page, url } }) => {
  let mode = "online";
  await page.route("**/navo/v1/me", route => mode === "offline" ? route.abort() : mode === "online"
    ? route.fulfill({ json: { userId: "a", nickname: "alice", email: "alice@example.test" } })
    : route.fulfill({ status: 401, json: {} }));
  await page.route("**/auth/session/refresh", route => route.fulfill({ status: 401, json: {} }));
  await page.route("**/auth/signout", route => route.fulfill({ status: 401, json: {} }));
  await page.goto(url);
  const email = page.getByText("alice@example.test");
  await expect(email).toBeVisible();
  mode = "offline";
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(page.getByText(/暂时无法连接 Navo Cloud/).first()).toBeVisible();
  await expect(email).toBeVisible();
  mode = "expired";
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  const guest = page.getByRole("button", { name: "退出并使用访客空间" });
  await expect(guest).toBeVisible();
  await expect(email).toHaveCount(0);
  await guest.click();
  await expect(guest).toHaveCount(0);
});

for (const transport of ["Web", "Electron"]) {
  test(transport + " 身份关联冲突须主动切换，退出通知 Host", async ({ web: { page, url } }) => {
    const user = { userId: "alice", email: "alice@example.test", nickname: "Alice" };
    const challenge = "a".repeat(64);
    const code = "b".repeat(64);
    const calls: string[] = [];
    if (transport === "Electron") {
      await page.exposeFunction("capture", (action: string) => { calls.push(action); });
      await page.addInitScript(({ user, challenge, code }) => {
        Object.assign(window, {
          navoAccount: async (action: string) => ({ status: 200, data: action === "me" ? user
            : action === "link" ? { code } : { status: "OK" } }),
          navoIdentity: async (body: { action: string; replace?: boolean }) => {
            await Reflect.get(window, "capture")(body.action);
            return body.action === "prepare" ? { challenge }
              : { status: body.replace ? "authenticated" : "conflict" };
          },
        });
      }, { user, challenge, code });
    } else {
      await page.route("**/navo/v1/me", route => route.fulfill({ json: user }));
      await page.route("**/navo/v1/account/link", route => {
        expect(route.request().postDataJSON()).toEqual({ userId: user.userId, challenge });
        return route.fulfill({ json: { code } });
      });
      await page.route("**/navo/v1/identity", route => {
        const body = route.request().postDataJSON();
        calls.push(body.action);
        expect(route.request().headers()["x-navo-identity"]).toBe("1");
        if (body.action === "confirm") expect(body.code).toBe(code);
        return route.fulfill({ json: body.action === "prepare" ? { challenge }
          : { status: body.replace ? "authenticated" : "conflict" } });
      });
    }
    await page.goto(url);
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    await expect(page.getByText(user.email)).toBeVisible();
    await button("跳过").click();
    await button("当前使用者").click();
    await page.getByRole("menuitem", { name: "设置" }).click();
    await button("账号管理").click();
    await button("切换本机到当前账号").click();
    await expect(page.getByText("本机身份已关联")).toBeVisible();
    await button("退出登录").click();
    await expect.poll(() => calls.at(-1)).toBe("logout");
  });
}
