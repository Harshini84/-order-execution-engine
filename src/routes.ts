import { FastifyInstance } from 'fastify';
import { orderQueue } from './queue';
import { query } from './db';
import { randomUUID } from 'crypto';

export async function orderRoutes(fastify: FastifyInstance) {
  
  // Endpoint: POST /api/orders/execute
  fastify.post('/orders/execute', async (request, reply) => {
    const { tokenIn, tokenOut, amountIn } = request.body as any;

    // Basic Validation
    if (!tokenIn || !tokenOut || !amountIn) {
      return reply.code(400).send({ error: 'Missing required fields: tokenIn, tokenOut, amountIn' });
    }

    // Generate a unique ID
    const orderId = randomUUID();

    try {
      // 1. Save Initial State to DB
      await query(
        `INSERT INTO orders (order_id, token_in, token_out, amount_in, status) 
         VALUES ($1, $2, $3, $4, 'pending')`,
        [orderId, tokenIn, tokenOut, amountIn]
      );

      // 2. Add to Queue
      await orderQueue.add('execute-order', {
        orderId,
        tokenIn,
        tokenOut,
        amountIn
      });

      // 3. Return success with WebSocket URL
      return reply.code(201).send({ 
        message: 'Order received and queued', 
        orderId, 
        status: 'pending',
        wsUrl: `ws://localhost:3000/ws/orders/${orderId}`
      });

    } catch (error) {
      request.log.error(error);
      return reply.code(500).send({ error: 'Internal Server Error' });
    }
  });
}