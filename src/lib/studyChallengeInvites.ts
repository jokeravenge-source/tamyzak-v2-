import { supabase } from "@/integrations/supabase/client";

type InviteRpc = (name: "invite_friends_to_study_challenge", args: { _challenge_id: string; _invitee_ids: string[] }) =>
  PromiseLike<{ data: string[] | null; error: { message: string } | null }>;

export function inviteToStudyChallenge(challengeId: string, inviteeIds: string[]) {
  const rpc = supabase.rpc as unknown as InviteRpc;
  return rpc.call(supabase, "invite_friends_to_study_challenge", { _challenge_id: challengeId, _invitee_ids: inviteeIds });
}

export async function notifyStudyChallengeInvitees(challengeId: string, inviteeIds?: string[]) {
  try {
    const { error } = await supabase.functions.invoke("study-challenge-notify", {
      body: inviteeIds ? { challengeId, inviteeIds } : { challengeId },
    });
    if (error) throw error;
  } catch (error) {
    console.warn("Study challenge invitations were saved, but notifications could not be delivered", error);
  }
}
