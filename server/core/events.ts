import { EventEmitter } from 'events';

export interface AuditEventPayload {
  actorId?: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  targetType: string;
  targetId?: string;
  target: string;
  beforeSummary?: string;
  afterSummary?: string;
  before?: unknown;
  after?: unknown;
  ip?: string;
}

export interface NotificationEventPayload {
  id?: string;
  userId: string;
  title: string;
  body: string;
  type: 'application' | 'job' | 'system' | 'message' | 'interview' | 'alert' | 'promo';
  link?: string;
  eventKey?: string;
  priority?: 'normal' | 'high';
  soundCue?: 'default' | 'success' | 'alert';
  createdAt?: string;
}

export interface RealtimeMessagePayload {
  threadId: string;
  recipientUserIds: string[];
  message: Record<string, unknown>;
}

class DomainEventBus extends EventEmitter {
  emitAudit(payload: AuditEventPayload) {
    this.emit('audit.log', payload);
  }

  onAudit(listener: (payload: AuditEventPayload) => void | Promise<void>) {
    this.on('audit.log', listener);
  }

  emitNotification(payload: NotificationEventPayload) {
    this.emit('notification.create', payload);
  }

  onNotification(listener: (payload: NotificationEventPayload) => void | Promise<void>) {
    this.on('notification.create', listener);
  }

  emitNotificationPush(payload: NotificationEventPayload) {
    this.emit('notification.push', payload);
  }

  onNotificationPush(listener: (payload: NotificationEventPayload) => void | Promise<void>) {
    this.on('notification.push', listener);
  }

  emitMessage(payload: RealtimeMessagePayload) {
    this.emit('message.new', payload);
  }

  onMessage(listener: (payload: RealtimeMessagePayload) => void | Promise<void>) {
    this.on('message.new', listener);
  }
}

export const eventBus = new DomainEventBus();

