import {
  ArgumentsHost,
  Catch,
  HttpException,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { GqlArgumentsHost, GqlExceptionFilter } from '@nestjs/graphql';

/**
 * Catches every unhandled exception across the GraphQL pipeline.
 *
 * Responsibilities:
 *  - `HttpException`: already classified and logged by the code that created it
 *    (e.g. OrderClient, handlers). Just rethrow so Apollo can format the response.
 *  - Raw `Error` (domain invariant that escaped a handler without classification):
 *    log at `error` level, then convert to `InternalServerErrorException` so
 *    Apollo never leaks internal details.
 *  - Unknown throwable: same as raw Error.
 */
@Catch()
export class AllExceptionsFilter implements GqlExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): never {
    if (exception instanceof HttpException) {
      throw exception;
    }

    const ctx = this.resolveContext(host);

    if (exception instanceof Error) {
      this.logger.error(
        `[${ctx}] Unhandled domain error: ${exception.message}`,
        exception.stack,
      );
      throw new InternalServerErrorException('Internal server error');
    }

    this.logger.error(`[${ctx}] Unknown throwable: ${String(exception)}`);
    throw new InternalServerErrorException('Internal server error');
  }

  private resolveContext(host: ArgumentsHost): string {
    try {
      const gqlHost = GqlArgumentsHost.create(host);
      return gqlHost.getInfo<{ fieldName: string }>()?.fieldName ?? 'gql';
    } catch {
      return host.getType<string>();
    }
  }
}
