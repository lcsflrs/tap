import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import {
  AmqpConnectionManager,
  ChannelWrapper,
  connect,
} from 'amqp-connection-manager';
import type { ConfirmChannel } from 'amqplib';

export const EXCHANGE_NAME = 'tap-eda.events';

/**
 * Adapter de RabbitMQ para o serviço `realtime`.
 *
 * Diferente do `order`/`payment`/`inventory`, este serviço **não publica** —
 * apenas consome o exchange topic global e republica via PubSub do GraphQL.
 * Mesmo assim mantemos o mesmo `assertExchange` para tolerar bootstrap em
 * qualquer ordem entre os serviços (whoever wins, declares).
 */
@Injectable()
export class RabbitmqService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RabbitmqService.name);
  private connection!: AmqpConnectionManager;
  private channel!: ChannelWrapper;
  private readonly subscriptionChannels: ChannelWrapper[] = [];
  private connected = false;

  async onModuleInit() {
    const url = process.env.RABBITMQ_URL || 'amqp://guest:guest@localhost:5672';

    this.connection = connect([url]);
    this.connection.on('connect', () => {
      this.connected = true;
      this.logger.log('Connected to RabbitMQ');
    });
    this.connection.on('disconnect', (err) => {
      this.connected = false;
      this.logger.warn('Disconnected from RabbitMQ', err?.err?.message);
    });

    this.channel = this.connection.createChannel({
      setup: async (ch: ConfirmChannel) => {
        await ch.assertExchange(EXCHANGE_NAME, 'topic', { durable: true });
      },
    });

    await this.channel.waitForConnect();
    this.logger.log(`Exchange "${EXCHANGE_NAME}" ready`);
  }

  isConnected(): boolean {
    return this.connected;
  }

  async subscribe(
    queue: string,
    routingKeys: string[],
    handler: (
      msg: Record<string, unknown>,
      routingKey: string,
    ) => Promise<void>,
    options?: { exclusive?: boolean; autoDelete?: boolean; durable?: boolean },
  ): Promise<void> {
    const ch = this.connection.createChannel({
      setup: async (channel: ConfirmChannel) => {
        await channel.assertQueue(queue, {
          durable: options?.durable ?? true,
          exclusive: options?.exclusive ?? false,
          autoDelete: options?.autoDelete ?? false,
        });
        for (const key of routingKeys) {
          await channel.bindQueue(queue, EXCHANGE_NAME, key);
        }
        await channel.consume(queue, async (msg) => {
          if (!msg) return;
          try {
            const content = JSON.parse(msg.content.toString());
            await handler(content, msg.fields.routingKey);
            channel.ack(msg);
          } catch (err) {
            this.logger.error(
              `Error processing message from ${queue}`,
              (err as Error).stack,
            );
            channel.nack(msg, false, false);
          }
        });
      },
    });
    await ch.waitForConnect();
    this.subscriptionChannels.push(ch);
    this.logger.log(
      `Subscribed to [${routingKeys.join(', ')}] on queue "${queue}"`,
    );
  }

  async onModuleDestroy() {
    await Promise.all(
      this.subscriptionChannels.map((ch) => ch.close().catch(() => undefined)),
    );
    this.subscriptionChannels.length = 0;
    await this.channel?.close();
    await this.connection?.close();
  }
}
