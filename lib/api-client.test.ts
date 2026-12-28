import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApiClient, type Session } from "./api-client";

const session = (token: string): Session => ({
  access_token: token,
  user: {
    id: "1",
    email: "ada@example.com",
    full_name: "Ada",
    avatar_url: null,
  },
});
const json = (body: unknown, status = 200) => Response.json(body, { status });

describe("createApiClient", () => {
  const fetchMock = vi.fn();
  const onSession = vi.fn();
  const paths = () => fetchMock.mock.calls.map(([url]) => url);

  beforeEach(() => vi.stubGlobal("fetch", fetchMock));
  afterEach(() => {
    vi.resetAllMocks();
    vi.unstubAllGlobals();
  });

  it("renews once for requests made together", async () => {
    fetchMock.mockImplementation(async (url: string) =>
      json(url.endsWith("refresh") ? session("a") : []),
    );
    const api = createApiClient("", onSession);
    await Promise.all([api.request("/notes"), api.request("/notes")]);
    expect(paths()).toEqual(["/auth/refresh", "/notes", "/notes"]);
  });

  it("renews and repeats a request whose token ran out", async () => {
    fetchMock
      .mockResolvedValueOnce(json(session("old")))
      .mockResolvedValueOnce(json({}, 401))
      .mockResolvedValueOnce(json(session("new")))
      .mockResolvedValueOnce(json(["note"]));
    const api = createApiClient("", onSession);
    await api.open("/auth/login", {});
    expect(await api.request("/notes")).toEqual(["note"]);
    expect(fetchMock.mock.lastCall?.[1].headers.Authorization).toBe(
      "Bearer new",
    );
  });

  it("logs out when the session has ended", async () => {
    fetchMock.mockResolvedValue(json({ message: "Please log in again" }, 401));
    const api = createApiClient("", onSession);
    await expect(api.refresh()).rejects.toThrow("Please log in again");
    expect(onSession).toHaveBeenCalledWith(null);
  });

  it("stays logged in when the network is down", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    const api = createApiClient("", onSession);
    await expect(api.refresh()).rejects.toThrow();
    expect(onSession).not.toHaveBeenCalled();
  });

  it("handles empty replies and lists of problems", async () => {
    const api = createApiClient("", onSession);
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await api.close();
    expect(onSession).toHaveBeenCalledWith(null);
    fetchMock.mockResolvedValueOnce(json({ message: ["Too short"] }, 400));
    await expect(api.open("/auth/signup", {})).rejects.toThrow("Too short");
  });
});
