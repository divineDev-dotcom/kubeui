import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import * as k8s from '@kubernetes/client-node';
import { PassThrough } from 'node:stream';

const execRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  
  fastify.get('/api/clusters/:id/exec/:namespace/:pod/:container', { websocket: true }, (connection, req) => {
    const { id, namespace, pod, container } = req.params as any;
    const { command } = req.query as any;

    fastify.log.info(`Exec started for ${pod}/${container} in ${namespace}`);

    // This part is tricky because the middleware might not have run for websocket upgrades 
    // unless we use a specific hook. However, we can load it manually here if needed.
    // Let's assume we can at least get the KubeConfig.
    
    const startExec = async () => {
      try {
        const { kc } = req.k8s; // Hopefully decorated, otherwise we'd need to load manually
        const exec = new k8s.Exec(kc);

        // Standard streams for terminal
        const stdin = new PassThrough();
        const stdout = new PassThrough();
        const stderr = new PassThrough();

        // Pipe connection to stdin
        connection.socket.on('message', (message: any) => {
          const data = message.toString();
          try {
            const parsed = JSON.parse(data);
            if (parsed.type === 'input') {
              stdin.write(parsed.data);
            } else if (parsed.type === 'resize') {
              // Handle resize if supported by the client-node version
              // exec.resize(parsed.rows, parsed.cols);
            }
          } catch (e) {
            stdin.write(data);
          }
        });

        // Pipe stdout/stderr to connection
        stdout.on('data', (chunk) => {
          connection.socket.send(JSON.stringify({ type: 'stdout', data: chunk.toString() }));
        });
        stderr.on('data', (chunk) => {
          connection.socket.send(JSON.stringify({ type: 'stderr', data: chunk.toString() }));
        });

        const commands = command ? command.split(' ') : ['/bin/sh'];

        const promise = await exec.exec(
          namespace,
          pod,
          container,
          commands,
          stdout,
          stderr,
          stdin,
          true, /* tty */
          (status: k8s.V1Status) => {
            fastify.log.info(`Exec session finished: ${status.status}`);
            connection.socket.close();
          }
        );

        connection.socket.on('close', () => {
          fastify.log.info(`WebSocket closed for exec session: ${pod}`);
          stdin.end();
          if (promise && (promise as any).destroy) (promise as any).destroy();
        });

      } catch (err: any) {
        fastify.log.error(err, 'Failed to establish exec session');
        connection.socket.send(JSON.stringify({ type: 'error', data: err.message }));
        connection.socket.close();
      }
    };

    startExec();
  });
};

export default execRoutes;
