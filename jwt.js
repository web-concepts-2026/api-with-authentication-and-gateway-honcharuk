import jwt from "jsonwebtoken";

const FIFTEEN_MINUTES_IN_SECONDS = 15 * 60;

export function signToken(payload, secret, nowInSeconds = Math.floor(Date.now() / 1000)) {
    const fullPayload = {
        ...payload,
        iat: nowInSeconds,
        exp: nowInSeconds + FIFTEEN_MINUTES_IN_SECONDS,
    };

    return jwt.sign(fullPayload, secret);
}

export function verifyToken(token, secret, nowInSeconds = Math.floor(Date.now() / 1000)) {
    return jwt.verify(token, secret, {
        clockTimestamp: nowInSeconds,
    });
}