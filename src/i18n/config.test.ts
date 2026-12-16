import { describe, expect, it } from "vitest";
import { localePath, splitLocale } from "./config";

describe("localePath", () => {
  it("leaves English unprefixed", () => {
    expect(localePath("en", "/leagues")).toBe("/leagues");
    expect(localePath("en", "/")).toBe("/");
  });

  it("prefixes other languages", () => {
    expect(localePath("hu", "/leagues/abc")).toBe("/hu/leagues/abc");
    expect(localePath("hu", "/")).toBe("/hu");
    expect(localePath("hu", "profile")).toBe("/hu/profile");
  });
});

describe("splitLocale", () => {
  it("reads a language prefix", () => {
    expect(splitLocale("/hu/leagues")).toEqual({ locale: "hu", path: "/leagues" });
    expect(splitLocale("/hu")).toEqual({ locale: "hu", path: "/" });
    expect(splitLocale("/en/join/abc")).toEqual({ locale: "en", path: "/join/abc" });
  });

  it("returns null for unprefixed paths", () => {
    expect(splitLocale("/leagues")).toEqual({ locale: null, path: "/leagues" });
    expect(splitLocale("/")).toEqual({ locale: null, path: "/" });
    expect(splitLocale("/hungary")).toEqual({ locale: null, path: "/hungary" });
  });
});
