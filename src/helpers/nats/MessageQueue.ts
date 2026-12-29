import { NatsConnection } from '@nats-io/nats-core';

import { formatNatsError } from '../utils';
import { store } from '../../store';
import { addUserNotification } from '../../store/slices/roomSettingsSlice';
import i18n from '../i18n';

interface Message {
  subject: string;
  payload: any;
  onDone?: () => void;
}

// A Map where the key is the full, unique NATS subject.
type SubjectQueues = Map<string, Array<Message>>;

/**
 * A message queue that processes messages in independent, parallel queues
 * based on the message's unique subject which prevents head-of-line blocking.
 * It guarantees that for any single subject, messages are processed in the
 * exact order they were received (FIFO).
 */
export default class MessageQueue {
  private _isConnected: boolean = false;
  private _nc: NatsConnection | undefined;

  private readonly queues: SubjectQueues = new Map();
  private readonly processingSubjects: Set<string> = new Set();

  public setIsConnected = (value: boolean) => {
    this._isConnected = value;
    if (this._isConnected) {
      for (const subject of this.queues.keys()) {
        this.processSubjectQueue(subject).then();
      }
    }
  };

  public setNc = (value: NatsConnection) => {
    this._nc = value;
  };

  /**
   * Queues the message and resolves once it has been published or discarded.
   * While the connection is down the message waits for the next connect, so the
   * promise resolves right away instead of keeping the caller waiting.
   */
  public addToQueue = (message: Message): Promise<void> => {
    const { subject } = message;

    if (!this.queues.has(subject)) {
      this.queues.set(subject, []);
    }
    const subjectQueue = this.queues.get(subject)!;
    subjectQueue.push(message);

    if (!this._isConnected) {
      return Promise.resolve();
    }

    const published = new Promise<void>((resolve) => {
      message.onDone = resolve;
    });
    this.processSubjectQueue(subject).then();
    return published;
  };

  private async processSubjectQueue(subject: string) {
    if (this.processingSubjects.has(subject)) {
      return;
    }

    const subjectQueue = this.queues.get(subject);
    if (!subjectQueue || subjectQueue.length === 0 || !this._isConnected) {
      return;
    }

    this.processingSubjects.add(subject);
    const request = subjectQueue[0];

    try {
      // Core NATS publish is fire-and-forget; no JetStream stream ack is awaited.
      this._nc!.publish(request.subject, request.payload);

      subjectQueue.shift();
      request.onDone?.();
      this.processingSubjects.delete(subject);
      if (subjectQueue.length > 0) {
        this.processSubjectQueue(subject).then();
      }
    } catch (e: any) {
      const formattedError = formatNatsError(e);
      console.error(
        `Found poison message or non-retryable error for subject '${subject}'. Discarding.`,
        { error: formattedError, message: request },
      );
      store.dispatch(
        addUserNotification({
          message: i18n.t('notifications.queue-discarded-message'),
          typeOption: 'error',
        }),
      );

      subjectQueue.shift(); // Discard
      request.onDone?.();
      this.processingSubjects.delete(subject);
      if (subjectQueue.length > 0) {
        this.processSubjectQueue(subject).then();
      }
    }
  }
}
