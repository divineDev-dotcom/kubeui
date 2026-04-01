import bcrypt from 'bcrypt';
import { User, UserRole } from '@kubeui/shared';
import { PrismaService } from './prisma.service.js';

const SALT_ROUNDS = 12;

export class UserService {
  private static prisma = PrismaService.getInstance();

  /**
   * Find a user by their unique username.
   */
  static async findByUsername(username: string) {
    return this.prisma.user.findUnique({
      where: { username },
    });
  }

  /**
   * Find a user by their unique ID.
   */
  static async findById(id: string) {
    return this.prisma.user.findUnique({
      where: { id },
    });
  }

  /**
   * Verifies a plaintext password against the stored hash.
   */
  static async verifyPassword(user: { passwordHash: string }, password: string): Promise<boolean> {
    return bcrypt.compare(password, user.passwordHash);
  }

  /**
   * Updates a user's password with a new hash and resets the force-change flag.
   */
  static async updatePassword(userId: string, newPassword: string): Promise<void> {
    const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
    
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        passwordHash,
        forcePasswordChange: false,
      },
    });
  }

  /**
   * Lists all users within a specific workspace (scoped for multi-tenancy).
   */
  static async listUsers(workspaceId: string): Promise<User[]> {
    const users = await this.prisma.user.findMany({
      where: { workspaceId },
      orderBy: { createdAt: 'desc' },
    });

    return users.map(({ passwordHash, ...u }) => u as User);
  }

  /**
   * Creates or Updates a user record.
   */
  static async upsertUser(data: any): Promise<User> {
    const { passwordHash, ...rest } = await this.prisma.user.upsert({
      where: { id: data.id || '' },
      update: data,
      create: data,
    });
    return rest as User;
  }
}
