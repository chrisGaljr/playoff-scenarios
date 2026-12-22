import { describe, expect, it } from "vitest";
import { safeNext } from "./safe-next";

describe("safeNext", () => {
  it("keeps same-site paths, with query and hash", () => {
    expect(safeNext("/leagues")).toBe("/leagues");
    expect(safeNext("/hu/leagues/abc?tab=1#members")).toBe("/hu/leagues/abc?tab=1#members");
    expect(safeNext("/")).toBe("/");
  });

  it("falls back for anything that isn't a relative path", () => {
    expect(safeNext(undefined)).toBe("/");
    expect(safeNext(null, "/hu")).toBe("/hu");
    expect(safeNext("")).toBe("/");
    expect(safeNext("leagues")).toBe("/");
    expect(safeNext("https://evil.com")).toBe("/");
    expect(safeNext("javascript:alert(1)")).toBe("/");
  });

  it("blocks paths a browser would send to another site", () => {
    for (const next of ["//evil.com", "/\\evil.com", "/\\/evil.com", "/\t/evil.com", "/\n/evil.com", "/.//evil.com", "/./\\evil.com"]) {
      expect(safeNext(next, "/home"), JSON.stringify(next)).toBe("/home");
    }
  });

  it("keeps an encoded backslash, which stays a path on this site", () => {
    expect(safeNext("/%5Cevil.com")).toBe("/%5Cevil.com");
    expect(new URL(safeNext("/%5Cevil.com"), "https://tippelde.example").origin).toBe("https://tippelde.example");
  });
});
