import { describe, expect, it } from "vitest";
import { splitEidiytakStandings } from "./eidiytakStandings";

const row = (place: number) => ({ place, seconds: 3600, name: "Student" });
describe("Eidiytak standings presentation", () => {
  it("uses server places, preserves all rows and preserves order", () => {
    const rows = [1, 2, 3, 4, 5, 30].map(row);
    expect(splitEidiytakStandings(rows)).toEqual({ podium: rows.slice(0, 3), standings: rows.slice(3) });
  });
  it("shows only earned placements when fewer than three students qualify", () => {
    const rows = [row(1), row(2)];
    expect(splitEidiytakStandings(rows)).toEqual({ podium: rows, standings: [] });
    expect(splitEidiytakStandings([])).toEqual({ podium: [], standings: [] });
  });
  it("does not show a unique winner or medal when any top rank is tied", () => {
    for (const places of [[1, 1, 3, 4], [1, 2, 2, 4], [1, 2, 3, 3, 5]]) {
      const rows = places.map(row);
      expect(splitEidiytakStandings(rows)).toEqual({ podium: [], standings: rows });
    }
    const rows = [row(1)];
    expect(splitEidiytakStandings(rows, true)).toEqual({ podium: [], standings: rows });
  });
});
