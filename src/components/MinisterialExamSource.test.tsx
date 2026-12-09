import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MinisterialExamSource } from "./MinisterialExamSource";
import { getMinisterialExamSources } from "@/lib/ministerialExamSource";
import { ministerialArabicIstifham } from "@/data/ministerialArabicIstifham";
import { ministerialChemCh2 } from "@/data/ministerialChemCh2";
import { ministerialIslamicUnit1 } from "@/data/ministerialIslamicUnit1";
import { ministerialBioCh2 } from "@/data/ministerialBioCh2";

describe("ministerial exam provenance", () => {
  it("shows both appearances from an existing Arabic question, preserving the question", () => {
    const { q } = ministerialArabicIstifham[0];
    render(<MinisterialExamSource question={q} language="ar" />);
    const list = within(screen.getByRole("list", { name: "سنة ودور الامتحان" }));
    expect(list.getByText("٢٠١٤ · الدور الثاني")).toBeInTheDocument();
    expect(list.getByText("٢٠١٤ · التمهيدي")).toBeInTheDocument();
    expect(q).toContain("د2 / 2014");
  });

  it("handles localized digits, exact numeric round pairs, legacy sequences and qualifiers", () => {
    expect(getMinisterialExamSources("س (١٩٩٩ د ٢ و 2025 تمهيدي) (2024/3) (د2 / 2015 / خ)"))
      .toEqual([
        { year: 1999, round: "second" },
        { year: 2025, round: "preliminary" },
        { year: 2024, round: "third" },
        { year: 2015, round: "second", qualifier: "خارج العراق" },
      ]);
  });

  it("does not guess the year or round from incomplete, contradictory or unrelated text", () => {
    const q = "احسب عند (2000 J) مع مقارنة (2020) و(د2) و(2023/2 تمهيدي) ونقاش الدور الأول عام 2025";
    expect(getMinisterialExamSources(q)).toEqual([]);
    render(<MinisterialExamSource question={q} language="en" />);
    expect(screen.getByText("A documented year and round are not available.")).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });

  it("recognizes stored annotations across chemistry, Islamic education and biology", () => {
    expect(ministerialChemCh2.filter(({q}) => getMinisterialExamSources(q).length).length).toBeGreaterThan(40);
    expect(ministerialIslamicUnit1.filter(({q}) => getMinisterialExamSources(q).length).length).toBeGreaterThan(20);
    expect(ministerialBioCh2.filter(({q}) => getMinisterialExamSources(q).length).length).toBeGreaterThan(40);
  });
});

it("links only checked paper occurrences and preserves other recorded dates on the same question", () => {
  const match = ministerialChemCh2.find(({sources}) => sources?.some(s => s.year === 2024 && s.questionNumber === "2/A"));
  expect(match?.sources).toHaveLength(1);
  render(<MinisterialExamSource question={match!.q} language="en" verifiedSources={match!.sources} />);
  const list = within(screen.getByRole("list", { name: "Exam year and round" }));
  expect(list.getByText("2022 · Preliminary")).toBeInTheDocument();
  const link = list.getByRole("link", { name: "Open exam paper: 2024 · First round · Q 2/A" });
  expect(link).toHaveAttribute("href", "https://i.ibb.co/4g9vTBC8/image.jpg");
  expect(list.getAllByRole("link")).toHaveLength(1);
});
