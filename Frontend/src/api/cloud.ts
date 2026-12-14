import axios from "axios";
import { accountPaths, accountRequest, type Action, type Credentials } from "./accountPaths";

export interface Profile { userId: string; email: string; nickname: string; emailVerified: boolean; avatar: string | null }
interface Result {
  status: number;
  data: Partial<Profile> & { code?: string; status?: string; detail?: string; formFields?: { id: string }[] };
}

declare global {
  interface Window {
    navoAccount?: (action: Action, credentials?: Credentials) => Promise<Result>;
  }
}

const cloud = axios.create({
  baseURL: import.meta.env.VITE_CLOUD_URL || "http://127.0.0.1:8128",
  adapter: "fetch",
  withCredentials: true,
  fetchOptions: { redirect: "error" },
  timeout: 8000,
  validateStatus: () => true,
});

export async function request(action: Action, credentials?: Credentials, signal?: AbortSignal): Promise<Result> {
  signal?.throwIfAborted();
  if (window.navoAccount) return window.navoAccount(action, credentials);
  const { method, headers, body } = accountRequest(action, credentials);
  return cloud.request({ ...(signal && { signal }), url: accountPaths[action], method, headers, data: body, timeout: method === "POST" ? 25000 : 8000 });
}
