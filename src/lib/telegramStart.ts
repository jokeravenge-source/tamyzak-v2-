import { supabase } from "@/integrations/supabase/client";

type Session = { access_token: string; expires_at?: number } | null;

/**
 * A stalled connection (flaky mobile network, captive portal, backgrounded tab)
 * must never leave the "Generate connection code" button spinning forever.
 */
const CALL_TIMEOUT_MS = 12_000;

function timeoutError(): Error {
  return new Error("Telegram request timed out. Check your connection and try again.");
}

function withTimeout<T>(promise: Promise<T>, ms = CALL_TIMEOUT_MS): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(timeoutError()), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

async function callWith(session: NonNullable<Session>, body?: Record<string, unknown>) {
  return withTimeout(
    supabase.functions.invoke("telegram-start", {
      body,
      headers: { Authorization: `Bearer ${session.access_token}` },
    }),
  );
}

type CallResult = Awaited<ReturnType<typeof callWith>>;

function isUnauthorized(error: unknown): boolean {
  const status = (error as { context?: { status?: number } } | null)?.context?.status;
  return status === 401;
}

function rejected(res: { data: unknown; error: unknown }): boolean {
  return isUnauthorized(res.error) || Boolean((res.data as { signedOut?: boolean } | null)?.signedOut);
}

function asError(error: unknown): Error {
  return error instanceof Error ? error : timeoutError();
}

/**
 * Calls telegram-start only with a valid signed-in session.
 * Refreshes an expired token first. If the server still rejects the token
 * (e.g. the session was revoked elsewhere), refreshes once and retries;
 * if that fails too, reports signedOut instead of surfacing a 401 error.
 * A request that stalls or fails outright is retried once, then reported as an
 * error so the caller always stops loading instead of spinning forever.
 */
export async function invokeTelegramStart(body?: Record<string, unknown>) {
  let { data: { session } } = await supabase.auth.getSession();
  const expired = session?.expires_at ? session.expires_at * 1000 < Date.now() + 30_000 : false;
  if (!session || expired) {
    const { data } = await supabase.auth.refreshSession();
    session = data.session;
  }
  if (!session) return { data: null, error: null, signedOut: true as const };

  let res: CallResult;
  try {
    res = await callWith(session, body);
  } catch (error) {
    const { data } = await supabase.auth.refreshSession();
    if (!data.session) return { data: null, error: null, signedOut: true as const };
    try {
      res = await callWith(data.session, body);
    } catch (retryError) {
      return { data: null, error: asError(retryError), signedOut: false as const };
    }
  }

  if (rejected(res)) {
    const { data } = await supabase.auth.refreshSession();
    if (!data.session) return { data: null, error: null, signedOut: true as const };
    try {
      res = await callWith(data.session, body);
    } catch (retryError) {
      return { data: null, error: asError(retryError), signedOut: false as const };
    }
    if (rejected(res)) return { data: null, error: null, signedOut: true as const };
  }

  return { ...res, signedOut: false as const };
}
