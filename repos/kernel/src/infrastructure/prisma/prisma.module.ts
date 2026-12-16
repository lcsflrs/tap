import { DynamicModule, Global, Module, Provider } from '@nestjs/common';

import {

  KERNEL_PRISMA_CLIENT,

  PRISMA_MODULE_OPTIONS,

  PrismaModuleOptions,

} from './prisma.tokens';

import { PrismaService } from './prisma.service';



@Global()

@Module({})

export class PrismaModule {

  static forRoot(options: PrismaModuleOptions): DynamicModule {

    const clientProvider: Provider = {

      provide: options.Client,

      useFactory: (prisma: PrismaService) => prisma.client,

      inject: [PrismaService],

    };



    return {

      module: PrismaModule,

      providers: [

        { provide: PRISMA_MODULE_OPTIONS, useValue: options },

        PrismaService,

        clientProvider,

        {

          provide: KERNEL_PRISMA_CLIENT,

          useFactory: (prisma: PrismaService) => prisma.client,

          inject: [PrismaService],

        },

      ],

      exports: [PrismaService, options.Client, KERNEL_PRISMA_CLIENT],

    };

  }

}

