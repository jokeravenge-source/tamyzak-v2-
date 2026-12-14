import { supabase } from "@/integrations/supabase/client";

type Session = { access_token: string; expires_at?: number; user: { id: string } };

/**
 * One explicit shape for every outcome, so callers can narrow on `signedOut`
 * and then read `userId` as a real string instead of an optional value.
 */
export type MalazamDownloadResult =
  | { signedOut: true; userId: null; data: unknown; error: unknown }
  | { signedOut: false; userId: string; data: unknown; error: unknown };

async function invokeWith(session: Session, malzamaId: string) {
  return supabase.functions.invoke("malazam-download", {
    body: { malzamaId },
    headers: { Authorization: `Bearer ${session.access_token}` },
  });
}

function responseStatus(error: unknown) {
  return (error as { context?: { status?: number } } | null)?.context?.status;
}

/**
 * Invokes the protected download function with a fresh access token.
 * A tab can stay open long enough for its cached JWT to expire, so retry one
 * time after refreshing instead of showing a misleading download error.
 */
export async function invokeMalazamDownload(malzamaId: string): Promise<MalazamDownloadResult> {
  let { data: { session } } = await supabase.auth.getSession();
  const userId = session?.user.id;
  const signedOut: MalazamDownloadResult = {
    data: { error: "unauthenticated" },
    error: null,
    signedOut: true,
    userId: null,
  };
  if (!session || !userId) return signedOut;

  if (session.expires_at && session.expires_at * 1000 < Date.now() + 30_000) {
    const { data } = await supabase.auth.refreshSession();
    session = data.session;
  }
  if (!session || session.user.id !== userId) return signedOut;

  let result = await invokeWith(session, malzamaId);
  if (responseStatus(result.error) === 401) {
    const { data } = await supabase.auth.refreshSession();
    if (data.session?.user.id !== userId) return signedOut;
    result = await invokeWith(data.session, malzamaId);
    if (responseStatus(result.error) === 401) {
      return signedOut;
    }
  }

  return { data: result.data, error: result.error, signedOut: false, userId };
}
