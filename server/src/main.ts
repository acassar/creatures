import 'reflect-metadata'
import { Controller, Get, Headers, Inject, Module, NotFoundException } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import type { NestExpressApplication } from '@nestjs/platform-express'
import { resolve } from 'node:path'
import { config } from './config.js'
import { SyncGateway } from './sync.gateway.js'

@Controller()
class HealthController {
  constructor(@Inject(SyncGateway) private readonly sync: SyncGateway) {}

  /** Le code de synchro voyage dans l'en-tête, jamais dans l'adresse. */
  @Get('etat')
  async state(@Headers('authorization') authorization = '') {
    const summary = await this.sync.summary(authorization.replace(/^Bearer /, ''))
    if (!summary) throw new NotFoundException()
    return summary
  }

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
