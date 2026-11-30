import { Dispatch } from 'react';
import { toast } from 'react-toastify';
import { isE2EESupported } from 'livekit-client';
import { jetstream, JetStreamClient } from '@nats-io/jetstream';
import { create, toBinary, toJsonString } from '@bufbuild/protobuf';
import { NatsConnection, tokenAuthenticator, wsconnect } from '@nats-io/nats-core';
import {
  AnalyticsDataMsgSchema,
  AnalyticsEvents,
  AnalyticsEventType,
  ChatMessage,
  ChatMessageSchema,
  ChatMeta,
  ChatMetaSchema,
  DataChannelMessageSchema,
  DataMsgBodyType,
  EndToEndEncryptionFeatures,
  InsightsTranslateTextReqSchema,
  NatsMsgClientToServer,
  NatsMsgClientToServerEvents,
  NatsMsgClientToServerSchema,
  NatsSubjects,
  PrivateDataDeliverySchema,
} from 'plugnmeet-protocol-js';
import { canDeleteMessage, canEditMessage } from '../../components/chat/utils';

import MessageQueue from './MessageQueue';
import SubscriptionHandler from './SubscriptionHandler';

import { IErrorPageProps } from '../../components/extra-pages/Error';
import { IConnectLivekit } from '../livekit/types';
import { store } from '../../store';
import i18n from '../i18n';
import {
  decryptDataFromUint8Array,
  encryptDataToUint8Array,
  importSecretKeyFromPlainText,
} from '../libs/cryptoMessages';
import { ICurrentRoom } from '../../store/slices/interfaces/session';
import { formatNatsError, getChatDonors, isUserRecorder, isValidHttpUrl, sleep } from '../utils';
import {
  addSelfInsertedE2EESecretKey,
  addUserNotification,
  updateIsNatsServerConnected,
} from '../../store/slices/roomSettingsSlice';
import { roomConnectionStatus } from '../../components/app/helper';
import { destroyAudioManager } from '../libs/AudioActivityManager';
import { deleteRoomDB } from '../libs/idb';
import { createLivekitConnection } from '../livekit/utils';
import { executeChatTranslation } from '../../components/translation-transcription/helpers/apiConnections';
import { teardownNativePublisher } from '../nativeBridge';
import { getNotepadController } from '../../components/shared-notepad/NotepadController';
import { getWhiteboardController } from '../../components/whiteboard/collab';
import {
  autoReturnToMainRoom,
  canReturnToMainRoom,
} from '../../components/breakout-room/utils/breakoutRoom';

const RENEW_TOKEN_FREQUENT = 3 * 60 * 1000,
  PING_INTERVAL = 10 * 1000,
  STATUS_CHECKER_INTERVAL = 500,
  USERS_SYNC_INTERVAL = 30 * 1000,
  MAX_MISSED_PONGS = 12,
  // retry quickly so short drops recover before they become user visible
  RECONNECT_TIME_WAIT = 1000,
  // 5s per-server handshake timeout instead of the 20s SDK default, so a
  // stalled proxy/cloudflare connection fails over to the next WS URL quickly
  INITIAL_CONNECT_TIMEOUT = 5000,
  // full passes over the WS URL list before giving up. `waitOnFirstConnect`
  // retries without limit (only a repeated auth failure stops it) and the SDK
  // gives no handle to cancel a dial, so a leave during the wait would still
  // connect afterwards
  MAX_INITIAL_CONNECT_ATTEMPTS = 3,
  // warn about a drop early, but keep media/UI untouched for the full grace
  // period the server uses before it marks the user offline
  DISCONNECT_TOAST_DELAY = 4000,
  DISCONNECT_GRACE_PERIOD = 15000,
  // never block leaving on a slow/dropped connection
  LEAVE_ROOM_TIMEOUT = 3000;
export type PrivateDataDeliveryType = 'CHAT' | 'DATA_MSG' | 'WHITEBOARD_MSG';

export default class ConnectNats {
  // connections
  private _nc: NatsConnection | undefined;
  private _js: JetStreamClient | undefined;
  // auth
  private readonly _natsWSUrls: string[];
  private _token: string;
  // e2ee
  private _enableE2EE: boolean = false;
  private _enableE2EEChat: boolean = false;
  private _enableE2EEWhiteboard: boolean = false;
  // ui
  private toastIdConnecting: any = undefined;

  // room info
  private readonly _roomId: string;
  private readonly _userId: string;
  private _userName: string = '';
  private _isAdmin: boolean = false;
  private readonly _isRecorder: boolean = false;
  private readonly _roomStreamName: string;
  private readonly _subjects: NatsSubjects;
  // this value won't be updated
  // so, don't use it for metadata those will be updated
  private _currentRoomInfo: ICurrentRoom | undefined;

  // intervals
  private tokenRenewInterval: any;
  private pingInterval: any;
  private statusCheckerInterval: any;
  private disconnectGraceTimer: any;
  private disconnectToastTimer: any;
  private reconciliationInterval: any;
  private missedPongs = 0;
  private pongMissedToastId: any;
  private isRoomReconnecting: boolean = false;
  private _mediaServerDataRequested = false;
  // the user connected while waiting for approval, so the connection needs to
  // be re-created once approved (new token with different permissions)
  private _connectedInWaitingRoom = false;
  private _isReconnectingForApproval = false;
  // bumped by every openConn/endSession so a dial that finishes late knows the session it was started for is gone
  private connectGeneration = 0;

  // state setters
  private readonly _setErrorState: Dispatch<IErrorPageProps>;
  private readonly _setRoomConnectionStatusState: Dispatch<roomConnectionStatus>;
  private readonly _setCurrentMediaServerConn: Dispatch<IConnectLivekit>;

  // media
  private _mediaServerConn: IConnectLivekit | undefined = undefined;
  // helpers
  private readonly messageQueue: MessageQueue;
  private readonly subscriptionHandler: SubscriptionHandler;
  private readonly reconnectCallbacks = new Set<() => void>();

  constructor(
    natsWSUrls: string[],
    token: string,
    roomId: string,
    userId: string,
    roomStreamName: string,
    subjects: NatsSubjects,
    setErrorState: Dispatch<IErrorPageProps>,
    setRoomConnectionStatusState: Dispatch<roomConnectionStatus>,
    setCurrentMediaServerConn: Dispatch<IConnectLivekit>,
  ) {
    this._natsWSUrls = natsWSUrls;
    this._token = token;
    this._roomId = roomId;
    this._userId = userId;
    this._isRecorder = isUserRecorder(userId);
    this._roomStreamName = roomStreamName;
    this._subjects = subjects;

    this._setErrorState = setErrorState;
    this._setRoomConnectionStatusState = setRoomConnectionStatusState;
    this._setCurrentMediaServerConn = setCurrentMediaServerConn;

    this.messageQueue = new MessageQueue();
    this.subscriptionHandler = new SubscriptionHandler(this);
  }

  // getters & setters for private properties
  /**
   * NATS connection
   */
  get nc(): NatsConnection | undefined {
    return this._nc;
  }
  /**
   * NATS JetStream client
   */
  get js(): JetStreamClient | undefined {
    return this._js;
  }
  /**
   * Is the current user an admin
   */
  get isAdmin(): boolean {
    return this._isAdmin;
  }
  /**
   * Set if the current user is an admin
   * @param isAdmin
   */
  set isAdmin(isAdmin: boolean) {
    this._isAdmin = isAdmin;
  }
  /**
   * The ID of the room
   */
  get roomId(): string {
    return this._roomId;
  }
  /**
   * The ID of the current user
   */
  get userId(): string {
    return this._userId;
  }
  /**
   * The name of the current user
   */
  get userName(): string {
    return this._userName;
  }
  /**
   * Set the name of the current user
   * @param userName
   */
  set userName(userName: string) {
    this._userName = userName;
  }
  /**
   * Is the current user a recorder
   */
  get isRecorder(): boolean {
    return this._isRecorder;
  }
  /**
   * The name of the room stream
   */
  get roomStreamName(): string {
    return this._roomStreamName;
  }
  /**
   * NATS subjects
   */
  get subjects(): NatsSubjects {
    return this._subjects;
  }
  /**
   * The media server connection
   */
  get mediaServerConn(): IConnectLivekit | undefined {
    return this._mediaServerConn;
  }
  /**
   * The NATS token
   */
  get token(): string {
    return this._token;
  }
  /**
   * Set the NATS token
   * @param token
   */
  set token(token: string) {
    this._token = token;
  }
  /**
   * Is E2EE enabled
   */
  get enableE2EE(): boolean {
    return this._enableE2EE;
  }
  /**
   * Is E2EE enabled for chat
   */
  get enableE2EEChat(): boolean {
    return this._enableE2EEChat;
  }
  /**
   * Is E2EE enabled for whiteboard
   */
  get enableE2EEWhiteboard(): boolean {
    return this._enableE2EEWhiteboard;
  }
  /**
   * The current room info
   */
  get currentRoomInfo(): ICurrentRoom | undefined {
    return this._currentRoomInfo;
  }
  /**
   * Set the current room info
   * @param currentRoomInfo
   */
  set currentRoomInfo(currentRoomInfo: ICurrentRoom | undefined) {
    this._currentRoomInfo = currentRoomInfo;
  }

  /**
   * Creates the websocket connection. Each attempt tries every URL in
   * `_natsWSUrls`; a failed pass is retried so transient proxy/cloudflare
   * failures on the first attempt do not end the session.
   */
  private connectWithRetry = async (): Promise<NatsConnection> => {
    let lastErr: unknown;
    for (let attempt = 1; attempt <= MAX_INITIAL_CONNECT_ATTEMPTS; attempt++) {
      try {
        return await wsconnect({
          name: `plugnmeet-client-${this._roomId}_${this._userId}`,
          servers: this._natsWSUrls,
          // only use the configured WS URLs; cluster-gossiped servers are NATS endpoints without websocket
          ignoreClusterUpdates: true,
          authenticator: tokenAuthenticator(() => this._token),
          inboxPrefix: `_INBOX.${this._roomId}.${this._userId}`,
          pingInterval: PING_INTERVAL,
          noEcho: true,
          reconnectTimeWait: RECONNECT_TIME_WAIT,
          timeout: INITIAL_CONNECT_TIMEOUT,
        });
      } catch (err) {
        lastErr = err;
        if (attempt < MAX_INITIAL_CONNECT_ATTEMPTS) {
          console.warn(
            `NATS initial connect attempt ${attempt}/${MAX_INITIAL_CONNECT_ATTEMPTS} failed, retrying...`,
            err,
          );
          await sleep(RECONNECT_TIME_WAIT);
        }
      }
    }
    throw lastErr;
  };

  /**
   * Opens the NATS connection and sets up JetStream, subscriptions and the
   * periodic tasks. When `isReconnect` is true (e.g. after the user has been
   * approved from the waiting room), the existing connection is fully closed
   * first and the already-running periodic tasks are kept as they are.
   */
  public openConn = async (isReconnect = false): Promise<boolean> => {
    const generation = ++this.connectGeneration;

    if (isReconnect) {
      this._isReconnectingForApproval = true;
      this.messageQueue.setIsConnected(false);

      // stop the old connection's status checker and clear its reconnect UI
      this.clearDisconnectGraceTimers();
      clearInterval(this.statusCheckerInterval);
      this.statusCheckerInterval = undefined;
      this.dismissReconnectingToast();
      this.isRoomReconnecting = false;

      // fully close the old connection (including its subscriptions and status
      // iterator) before creating the new one
      const oldNc = this._nc;
      this._nc = undefined;
      if (oldNc && !oldNc.isClosed()) {
        await oldNc.close();
        await oldNc.closed();
      }
    }

    let nc: NatsConnection;
    try {
      nc = await this.connectWithRetry();
    } catch (e) {
      // the session ended while we were dialing; nobody is waiting for this
      if (generation !== this.connectGeneration) {
        return false;
      }
      this._isReconnectingForApproval = false;
      console.error(e);
      this.setErrorStatus(i18n.t('notifications.nats-error-title'), formatNatsError(e));
      return false;
    }

    // leaving during the dial must not publish a ghost "online" connection
    if (generation !== this.connectGeneration) {
      void nc.close();
      return false;
    }

    this._nc = nc;
    this.messageQueue.setNc(nc);
    console.info(`connected ${nc.getServer()}`);

    if (!isReconnect) {
      this._setRoomConnectionStatusState('receiving-data');
    }

    this._js = jetstream(this._nc);
    this.messageQueue.setJs(this._js);
    this.messageQueue.setIsConnected(true);
    this._isReconnectingForApproval = false;

    // now change status to connected
    store.dispatch(updateIsNatsServerConnected(true));
    // start monitoring connection
    void this.monitorConnStatus();
    // initialize all subscriptions
    this.subscriptionHandler.initializeSubscriptions();

    if (!isReconnect) {
      this.startTokenRenewInterval();
      this.startPingToServer();

      // request for initial data
      await this.sendMessageToSystemWorker(
        create(NatsMsgClientToServerSchema, {
          event: NatsMsgClientToServerEvents.REQ_INITIAL_DATA,
        }),
      );
    }

    return true;
  };

  /**
   * Tells the server that we are leaving on purpose, so it can mark us offline
   * right away instead of waiting for the disconnect grace period.
   */
  public leaveRoom = async (msg: string, backToMainRoom?: boolean) => {
    clearInterval(this.pingInterval); // a late PING must not mark us online again
    await Promise.race([
      this.sendMessageToSystemWorker(
        create(NatsMsgClientToServerSchema, {
          event: NatsMsgClientToServerEvents.REQ_LEAVE_ROOM,
        }),
      ),
      sleep(LEAVE_ROOM_TIMEOUT),
    ]);
    await this.endSession(msg, backToMainRoom);
  };

  public endSession = async (msg: string, backToMainRoom?: boolean) => {
    // invalidate a connect that is still dialing, so it cannot come online after the user has left
    this.connectGeneration++;

    // Hybrid mode: tell the native host to release its LiveKit publisher + media
    // (no-op in a regular browser)
    teardownNativePublisher();

    // Immediately update UI and stop new messages
    this.setErrorStatus(i18n.t('notifications.room-disconnected-title'), i18n.t(msg));
    this.messageQueue.setIsConnected(false);
    this._setRoomConnectionStatusState('disconnected');

    // Clear all intervals to prevent further actions
    if (this.pongMissedToastId) {
      toast.dismiss(this.pongMissedToastId);
      this.pongMissedToastId = undefined;
    }
    clearInterval(this.tokenRenewInterval);
    clearInterval(this.pingInterval);
    clearInterval(this.reconciliationInterval);
    clearInterval(this.statusCheckerInterval);
    this.statusCheckerInterval = undefined;
    this.clearDisconnectGraceTimers();
    this.dismissReconnectingToast();
    this.subscriptionHandler.handleParticipants.clearParticipantCounterInterval();

    // Concurrently run all cleanup tasks.
    const cleanupPromises: Promise<void>[] = [];
    if (this.mediaServerConn) {
      cleanupPromises.push(this.mediaServerConn.disconnectRoom(true));
    }
    if (this._nc && !this._nc.isClosed()) {
      cleanupPromises.push(this._nc.close());
    }

    if (msg === 'notifications.switching-room') {
      // when back from breakout room to main room then we'll only do cleanup
      // NOT: when we're going from main room to breakout room otherwise we'll lose data
      if (backToMainRoom) {
        cleanupPromises.push(deleteRoomDB());
      }
    } else {
      cleanupPromises.push(deleteRoomDB());
    }

    cleanupPromises.push(getNotepadController().destroy());
    cleanupPromises.push(getWhiteboardController().destroy());

    await Promise.allSettled(cleanupPromises);

    // Final resource cleanup
    destroyAudioManager();

    // read from the store: metadata may have been updated since the initial
    // data (e.g. waiting room approval, logoutUrl changes)
    const meta = store.getState().session.currentRoom.metadata;
    // An admin always goes back to the main room they came from, even when
    // observing a participant's 1-on-1 AI session room. A learner of such a room
    // never returns: its end is the end of their session.
    if (!backToMainRoom && canReturnToMainRoom(meta, this._isAdmin)) {
      const returned = await autoReturnToMainRoom();
      if (returned) {
        return;
      }
    }

    // Handle post-session navigation after a delay. Only a room that carries a
    // logout url redirects there: a normal room, or the learner's 1-on-1 AI
    // session room that inherited it from its parent. A breakout room never
    // redirects an admin, who belongs to the main room.
    setTimeout(() => {
      if (meta?.isBreakoutRoom && this._isAdmin) {
        return;
      }
      if (meta?.logoutUrl && isValidHttpUrl(meta.logoutUrl)) {
        window.location.replace(meta.logoutUrl);
      }
    }, 3000);
  };

  public setErrorStatus(title: string, reason: string) {
    this._setRoomConnectionStatusState('error');
    this._setErrorState({
      title: title,
      text: reason,
    });
  }

  public setRoomConnectionStatusState(status: roomConnectionStatus) {
    this._setRoomConnectionStatusState(status);
  }

  public setConnectedInWaitingRoom(val: boolean) {
    this._connectedInWaitingRoom = val;
  }

  /**
   * Cancels the pending disconnect timers (the connection is back or the
   * session is being torn down).
   */
  private clearDisconnectGraceTimers() {
    clearTimeout(this.disconnectGraceTimer);
    this.disconnectGraceTimer = undefined;
    clearTimeout(this.disconnectToastTimer);
    this.disconnectToastTimer = undefined;
  }

  private dismissReconnectingToast() {
    if (this.toastIdConnecting) {
      toast.dismiss(this.toastIdConnecting);
      this.toastIdConnecting = undefined;
    }
  }

  private showReconnectingToast() {
    if (this.toastIdConnecting) {
      return;
    }
    this.toastIdConnecting = toast.loading(i18n.t('notifications.room-disconnected-reconnecting'), {
      type: 'warning',
      closeButton: false,
      autoClose: false,
    });
  }

  /**
   * Warns about a drop after `DISCONNECT_TOAST_DELAY`, but keeps media and the
   * rest of the UI untouched until `DISCONNECT_GRACE_PERIOD` has passed, so
   * short lived drops go unnoticed.
   */
  private startDisconnectGracePeriod(nc: NatsConnection) {
    if (this.disconnectGraceTimer || this.disconnectToastTimer) {
      return;
    }
    // the connection was replaced or is being recreated after approval
    const isStale = () => this._isReconnectingForApproval || this._nc !== nc;

    this.disconnectToastTimer = setTimeout(() => {
      this.disconnectToastTimer = undefined;
      if (isStale()) {
        return;
      }
      this.showReconnectingToast();
    }, DISCONNECT_TOAST_DELAY);

    this.disconnectGraceTimer = setTimeout(() => {
      this.disconnectGraceTimer = undefined;
      if (isStale()) {
        return;
      }
      store.dispatch(updateIsNatsServerConnected(false));
      this.showReconnectingToast();
    }, DISCONNECT_GRACE_PERIOD);
  }

  private async monitorConnStatus() {
    // keep a reference to the connection this monitor belongs to, so that
    // events from a replaced/old connection can be ignored
    const nc = this._nc;
    if (typeof nc === 'undefined') {
      return;
    }
    const startStatusChecker = () => {
      if (typeof this.statusCheckerInterval === 'undefined') {
        this.statusCheckerInterval = setInterval(() => {
          if (nc.isClosed() || this._nc !== nc) {
            clearInterval(this.statusCheckerInterval);
            this.statusCheckerInterval = undefined;
            this.clearDisconnectGraceTimers();
            // the connection is being replaced intentionally (e.g. reconnect
            // after approval), so it must not end the session
            if (this._nc !== nc || this._isReconnectingForApproval) {
              return;
            }
            this.messageQueue.setIsConnected(false);
            this.endSession('notifications.room-disconnected-network-error');
            this.isRoomReconnecting = false;
          }
        }, STATUS_CHECKER_INTERVAL);
      }
    };

    for await (const s of nc.status()) {
      // the old connection is being closed intentionally to reconnect after
      // approval, or it has already been replaced, so its status events must
      // not affect the session (any pending grace timer is cleared by
      // openConn(true)/endSession)
      if (this._isReconnectingForApproval || this._nc !== nc) {
        return;
      }

      switch (s.type) {
        case 'close':
          // the connection is gone for good, so nothing is left to wait for
          this.clearDisconnectGraceTimers();
          store.dispatch(updateIsNatsServerConnected(false));
          this.messageQueue.setIsConnected(false);
          break;
        case 'disconnect':
        case 'staleConnection':
          // buffer outgoing messages right away, but keep media and the UI
          // untouched until the grace period expires
          this.messageQueue.setIsConnected(false);
          // catch a permanent close while we wait for the reconnect
          startStatusChecker();
          this.startDisconnectGracePeriod(nc);
          break;
        case 'reconnecting':
          if (!this.isRoomReconnecting) {
            this.isRoomReconnecting = true;
            startStatusChecker();
            // the toast/UI update is owned by the grace timers
            this.startDisconnectGracePeriod(nc);
          }
          break;
        case 'reconnect':
        case 'forceReconnect':
          this.clearDisconnectGraceTimers();
          this.dismissReconnectingToast();
          store.dispatch(updateIsNatsServerConnected(true));
          this.messageQueue.setIsConnected(true);

          clearInterval(this.statusCheckerInterval);
          this.statusCheckerInterval = undefined;
          this.isRoomReconnecting = false;
          this.notifyReconnect();
          break;
        case 'slowConsumer':
          // the client is not consuming fast enough (busy CPU or a throttled
          // tab), which is not proof of a bad network; keep it out of the UI
          console.warn('NATS slow consumer: client is not keeping up with the subscription');
          break;
      }
    }
  }

  /**
   * Sends a message to the system worker with guaranteed delivery.
   * This method uses JetStream to ensure the message is received by the server.
   * It is used for critical messages like PINGs, token renewals, and private data delivery.
   * @param data The message to send.
   */
  public sendMessageToSystemWorker = (data: NatsMsgClientToServer) => {
    const subject = this._subjects.systemJsWorker + '.' + this._roomId + '.' + this._userId;
    return this.messageQueue.addToQueue({
      subject,
      payload: toBinary(NatsMsgClientToServerSchema, data),
      useJetStream: true,
    });
  };

  /**
   * Sends a message to the system worker over the lightweight core NATS pub/sub
   * transport (fire-and-forget, no JetStream ack).
   * @param data The message to send.
   */
  public sendMessageToCoreWorker = (data: NatsMsgClientToServer) => {
    const subject = this._subjects.systemCoreWorker + '.' + this._roomId + '.' + this._userId;
    this.messageQueue.addToQueue({
      subject,
      payload: toBinary(NatsMsgClientToServerSchema, data),
    });
  };

  private sendPrivateData(
    payload: Uint8Array<ArrayBufferLike>,
    type: PrivateDataDeliveryType,
    toUserId: string,
    echoToSender: boolean,
  ) {
    const msg = toJsonString(
      PrivateDataDeliverySchema,
      create(PrivateDataDeliverySchema, {
        toUserId,
        echoToSender,
        type,
      }),
    );

    void this.sendMessageToSystemWorker(
      create(NatsMsgClientToServerSchema, {
        event: NatsMsgClientToServerEvents.REQ_PRIVATE_DATA_DELIVERY,
        msg,
        binMsg: payload,
      }),
    );
  }

  public async encryptData(payload: Uint8Array) {
    try {
      //  Encrypt the binary data directly to a Uint8Array
      return await encryptDataToUint8Array(payload);
    } catch (e: any) {
      store.dispatch(
        addUserNotification({
          message: i18n.t('notifications.encryption-error', {
            error: e.message,
          }),
          typeOption: 'error',
        }),
      );
      console.error('Encryption error:' + e.message);
    }
    return undefined;
  }

  public async decryptData(payload: Uint8Array) {
    try {
      return await decryptDataFromUint8Array(payload);
    } catch (e: any) {
      store.dispatch(
        addUserNotification({
          message: i18n.t('notifications.decryption-error', {
            error: e.message,
          }),
          typeOption: 'error',
        }),
      );
      console.error('Decryption error:' + e.message);
    }
    return undefined;
  }

  private deliverChatMessage = async (chatMessage: ChatMessage) => {
    let payload: Uint8Array = toBinary(ChatMessageSchema, chatMessage);

    if (this._enableE2EEChat) {
      const data = await this.encryptData(payload);
      if (typeof data === 'undefined') {
        return;
      }
      payload = data;
    }

    if (chatMessage.isPrivate) {
      this.sendPrivateData(payload, 'CHAT', chatMessage.toUserId!, false);
    } else {
      const subject = `${this._subjects.chat}.${this._roomId}`;
      void this.messageQueue.addToQueue({
        subject,
        payload,
      });
    }

    if (chatMessage.isPrivate) {
      this.sendAnalyticsData(
        AnalyticsEvents.ANALYTICS_EVENT_USER_PRIVATE_CHAT,
        AnalyticsEventType.USER,
        '',
        '',
        '1',
      );
    } else {
      this.sendAnalyticsData(
        AnalyticsEvents.ANALYTICS_EVENT_USER_PUBLIC_CHAT,
        AnalyticsEventType.USER,
        '',
        '',
        '1',
      );
    }

    // to add original message as own
    await this.subscriptionHandler.handleChat.handleMsg(
      create(ChatMessageSchema, { ...chatMessage }),
    );
  };

  /**
   * Sends a new chat message. Translation applies to new messages only;
   * edits/deletes reuse the original payload via deliverChatMessage.
   */
  public sendChatMsg = async (
    to: string,
    msg: string,
    meta?: Partial<Omit<ChatMeta, '$typeName' | '$unknown'>>,
  ) => {
    if (!this._nc || this._nc.isClosed()) {
      return;
    }

    const isPrivate = to !== 'public';
    const chatMessage = create(ChatMessageSchema, {
      id: window.crypto.randomUUID(),
      fromName: this._userName,
      fromUserId: this._userId,
      sentAt: Date.now().toString(),
      toUserId: to !== 'public' ? to : undefined,
      isPrivate: isPrivate,
      message: msg,
      fromAdmin: this.isAdmin,
      meta: meta ? create(ChatMetaSchema, meta) : undefined,
    });

    // check translation settings
    const state = store.getState();
    const chatTranslationFeatures =
      state.session.currentRoom?.metadata?.roomFeatures?.insightsFeatures?.chatTranslationFeatures;
    if (chatTranslationFeatures && chatTranslationFeatures.isEnabled) {
      // we'll get our selected lang
      const selectedChatTransLang = state.roomSettings.selectedChatTransLang;
      if (selectedChatTransLang !== '') {
        try {
          // we'll need to send request to get translation of selected lang
          const body = create(InsightsTranslateTextReqSchema, {
            text: chatMessage.message,
            sourceLang: selectedChatTransLang,
            targetLangs: chatTranslationFeatures.allowedTransLangs,
          });
          const res = await executeChatTranslation(body);
          if (res.status && res.result) {
            chatMessage.sourceLang = selectedChatTransLang;
            chatMessage.translations = res.result.translations;
          } else {
            console.error(res.msg);
          }
        } catch (e) {
          console.error(e);
        }
      }
    }

    await this.deliverChatMessage(chatMessage);
  };

  public editChatMessage = async (original: ChatMessage, newHtmlMessage: string) => {
    if (!this._nc || this._nc.isClosed()) {
      return;
    }
    if (!canEditMessage(original, this._userId)) {
      return;
    }
    const updated = create(ChatMessageSchema, {
      ...original,
      message: newHtmlMessage,
      meta: create(ChatMetaSchema, {
        replyToId: original.meta?.replyToId,
        replyToName: original.meta?.replyToName,
        replyToText: original.meta?.replyToText,
        editedAt: Date.now().toString(),
        isDeleted: false,
      }),
    });
    await this.deliverChatMessage(updated);
  };

  public deleteChatMessage = async (
    original: ChatMessage,
    deleterUserId: string,
    deleterIsAdmin: boolean,
  ) => {
    if (!this._nc || this._nc.isClosed()) {
      return;
    }
    if (!canDeleteMessage(original, deleterUserId, deleterIsAdmin)) {
      return;
    }
    const deletedByOther = original.fromUserId !== deleterUserId;
    const updated = create(ChatMessageSchema, {
      ...original,
      message: '',
      translations: {},
      sourceLang: undefined,
      meta: create(ChatMetaSchema, {
        replyToId: original.meta?.replyToId,
        replyToName: original.meta?.replyToName,
        replyToText: original.meta?.replyToText,
        editedAt: original.meta?.editedAt,
        isDeleted: true,
        deletedBy: deletedByOther ? deleterUserId : undefined,
      }),
    });
    await this.deliverChatMessage(updated);
  };

  /**
   * Sends whiteboard data as a fire-and-forget message on the whiteboard
   * subject. Supports JSON control messages (`message`) and Yjs binary
   * updates (`binMessage`). E2EE uses `_enableE2EEWhiteboard`.
   */
  public sendWhiteboardData = async (
    type: DataMsgBodyType,
    payload: {
      message?: string;
      binMessage?: Uint8Array;
      id?: string;
      to?: string;
    } = {},
  ) => {
    if (!this._nc || this._nc.isClosed()) {
      return;
    }

    const data = create(DataChannelMessageSchema, {
      type,
      id: payload.id,
      fromUserId: this._userId,
      toUserId: payload.to,
      message: payload.message,
      binMessage: payload.binMessage,
    });

    let encoded: Uint8Array = toBinary(DataChannelMessageSchema, data);
    if (this._enableE2EEWhiteboard) {
      const enc = await this.encryptData(encoded);
      if (typeof enc === 'undefined') {
        return;
      }
      encoded = enc;
    }

    if (payload.to) {
      this.sendPrivateData(encoded, 'WHITEBOARD_MSG', payload.to, false);
    } else {
      const subject = `${this._subjects.whiteboard}.${this._roomId}`;
      this.messageQueue.addToQueue({ subject, payload: encoded });
    }
  };

  /**
   * Sends a generic data message.
   * Private messages are sent via the system worker with JetStream's guaranteed delivery.
   * Public messages are sent as fire-and-forget core NATS messages to the public data channel subject.
   * Both are managed by the MessageQueue.
   */
  public sendDataMessage = async (type: DataMsgBodyType, msg: string, to?: string) => {
    await this.publishData(type, {
      message: msg,
      to,
    });
  };

  /**
   * Asks the earliest-joined peers to resend their current public chat
   * snapshot (REQ_PUBLIC_CHAT_DATA). Responses merge via addAllChatMessages,
   * which dedupes by id — so this is safe to call on demand (manual sync
   * button) as well as on join. Useful when messages were missed because
   * chat is peer-to-peer with no server store.
   */
  public requestPublicChatSync = async () => {
    if (!this._nc || this._nc.isClosed()) {
      return;
    }
    const donors = getChatDonors();
    for (let i = 0; i < donors.length; i++) {
      await this.sendDataMessage(DataMsgBodyType.REQ_PUBLIC_CHAT_DATA, '', donors[i].userId);
    }
  };

  public publishData = async (
    type: DataMsgBodyType,
    payload: {
      message?: string;
      binMessage?: Uint8Array;
      id?: string;
      to?: string;
    } = {},
  ) => {
    if (!this._nc || this._nc.isClosed()) {
      return;
    }

    const data = create(DataChannelMessageSchema, {
      type,
      id: payload.id,
      fromUserId: this._userId,
      toUserId: payload.to,
      message: payload.message,
      binMessage: payload.binMessage,
    });

    let encoded: Uint8Array = toBinary(DataChannelMessageSchema, data);
    if (this._enableE2EE) {
      const enc = await this.encryptData(encoded);
      if (typeof enc === 'undefined') {
        return;
      }
      encoded = enc;
    }

    if (payload.to) {
      this.sendPrivateData(encoded, 'DATA_MSG', payload.to, false);
    } else {
      const subject = `${this._subjects.dataChannel}.${this._roomId}`;
      this.messageQueue.addToQueue({ subject, payload: encoded });
    }
  };

  public onReconnect = (cb: () => void) => {
    this.reconnectCallbacks.add(cb);
    return () => {
      this.reconnectCallbacks.delete(cb);
    };
  };

  private notifyReconnect = () => {
    // core NATS loses messages published while we were disconnected, so the
    // participant list may be stale; refresh it now and restart the poll
    // instead of waiting up to USERS_SYNC_INTERVAL for the next tick
    if (this.reconciliationInterval) {
      clearInterval(this.reconciliationInterval);
      this.reconciliationInterval = undefined;
      this.startUsersSync();
      this.requestOnlineUsersList();
    }
    this.reconnectCallbacks.forEach((cb) => cb());
  };

  /**
   * Sends analytics data to the server as a lightweight, fire-and-forget message.
   * This method uses the core NATS subject `systemCoreWorker` via the `MessageQueue`
   */
  public sendAnalyticsData = (
    event_name: AnalyticsEvents,
    event_type: AnalyticsEventType = AnalyticsEventType.USER,
    hset_value?: string,
    event_value_string?: string,
    event_value_integer?: string,
  ) => {
    const analyticsMsg = create(AnalyticsDataMsgSchema, {
      eventType: event_type,
      eventName: event_name,
      roomId: this._roomId,
      userId: this._userId,
      hsetValue: hset_value,
      eventValueString: event_value_string,
      eventValueInteger: event_value_integer,
    });

    const data = create(NatsMsgClientToServerSchema, {
      event: NatsMsgClientToServerEvents.PUSH_ANALYTICS_DATA,
      msg: toJsonString(AnalyticsDataMsgSchema, analyticsMsg),
    });

    this.sendMessageToCoreWorker(data);
  };

  private startTokenRenewInterval() {
    if (this.tokenRenewInterval) {
      return;
    }
    this.tokenRenewInterval = setInterval(() => {
      void this.sendMessageToSystemWorker(
        create(NatsMsgClientToServerSchema, {
          event: NatsMsgClientToServerEvents.REQ_RENEW_PNM_TOKEN,
          msg: this._token,
        }),
      );
    }, RENEW_TOKEN_FREQUENT);
  }

  public handlePong() {
    this.missedPongs = 0;
    if (this.pongMissedToastId) {
      toast.dismiss(this.pongMissedToastId);
      this.pongMissedToastId = undefined;
    }
  }

  private startPingToServer() {
    if (this.pingInterval) {
      // Already running, no need to start another.
      return;
    }
    const ping = async () => {
      if (this.missedPongs === 6) {
        this.pongMissedToastId = toast.loading(i18n.t('notifications.server-not-responding'), {
          type: 'warning',
          closeButton: false,
          autoClose: false,
        });
      } else if (this.missedPongs >= MAX_MISSED_PONGS) {
        await this.endSession('notifications.room-disconnected-server-unresponsive');
        return;
      }

      this.sendMessageToCoreWorker(
        create(NatsMsgClientToServerSchema, {
          event: NatsMsgClientToServerEvents.PING,
        }),
      );
      this.missedPongs++;
    };
    this.pingInterval = setInterval(ping, PING_INTERVAL);
    // start instantly
    void ping();
  }

  public startUsersSync = () => {
    if (this.reconciliationInterval) {
      return;
    }
    this.reconciliationInterval = setInterval(this.requestOnlineUsersList, USERS_SYNC_INTERVAL);
  };

  private requestOnlineUsersList = () => {
    this.sendMessageToCoreWorker(
      create(NatsMsgClientToServerSchema, {
        event: NatsMsgClientToServerEvents.REQ_ONLINE_USERS_LIST,
      }),
    );
  };

  /**
   * Requests media server data to establish the media connection.
   * Call only when ready to join — the media token may expire if requested too early.
   */
  public requestMediaServerData = async () => {
    if (this._mediaServerDataRequested) return;
    this._mediaServerDataRequested = true;

    if (this._connectedInWaitingRoom) {
      this._connectedInWaitingRoom = false;
      const ok = await this.openConn(true);
      if (!ok) {
        return;
      }
    }

    if (!this._mediaServerConn) {
      const currentRoom = store.getState().session.currentRoom;
      const e2ee = currentRoom.metadata?.roomFeatures?.endToEndEncryptionFeatures;
      const mediaInitialized = await this.initializeMediaServer(e2ee, currentRoom.sid);
      if (!mediaInitialized) {
        return;
      }
    }

    void this.sendMessageToSystemWorker(
      create(NatsMsgClientToServerSchema, {
        event: NatsMsgClientToServerEvents.REQ_MEDIA_SERVER_DATA,
      }),
    );
  };

  public async initializeMediaServer(
    e2ee: EndToEndEncryptionFeatures | undefined,
    roomSid: string,
  ) {
    if (typeof this._mediaServerConn !== 'undefined') {
      return false;
    }
    let encryptionKey: string | undefined = undefined;

    if (e2ee && e2ee.isEnabled) {
      if (!isE2EESupported()) {
        this.setErrorStatus(
          i18n.t('notifications.e2ee-unsupported-browser-title'),
          i18n.t('notifications.e2ee-unsupported-browser-msg'),
        );
        return false;
      }

      encryptionKey = e2ee.encryptionKey;
      if (e2ee.enabledSelfInsertEncryptionKey) {
        encryptionKey = store.getState().roomSettings.selfInsertedE2EESecretKey;
        // clean as soon as we've done with it
        store.dispatch(addSelfInsertedE2EESecretKey(''));
      }

      if (encryptionKey) {
        await importSecretKeyFromPlainText(encryptionKey, roomSid);

        this._enableE2EE = true;
        this._enableE2EEChat = e2ee.includedChatMessages;
        this._enableE2EEWhiteboard = e2ee.includedWhiteboard;
      } else {
        this.setErrorStatus(
          i18n.t('notifications.e2ee-invalid-key-title'),
          i18n.t('notifications.e2ee-invalid-key-msg'),
        );
        return false;
      }
    }

    this._mediaServerConn = createLivekitConnection(
      this._setErrorState,
      this._setRoomConnectionStatusState,
      this._userId,
      this._enableE2EE,
      encryptionKey,
    );

    this._setCurrentMediaServerConn(this._mediaServerConn);
    return true;
  }
}
