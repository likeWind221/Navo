import { request } from "./cloud";
import type { Credentials } from "./accountPaths";
import { cloudOnly } from "./router";
import { expire } from "./session";
export type { Profile } from "./cloud";

export class AccountError extends Error {}

export class AccountBlocked extends AccountError {}

type Edit = "profile" | "emailCode" | "email" | "password";

async function protectedRequest(action: "me" | "logout" | Edit, payload?: Credentials, signal?: AbortSignal) {
  const response = await request(action, payload, signal);
  if (response.status !== 401) return response;
  const refresh = await request("refresh", undefined, signal);
  if (refresh.status === 401) return response;
  if (refresh.status !== 200) throw new Error();
  return request(action, payload, signal);
}

const invalidCode = "验证码错误或已失效，请检查邮件或重新发送。";

export async function editAccount(action: Edit, payload: Credentials & { userId: string }) {
  const { status, data } = await cloudOnly(payload.userId, signal => {
    const execute = () => protectedRequest(action, payload, signal);
    return navigator.locks ? navigator.locks.request("navo-session", { signal }, execute) : execute();
  });
  if (status === 401) expire();
  if (status === 200 && data.status === "OK") return;
  if (status === 401 || status === 403) throw new AccountError("登录状态已变化，请重新登录。");
  if (status === 429) throw new AccountError("操作过于频繁，请稍后再试。");
  const errors: Record<string, string> = {
    invalid_code: invalidCode,
    invalid_avatar: "图片无法读取，请换一张。",
    invalid_nickname: "昵称不能为空或含特殊控制字符。",
    wrong_password: "当前密码不正确。",
    same_password: "新密码不能与当前密码相同。",
    password_policy: "请使用至少 8 位、含字母和数字的新密码。",
    email_unavailable: "该邮箱无法使用，请更换邮箱。",
  };
  throw new AccountError(errors[data.detail ?? ""] ?? (status === 422 ? "请检查输入格式。" : "操作未完成，请稍后重试。"));
}

export async function mailAction(action: "code" | "reset", credentials: Credentials) {
  const { status, data } = await request(action, credentials);
  if (status === 429) throw new AccountError("操作过于频繁，请稍后再试。");
  if (status === 422) throw new AccountError("请检查邮箱格式。");
  if (status === 400) throw new AccountError(data.detail === "password_policy"
    ? "请重新获取验证码，并使用包含字母和数字的 8 位以上密码。" : invalidCode);
  if (status !== 200 || data.status !== "OK") throw new Error();
}

export async function accountAction(action: "login" | "register" | "logout" | "me", credentials?: Credentials) {
  if (action === "logout") {
    const result = await protectedRequest(action);
    if (result.status === 401 || (result.status === 200 && result.data.status === "OK")) return null;
    throw new Error();
  }
  if (action !== "me") {
    const { status, data } = await request(action, credentials);
    if (status === 429) throw new AccountError("尝试次数过多，请一分钟后再试。");
    if (status !== 200) throw new Error();
    if (data.status === "GENERAL_ERROR") throw new AccountError(invalidCode);
    if (data.status === "WRONG_CREDENTIALS_ERROR") throw new AccountError("邮箱或密码不正确。");
    if (data.status === "FIELD_ERROR") {
      throw new AccountError(data.formFields?.some(field => field.id === "password")
        ? "密码需至少 8 位，包含字母和数字。" : "请检查邮箱格式，已注册的邮箱可直接登录。");
    }
    if (data.status !== "OK") throw new Error();
  }
  const { status, data } = await protectedRequest("me");
  if (status === 401 && action === "me") return null;
  if (status === 403) throw new AccountBlocked("此账号暂不可用，请联系管理员。");
  if (status !== 200 || !data.userId || !data.email || !data.nickname) throw new Error();
  return { userId: data.userId, email: data.email, nickname: data.nickname, emailVerified: data.emailVerified === true, avatar: data.avatar ?? null };
}
