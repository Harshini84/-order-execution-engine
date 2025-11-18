import { Order, Quote, ExecutionResult } from './types';

// Helper to simulate network delay
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export class MockDexRouter {
  private basePrice = 100; // 1 SOL = 100 USDC

  // 1. Get Quote from Raydium (Simulated)
  async getRaydiumQuote(tokenIn: string, tokenOut: string, amount: number): Promise<Quote> {
    await sleep(500); // Small delay
    const variance = 0.98 + Math.random() * 0.04; 
    return {
      price: this.basePrice * variance,
      fee: 0.003,
      venue: 'raydium'
    };
  }

  // 2. Get Quote from Meteora (Simulated)
  async getMeteoraQuote(tokenIn: string, tokenOut: string, amount: number): Promise<Quote> {
    await sleep(500); // Small delay
    const variance = 0.97 + Math.random() * 0.05;
    return {
      price: this.basePrice * variance,
      fee: 0.002,
      venue: 'meteora'
    };
  }

  // 3. Find Best Route
  async getBestQuote(tokenIn: string, tokenOut: string, amount: number): Promise<Quote> {
    // --- TEST DELAY START ---
    console.log("⏳ Simulating slow network (20 seconds)... Connect WebSocket now!");//Added delay for demo purposes
    await sleep(20000); // Wait 20 seconds so you have time to connect!
    // --- TEST DELAY END ---

    const [raydium, meteora] = await Promise.all([
      this.getRaydiumQuote(tokenIn, tokenOut, amount),
      this.getMeteoraQuote(tokenIn, tokenOut, amount)
    ]);

    console.log(`📊 Price Check: Raydium (${raydium.price.toFixed(2)}) vs Meteora (${meteora.price.toFixed(2)})`);
    
    // Simple logic: Return the one with the higher price
    return raydium.price > meteora.price ? raydium : meteora;
  }

  // 4. Execute Transaction
  async executeSwap(venue: 'raydium' | 'meteora', order: Order): Promise<ExecutionResult> {
    console.log(`🔄 Executing on ${venue}...`);
    await sleep(2000); // Simulate 2 second execution time

    // 10% chance of failure (to test error handling if needed)
    const isSuccess = Math.random() > 0.1; 

    if (!isSuccess) {
      // throw new Error("Slippage Tolerance Exceeded"); // Uncomment to test failure
    }

    return {
      txHash: '5x' + Math.random().toString(36).substring(7) + '...sol',
      finalPrice: this.basePrice,
      venue: venue,
      status: 'confirmed',
      logs: [`Routed to ${venue}`, `Price verified`]
    };
  }
}