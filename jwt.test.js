import { describe, test, expect } from "@jest/globals";
import { signToken, verifyToken } from "./jwt.js";

describe("JWT pure functions", () => {
    const secret = "test_secret_key";
    const baseTime = 1700000000;

    test("signs and verifies a valid token within 15 minutes", () => {
        const token = signToken({ login: "admin" }, secret, baseTime);
        const decoded = verifyToken(token, secret, baseTime + 100);

        expect(decoded.login).toBe("admin");
        expect(decoded.iat).toBe(baseTime);
        expect(decoded.exp).toBe(baseTime + 900);
    });

    test("throws an error when token is expired (after 15 minutes)", () => {
        const token = signToken({ login: "admin" }, secret, baseTime);

        expect(() => {
            verifyToken(token, secret, baseTime + 901);
        }).toThrow();
    });

    test("throws an error when signature secret does not match", () => {
        const token = signToken({ login: "admin" }, secret, baseTime);

        expect(() => {
            verifyToken(token, "wrong_secret", baseTime + 10);
        }).toThrow();
    });

    test("throws an error when token is malformed", () => {
        expect(() => {
            verifyToken("not.a.valid.jwt", secret, baseTime);
        }).toThrow();
    });
});