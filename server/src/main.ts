import 'reflect-metadata'
import { Controller, Get, Module } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import type { NestExpressApplication } from '@nestjs/platform-express'
import { resolve } from 'node:path'
import { config } from './config.js'
import { SyncGateway } from './sync.gateway.js'

@Controller()
class HealthController {
  @Get('health')
  health() {
    return { ok: true }
  }
}

@Module({ controllers: [HealthController], providers: [SyncGateway] })
class AppModule {}

const app = await NestFactory.create<NestExpressApplication>(AppModule, {
  logger: ['error', 'warn', 'log'],
})
app.useStaticAssets(resolve(config().webDir))
app.enableShutdownHooks()
await app.listen(config().port)
