import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import * as k8s from '@kubernetes/client-node';
import { PassThrough } from 'node:stream';
import { authorize } from '../middleware/security.middleware.js';
import { AuditService } from '../services/k8s/audit.js';

// Global session tracking
const activeSessions = new Map<string, number>();
const userSessions = new Map<string, number>();

const MAX_SESSIONS_PER_POD = 5;
const MAX_SESSIONS_PER_USER = 3;
const IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes

const execRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  
  fastify.get('/api/clusters/:id/exec/:namespace/:pod/:container', 
    { 
      websocket: true,
      preHandler: [authorize('exec', 'exec')]
    }, 
    async (connection, req) => {
      const user = (req as any).user;
      const { id, namespace, pod, container } = req.params as any;
      const { command } = req.query as any;

      if (!id || !namespace || !pod || !container) {
        connection.socket.send(JSON.stringify({ type: 'error', data: 'Missing required parameters' }));
        return connection.socket.close();
      }

      // 1. Session Limits - Per Pod
      const podKey = `${id}/${namespace}/${pod}/${container}`;
      const podCount = activeSessions.get(podKey) || 0;
      if (podCount >= MAX_SESSIONS_PER_POD) {
        connection.socket.send(JSON.stringify({ type: 'error', data: 'Too many active sessions for this pod.' }));
        return connection.socket.close();
      }

      // 2. Session Limits - Per User
      const userCount = userSessions.get(user.id) || 0;
      if (userCount >= MAX_SESSIONS_PER_USER) {
        connection.socket.send(JSON.stringify({ type: 'error', data: 'Exceeded maximum concurrent sessions (3).' }));
        return connection.socket.close();
      }

      // Update Session counts
      activeSessions.set(podKey, podCount + 1);
      userSessions.set(user.id, userCount + 1);

      await AuditService.log({
        workspaceId: user.workspaceId,
        userId: user.id,
        username: user.username,
        action: 'open_exec_terminal',
        resourceType: 'pod',
        resourceName: pod,
        namespace,
        clusterId: id,
        status: 'success',
        details: `Command: ${command || 'sh'}`
      });

      let timeout: NodeJS.Timeout;
      const resetTimeout = () => {
        if (timeout) clearTimeout(timeout);
        timeout = setTimeout(() => {
          connection.socket.send(JSON.stringify({ type: 'error', data: 'Session timed out after 30m inactivity.' }));
          connection.socket.close();
        }, IDLE_TIMEOUT_MS);
      };

      resetTimeout();

      const startExec = async () => {
        let isClosed = false;
        let p: any = null;

        try {
          const { kc } = req.k8s;
          const exec = new k8s.Exec(kc);

          const stdin = new PassThrough();
          const stdout = new PassThrough();
          const stderr = new PassThrough();

          const sendThrottled = (type: string, data: string) => {
            if (connection.socket.readyState === 1) { 
               connection.socket.send(JSON.stringify({ type, data }));
            }
          };

          connection.socket.on('message', (message: any) => {
            resetTimeout();
            try {
              const parsed = JSON.parse(message.toString());
              if (parsed.type === 'input') stdin.write(parsed.data);
            } catch {
              stdin.write(message.toString());
            }
          });

          stdout.on('data', (chunk) => sendThrottled('stdout', chunk.toString()));
          stderr.on('data', (chunk) => sendThrottled('stderr', chunk.toString()));

          const commands = command ? command.split(' ') : ['/bin/sh'];

          p = await exec.exec(
            namespace, pod, container, commands,
            stdout, stderr, stdin, true, /* tty */
            async (status: k8s.V1Status) => {
              if (!isClosed) connection.socket.close();
            }
          );

          connection.socket.on('close', async () => {
            isClosed = true;
            if (timeout) clearTimeout(timeout);
            
            // Clean up session tracking
            activeSessions.set(podKey, Math.max(0, (activeSessions.get(podKey) || 1) - 1));
            userSessions.set(user.id, Math.max(0, (userSessions.get(user.id) || 1) - 1));

            await AuditService.log({
              workspaceId: user.workspaceId,
              userId: user.id,
              username: user.username,
              action: 'exec_command',
              resourceType: 'pod',
              resourceName: pod,
              namespace,
              clusterId: id,
              status: 'success'
            });

            stdin.end();
            if (p?.dispose) p.dispose();
          });

        } catch (err: any) {
          fastify.log.error(err, 'Failed to establish exec session');
          connection.socket.close();
        }
      };

      startExec();
  });
};

export default execRoutes;

export default execRoutes;
