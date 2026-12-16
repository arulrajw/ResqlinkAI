/**
 * Reconnecting WebSocket client.
 *
 * Connects to /ws/{role}/{userId} on whichever host the browser is using, so it
 * works over the LAN (ws://192.168.1.10:8000/ws/driver/usr_d1) and upgrades to
 * wss:// automatically on an https page.
 */

import { socketUrl } from './config';
import type { ConnectionState, Role, SocketEvent } from '../types/emergency';

type MessageHandler = (event: SocketEvent) => void;
type StateHandler = (state: ConnectionState) => void;

const HEARTBEAT_MS = 25_000;
const MAX_BACKOFF_MS = 15_000;

export class WebSocketService {
  private socket: WebSocket | null = null;
  private role: Role;
  private userId: string;
  private onMessage: MessageHandler;
  private onState: StateHandler;

  private attempts = 0;
  private closedByUs = false;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;

  constructor(role: Role, userId: string, onMessage: MessageHandler, onState: StateHandler = () => {}) {
    this.role = role;
    this.userId = userId;
    this.onMessage = onMessage;
    this.onState = onState;
  }

  get url(): string {
    return socketUrl(this.role, this.userId);
  }

  connect(): void {
    this.closedByUs = false;
    this.clearTimers();

    if (this.socket && (this.socket.readyState === WebSocket.OPEN || this.socket.readyState === WebSocket.CONNECTING)) {
      return;
    }

    this.onState('reconnecting');

    try {
      this.socket = new WebSocket(this.url);
    } catch {
      this.scheduleReconnect();
      return;
    }

    this.socket.onopen = () => {
      this.attempts = 0;
      this.onState('connected');
      this.startHeartbeat();
    };

    this.socket.onmessage = (raw) => {
      try {
        const event = JSON.parse(raw.data) as SocketEvent;
        if (event?.type === 'pong') return;
        this.onMessage(event);
      } catch {
        // A malformed frame should never take the dashboard down.
      }
    };

    this.socket.onclose = () => {
      this.stopHeartbeat();
      if (this.closedByUs) {
        this.onState('offline');
        return;
      }
      this.scheduleReconnect();
    };

    this.socket.onerror = () => {
      // onclose always follows, which is where reconnection is handled.
      this.onState('reconnecting');
    };
  }

  private scheduleReconnect(): void {
    this.attempts += 1;
    // 1s, 2s, 4s, 8s ... capped, so a backend restart is picked up quickly but
    // a long outage does not hammer the network.
    const delay = Math.min(1000 * 2 ** (this.attempts - 1), MAX_BACKOFF_MS);
    this.onState(this.attempts > 3 ? 'offline' : 'reconnecting');
    this.reconnectTimer = setTimeout(() => this.connect(), delay);
  }

  private startHeartbeat(): void {
    this.stopHeartbeat();
    this.heartbeatTimer = setInterval(() => this.send('ping'), HEARTBEAT_MS);
  }

  private stopHeartbeat(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  private clearTimers(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.stopHeartbeat();
  }

  send(message: unknown): void {
    if (this.socket?.readyState === WebSocket.OPEN) {
      this.socket.send(typeof message === 'string' ? message : JSON.stringify(message));
    }
  }

  isOpen(): boolean {
    return this.socket?.readyState === WebSocket.OPEN;
  }

  disconnect(): void {
    this.closedByUs = true;
    this.clearTimers();
    if (this.socket) {
      this.socket.onclose = null;
      this.socket.onerror = null;
      this.socket.onmessage = null;
      try {
        this.socket.close();
      } catch {
        /* already gone */
      }
      this.socket = null;
    }
    this.onState('offline');
  }
}

export default WebSocketService;
