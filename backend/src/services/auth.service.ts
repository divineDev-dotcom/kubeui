import jwt from 'jsonwebtoken';
import { config } from '../config/index.js';
import { User } from '@kubeui/shared';
import { PrismaService } from './prisma.service.js';

/**
 * Production-grade AuthService for Phase 8.
 * Replaces legacy JSON storage with Prisma-backed Refresh Tokens and Rotation.
 */
export class AuthService {
  private static prisma = PrismaService.getInstance();

  static async init() {
    // No-op for DB-backed service, but kept for interface consistency
    console.log('🛡️ AuthService Initialized (DB-backed)');
  }

  /**
   * Generates a short-lived access token.
   */
  static generateAccessToken(user: User): string {
    return jwt.sign(
      { 
        sub: user.id, 
        username: user.username, 
        role: user.role, 
        workspaceId: user.workspaceId 
      },
      config.JWT_SECRET,
      { expiresIn: '15m' }
    );
  }

  /**
   * Generates a long-lived refresh token and persists it to PostgreSQL.
   * Implements Token Rotation: Older tokens for the user are NOT automatically deleted here,
   * but they are rotated in the verifyRefreshToken flow.
   */
  static async generateRefreshToken(user: User): Promise<string> {
    const token = jwt.sign(
      { sub: user.id, workspaceId: user.workspaceId },
      config.JWT_REFRESH_SECRET,
      { expiresIn: '7d' }
    );

    await this.prisma.refreshToken.create({
      data: {
        token,
        userId: user.id,
        workspaceId: user.workspaceId,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      }
    });

    return token;
  }

  /**
   * Validates and rotates the refresh token.
   * If a leak is detected (valid JWT but missing from DB), all user sessions are invalidated.
   */
  static async verifyRefreshToken(token: string): Promise<{ userId: string; workspaceId: string } | null> {
    try {
      const payload = jwt.verify(token, config.JWT_REFRESH_SECRET) as { sub: string; workspaceId: string };
      
      const record = await this.prisma.refreshToken.findUnique({
        where: { token }
      });

      if (!record) {
        // SECURITY ALERT: Refresh token reuse or leak detected.
        // Invalidate all tokens for this user for security.
        console.warn(`🚨 SECURITY: Refresh token reuse detected for user ${payload.sub}. Invalidating all sessions.`);
        await this.prisma.refreshToken.deleteMany({
          where: { userId: payload.sub }
        });
        return null;
      }

      // Check expiry manually even if JWT is valid
      if (record.expiresAt < new Date()) {
          await this.prisma.refreshToken.delete({ where: { id: record.id } });
          return null;
      }

      // ROTATION: Delete the old token after successful verification
      await this.prisma.refreshToken.delete({ where: { id: record.id } });

      return { userId: payload.sub, workspaceId: payload.workspaceId };
    } catch {
      return null;
    }
  }

  /**
   * Invalidates a specific session (Logout).
   */
  static async invalidateRefreshToken(token: string): Promise<void> {
    await this.prisma.refreshToken.deleteMany({
      where: { token }
    });
  }

  /**
   * Synchronous validation of Access Token.
   */
  static verifyAccessToken(token: string): any {
    try {
      return jwt.verify(token, config.JWT_SECRET);
    } catch {
      return null;
    }
  }
}
