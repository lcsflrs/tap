import { describe, expect, it } from "bun:test";
import { issueOtpCode, NON_PROD_OTP_CODE } from "./otp.service";

describe("issueOtpCode", () => {
  it("emite 123456 fora de production", () => {
    expect(issueOtpCode(undefined)).toBe(NON_PROD_OTP_CODE);
    expect(issueOtpCode("development")).toBe(NON_PROD_OTP_CODE);
    expect(issueOtpCode("test")).toBe(NON_PROD_OTP_CODE);
  });

  it("emite um código de 6 dígitos em production", () => {
    const code = issueOtpCode("production");
    expect(code).toMatch(/^\d{6}$/);
  });
});
