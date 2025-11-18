import { Queue, Worker } from 'bullmq';
import { MockDexRouter } from './dexRouter';
import { query } from './db'; // Import DB connection
import IORedis from 'ioredis';
import dotenv from 'dotenv';

dotenv.config();

// Redis connection for BullMQ
const connection = new IORedis({
  host: process.env.REDIS_HOST || 'localhost',
  port: Number(process.env.REDIS_PORT) || 6379,
  maxRetriesPerRequest: null,
});

// 1. Define the Queue
export const orderQueue = new Queue('order-execution-queue', { connection });

// Initialize Router
const dexRouter = new MockDexRouter();

// 2. Define the Worker (The processor)
// concurrency: 10 means it processes 10 orders in parallel (Requirement)
const worker = new Worker('order-execution-queue', async (job) => {
  const { orderId, tokenIn, tokenOut, amountIn } = job.data;

  console.log(`⚙️ Processing Order: ${orderId}`);

  try {
    // --- STAGE 1: ROUTING ---
    // Update DB status to 'routing'
    await query(
      "UPDATE orders SET status = $1 WHERE order_id = $2", 
      ['routing', orderId]
    );

    // Fetch best price
    const quote = await dexRouter.getBestQuote(tokenIn, tokenOut, amountIn);
    
    // --- STAGE 2: EXECUTION ---
    // Update DB status to 'submitted'
    await query(
      "UPDATE orders SET status = $1, execution_venue = $2 WHERE order_id = $3", 
      ['submitted', quote.venue, orderId]
    );

    // Execute the swap
    const result = await dexRouter.executeSwap(quote.venue, { 
      id: orderId, 
      tokenIn, 
      tokenOut, 
      amountIn 
    });

    // --- STAGE 3: SETTLEMENT ---
    // Update DB status to 'confirmed'
    await query(
      `UPDATE orders 
       SET status = 'confirmed', tx_hash = $1, final_price = $2, logs = $3 
       WHERE order_id = $4`,
      [result.txHash, result.finalPrice, JSON.stringify(result.logs), orderId]
    );

    console.log(`✅ Order ${orderId} Completed! Tx: ${result.txHash}`);

  } catch (error: any) {
    console.error(`❌ Order ${orderId} Failed:`, error.message);
    
    // Update DB status to 'failed'
    await query(
      "UPDATE orders SET status = 'failed', logs = $1 WHERE order_id = $2",
      [JSON.stringify({ error: error.message }), orderId]
    );
    
    throw error; // Tells BullMQ to retry if configured
  }

}, { 
  connection, 
  concurrency: 10 // Requirement: Process 10 concurrent orders
});