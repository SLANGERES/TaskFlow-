import { FastifyRequest, FastifyReply } from 'fastify';
import { AuthService } from '../services/auth.service.js';
import { registerSchema, loginSchema, refreshSchema } from '../schemas/auth.schemas.js';


export class AuthController {
  constructor(private readonly authService: AuthService) { }

  register = async (request: FastifyRequest, reply: FastifyReply) => {
    const input = registerSchema.safeParse(request.body);
    if (!input.success) {
      return reply.status(400).send({
        error: 'Invalid request body',
        code: 'INVALID_REQUEST_BODY',
        details: input.error.issues,
      });
    }
    const result = await this.authService.register(input.data);
    return reply.status(201).send(result);
  };

  login = async (request: FastifyRequest, reply: FastifyReply) => {
    const input = loginSchema.parse(request.body);
    const result = await this.authService.login(input);

    // Set refresh token in HTTP-only cookie
    reply.setCookie('refreshToken', result.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/auth',
      maxAge: 7 * 24 * 60 * 60, // 7 days
    });

    return reply.send({
      user: result.user,
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
    });
  };

  refresh = async (request: FastifyRequest, reply: FastifyReply) => {
    let refreshToken: string | undefined;

    const parsedBody = refreshSchema.safeParse(request.body);
    if (parsedBody.success) {
      refreshToken = parsedBody.data.refreshToken;
    } else {
      refreshToken = request.cookies.refreshToken;
    }

    if (!refreshToken) {
      return reply.status(400).send({
        error: 'Refresh token is required',
        code: 'REFRESH_TOKEN_REQUIRED',
        details: {},
      });
    }

    const result = await this.authService.refresh(refreshToken);

    reply.setCookie('refreshToken', result.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/auth',
      maxAge: 7 * 24 * 60 * 60,
    });

    return reply.send({
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
    });
  };

  logout = async (request: FastifyRequest, reply: FastifyReply) => {
    let refreshToken: string | undefined;

    const parsedBody = refreshSchema.safeParse(request.body);
    if (parsedBody.success) {
      refreshToken = parsedBody.data.refreshToken;
    } else {
      refreshToken = request.cookies.refreshToken;
    }

    if (refreshToken) {
      await this.authService.logout(refreshToken);
    }

    reply.clearCookie('refreshToken', {
      path: '/auth',
    });

    return reply.status(200).send({ success: true });
  };

  logoutAll = async (request: FastifyRequest, reply: FastifyReply) => {
    const userId = request.tenantContext?.userId;
    if (!userId) {
      return reply.status(401).send({ error: 'Unauthorized' });
    }

    await this.authService.logoutAllDevices(userId);

    reply.clearCookie('refreshToken', {
      path: '/auth',
    });

    return reply.status(200).send({ success: true });
  };
}
