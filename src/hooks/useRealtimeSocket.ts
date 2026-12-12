import { useEffect, useRef, useState } from 'react';
import type { RealtimeMessage } from '../types/shopiq.ts';

interface UseRealtimeSocketOptions {
  token: string | null;
  onEvent: (msg: RealtimeMessage) => void;
}

export function useRealtimeSocket({ token, onEvent }: UseRealtimeSocketOptions) {
  const [connected, setConnected] = useState(false);
  const [activeConnections, setActiveConnections] = useState(0);
  const onEventRef = useRef(onEvent);
  onEventRef.current = onEvent;

  useEffect(() => {
    if (!token) {
      setConnected(false);
      setActiveConnections(0);
      return;
    }

    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let disposed = false;

    const connect = () => {
      if (disposed) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${protocol}//${window.location.host}/ws?token=${encodeURIComponent(token)}`;
      ws = new WebSocket(url);

      ws.onopen = () => {
        if (disposed) return;
        setConnected(true);
      };

      ws.onmessage = (evt) => {
        try {
          const parsed = JSON.parse(String(evt.data)) as RealtimeMessage;
          if (typeof parsed.activeConnections === 'number') {
            setActiveConnections(parsed.activeConnections);
          }
          onEventRef.current(parsed);
        } catch {
          // Ignore malformed frame
        }
      };

      ws.onclose = () => {
        if (disposed) return;
        setConnected(false);
        reconnectTimer = setTimeout(connect, 2500);
      };

      ws.onerror = () => {
        ws?.close();
      };
    };

    connect();

    return () => {
      disposed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      ws?.close();
    };
  }, [token]);

  return { connected, activeConnections };
}
