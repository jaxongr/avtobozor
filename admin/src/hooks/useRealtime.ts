import { useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';

export interface RideFound {
  fromCity: string | null;
  toCity: string | null;
  carModel: string | null;
  seats: number | null;
  direction: string | null;
  phoneRef: string;
  adSent: boolean;
  at: string;
}

export interface CarListingFound {
  make: string | null;
  year: number | null;
  price: string | null;
  region: string | null;
  at: string;
}

interface RealtimeState {
  connected: boolean;
  rides: RideFound[];
  cars: CarListingFound[];
  adCount: number;
}

const MAX_ITEMS = 30;

/** /realtime WebSocket — monitoring topgan e'lonlar jonli oqimi. */
export function useRealtime(): RealtimeState {
  const [connected, setConnected] = useState(false);
  const [rides, setRides] = useState<RideFound[]>([]);
  const [cars, setCars] = useState<CarListingFound[]>([]);
  const [adCount, setAdCount] = useState(0);
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    // Dev'da to'g'ridan backend'ga (CORS ruxsat berilgan); prod'da bir xil origin
    const base = import.meta.env.DEV ? 'http://localhost:3000' : window.location.origin;
    const socket = io(`${base}/realtime`, { transports: ['websocket', 'polling'] });
    socketRef.current = socket;

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));
    socket.on('ride.found', (p: RideFound) =>
      setRides((prev) => [p, ...prev].slice(0, MAX_ITEMS)),
    );
    socket.on('car_listing.found', (p: CarListingFound) =>
      setCars((prev) => [p, ...prev].slice(0, MAX_ITEMS)),
    );
    socket.on('ad.sent', () => setAdCount((c) => c + 1));

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, []);

  return { connected, rides, cars, adCount };
}
