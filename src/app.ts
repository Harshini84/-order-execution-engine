import Fastify from 'fastify';
import { initDB } from './db';
import { orderQueue } from './queue';
import dotenv from 'dotenv';

dotenv.config();

const server = Fastify({
  logger: true
});

// Health Check Route
server.get('/', async (request, reply) => {
  return { status: 'ok', message: 'Order Execution Engine is running' };
});

const start = async () => {
  try {
    // 1. Initialize Database
    await initDB();
    
    // 2. Start Server
    // '0.0.0.0' is required for Docker/some environments to listen correctly
    await server.listen({ port: Number(process.env.PORT) || 3000, host: '0.0.0.0' });
    console.log(`🚀 Server running on http://localhost:${process.env.PORT || 3000}`);

    // 3. Graceful Shutdown Logic
    // This ensures that if you stop the server (Ctrl+C), the queue closes safely
    // preventing data corruption or "zombie" connections in Redis.
    const shutdown = async () => {
      console.log('\n🛑 Shutting down...');
      await server.close();
      await orderQueue.close(); // Close connection to Redis
      console.log('✅ Cleanup complete. Bye!');
      process.exit(0);
    };

    process.on('SIGINT', shutdown);  // Handle Ctrl+C
    process.on('SIGTERM', shutdown); // Handle Docker stop signals

  } catch (err) {
    server.log.error(err);
    process.exit(1);
  }
};

start();