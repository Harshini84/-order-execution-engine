import { Order, Quote, ExecutionResult } from './types';

// Helper to simulate network delay (e.g., 500ms - 2000ms)
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export class MockDexRouter {
  private basePrice = 100; // 1 SOL = 100 USDC (mock base price)

  // 1. Get Quote from Raydium (Simulated)
  async getRaydiumQuote(tokenIn: string, tokenOut: string, amount: number): Promise<Quote> {
    await sleep(200 + Math.random() * 300); // Random delay 200-500ms
    
    // Add -2% to +2% variance to base price
    const variance = 0.98 + Math.random() * 0.04; 
    const price = this.basePrice * variance;
    
    return {
      price: price,
      fee: 0.003, // 0.3% fee
      venue: 'raydium'
    };
  }

  // 2. Get Quote from Meteora (Simulated)
  async getMeteoraQuote(tokenIn: string, tokenOut: string, amount: number): Promise<Quote> {
    await sleep(200 + Math.random() * 300); // Random delay 200-500ms

    // Add -3% to +2% variance (slightly different range)
    const variance = 0.97 + Math.random() * 0.05;
    const price = this.basePrice * variance;

    return {
      price: price,
      fee: 0.002, // 0.2% fee
      venue: 'meteora'
    };
  }

  // 3. Find Best Route
  async getBestQuote(tokenIn: string, tokenOut: string, amount: number): Promise<Quote> {
    const [raydium, meteora] = await Promise.all([
      this.getRaydiumQuote(tokenIn, tokenOut, amount),
      this.getMeteoraQuote(tokenIn, tokenOut, amount)
    ]);

    // Log prices for transparency
    console.log(`📊 Price Check: Raydium (${raydium.price.toFixed(2)}) vs Meteora (${meteora.price.toFixed(2)})`);

    // Simple logic: Return the one with the higher price (assuming we are selling SOL)
    // Or lower price (if buying). For this mock, let's assume we want the HIGHEST output.
    return raydium.price > meteora.price ? raydium : meteora;
  }

  // 4. Execute Transaction
  async executeSwap(venue: 'raydium' | 'meteora', order: Order): Promise<ExecutionResult> {
    console.log(`🔄 Executing on ${venue}...`);
    
    // Simulate transaction processing time on Solana (1-3 seconds)
    await sleep(1000 + Math.random() * 2000);

    // 10% chance of random failure (to test error handling later)
    const isSuccess = Math.random() > 0.1; 

    if (!isSuccess) {
      throw new Error("Slippage Tolerance Exceeded"); // Mock error
    }

    return {
      txHash: '5x' + Math.random().toString(36).substring(7) + '...sol',
      finalPrice: this.basePrice, // Simplified for mock
      venue: venue,
      status: 'confirmed',
      logs: [`Routed to ${venue}`, `Price verified`]
    };
  }
}