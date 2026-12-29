import 'reflect-metadata'
import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Inject,
  Module,
  NotFoundException,
  Put,
} from '@nestjs/common'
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

  @Get('alertes/cle')
  async pushKey() {
    return { key: await this.sync.pushKey() }
  }

  @Put('alertes')
  async watch(@Body() body: unknown, @Headers('authorization') authorization = '') {
    const done = await this.sync.watch(authorization.replace(/^Bearer /, ''), body)
    if (done === 'invalid') throw new BadRequestException()
    if (done === 'unknown') throw new NotFoundException()
    return { ok: true }
  }

  @Delete('alertes')
  async unwatch(@Body() body: unknown, @Headers('authorization') authorization = '') {
    const endpoint = (body as { endpoint?: unknown } | null)?.endpoint
    await this.sync.unwatch(authorization.replace(/^Bearer /, ''), endpoint)
    return { ok: true }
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
// Comme pour la synchro : pas de cookie, le code est la seule autorisation.
app.enableCors({ origin: true })
app.useStaticAssets(resolve(config().webDir))
app.enableShutdownHooks()
await app.listen(config().port)
