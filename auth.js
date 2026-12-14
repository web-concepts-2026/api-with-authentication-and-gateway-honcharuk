export function getTokenFromHeader(header) {
    if (!header || !header.startsWith("Bearer ")) {
        return null;
    }

    return header.split(" ")[1];
}