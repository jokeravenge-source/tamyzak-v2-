import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

// Fail closed; never infer admin privileges from local storage or moderator status.
export function useGalaxyAdmin(userId: string | null | undefined) {
  const query = useQuery({
    queryKey: ["galaxy-admin-only", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data: user, error: authError } = await supabase.auth.getUser();
      if (authError || !userId || user.user?.id !== userId) return false;
      const { data, error } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
      if (error) throw error;
      return data === true;
    },
    staleTime: 0,
    refetchOnWindowFocus: "always",
    retry: false,
  });
  return { allowed: !!userId && query.isSuccess && !query.isError && query.data === true, checking: !!userId && query.isPending };
}
