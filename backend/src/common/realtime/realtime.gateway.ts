import { Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import {
  CarListingFoundEvent,
  EVENTS,
  RideFoundEvent,
} from '../events/events';

/**
 * Real-time WebSocket — monitoring topgan e'lonlar/leadlar jonli dashboard'ga.
 * Namespace: /realtime. Eventlar: ride.found, car_listing.found, ad.sent.
 */
@WebSocketGateway({
  namespace: '/realtime',
  cors: { origin: true, credentials: true },
})
export class RealtimeGateway implements OnGatewayConnection, OnGatewayDisconnect {
  private readonly logger = new Logger(RealtimeGateway.name);

  @WebSocketServer()
  server!: Server;

  handleConnection(client: Socket): void {
    this.logger.log(`WS ulanish: ${client.id}`);
  }

  handleDisconnect(client: Socket): void {
    this.logger.log(`WS uzildi: ${client.id}`);
  }

  @OnEvent(EVENTS.RIDE_FOUND)
  onRide(payload: RideFoundEvent): void {
    this.server.emit(EVENTS.RIDE_FOUND, payload);
  }

  @OnEvent(EVENTS.CAR_LISTING_FOUND)
  onCarListing(payload: CarListingFoundEvent): void {
    this.server.emit(EVENTS.CAR_LISTING_FOUND, payload);
  }

  @OnEvent(EVENTS.AD_SENT)
  onAdSent(payload: { phoneRef: string; at: string }): void {
    this.server.emit(EVENTS.AD_SENT, payload);
  }

  /** Ixtiyoriy: tashqaridan broadcast. */
  broadcast(event: string, payload: unknown): void {
    this.server?.emit(event, payload);
  }
}
