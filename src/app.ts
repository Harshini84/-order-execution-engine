import Fastify from 'fastify';
import { initDB } from './db';
import dotenv from 'dotenv';

dotenv.config();

const server = Fastify({
  logger: true
});

server.get('/', async (request, reply) => {
  return { status: 'ok', message: 'Order Execution Engine is running' };
});

const start = async () => {
  try {
    // 1. Initialize Database
    await initDB();
    
    // 2. Start Server
    await server.listen({ port: Number(process.env.PORT) || 3000, host: '0.0.0.0' });
    console.log(`🚀 Server running on http://localhost:${process.env.PORT || 3000}`);
  } catch (err) {
    server.log.error(err);
    process.exit(1);
  }
};

start();