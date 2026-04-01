import { PrismaService } from './prisma.service.js';

export interface Workspace {
  id: string;
  name: string;
  ownerId: string;
  createdAt: Date;
  updatedAt: Date;
}

export class WorkspaceService {
  private static prisma = PrismaService.getInstance();

  /**
   * Lists all workspaces (Admin only oversight).
   */
  static async list(): Promise<Workspace[]> {
    return this.prisma.workspace.findMany({
      orderBy: { createdAt: 'desc' }
    });
  }

  /**
   * Finds a workspace by its unique ID.
   */
  static async findById(id: string): Promise<Workspace | null> {
    return this.prisma.workspace.findUnique({
      where: { id }
    });
  }

  /**
   * Creates a new workspace.
   */
  static async create(name: string, ownerId: string): Promise<Workspace> {
    return this.prisma.workspace.create({
      data: {
        name,
        ownerId
      }
    });
  }

  /**
   * Deletes a workspace and its associated resources (Cascade handled by DB or Service).
   */
  static async delete(id: string): Promise<void> {
    await this.prisma.workspace.delete({
      where: { id }
    });
  }
}
