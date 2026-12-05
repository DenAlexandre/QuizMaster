import {
  OnGatewayInit,
  OnGatewayDisconnect,
  MessageBody,
  ConnectedSocket,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Logger } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { GameStateService } from './game-state.service';

type PowerType = 'STEAL_HALF' | 'DOUBLE_POINTS' | 'HIDE_TWO' | 'REDUCE_TIME';

@WebSocketGateway({ cors: { origin: true } })
export class GameGateway implements OnGatewayInit, OnGatewayDisconnect {
  private readonly logger = new Logger(GameGateway.name);

  @WebSocketServer()
  server!: Server;

  constructor(private readonly game: GameStateService) {}

  afterInit(server: Server) {
    this.game.setServer(server);
    this.logger.log('WebSocket Game gateway prête');
  }

  handleDisconnect(client: Socket) {
    this.game.markDisconnected(client.id);
  }

  // ───────────────────────── Master ─────────────────────────

  @SubscribeMessage('master:create')
  async onCreate(
    @ConnectedSocket() client: Socket,
    @MessageBody()
    payload: { questionCount?: number; categoryKeys?: string[] },
  ) {
    const res = await this.game.createGame(payload ?? {});
    this.game.setMasterSocket(res.pin, client.id);
    return res; // ack
  }

  @SubscribeMessage('master:rejoin')
  onMasterRejoin(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { pin: string },
  ) {
    return this.game.rejoinMaster(payload.pin, client.id);
  }

  @SubscribeMessage('master:setCategories')
  async onSetCategories(
    @MessageBody() payload: { pin: string; categoryKeys: string[] },
  ) {
    await this.game.setCategories(payload.pin, payload.categoryKeys);
  }

  @SubscribeMessage('master:start')
  async onStart(@MessageBody() payload: { pin: string }) {
    await this.game.start(payload.pin);
  }

  @SubscribeMessage('master:showIntro')
  onShowIntro(@MessageBody() payload: { pin: string }) {
    this.game.showIntro(payload.pin);
  }

  @SubscribeMessage('master:nextQuestion')
  async onNext(@MessageBody() payload: { pin: string }) {
    await this.game.nextQuestion(payload.pin);
  }

  @SubscribeMessage('master:reveal')
  async onReveal(@MessageBody() payload: { pin: string }) {
    await this.game.reveal(payload.pin);
  }

  @SubscribeMessage('master:showScoreboard')
  onScoreboard(@MessageBody() payload: { pin: string }) {
    this.game.showScoreboard(payload.pin);
  }

  @SubscribeMessage('master:showPodium')
  async onPodium(@MessageBody() payload: { pin: string }) {
    await this.game.showPodium(payload.pin);
  }

  @SubscribeMessage('master:grantPower')
  onGrant(
    @MessageBody()
    payload: { pin: string; ownerId: string; type: PowerType },
  ) {
    this.game.grantPower(payload.pin, payload.ownerId, payload.type);
  }

  @SubscribeMessage('master:kickPlayer')
  onKick(@MessageBody() payload: { pin: string; playerId: string }) {
    this.game.kickPlayer(payload.pin, payload.playerId);
  }

  // ───────────────────────── Board ─────────────────────────

  @SubscribeMessage('board:join')
  onBoardJoin(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { pin: string },
  ) {
    this.game.joinBoard(payload.pin, client.id);
  }

  // ───────────────────────── Joueur ─────────────────────────

  @SubscribeMessage('player:join')
  async onPlayerJoin(
    @ConnectedSocket() client: Socket,
    @MessageBody()
    payload: { pin: string; nickname: string; avatar?: string },
  ) {
    return this.game.joinPlayer(
      payload.pin,
      payload.nickname,
      payload.avatar,
      client.id,
    );
  }

  @SubscribeMessage('player:rejoin')
  onPlayerRejoin(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { pin: string; playerId: string },
  ) {
    return this.game.rejoinPlayer(payload.pin, payload.playerId, client.id);
  }

  @SubscribeMessage('player:choosePower')
  onChoosePower(
    @ConnectedSocket() client: Socket,
    @MessageBody()
    payload: {
      pin: string;
      playerId: string;
      type: PowerType;
      targetId?: string;
    },
  ) {
    const res = this.game.choosePower(
      payload.pin,
      payload.playerId,
      payload.type,
      payload.targetId,
    );
    client.emit('player:powerAck', {
      type: payload.type,
      ok: res.ok,
      message: res.message,
    });
    return res;
  }

  @SubscribeMessage('player:answer')
  onAnswer(
    @ConnectedSocket() client: Socket,
    @MessageBody()
    payload: { pin: string; playerId: string; answerIds: string[] },
  ) {
    const res = this.game.submitAnswer(
      payload.pin,
      payload.playerId,
      payload.answerIds,
    );
    client.emit('player:answerAck', res);
    return res;
  }
}
