export const accountPaths = {
  link: "/navo/v1/account/link",
  profile: "/navo/v1/account/profile",
  emailCode: "/navo/v1/account/email/code",
  email: "/navo/v1/account/email",
  password: "/navo/v1/account/password",
  code: "/navo/v1/account/code",
  reset: "/navo/v1/account/reset",
  login: "/auth/signin",
  register: "/auth/signup",
  refresh: "/auth/session/refresh",
  logout: "/auth/signout",
  me: "/navo/v1/me",
} as const;

export type Action = keyof typeof accountPaths;
export interface Credentials {
  challenge?: string;
  email?: string;
  userId?: string;
  avatar?: string | null;
  nickname?: string;
  newPassword?: string;
  password?: string;
  code?: string;
  purpose?: "register" | "reset";
}

export function accountRequest(action: Action, credentials?: Credentials) {
  const login = action === "login" || action === "register";
  return {
    method: action === "me" ? "GET" : "POST",
    headers: { rid: login ? "emailpassword" : "session", "Content-Type": "application/json" },
    body: login && credentials ? JSON.stringify({ code: credentials.code, formFields: [
      { id: "email", value: credentials.email },
      { id: "password", value: credentials.password },
    ] }) : JSON.stringify(credentials),
  };
}
