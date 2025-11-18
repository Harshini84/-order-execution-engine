import Fastify from 'fastify';
import cors from '@fastify/cors';
import websocket from '@fastify/websocket';
import { initDB } from './db';
import { orderQueue } from './queue';
import { orderRoutes } from './routes';
import { orderEvents } from './events';
import dotenv from 'dotenv';

dotenv.config();

const server = Fastify({
  logger: true
});

// 1. Register Plugins
server.register(cors, { origin: '*' });
server.register(websocket);

// 2. Register API Routes
server.register(orderRoutes, { prefix: '/api' });

// 3. Register WebSocket Route
server.register(async function (fastify) {
  // @ts-ignore - Ignoring type check to handle the connection object dynamically
  fastify.get('/ws/orders/:orderId', { websocket: true }, (connection: any, req) => {
    const { orderId } = req.params as any;
    
    // --- FIX START ---
    // Different versions of fastify-websocket handle the connection object differently.
    // This line ensures we grab the actual socket object safely.
    const socket = connection.socket || connection;
    // --- FIX END ---

    console.log(`🔌 Client connected to watch order: ${orderId}`);

    const listener = (data: any) => {
      // Only send if the connection is still OPEN (readyState === 1)
      if (socket.readyState === 1) {
        socket.send(JSON.stringify(data));
      }
    };

    // Subscribe to events
    orderEvents.on(`status:${orderId}`, listener);

    // Cleanup on disconnect
    socket.on('close', () => {
      console.log(`🔌 Client disconnected: ${orderId}`);
      orderEvents.removeListener(`status:${orderId}`, listener);
    });

    // Handle errors safely
    socket.on('error', (err: any) => {
      console.error(`⚠️ WebSocket error: ${err.message}`);
    });
  });
});

const start = async () => {
  try {
    await initDB();
    
    // Listen on all interfaces
    await server.listen({ port: Number(process.env.PORT) || 3000, host: '0.0.0.0' });
    console.log(`🚀 Server running on http://localhost:${process.env.PORT || 3000}`);

    const shutdown = async () => {
      console.log('\n🛑 Shutting down...');
      await server.close();
      await orderQueue.close();
      process.exit(0);
    };

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);

  } catch (err) {
    server.log.error(err);
    process.exit(1);
  }
};

start();