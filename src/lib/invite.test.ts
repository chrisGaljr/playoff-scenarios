import { describe, expect, it } from "vitest";
import { inviteCodeFrom } from "./invite";

describe("inviteCodeFrom", () => {
  it("reads a bare code", () => {
    expect(inviteCodeFrom("  a1b2c3d4e5f6 ")).toBe("a1b2c3d4e5f6");
  });

  it("reads a full or relative link", () => {
    expect(inviteCodeFrom("https://tippelde.app/join/a1b2c3d4e5f6")).toBe("a1b2c3d4e5f6");
    expect(inviteCodeFrom("/join/a1b2c3d4e5f6/?ref=chat")).toBe("a1b2c3d4e5f6");
  });

  it("rejects anything else", () => {
    expect(inviteCodeFrom("")).toBeNull();
    expect(inviteCodeFrom("https://example.com/other")).toBeNull();
    expect(inviteCodeFrom("not a code")).toBeNull();
  });
});
