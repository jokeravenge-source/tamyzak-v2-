import { isStudentCharacterShown } from "@/lib/studentCharacterVisibility";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import AccountCenter from "./AccountCenter";
import type { CharacterTraits } from "@/components/CharacterAvatar";

const api = vi.hoisted(() => ({
  details: vi.fn(),
  pending: false,
  gender: null as string | null,
  update: vi.fn(),
  rpc: vi.fn(),
  saveError: false,
  character: {} as Partial<CharacterTraits>,
  user: { id: "student", email: "student@example.test" } as { id: string; email: string } | null,
  userError: false,
}));
vi.mock("@/hooks/useSubscription", () => ({ useSubscription: () => ({ isPremium: false }) }));
vi.mock("@/components/ProfileDetailsCard", () => ({ default: (props: unknown) => {
  api.details(props); return <section aria-label="Profile editor"><button>Save profile</button></section>;
} }));
vi.mock("@/components/ThemePicker", () => ({ ThemePicker: () => null }));
vi.mock("@/components/ReferralCard", () => ({ ReferralCard: () => null }));
vi.mock("@/components/TelegramLinkCard", () => ({ TelegramLinkCard: () => null }));
vi.mock("@/components/PushNotificationsCard", () => ({ PushNotificationsCard: () => null }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  auth: {
    getUser: async () => {
      if (api.userError) throw new Error("network failed");
      return { data: { user: api.user } };
    },
  },
  rpc: (name: string, args?: { access_code: string }) => args ? api.rpc(name, args) : api.rpc(name),
  from: (table: string) => {
    let updatedCharacter: Partial<CharacterTraits> | undefined;
    const query = { select: () => query, eq: () => query, order: () => query, limit: () => query,
      update: (patch: { character?: Partial<CharacterTraits> }) => { api.update(patch); updatedCharacter = patch.character; return query; },
      single: async () => {
        if (api.saveError) return { data: null, error: new Error("save rejected") };
        if (updatedCharacter?.variant === 18) {
          api.character = { ...updatedCharacter, champagneGownUnlocked: true };
          return { data: { user_id: "student", character: api.character }, error: null };
        }
        if (updatedCharacter?.variant === 29) {
          api.character = { ...updatedCharacter, spaceCrownUnlocked: true };
          return { data: { user_id: "student", character: api.character }, error: null };
        }
        return { data: { user_id: "student" }, error: null };
      },
      maybeSingle: async () => {
        if (table === "profiles") {
          if (updatedCharacter && api.saveError) return { data: null, error: new Error("save rejected") };
          if (updatedCharacter) api.character = updatedCharacter;
          return { data: { display_name: "Student", gender: api.gender, character: api.character }, error: null };
        }
        return { data: api.pending ? { id: "request", requested_name: "Requested name" } : null, error: null };
      },
    };
    return query;
  },
} }));
beforeEach(() => {
  vi.clearAllMocks(); api.pending = false; api.gender = null; api.saveError = false; api.userError = false;
  api.user = { id: "student", email: "student@example.test" }; localStorage.clear();
  api.character = { variant: 1, pets: ["cat"] };
  api.rpc.mockImplementation(async (name: string) => ({ data: name === "character_unlock_status" ? { user_id: "student", unlocked: ["koki"] } : { lifetime_points: 0 }, error: null }));
});
afterEach(cleanup);

it("restores the profile editor in Account Center for a free student", async () => {
  render(<AccountCenter language="en" onBack={() => {}} />);
  expect(await screen.findByRole("region", { name: "Profile editor" })).toBeInTheDocument();
  expect(api.details).toHaveBeenCalledWith({ userId: "student", language: "en" });
});

it("keeps profile editing and general settings in separate tabs without losing edits", async () => {
  const onChangeLanguage = vi.fn();
  render(<AccountCenter language="en" onBack={() => {}} onChangeLanguage={onChangeLanguage} />);
  const tabs = within(screen.getByRole("tablist", { name: "Settings" }));
  const profileTab = tabs.getByRole("tab", { name: "Character & profile" });
  const generalTab = tabs.getByRole("tab", { name: "General settings" });

  expect(profileTab).toHaveAttribute("aria-selected", "true");
  const profile = within(screen.getByRole("tabpanel", { name: "Character & profile" }));
  const input = await profile.findByRole("textbox", { name: "Display name" });
  const editor = profile.getByRole("region", { name: "Profile editor" });
  expect(profile.getByText("Customize your character")).toBeVisible();
  expect(screen.queryByRole("tabpanel", { name: "General settings" })).not.toBeInTheDocument();
  fireEvent.change(input, { target: { value: "Draft name" } });

  fireEvent.mouseDown(generalTab, { button: 0, ctrlKey: false });
  const general = within(screen.getByRole("tabpanel", { name: "General settings" }));
  expect(generalTab).toHaveAttribute("aria-selected", "true");
  expect(screen.queryByRole("textbox", { name: "Display name" })).not.toBeInTheDocument();
  fireEvent.click(general.getByText("App & study settings"));
  fireEvent.click(general.getByRole("button", { name: /Change language/ }));
  expect(onChangeLanguage).toHaveBeenCalledOnce();

  fireEvent.mouseDown(profileTab, { button: 0, ctrlKey: false });
  expect(input).toBeVisible();
  expect(input).toHaveValue("Draft name");
  expect(screen.getByRole("region", { name: "Profile editor" })).toBe(editor);
});

it("shows the student's actual points, streak, and progress to the next rank", async () => {
  api.rpc.mockResolvedValueOnce({ data: { lifetime_points: 3319, current_streak: 6 }, error: null });
  const onNav = vi.fn();
  render(<AccountCenter language="en" onBack={() => {}} onNav={onNav} />);

  const overview = within(await screen.findByRole("region", { name: "Student" }));
  expect(overview.getByText("3,319")).toBeVisible();
  expect(overview.getByText("6")).toBeVisible();
  expect(overview.getByText("Diamond")).toBeVisible();
  expect(overview.getByRole("progressbar", { name: "Progress to the next rank" })).toHaveAttribute("aria-valuenow", "43");
  expect(overview.getByText("1,681 points to Royal")).toBeVisible();

  fireEvent.click(overview.getByRole("button", { name: "Leaderboard" }));
  expect(onNav).toHaveBeenCalledWith("leaderboard");
});

it("keeps bio editing available while a display name change awaits approval", async () => {
  api.pending = true;
  render(<AccountCenter language="ar" onBack={() => {}} />);
  expect(screen.getByRole("tab", { name: "الشخصية والملف الشخصي" })).toHaveAttribute("aria-selected", "true");
  expect(screen.getByRole("tab", { name: "الإعدادات العامة" })).toBeVisible();
  expect(await screen.findByRole("button", { name: "Save profile" })).toBeEnabled();
  expect(screen.getByDisplayValue("Student")).toBeDisabled();
  expect(api.details).toHaveBeenCalledWith({ userId: "student", language: "ar" });
});

it("saves Koki atomically with her gender and preserves existing character options", async () => {
  api.gender = "male";
  render(<AccountCenter language="en" onBack={() => {}} />);
  fireEvent.click(await screen.findByText("Customize your character"));
  fireEvent.click(await screen.findByRole("button", { name: "Use Koki" }));
  await waitFor(() => expect(api.update).toHaveBeenCalledWith(expect.objectContaining({
    gender: "female", character: expect.objectContaining({ variant: 16, pets: ["cat"] }),
  })));
  expect(await screen.findByRole("button", { name: "Koki is your current character" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Male" }));
  await waitFor(() => expect(api.update).toHaveBeenLastCalledWith(expect.objectContaining({
    gender: "male", character: expect.objectContaining({ variant: 1, pets: ["cat"] }),
  })));
});

it("does not display Koki as saved when the profile update is rejected", async () => {
  api.gender = "male";
  api.saveError = true;
  render(<AccountCenter language="en" onBack={() => {}} />);
  fireEvent.click(await screen.findByText("Customize your character"));
  fireEvent.click(await screen.findByRole("button", { name: "Use Koki" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Could not save the character");
  expect(screen.queryByRole("button", { name: "Koki is your current character" })).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Use Koki" })).toBeEnabled();
});

it("saves Christmas clothing without replacing the student's hat or character", async () => {
  api.gender = "female";
  api.character = { variant: 16, hat: "santa", pets: ["cat"] };
  const { container } = render(<AccountCenter language="en" onBack={() => {}} />);
  fireEvent.click(await screen.findByText("Customize your character"));

  expect(screen.getByRole("button", { name: "Match the theme" })).toHaveAttribute("aria-pressed", "true");
  const coat = screen.getByRole("button", { name: "Elf jacket" });
  fireEvent.click(coat);
  await waitFor(() => expect(coat).toBeEnabled());
  expect(coat).toHaveAttribute("aria-pressed", "true");
  expect(api.update).toHaveBeenLastCalledWith({ character: expect.objectContaining({
    variant: 16, hat: "santa", pets: ["cat"], winterOutfit: "elf",
  }) });
  expect(container.querySelector('.character-outfit-layer[data-winter-outfit="elf"]:not([data-winter-theme-only])')).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Original outfit" }));
  await waitFor(() => expect(coat).toBeEnabled());
  expect(container.querySelector(".character-outfit-layer")).not.toBeInTheDocument();
  expect(api.update).toHaveBeenLastCalledWith({ character: expect.objectContaining({ winterOutfit: "regular", hat: "santa" }) });
});

it("lets a free student equip, adjust, and remove the Christmas hats", async () => {
  api.gender = "male";
  api.character = { variant: 17, chain: "gold", pets: ["cat"] };
  const { container } = render(<AccountCenter language="en" onBack={() => {}} />);
  fireEvent.click(await screen.findByText("Customize your character"));
  fireEvent.click(screen.getByRole("button", { name: "Hats" }));

  const santa = screen.getByRole("button", { name: "Santa hat" });
  fireEvent.click(santa);
  expect(santa).toHaveAttribute("aria-pressed", "true");
  expect(container.querySelector('[data-avatar-accessory="santa"]')).toBeInTheDocument();
  expect(api.update).toHaveBeenLastCalledWith({ character: expect.objectContaining({ variant: 17, hat: "santa", chain: "gold", pets: ["cat"] }) });

  const elf = screen.getByRole("button", { name: "Christmas elf hat" });
  fireEvent.click(elf);
  expect(elf).toHaveAttribute("aria-pressed", "true");
  expect(santa).toHaveAttribute("aria-pressed", "false");
  expect(container.querySelector('[data-avatar-accessory="elf"]')).toBeInTheDocument();
  expect(api.update).toHaveBeenLastCalledWith({ character: expect.objectContaining({ variant: 17, hat: "elf" }) });

  fireEvent.click(screen.getByRole("button", { name: "Adjust accessories" }));
  const dialog = within(screen.getByRole("dialog", { name: "Adjust accessories" }));
  expect(dialog.getByRole("combobox", { name: "Accessory" })).toHaveValue("elf");
  expect(dialog.getByRole("option", { name: "Christmas elf hat" })).toBeInTheDocument();
  fireEvent.click(dialog.getByRole("button", { name: "Cancel" }));

  fireEvent.click(screen.getByRole("button", { name: "None" }));
  expect(container.querySelector('[data-avatar-accessory="elf"]')).not.toBeInTheDocument();
  expect(api.update).toHaveBeenLastCalledWith({ character: expect.objectContaining({ variant: 17, hat: null, chain: "gold" }) });
});

it("previews adjustments locally and saves or resets them for only the selected accessory and character", async () => {
  api.gender = "female";
  const otherFit = { x: 2, y: 3, scale: 90, rotation: 4 };
  api.character = {
    variant: 16, hat: "red-cap", chain: "gold", pets: ["cat"],
    accessoryFits: { "female:6": { "red-cap": otherFit }, "female:16": { "gold-chain": otherFit } },
  };
  render(<AccountCenter language="en" onBack={() => {}} />);
  fireEvent.click(await screen.findByText("Customize your character"));
  fireEvent.click(screen.getByRole("button", { name: "Adjust accessories" }));
  const dialog = within(screen.getByRole("dialog", { name: "Adjust accessories" }));
  expect(dialog.getByRole("combobox", { name: "Accessory" })).toHaveValue("red-cap");
  const preview = dialog.getByRole("group", { name: "Character preview" });
  const cap = preview.querySelector('[data-avatar-accessory="red-cap"]');
  expect(cap).toHaveStyle({ left: "49%" });
  fireEvent.change(dialog.getByRole("slider", { name: "Horizontal" }), { target: { value: "6" } });
  expect(cap).toHaveStyle({ left: "55%" });
  expect(api.update).not.toHaveBeenCalled();
  fireEvent.click(dialog.getByRole("button", { name: "Save fit" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(api.character.pets).toEqual(["cat"]);
  expect(api.character.accessoryFits).toEqual({
    "female:6": { "red-cap": otherFit },
    "female:16": { "gold-chain": otherFit, "red-cap": { x: 6, y: 0, scale: 100, rotation: 0 } },
  });

  fireEvent.click(screen.getByRole("button", { name: "Adjust accessories" }));
  expect(screen.getByRole("slider", { name: "Horizontal" })).toHaveValue("6");
  fireEvent.click(screen.getByRole("button", { name: "Reset fit" }));
  expect(screen.getByRole("slider", { name: "Horizontal" })).toHaveValue("0");
  fireEvent.click(screen.getByRole("button", { name: "Save fit" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(api.character.accessoryFits).toEqual({ "female:6": { "red-cap": otherFit }, "female:16": { "gold-chain": otherFit } });
});

it("allows the student to hide and show their floating character from Account", async () => {
  const view = render(<AccountCenter language="en" onBack={() => {}} />);
  const toggle = await screen.findByRole("switch", { name: "Show character" });
  expect(toggle).toHaveAttribute("aria-checked", "true");
  fireEvent.click(toggle);
  expect(toggle).toHaveAttribute("aria-checked", "false");
  expect(isStudentCharacterShown("student")).toBe(false);
  expect(api.update).not.toHaveBeenCalled();
  view.unmount();
  render(<AccountCenter language="en" onBack={() => {}} />);
  const restored = await screen.findByRole("switch", { name: "Show character" });
  expect(restored).toHaveAttribute("aria-checked", "false");
  fireEvent.click(restored);
  expect(isStudentCharacterShown("student")).toBe(true);
});

it("stops loading and shows a sign-in prompt when no student is signed in", async () => {
  api.user = null;
  const onSignIn = vi.fn();
  render(<AccountCenter language="ar" onBack={() => {}} onSignIn={onSignIn} />);
  expect(await screen.findByText("سجّل دخولك لعرض حسابك وتعديل بياناتك.")).toBeVisible();
  expect(screen.queryByRole("status", { name: "جارٍ تحميل الملف" })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "تسجيل الدخول" }));
  expect(onSignIn).toHaveBeenCalledOnce();
});

it("stops loading and still renders profile info when the stats RPC fails", async () => {
  api.rpc.mockRejectedValueOnce(new Error("rpc timeout"));
  render(<AccountCenter language="en" onBack={() => {}} />);
  expect(await screen.findByRole("textbox", { name: "Display name" })).toHaveValue("Student");
  expect(screen.queryByRole("status", { name: "Loading account" })).not.toBeInTheDocument();
});

it("shows a retry button when loading the session fails and recovers on retry", async () => {
  api.userError = true;
  render(<AccountCenter language="en" onBack={() => {}} />);
  const retry = await screen.findByRole("button", { name: "Try again" });
  expect(screen.queryByRole("status", { name: "Loading account" })).not.toBeInTheDocument();
  api.userError = false;
  fireEvent.click(retry);
  expect(await screen.findByRole("textbox", { name: "Display name" })).toHaveValue("Student");
});

vi.mock("@/lib/champagneGownArt", () => ({ champagneGownArt: "/test/champagne-gown.webp" }));

it("unlocks Space Crown with the matching signed-in account, then saves it without changing gender", async () => {
  api.gender = "male";
  api.rpc.mockImplementation(async (name: string) => {
    if (name === "redeem_space_crown_code") {
      return { data: { ok: true, character_key: "space-crown", user_id: "student" }, error: null };
    }
    return { data: name === "character_unlock_status" ? { user_id: "student", unlocked: [] } : { lifetime_points: 0 }, error: null };
  });
  render(<AccountCenter language="en" onBack={() => {}} />);
  fireEvent.click(await screen.findByText("Customize your character"));
  const code = await screen.findByLabelText("Space Crown unlock code");
  expect(screen.queryByRole("button", { name: "Use Space Crown" })).not.toBeInTheDocument();
  fireEvent.change(code, { target: { value: "test-code" } });
  fireEvent.click(screen.getByRole("button", { name: "Unlock Space Crown" }));
  fireEvent.click(await screen.findByRole("button", { name: "Use Space Crown" }));
  expect(await screen.findByRole("button", { name: "Space Crown is your current character" })).toBeDisabled();
  expect(api.rpc).toHaveBeenCalledWith("redeem_space_crown_code", { access_code: "test-code" });
  expect(api.update).toHaveBeenCalledWith({ character: expect.objectContaining({ variant: 29, pets: ["cat"] }) });
});

it("requires authenticated redemption, saves variant 18 and retains the previous outfit", async () => {
  api.gender = "female";
  api.character = { variant: 1, winterOutfit: "brown-dress", pets: ["cat"] };
  let unlocked = false;
  api.rpc.mockImplementation(async (name: string) => {
    if (name === "redeem_champagne_gown_code") {
      unlocked = true;
      return { data: { ok: true, character_key: "champagne-gown", user_id: "student" }, error: null };
    }
    return { data: name === "character_unlock_status"
      ? { user_id: "student", unlocked: unlocked ? ["champagne-gown"] : [] }
      : { lifetime_points: 0 }, error: null };
  });
  const visit = render(<AccountCenter language="en" onBack={() => {}} />);
  fireEvent.click(await screen.findByText("Customize your character"));
  const code = await screen.findByLabelText("Champagne gown unlock code");
  expect(code).toHaveAttribute("type", "password");
  expect(screen.queryByRole("button", { name: "Use champagne gown" })).toBeNull();
  fireEvent.change(code, { target: { value: "fixture-input" } });
  fireEvent.click(screen.getByRole("button", { name: "Unlock champagne gown" }));
  const use = await screen.findByRole("button", { name: "Use champagne gown" });
  expect(api.update).not.toHaveBeenCalled();
  fireEvent.click(use);
  expect(await screen.findByRole("button", { name: "Champagne gown is your current character" })).toBeDisabled();
  expect(api.update).toHaveBeenCalledWith({ character: expect.objectContaining({
    variant: 18, winterOutfit: "brown-dress", pets: ["cat"],
  }) });
  expect(screen.getByText(/This gown is part of the character/)).toBeVisible();
  visit.unmount();

  render(<AccountCenter language="en" onBack={() => {}} />);
  fireEvent.click(await screen.findByText("Customize your character"));
  expect(await screen.findByRole("button", { name: "Champagne gown is your current character" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Male" }));
  await waitFor(() => expect(api.update).toHaveBeenLastCalledWith(expect.objectContaining({
    gender: "male", character: expect.objectContaining({ variant: 1, winterOutfit: "brown-dress" }),
  })));
});
