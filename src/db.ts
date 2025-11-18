import { Pool } from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

export const query = (text: string, params?: any[]) => pool.query(text, params);

// Initialize DB Table
export const initDB = async () => {
  const createTableQuery = `
    CREATE TABLE IF NOT EXISTS orders (
      id SERIAL PRIMARY KEY,
      order_id VARCHAR(100) UNIQUE NOT NULL,
      token_in VARCHAR(50) NOT NULL,
      token_out VARCHAR(50) NOT NULL,
      amount_in DECIMAL NOT NULL,
      status VARCHAR(20) NOT NULL, -- pending, submitted, confirmed, failed
      final_price DECIMAL,
      tx_hash VARCHAR(100),
      execution_venue VARCHAR(20), -- raydium or meteora
      logs JSONB, -- Stores routing logic and failure reasons
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `;

  try {
    await pool.query(createTableQuery);
    console.log('✅ Database table initialized successfully');
  } catch (error) {
    console.error('❌ Error initializing database:', error);
  }
};