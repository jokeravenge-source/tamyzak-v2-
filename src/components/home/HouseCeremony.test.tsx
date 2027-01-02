import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import HouseCeremony from "./HouseCeremony";
vi.mock("@/hooks/useProfileCharacter", () => ({ useProfileCharacter: () => ({ data: undefined }) }));
vi.mock("../CharacterAvatar", () => ({ default: () => null }));
afterEach(cleanup);
describe("House Cup capped registration UI", () => {
  it.each([true,false])("disables only new draws when closed (Arabic=%s)", ar => {
    const action = vi.fn();
    render(<HouseCeremony ar={ar} userId="student" member={null} busy={null} reveal={false} registrationClosed onAction={action}/>);
    const button = screen.getByRole("button", { name: ar ? "اكتمل التسجيل" : "Registration full" });
    expect(button).toBeDisabled();fireEvent.click(button);expect(action).not.toHaveBeenCalled();
  });
  it("keeps a member's scarf control usable after closing registration", () => {
    const action = vi.fn();
    render(<HouseCeremony ar={false} userId="student" member={{house:1,wearing:true}} busy={null} reveal={false} registrationClosed onAction={action}/>);
    const button = screen.getByRole("button", { name: "Take off scarf" });
    expect(button).toBeEnabled();fireEvent.click(button);expect(action).toHaveBeenCalledWith("remove");
  });
});
