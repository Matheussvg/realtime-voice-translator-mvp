import { io, type Socket } from "socket.io-client";
import { resolveServerUrl } from "../config/runtime";

export const createSocketClient = (): Socket =>
  io(resolveServerUrl(), {
    transports: ["websocket"],
    autoConnect: true
  });
