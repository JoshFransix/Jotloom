import { oneTabAtATime } from "./locks";

const TIMEOUT_MS = 60_000;

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  avatar_url: string | null;
}

export interface Session {
  access_token: string;
  user: Profile;
}

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  /** Refuses to send as anyone else, should the session change hands. */
  as?: string;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

async function read(response: Response) {
  const text = await response.text();
  let data;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (response.ok) return data;
  const said = Array.isArray(data?.message) ? data.message[0] : data?.message;
  throw new ApiError(response.status, said || "Something went wrong");
}

/**
 * Holds the short-lived access token in memory only. The session itself lives
 * in a cookie that scripts cannot read.
 */
export function createApiClient(
  baseUrl: string,
  onSession: (session: Session | null) => void,
) {
  let accessToken: string | null = null;
  let userId: string | null = null;
  let refreshing: Promise<Session> | null = null;

  const send = (path: string, { method = "GET", body }: RequestOptions) =>
    fetch(baseUrl + path, {
      method,
      signal: AbortSignal.timeout(TIMEOUT_MS),
      credentials: "include",
      headers: {
        ...(body !== undefined && { "Content-Type": "application/json" }),
        ...(accessToken && { Authorization: `Bearer ${accessToken}` }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });

  function setSession(session: Session | null) {
    accessToken = session?.access_token ?? null;
    userId = session?.user.id ?? null;
    onSession(session);
  }

  async function renew() {
    try {
      const session: Session = await read(
        await send("/auth/refresh", { method: "POST" }),
      );
      setSession(session);
      return session;
    } catch (error) {
      // Being offline is not the same as being logged out.
      if (error instanceof ApiError && error.status === 401) setSession(null);
      throw error;
    }
  }

  function refresh() {
    // Tabs share one session cookie, so they have to renew it in turn.
    refreshing ??= oneTabAtATime("jotloom-session", renew).finally(() => {
      refreshing = null;
    });
    return refreshing;
  }

  async function request<T>(
    path: string,
    options: RequestOptions = {},
  ): Promise<T> {
    const attempt = () => {
      if (options.as && options.as !== userId) {
        throw new Error("Someone else is logged in now");
      }
      return send(path, options);
    };
    if (!accessToken) await refresh();
    let response = await attempt();
    if (response.status === 401) {
      await refresh();
      response = await attempt();
    }
    return read(response);
  }

  /** For connections that cannot renew it by themselves. */
  async function tokenFor(user: string, isExpired: boolean) {
    if (!accessToken || isExpired) await refresh();
    if (user !== userId) throw new Error("Someone else is logged in now");
    return accessToken!;
  }

  /** For signing up and logging in, before there is a session. */
  async function open(path: string, body: unknown) {
    setSession(await read(await send(path, { method: "POST", body })));
  }

  async function close() {
    await read(await send("/auth/logout", { method: "POST" }));
    setSession(null);
  }

  const lookup = async <T>(path: string): Promise<T> =>
    read(await send(path, {}));

  return { request, tokenFor, refresh, open, close, lookup };
}

export type ApiClient = ReturnType<typeof createApiClient>;
