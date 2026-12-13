import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import ClassicPhysicsActivities from "./ClassicPhysicsActivities";
import PhysicsActivities from "./PhysicsActivities";

vi.mock("@/components/physics/PhotoelectricEffectActivity", () => ({
  default: () => <div>Photoelectric activity content</div>,
}));

vi.mock("@/components/physics/SpectrumTypesActivity", () => ({
  default: () => <div>Spectrum activity content</div>,
}));

describe("PhysicsActivities chapter grouping", () => {
  it("places Photoelectric Effect in Chapter 6 and Types of Spectra in Chapter 8", () => {
    render(<ClassicPhysicsActivities language="en" />);

    fireEvent.click(screen.getByRole("button", { name: /Chapter 6/ }));
    expect(screen.getByRole("tab", { name: "Photoelectric Effect" })).toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: "Types of Spectra" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Chapter 8/ }));
    expect(screen.getByRole("tab", { name: "Types of Spectra" })).toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: "Photoelectric Effect" })).not.toBeInTheDocument();
  });

  it("opens the 3D lab in Arabic and keeps the other activities available", async () => {
    render(<PhysicsActivities language="ar" onBack={vi.fn()} />);

    expect(screen.getByTitle("المختبر ثلاثي الأبعاد")).toHaveAttribute("src", "/physics-lab-3d/index.html?embedded=1");
    fireEvent.click(screen.getByRole("button", { name: "أنشطة تميّزك" }));

    expect(await screen.findByRole("heading", { name: "اختر الفصل" })).toBeInTheDocument();
    expect(screen.queryByTitle("المختبر ثلاثي الأبعاد")).not.toBeInTheDocument();
  });
});
