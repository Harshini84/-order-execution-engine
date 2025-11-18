import { Queue, Worker } from 'bullmq';
import { MockDexRouter } from './dexRouter';
import { query } from './db';
import { orderEvents } from './events'; 
import IORedis from 'ioredis';
import dotenv from 'dotenv';

dotenv.config();

const connection = new IORedis({
  host: process.env.REDIS_HOST || 'localhost',
  port: Number(process.env.REDIS_PORT) || 6379,
  maxRetriesPerRequest: null,
});

export const orderQueue = new Queue('order-execution-queue', { connection });
const dexRouter = new MockDexRouter();

const worker = new Worker('order-execution-queue', async (job) => {
  const { orderId, tokenIn, tokenOut, amountIn } = job.data;
  console.log(`⚙️ Processing Order: ${orderId}`);

  const updateStatus = async (status: string, data?: any) => {
    await query("UPDATE orders SET status = $1 WHERE order_id = $2", [status, orderId]);
    orderEvents.emit(`status:${orderId}`, { status, ...data }); 
  };

  try {
    // --- PRODUCTION MODE: Process Immediately ---
    // The 5s delay is removed so tests pass quickly.
    
    // 1. Routing
    await updateStatus('routing');
    const quote = await dexRouter.getBestQuote(tokenIn, tokenOut, amountIn);
    
    // 2. Submitted
    await query(
      "UPDATE orders SET status = $1, execution_venue = $2 WHERE order_id = $3", 
      ['submitted', quote.venue, orderId]
    );
    orderEvents.emit(`status:${orderId}`, { status: 'submitted', venue: quote.venue });

    // 3. Execution
    const result = await dexRouter.executeSwap(quote.venue, { 
      id: orderId, tokenIn, tokenOut, amountIn 
    });

    // 4. Confirmed
    await query(
      `UPDATE orders SET status = 'confirmed', tx_hash = $1, final_price = $2, logs = $3 WHERE order_id = $4`,
      [result.txHash, result.finalPrice, JSON.stringify(result.logs), orderId]
    );
    
    orderEvents.emit(`status:${orderId}`, { 
      status: 'confirmed', 
      txHash: result.txHash, 
      price: result.finalPrice 
    });

    console.log(`✅ Order ${orderId} Completed!`);

  } catch (error: any) {
    console.error(`❌ Order ${orderId} Failed:`, error.message);
    await query("UPDATE orders SET status = 'failed', logs = $1 WHERE order_id = $2", [JSON.stringify({ error: error.message }), orderId]);
    orderEvents.emit(`status:${orderId}`, { status: 'failed', error: error.message });
    throw error;
  }

}, { 
  connection, 
  concurrency: 10 
});