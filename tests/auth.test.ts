import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/modules/auth/password";
import { signSessionToken, verifySessionToken } from "@/modules/auth/token";

describe("password hashing", () => {
  it("hashes and verifies matching passwords", () => {
    const hash = hashPassword("StrongPass!123");
    expect(hash).toContain(":");
    expect(verifyPassword("StrongPass!123", hash)).toBe(true);
    expect(verifyPassword("WrongPass!123", hash)).toBe(false);
    expect(verifyPassword("anything", "malformed")).toBe(false);
  });
});

describe("session JWT tokens", () => {
  it("signs and verifies a valid admin session payload", async () => {
    const token = await signSessionToken({
      sub: "11111111-1111-1111-1111-111111111111",
      username: "admin",
      fullName: "مدیر عملیات",
      role: "ADMIN",
    });

    const verified = await verifySessionToken(token);
    expect(verified).toEqual({
      sub: "11111111-1111-1111-1111-111111111111",
      username: "admin",
      fullName: "مدیر عملیات",
      role: "ADMIN",
    });

    expect(await verifySessionToken(`${token}tampered`)).toBeNull();
  });
});
