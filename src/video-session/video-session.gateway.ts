import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Injectable } from '@nestjs/common';

@Injectable()
@WebSocketGateway({
  cors: {
    origin: 'http://localhost:3000',
    methods: ['GET', 'POST'],
  },
})
export class VideoSessionGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server;

  // Map to store user socket connections: userId -> socketId
  private userSockets = new Map<string, string>();
  // Map to store active video sessions: mentorshipId -> { studentId, mentorId, roomName }
  private activeSessions = new Map<
    string,
    { studentId: string; mentorId: string; roomName: string }
  >();

  handleConnection(client: Socket) {
    console.log(`Client connected: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    console.log(`Client disconnected: ${client.id}`);
    // Remove user from socket map
    for (const [userId, socketId] of this.userSockets.entries()) {
      if (socketId === client.id) {
        this.userSockets.delete(userId);
        break;
      }
    }
  }

  /**
   * Register user socket connection
   * Called when user connects to establish their userId -> socketId mapping
   */
  @SubscribeMessage('register')
  handleRegister(client: Socket, data: { userId: string }) {
    console.log(`[REGISTER] Received register event. Data:`, data);
    console.log(`[REGISTER] Client socket ID: ${client.id}`);

    if (!data?.userId) {
      console.error('[REGISTER] No userId provided in register event');
      return;
    }

    this.userSockets.set(data.userId, client.id);
    console.log(
      `[REGISTER] User ${data.userId} registered with socket ${client.id}`,
    );
    console.log(`[REGISTER] Total registered users: ${this.userSockets.size}`);
    console.log(`[REGISTER] All registered users:`, Array.from(this.userSockets.entries()));
  }

  /**
   * Notify mentor of incoming video call
   * Called from VideoSessionController when student initiates call
   */
  notifyMentorOfIncomingCall(
    mentorId: string,
    mentorshipId: string,
    studentId: string,
    studentName: string,
    roomName: string,
  ) {
    console.log(`[NOTIFY] Attempting to notify mentor ${mentorId} of incoming call`);
    console.log(`[NOTIFY] Available registered users:`, Array.from(this.userSockets.keys()));

    const mentorSocketId = this.userSockets.get(mentorId);

    if (mentorSocketId) {
      // Store active session
      this.activeSessions.set(mentorshipId, {
        studentId,
        mentorId,
        roomName,
      });

      // Emit incoming call event to mentor
      this.server.to(mentorSocketId).emit('incoming-call', {
        mentorshipId,
        studentId,
        studentName,
        roomName,
        timestamp: new Date(),
      });
      console.log(
        `[NOTIFY] ✓ Notified mentor ${mentorId} (socket: ${mentorSocketId}) of incoming call from ${studentName}`,
      );
    } else {
      console.warn(
        `[NOTIFY] ✗ Mentor ${mentorId} is not currently connected to receive call notification`,
      );
      console.log(`[NOTIFY] Registered mentors:`, Array.from(this.userSockets.keys()));
    }
  }

  /**
   * Notify mentor that call has ended
   */
  notifyCallEnded(mentorId: string, mentorshipId: string) {
    const mentorSocketId = this.userSockets.get(mentorId);
    if (mentorSocketId) {
      this.activeSessions.delete(mentorshipId);
      this.server.to(mentorSocketId).emit('call-ended', {
        mentorshipId,
      });
      console.log(`Notified mentor ${mentorId} that call has ended`);
    }
  }

  /**
   * Get active session details
   */
  getActiveSession(mentorshipId: string) {
    return this.activeSessions.get(mentorshipId);
  }

  /**
   * Check if mentor is online
   */
  isMentorOnline(mentorId: string): boolean {
    return this.userSockets.has(mentorId);
  }
}
