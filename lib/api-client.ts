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
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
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

/** Tabs share one session cookie, so only one of them may renew it at a time. */
const oneTabAtATime = <T>(task: () => Promise<T>): Promise<T> =>
  globalThis.navigator?.locks
    ? navigator.locks.request("jotloom-session", task)
    : task();

/**
 * Holds the short-lived access token in memory only. The session itself lives
 * in a cookie that scripts cannot read.
 */
export function createApiClient(
  baseUrl: string,
  onSession: (session: Session | null) => void,
) {
  let accessToken: string | null = null;
  let refreshing: Promise<Session> | null = null;

  const send = (path: string, { method = "GET", body }: RequestOptions) =>
    fetch(baseUrl + path, {
      method,
      credentials: "include",
      headers: {
        ...(body !== undefined && { "Content-Type": "application/json" }),
        ...(accessToken && { Authorization: `Bearer ${accessToken}` }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });

  function setSession(session: Session | null) {
    accessToken = session?.access_token ?? null;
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
    refreshing ??= oneTabAtATime(renew).finally(() => {
      refreshing = null;
    });
    return refreshing;
  }

  async function request<T>(
    path: string,
    options: RequestOptions = {},
  ): Promise<T> {
    if (!accessToken) await refresh();
    let response = await send(path, options);
    if (response.status === 401) {
      await refresh();
      response = await send(path, options);
    }
    return read(response);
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

  return { request, refresh, open, close, lookup };
}

export type ApiClient = ReturnType<typeof createApiClient>;
