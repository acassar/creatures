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
  Param,
  Post,
  Put,
  Query,
  Res,
} from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import type { NestExpressApplication } from '@nestjs/platform-express'
import type { ServerResponse } from 'node:http'
import { resolve } from 'node:path'
import { config } from './config.js'
import { page } from './pages.js'
import { SyncGateway } from './sync.gateway.js'

@Controller()
class HealthController {
  constructor(@Inject(SyncGateway) private readonly sync: SyncGateway) {}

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

  /** L'aperçu d'une partie avant de la reprendre : rien n'est créé ni modifié. */
  @Get('partie')
  game(@Headers('authorization') authorization = '') {
    return this.sync.peek(authorization.replace(/^Bearer /, ''))
  }

  @Get('health')
  health() {
    const { address } = config()
    return { ok: true, ...(address && { address }) }
  }
}

/** Les comptes (voir accounts.ts) : la connexion passe par le navigateur. */
@Controller('discord')
class DiscordController {
  constructor(@Inject(SyncGateway) private readonly sync: SyncGateway) {}

  @Get()
  enabled() {
    return { enabled: !!this.sync.accounts }
  }

  @Post('start')
  start() {
    return this.accounts().start()
  }

  @Get('aller/:state')
  go(@Param('state') state: string, @Headers('accept-language') lang = '', @Res() res: ServerResponse) {
    const url = this.accounts().authorizeUrl(state)
    if (url) res.writeHead(302, { Location: url, 'Referrer-Policy': 'no-referrer' }).end()
    else this.show(res, page(null, lang))
  }

  @Get('retour')
  async back(
    @Query('state') state: unknown,
    @Query('code') code: unknown,
    @Headers('accept-language') lang = '',
    @Res() res: ServerResponse,
  ) {
    let shown: string | null = null
    try {
      if (typeof state === 'string' && typeof code === 'string') shown = await this.accounts().confirm(state, code)
    } catch (error) {
      console.warn('Connexion Discord', (error as Error).message)
    }
    this.show(res, page(shown, lang))
  }

  @Post('finish')
  async finish(@Body() body: unknown, @Headers('authorization') authorization = '') {
    const { ticket, code } = (body ?? {}) as { ticket?: unknown; code?: unknown }
    if (typeof ticket !== 'string' || typeof code !== 'string') throw new BadRequestException()
    const who = this.accounts().redeem(ticket, code)
    if (typeof who === 'string') return { result: who }
    return this.sync.signIn(who, authorization.replace(/^Bearer /, ''))
  }

  @Get('me')
  me(@Headers('authorization') authorization = '') {
    this.accounts()
    return this.sync.account(authorization.replace(/^Bearer /, ''))
  }

  @Delete('me')
  async forget(@Headers('authorization') authorization = '') {
    this.accounts()
    await this.sync.forget(authorization.replace(/^Bearer /, ''))
    return { ok: true }
  }

  private accounts() {
    if (!this.sync.accounts) throw new NotFoundException()
    return this.sync.accounts
  }

  private show(res: ServerResponse, html: string) {
    res
      .writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'Referrer-Policy': 'no-referrer',
      })
      .end(html)
  }
}

@Module({ controllers: [HealthController, DiscordController], providers: [SyncGateway] })
class AppModule {}

const app = await NestFactory.create<NestExpressApplication>(AppModule, {
  logger: ['error', 'warn', 'log'],
})
// Comme pour la synchro : pas de cookie, le code est la seule autorisation.
app.enableCors({ origin: true })
app.useStaticAssets(resolve(config().webDir))
app.enableShutdownHooks()
await app.listen(config().port)
