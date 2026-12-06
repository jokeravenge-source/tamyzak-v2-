import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { loadProfileCharacter, PROFILE_CHARACTER_CHANGED } from "@/lib/profileCharacter";

export const profileCharacterKey = (userId: string) => ["profile-character", userId] as const;

export function useProfileCharacter(userId: string) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: profileCharacterKey(userId),
    queryFn: () => loadProfileCharacter(userId),
    enabled: !!userId,
  });
  useEffect(() => {
    if (!userId) return;
    const refresh = (event: Event) => {
      if ((event as CustomEvent<string>).detail !== userId) return;
      void queryClient.invalidateQueries({ queryKey: profileCharacterKey(userId), exact: true });
    };
    window.addEventListener(PROFILE_CHARACTER_CHANGED, refresh);
    return () => window.removeEventListener(PROFILE_CHARACTER_CHANGED, refresh);
  }, [queryClient, userId]);
  return query;
}
