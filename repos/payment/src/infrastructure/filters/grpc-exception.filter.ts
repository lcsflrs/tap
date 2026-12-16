import { status } from '@grpc/grpc-js';
import {
  ArgumentsHost,
  BadRequestException,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  NotFoundException,
} from '@nestjs/common';
import { RpcException } from '@nestjs/microservices';
import { Observable, throwError } from 'rxjs';

@Catch()
export class GrpcExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): Observable<never> {
    void host;
    if (exception instanceof RpcException) {
      return throwError(() => exception.getError());
    }

    if (exception instanceof BadRequestException) {
      const response = exception.getResponse();
      const message =
        typeof response === 'string'
          ? response
          : ((response as { message?: string | string[] }).message ??
            exception.message);
      const text = Array.isArray(message) ? message.join('; ') : message;
      return throwError(() => ({
        code: status.INVALID_ARGUMENT,
        message: text,
      }));
    }

    if (exception instanceof NotFoundException) {
      return throwError(() => ({
        code: status.NOT_FOUND,
        message: exception.message,
      }));
    }

    if (
      exception instanceof HttpException &&
      exception.getStatus() === HttpStatus.TOO_MANY_REQUESTS
    ) {
      return throwError(() => ({
        code: status.RESOURCE_EXHAUSTED,
        message: exception.message,
      }));
    }

    if (exception instanceof HttpException) {
      const httpStatus = exception.getStatus();
      if (httpStatus === HttpStatus.BAD_GATEWAY) {
        return throwError(() => ({
          code: status.FAILED_PRECONDITION,
          message: exception.message,
        }));
      }
      if (httpStatus === HttpStatus.SERVICE_UNAVAILABLE) {
        return throwError(() => ({
          code: status.UNAVAILABLE,
          message: exception.message,
        }));
      }
    }

    const message =
      exception instanceof Error ? exception.message : 'Internal server error';
    return throwError(() => ({
      code: status.INTERNAL,
      message,
    }));
  }
}
