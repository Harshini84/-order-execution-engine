import { Queue, Worker } from 'bullmq';
import { MockDexRouter } from './dexRouter';
import { query } from './db';
import { orderEvents } from './events'; // Import the event bridge
import IORedis from 'ioredis';
import dotenv from 'dotenv';

dotenv.config();

// Connect to Redis
const connection = new IORedis({
  host: process.env.REDIS_HOST || 'localhost',
  port: Number(process.env.REDIS_PORT) || 6379,
  maxRetriesPerRequest: null,
});

export const orderQueue = new Queue('order-execution-queue', { connection });
const dexRouter = new MockDexRouter();

// The Worker processes jobs from the queue
const worker = new Worker('order-execution-queue', async (job) => {
  const { orderId, tokenIn, tokenOut, amountIn } = job.data;
  console.log(`⚙️ Processing Order: ${orderId}`);

  // Helper to update DB and Emit Event simultaneously
  const updateStatus = async (status: string, data?: any) => {
    // 1. Update Database
    await query("UPDATE orders SET status = $1 WHERE order_id = $2", [status, orderId]);
    // 2. Emit WebSocket Event
    orderEvents.emit(`status:${orderId}`, { status, ...data }); 
  };

  try {
    // --- DEMO DELAY START ---
    // Waiting 5 seconds here ensures you have time to connect WebSocket
    // BEFORE the 'routing' status is sent.
    console.log(`⏳ Order ${orderId}: Waiting 10s for client to connect...`); //Added delay for demo purposes
    await new Promise(resolve => setTimeout(resolve, 10000));
    // --- DEMO DELAY END ---

    // --- STAGE 1: ROUTING ---
    await updateStatus('routing');
    
    // Fetch quotes and pick the best one
    const quote = await dexRouter.getBestQuote(tokenIn, tokenOut, amountIn);
    
    // --- STAGE 2: SUBMITTED ---
    await query(
      "UPDATE orders SET status = $1, execution_venue = $2 WHERE order_id = $3", 
      ['submitted', quote.venue, orderId]
    );
    orderEvents.emit(`status:${orderId}`, { status: 'submitted', venue: quote.venue });

    // --- STAGE 3: EXECUTION ---
    const result = await dexRouter.executeSwap(quote.venue, { 
      id: orderId, tokenIn, tokenOut, amountIn 
    });

    // --- STAGE 4: CONFIRMED ---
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
    
    // Handle Failure
    await query("UPDATE orders SET status = 'failed', logs = $1 WHERE order_id = $2", [JSON.stringify({ error: error.message }), orderId]);
    orderEvents.emit(`status:${orderId}`, { status: 'failed', error: error.message });
    
    throw error; // This ensures BullMQ knows the job failed
  }

}, { 
  connection, 
  concurrency: 10 
});