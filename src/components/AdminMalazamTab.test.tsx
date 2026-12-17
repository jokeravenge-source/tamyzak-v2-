import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import AdminMalazamTab from "./AdminMalazamTab";

const mocks = vi.hoisted(() => ({ list: vi.fn(), insert: vi.fn(), upload: vi.fn() }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({ select: () => ({ order: () => ({ order: mocks.list }) }), insert: mocks.insert }),
    storage: { from: (bucket: string) => ({ upload: (path: string) => mocks.upload(bucket, path) }) },
  },
}));

afterEach(() => vi.restoreAllMocks());

it("publishes a curriculum book to its own section and storage paths", async () => {
  mocks.list.mockResolvedValue({ data: [], error: null });
  mocks.insert.mockResolvedValue({ error: null });
  mocks.upload.mockResolvedValue({ error: null });
  const { container } = render(<AdminMalazamTab />);
  await screen.findByText("ماكو ملازم مضافة حالياً.");
  fireEvent.click(screen.getByRole("tab", { name: "كتب المنهج" }));
  fireEvent.change(screen.getByPlaceholderText("مثال: كتاب الفيزياء للسادس العلمي"), { target: { value: "كتاب الفيزياء للسادس العلمي" } });
  fireEvent.change(screen.getByPlaceholderText("مثال: الفصول الرابع إلى الثامن"), { target: { value: "المنهج الكامل" } });
  const cover = new File(["cover"], "cover.png", { type: "image/png" });
  const pdf = new File(["%PDF"], "book.pdf", { type: "application/pdf" });
  vi.spyOn(FormData.prototype, "get").mockImplementation((name) => name === "cover" ? cover : name === "pdf" ? pdf : null);
  fireEvent.submit(container.querySelector("form")!);

  await waitFor(() => expect(mocks.insert).toHaveBeenCalledWith(expect.objectContaining({
    name: "كتاب الفيزياء للسادس العلمي", subject: "physics", topic: "المنهج الكامل",
    is_published: true, library_section: "curriculum_book",
    cover_path: expect.stringMatching(/^curriculum_book\/physics\/.*\.png$/),
    file_path: expect.stringMatching(/^curriculum_book\/physics\/.*\.pdf$/),
  })));
  expect(mocks.upload).toHaveBeenCalledWith("malazam-covers", expect.stringMatching(/^curriculum_book\//));
  expect(mocks.upload).toHaveBeenCalledWith("malazam-files", expect.stringMatching(/^curriculum_book\//));
});
