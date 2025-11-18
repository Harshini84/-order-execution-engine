export interface Order {
  id: string; // UUID
  tokenIn: string;
  tokenOut: string;
  amountIn: number;
}

export interface Quote {
  price: number;
  fee: number;
  venue: 'raydium' | 'meteora';
}

export interface ExecutionResult {
  txHash: string;
  finalPrice: number;
  venue: 'raydium' | 'meteora';
  status: 'confirmed' | 'failed';
  logs: string[]; // For transparency requirements
}