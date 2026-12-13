import { supabase } from "@/integrations/supabase/client";

type Session = { access_token: string; expires_at?: number; user: { id: string } };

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
export async function invokeMalazamDownload(malzamaId: string) {
  let { data: { session } } = await supabase.auth.getSession();
  const userId = session?.user.id;
  const signedOut = { data: { error: "unauthenticated" }, error: null, signedOut: true as const };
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

  return { ...result, signedOut: false as const, userId };
}
