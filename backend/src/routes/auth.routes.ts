import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { UserService } from '../services/user.service.js';
import { AuthService } from '../services/auth.service.js';
import { ApiResponse, User } from '@kubeui/shared';
import { z } from 'zod';

const loginSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8),
});

const authRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  
  // POST /api/auth/login
  fastify.post('/api/auth/login', async (request, reply): Promise<ApiResponse<{ user: User }>> => {
    try {
      const { username, password } = loginSchema.parse(request.body);
      const userRecord = await UserService.findByUsername(username);

      if (!userRecord || !(await UserService.verifyPassword(userRecord, password))) {
        return reply.status(401).send({ success: false, error: { code: 'INVALID_CREDENTIALS', message: 'Invalid username or password' } });
      }

      const { passwordHash, ...user } = userRecord;
      const accessToken = AuthService.generateAccessToken(user);
      const refreshToken = await AuthService.generateRefreshToken(user);

      // Set HttpOnly Cookies (Secure by Default in Production)
      const isProd = (config as any).NODE_ENV === 'production';

      reply.setCookie('kubeui_access_token', accessToken, {
        path: '/',
        httpOnly: true,
        secure: isProd,
        sameSite: 'strict',
        maxAge: 15 * 60 // 15m
      });

      reply.setCookie('kubeui_refresh_token', refreshToken, {
        path: '/',
        httpOnly: true,
        secure: isProd,
        sameSite: 'strict',
        maxAge: 7 * 24 * 60 * 60 // 7d
      });

      return { success: true, data: { user } };
    } catch (err: any) {
      return { success: false, error: { message: err.message } };
    }
  });

  // POST /api/auth/refresh
  fastify.post('/api/auth/refresh', async (request, reply): Promise<ApiResponse> => {
    const refreshToken = request.cookies['kubeui_refresh_token'];
    if (!refreshToken) {
      return reply.status(401).send({ success: false, error: { message: 'Refresh token missing' } });
    }

    // verifyRefreshToken now handles rotation internally (deletes old token)
    const verification = await AuthService.verifyRefreshToken(refreshToken);
    if (!verification) {
      reply.clearCookie('kubeui_access_token');
      reply.clearCookie('kubeui_refresh_token');
      return reply.status(401).send({ 
        success: false, 
        error: { code: 'SECURITY_VIOLATION', message: 'Token reuse detected or session expired' } 
      });
    }

    const userRecord = await UserService.findById(verification.userId);
    if (!userRecord || userRecord.workspaceId !== verification.workspaceId) {
        return reply.status(401).send({ success: false, error: { message: 'User access mismatch during refresh' } });
    }

    const { passwordHash, ...user } = userRecord;
    const newAccessToken = AuthService.generateAccessToken(user);
    const newRefreshToken = await AuthService.generateRefreshToken(user);
    
    const isProd = (config as any).NODE_ENV === 'production';

    reply.setCookie('kubeui_access_token', newAccessToken, {
      path: '/',
      httpOnly: true,
      secure: isProd,
      sameSite: 'strict',
      maxAge: 15 * 60
    });

    reply.setCookie('kubeui_refresh_token', newRefreshToken, {
      path: '/',
      httpOnly: true,
      secure: isProd,
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60
    });

    return { success: true };
  });

  // POST /api/auth/logout
  fastify.post('/api/auth/logout', async (request, reply): Promise<ApiResponse> => {
    const refreshToken = request.cookies['kubeui_refresh_token'];
    if (refreshToken) {
      await AuthService.invalidateRefreshToken(refreshToken);
    }
    reply.clearCookie('kubeui_access_token');
    reply.clearCookie('kubeui_refresh_token');
    return { success: true };
  });

  // GET /api/auth/me
  // Secured by session cookie, returns current user identity
  fastify.get('/api/auth/me', async (request, reply): Promise<ApiResponse<{ user: User }>> => {
    const accessToken = request.cookies['kubeui_access_token'];
    if (!accessToken) return reply.status(401).send({ success: false });

    const payload = AuthService.verifyAccessToken(accessToken);
    if (!payload) return reply.status(401).send({ success: false });

    const userRecord = await UserService.findById(payload.sub);
    if (!userRecord) return reply.status(401).send({ success: false });

    const { passwordHash, ...user } = userRecord;
    return { success: true, data: { user } };
  });

  // POST /api/auth/change-password
  // Required after first login for admin
  fastify.post('/api/auth/change-password', async (request, reply): Promise<ApiResponse> => {
    const accessToken = request.cookies['kubeui_access_token'];
    if (!accessToken) return reply.status(401).send({ success: false });

    const payload = AuthService.verifyAccessToken(accessToken);
    if (!payload) return reply.status(401).send({ success: false });

    try {
      const { currentPassword, newPassword } = changePasswordSchema.parse(request.body);
      const userRecord = await UserService.findById(payload.sub);
      if (!userRecord) throw new Error('User not found');

      if (!(await UserService.verifyPassword(userRecord, currentPassword))) {
        return reply.status(400).send({ success: false, error: { message: 'Current password incorrect' } });
      }

      await UserService.updatePassword(userRecord.id, newPassword);
      return { success: true };
    } catch (err: any) {
      return { success: false, error: { message: err.message } };
    }
  });
};

export default authRoutes;
