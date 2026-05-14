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
import type { ConfirmChannel, Options } from 'amqplib';

export const EXCHANGE_NAME = 'tap-eda.events';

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

  async publish(
    routingKey: string,
    message: Record<string, unknown>,
  ): Promise<void> {
    const options: Options.Publish = { contentType: 'application/json' };
    await this.channel.publish(
      EXCHANGE_NAME,
      routingKey,
      Buffer.from(JSON.stringify(message)),
      options,
    );
    this.logger.debug(`Published [${routingKey}]`);
  }

  async subscribe(
    queue: string,
    routingKeys: string[],
    handler: (
      msg: Record<string, unknown>,
      routingKey: string,
    ) => Promise<void>,
  ): Promise<void> {
    const ch = this.connection.createChannel({
      setup: async (channel: ConfirmChannel) => {
        await channel.assertQueue(queue, { durable: true });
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
