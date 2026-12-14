import path from "node:path";
import { fileURLToPath } from "node:url";
import Fastify from "fastify";
import fastifyStatic from "@fastify/static";
import { getTokenFromHeader } from "./auth.js";
import { signToken, verifyToken } from "./jwt.js";
import { ResponseFacade } from "./response.js";

try {
    process.loadEnvFile();
} catch {
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function buildServer() {
    const USER_LOGIN = process.env.USER_LOGIN;
    const USER_PASSWORD = process.env.USER_PASSWORD;
    const JWT_SECRET = process.env.JWT_SECRET;
    const EXTERNAL_API_URL = process.env.EXTERNAL_API_URL;

    const fastify = Fastify({ logger: false });

    fastify.register(fastifyStatic, {
        root: path.join(__dirname, "public"),
        prefix: "/",
    });

    fastify.post("/auth", async (request, reply) => {
        const res = new ResponseFacade(reply);
        const { login, password } = request.body || {};

        if (!login || !password) {
            return res.unauthorized("Login and password are required");
        }

        if (login !== USER_LOGIN || password !== USER_PASSWORD) {
            return res.unauthorized("Invalid login or password");
        }

        const token = signToken({ login }, JWT_SECRET);
        return res.ok({ token });
    });

    fastify.addHook("onRequest", async (request, reply) => {
        if (!request.url.startsWith("/api/")) {
            return;
        }

        const res = new ResponseFacade(reply);
        const token = getTokenFromHeader(request.headers.authorization);

        if (!token) {
            return res.unauthorized("Authorization token is required");
        }

        try {
            request.user = verifyToken(token, JWT_SECRET);
        } catch (error) {
            return res.unauthorized("Invalid or expired token");
        }
    });

    fastify.get("/api/items", async (request, reply) => {
        const res = new ResponseFacade(reply);
        const page = Number(request.query.page) || 1;
        const limit = Number(request.query.limit) || 6;
        const search = (request.query.search || "").trim();
        const skip = (page - 1) * limit;

        const targetUrl = search
            ? `${EXTERNAL_API_URL}/search?q=${encodeURIComponent(search)}&limit=${limit}&skip=${skip}`
            : `${EXTERNAL_API_URL}?limit=${limit}&skip=${skip}`;

        try {
            const externalResponse = await fetch(targetUrl);

            if (!externalResponse.ok) {
                return res.badGateway("External API returned an error");
            }

            const data = await externalResponse.json();
            return res.ok({
                items: data.products,
                total: data.total,
                page,
                limit,
            });
        } catch (error) {
            return res.badGateway("External API is unavailable");
        }
    });

    return fastify;
}

const isDirectRun = process.argv[1] === fileURLToPath(import.meta.url);
if (isDirectRun) {
    const port = Number(process.env.PORT) || 3000;
    const fastify = buildServer();
    try {
        await fastify.listen({ port });
        console.log(`Server listening at http://localhost:${port}`);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}