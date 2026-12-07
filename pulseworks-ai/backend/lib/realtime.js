import { authenticateSessionToken, readSessionCookie } from "../middleware/auth.js";

export function attachRealtime(io, jwtSecret) {
  io.use((socket, next) => {
    authenticateSessionToken(readSessionCookie(socket.request), jwtSecret)
      .then((user) => {
        socket.data.user = { id: user.id, name: user.name, role: user.role };
        next();
      })
      .catch(next);
  });

  io.on("connection", (socket) => {
    socket.join("workspace");
    socket.join(`user:${socket.data.user.id}`);
  });
}
