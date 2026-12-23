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
  userId: string;
  title: string;
  body: string;
  type: 'application' | 'job' | 'system' | 'message';
  link?: string;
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
}

export const eventBus = new DomainEventBus();

