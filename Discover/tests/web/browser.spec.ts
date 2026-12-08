import { spawn } from "node:child_process";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { openLocalBrowser } from "../../scripts/web/browser.js";

vi.mock("node:child_process", () => ({ spawn: vi.fn() }));

describe("local browser handoff", () => {
  beforeEach(() => {
    vi.stubEnv("CI", undefined);
    vi.stubEnv("SSH_CONNECTION", undefined);
    vi.stubEnv("SSH_CLIENT", undefined);
    vi.stubEnv("SSH_TTY", undefined);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.clearAllMocks();
  });

  it("hands off the page URL without passing Host credentials to the opener", () => {
    vi.stubEnv("LLM_API_KEY", "not-for-the-browser");
    vi.mocked(spawn).mockReturnValue({ once: vi.fn(), unref: vi.fn() } as unknown as ReturnType<typeof spawn>);

    openLocalBrowser("http://127.0.0.1:5173/");

    const [, args, options] = vi.mocked(spawn).mock.lastCall ?? [];
    expect(args).toContain("http://127.0.0.1:5173/");
    expect(options?.env).not.toHaveProperty("LLM_API_KEY");
  });

  it("does not launch a browser from an SSH session", () => {
    vi.stubEnv("SSH_CONNECTION", "remote");
    openLocalBrowser("http://127.0.0.1:5173/");
    expect(spawn).not.toHaveBeenCalled();
  });
});
