import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import { AuthRepository } from '../repositories/auth.repository.js';
import { RegisterInput, LoginInput } from '../schemas/auth.schemas.js';
import { ConflictError, UnauthorizedError, ForbiddenError, BadRequestError } from '../../../common/errors/custom-errors.js';
import config from '../../../config/index.js';
import { JWTPayload, RefreshTokenPayload } from '../types/index.js';

export class AuthService {
  constructor(private readonly authRepository: AuthRepository) {}

  async register(input: RegisterInput) {
    const existingUser = await this.authRepository.findUserByEmail(input.email);
    if (existingUser) {
      throw new ConflictError('Email already in use');
    }

    const passwordHash = await bcrypt.hash(input.password, config.bcryptSaltRounds);
    const { user, organization } = await this.authRepository.createUserAndOrg(
      input.email,
      passwordHash,
      input.organizationName
    );

    return {
      userId: user.id,
      email: user.email,
      organizationId: organization.id,
      organizationName: organization.name,
    };
  }

  async login(input: LoginInput) {
    const user = await this.authRepository.findUserByEmail(input.email);
    if (!user) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const isValid = await bcrypt.compare(input.password, user.passwordHash);
    if (!isValid) {
      throw new UnauthorizedError('Invalid email or password');
    }

    if (user.memberships.length === 0) {
      throw new ForbiddenError('User does not belong to any organization');
    }

    // Default to the first membership (active organization)
    const activeMembership = user.memberships[0];
    const tokens = await this.generateTokens(user.id, activeMembership.organizationId, activeMembership.role);

    return {
      user: {
        id: user.id,
        email: user.email,
        organizationId: activeMembership.organizationId,
        role: activeMembership.role,
      },
      ...tokens,
    };
  }

  async refresh(token: string) {
    let decoded: RefreshTokenPayload;
    try {
      decoded = jwt.verify(token, config.jwtRefreshSecret) as RefreshTokenPayload;
    } catch (err) {
      throw new UnauthorizedError('Invalid refresh token');
    }

    const dbToken = await this.authRepository.findRefreshToken(token);
    if (!dbToken) {
      throw new UnauthorizedError('Refresh token not found');
    }

    // Token reuse detection (part of rotation strategy)
    if (dbToken.revoked) {
      // Replay attack! Revoke all tokens for the user as a safety measure
      await this.authRepository.revokeAllTokensForUser(dbToken.userId);
      throw new ForbiddenError('Token reuse detected. All sessions revoked for safety.');
    }

    if (dbToken.expiresAt < new Date()) {
      throw new UnauthorizedError('Refresh token expired');
    }

    // Revoke the old token
    await this.authRepository.updateRefreshToken(dbToken.id, { revoked: true });

    // Identify user's active membership
    const user = dbToken.user;
    if (user.memberships.length === 0) {
      throw new ForbiddenError('User does not belong to any organization anymore');
    }

    // Locate active membership matching the token if possible, or fallback to first
    const activeMembership = user.memberships[0];

    // Generate new tokens
    const tokens = await this.generateTokens(user.id, activeMembership.organizationId, activeMembership.role);

    // Save rotation chain
    await this.authRepository.updateRefreshToken(dbToken.id, { replacedByToken: tokens.refreshToken });

    return tokens;
  }

  async logout(token: string) {
    const dbToken = await this.authRepository.findRefreshToken(token);
    if (dbToken) {
      await this.authRepository.updateRefreshToken(dbToken.id, { revoked: true });
    }
  }

  async logoutAllDevices(userId: string) {
    await this.authRepository.revokeAllTokensForUser(userId);
  }

  private async generateTokens(userId: string, orgId: string, role: string) {
    const accessTokenPayload: JWTPayload = {
      sub: userId,
      orgId,
      role: role as any,
    };

    const accessToken = jwt.sign(accessTokenPayload, config.jwtSecret, {
      expiresIn: '15m',
    });

    // Save refresh token record
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7); // 7 days TTL

    // Generate a secure refresh token. We can sign a JWT or generate a random hex.
    // Using a JWT is clean because it carries the tokenId and expiration.
    const tokenId = crypto.randomUUID();
    const refreshTokenPayload: RefreshTokenPayload = {
      sub: userId,
      tokenId,
    };

    const refreshToken = jwt.sign(refreshTokenPayload, config.jwtRefreshSecret, {
      expiresIn: '7d',
    });

    await this.authRepository.createRefreshToken({
      token: refreshToken,
      userId,
      expiresAt,
    });

    return {
      accessToken,
      refreshToken,
    };
  }
}
