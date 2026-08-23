import { Role } from '@prisma/client';

export interface TenantContext {
  userId: string;
  organizationId: string;
  role: Role;
}

export interface JWTPayload {
  sub: string;             // User ID
  orgId: string;           // Active Organization ID
  role: Role;              // User Role in that Org
}

export interface RefreshTokenPayload {
  sub: string;             // User ID
  tokenId: string;         // Refresh Token Record ID
}
