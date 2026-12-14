import { io } from "socket.io-client";
import { SOCKET_BASE_URL } from "../services/apiClient.js";

let sharedSocket = null;

export function disconnectSocketClient() {
  sharedSocket?.disconnect();
}

export function getSocketClient() {
  if (!sharedSocket) {
    sharedSocket = io(SOCKET_BASE_URL, {
      withCredentials: true,
      autoConnect: false,
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });
  }
  return sharedSocket;
}
