import { Role, User, Organization, OrgMember, RefreshToken } from '@prisma/client';
import prisma from '../../../infrastructure/database/prisma.js';

export interface UserWithMemberships extends User {
  memberships: (OrgMember & {
    organization: Organization;
  })[];
}

export class AuthRepository {
  async findUserByEmail(email: string): Promise<UserWithMemberships | null> {
    return prisma.user.findUnique({
      where: { email },
      include: {
        memberships: {
          include: {
            organization: true,
          },
        },
      },
    }) as Promise<UserWithMemberships | null>;
  }

  async createUserAndOrg(
    email: string,
    passwordHash: string,
    orgName: string
  ): Promise<{ user: User; organization: Organization; member: OrgMember }> {
    return prisma.$transaction(async (tx) => {
      let organization = await tx.organization.findFirst({
        where: { name: orgName },
      });
      let role: Role = Role.org_admin;

      if (!organization) {
        organization = await tx.organization.create({
          data: { name: orgName },
        });
      } else {
        role = Role.member;
      }

      const user = await tx.user.create({
        data: {
          email,
          passwordHash,
        },
      });

      const member = await tx.orgMember.create({
        data: {
          organizationId: organization.id,
          userId: user.id,
          role,
        },
      });

      return { user, organization, member };
    });
  }

  async createRefreshToken(data: {
    token: string;
    userId: string;
    expiresAt: Date;
  }): Promise<RefreshToken> {
    return prisma.refreshToken.create({
      data,
    });
  }

  async findRefreshToken(token: string): Promise<(RefreshToken & { user: UserWithMemberships }) | null> {
    return prisma.refreshToken.findUnique({
      where: { token },
      include: {
        user: {
          include: {
            memberships: {
              include: {
                organization: true,
              },
            },
          },
        },
      },
    }) as Promise<(RefreshToken & { user: UserWithMemberships }) | null>;
  }

  async updateRefreshToken(id: string, data: Partial<RefreshToken>): Promise<RefreshToken> {
    return prisma.refreshToken.update({
      where: { id },
      data,
    });
  }

  async revokeAllTokensForUser(userId: string): Promise<void> {
    await prisma.refreshToken.updateMany({
      where: { userId },
      data: { revoked: true },
    });
  }

  async getOrgMember(organizationId: string, userId: string): Promise<OrgMember | null> {
    return prisma.orgMember.findUnique({
      where: {
        organizationId_userId: {
          organizationId,
          userId,
        },
      },
    });
  }
}
