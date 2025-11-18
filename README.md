Order Execution Engine (Mock DEX)

A high-performance backend system for executing Market Orders with intelligent DEX routing (Raydium vs. Meteora), managed concurrency via queues, and real-time WebSocket updates.

Design Decisions

Order Type: Market Order

Why chosen: Market orders are the fundamental atomic unit of trading requiring immediate execution. Focusing on this allows us to demonstrate the core routing logic, latency handling, and slippage protection without the complexity of maintaining an order book or long-running watchers.

Extensibility: To support Limit or Sniper orders, this engine can be extended by adding a "Watcher Service." This service would monitor price feeds or blockchain epochs and, once conditions are met (e.g., Target Price Reached), inject the order into the existing execution queue as a standard Market Order.

Tech Stack

Runtime: Node.js + TypeScript

Server: Fastify

Queue: BullMQ + Redis

Database: PostgreSQL