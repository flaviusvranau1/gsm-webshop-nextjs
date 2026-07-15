import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Unit tests for the Resend adapter with a mocked network + db: verifies
 * the exact wire contract (endpoint, bearer auth, payload) and the
 * fail-loud behavior. The real API is exercised at go-live smoke.
 */

const emailLogCreate = vi.fn();
vi.mock("@/lib/db", () => ({
  db: { emailLog: { create: (...args: unknown[]) => emailLogCreate(...args) } },
}));

import { resendEmailProvider } from "../real";
import { getEmailProvider } from "../index";

const message = { to: "client@example.com", subject: "Test", html: "<p>Salut</p>" };

describe("resendEmailProvider", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("RESEND_API_KEY", "re_test_123");
    vi.stubEnv("EMAIL_FROM", "GSM Shop <comenzi@nexusgsm.example>");
    fetchMock.mockReset();
    emailLogCreate.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("POSTs the message to Resend with bearer auth", async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ id: "em_1" }), { status: 200 }));

    await resendEmailProvider.send(message);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.resend.com/emails");
    expect(init.headers.Authorization).toBe("Bearer re_test_123");
    const body = JSON.parse(init.body);
    expect(body).toMatchObject({
      from: "GSM Shop <comenzi@nexusgsm.example>",
      to: message.to,
      subject: message.subject,
      html: message.html,
    });
  });

  it("journals the sent email into EmailLog (audit parity with demo)", async () => {
    fetchMock.mockResolvedValue(new Response("{}", { status: 200 }));

    await resendEmailProvider.send(message);

    expect(emailLogCreate).toHaveBeenCalledWith({
      data: { toEmail: message.to, subject: message.subject, bodyHtml: message.html },
    });
  });

  it("throws with status + detail on a rejected send, and does NOT journal", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ message: "Domain not verified" }), { status: 403 }),
    );

    await expect(resendEmailProvider.send(message)).rejects.toThrow(/Resend 403/);
    expect(emailLogCreate).not.toHaveBeenCalled();
  });

  it("factory: Resend only activates when RESEND_API_KEY exists", () => {
    expect(getEmailProvider().isDemo).toBe(false);
    vi.stubEnv("RESEND_API_KEY", "");
    expect(getEmailProvider().isDemo).toBe(true);
  });
});
