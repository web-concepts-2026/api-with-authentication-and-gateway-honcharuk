import { describe, test, expect, beforeEach, afterEach, jest } from "@jest/globals";
import { buildServer } from "./server.js";
import { signToken } from "./jwt.js";

describe("API Gateway and Auth routes", () => {
    let app;
    const originalFetch = globalThis.fetch;

    beforeEach(() => {
        process.env.USER_LOGIN = "test_admin";
        process.env.USER_PASSWORD = "test_password";
        process.env.JWT_SECRET = "test_jwt_secret";
        process.env.EXTERNAL_API_URL = "https://dummyjson.com/products";

        app = buildServer();
        globalThis.fetch = jest.fn();
    });

    afterEach(async () => {
        globalThis.fetch = originalFetch;
        await app.close();
    });

    test("POST /auth returns 200 and token for valid credentials", async () => {
        const response = await app.inject({
            method: "POST",
            url: "/auth",
            payload: {
                login: process.env.USER_LOGIN,
                password: process.env.USER_PASSWORD,
            },
        });

        expect(response.statusCode).toBe(200);
        const body = response.json();
        expect(typeof body.token).toBe("string");
    });

    test("POST /auth returns 401 for wrong password", async () => {
        const response = await app.inject({
            method: "POST",
            url: "/auth",
            payload: {
                login: process.env.USER_LOGIN,
                password: "wrong_password",
            },
        });

        expect(response.statusCode).toBe(401);
    });

    test("GET /api/items returns 401 without token and does not call external API", async () => {
        const response = await app.inject({
            method: "GET",
            url: "/api/items",
        });

        expect(response.statusCode).toBe(401);
        expect(globalThis.fetch).not.toHaveBeenCalled();
    });

    test("GET /api/items proxies query params and returns data when token is valid", async () => {
        const token = signToken({ login: process.env.USER_LOGIN }, process.env.JWT_SECRET);

        globalThis.fetch.mockResolvedValue({
            ok: true,
            json: async () => ({
                products: [{ id: 1, title: "iPhone 15", price: 999 }],
                total: 1,
            }),
        });

        const response = await app.inject({
            method: "GET",
            url: "/api/items?page=2&limit=5&search=phone",
            headers: {
                authorization: `Bearer ${token}`,
            },
        });

        expect(response.statusCode).toBe(200);
        expect(globalThis.fetch).toHaveBeenCalledTimes(1);

        const calledUrl = globalThis.fetch.mock.calls[0][0];
        expect(calledUrl).toContain("/search?q=phone&limit=5&skip=5");

        const body = response.json();
        expect(body.items).toEqual([{ id: 1, title: "iPhone 15", price: 999 }]);
        expect(body.total).toBe(1);
        expect(body.page).toBe(2);
    });

    test("GET /api/items returns 502 when external API fails", async () => {
        const token = signToken({ login: process.env.USER_LOGIN }, process.env.JWT_SECRET);

        globalThis.fetch.mockRejectedValue(new Error("Network failure"));

        const response = await app.inject({
            method: "GET",
            url: "/api/items",
            headers: {
                authorization: `Bearer ${token}`,
            },
        });

        expect(response.statusCode).toBe(502);
    });
});