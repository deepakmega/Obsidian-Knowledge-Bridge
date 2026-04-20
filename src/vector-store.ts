import { EmbeddedChunk } from './types';
import initSqlJs, { Database as SqlJsDatabase } from 'sql.js';
import { randomUUID } from 'crypto';
import { writeFile, mkdir } from 'fs/promises';
import { dirname } from 'path';

/**
 * Create and seed a SQLite vector database with embedded chunks
 * Stores embeddings as binary BLOBs for efficient storage and retrieval
 */
export async function seedVectorStore(
  embedded: EmbeddedChunk[],
  dbPath: string
): Promise<SqlJsDatabase> {
  // Ensure parent directory exists
  await mkdir(dirname(dbPath), { recursive: true });

  // Initialize SQL.js
  const SQL = await initSqlJs();

  // Create new database
  const db = new SQL.Database();

  // Create chunks table
  db.run(`
    CREATE TABLE IF NOT EXISTS chunks (
      id TEXT PRIMARY KEY,
      source TEXT NOT NULL,
      text TEXT NOT NULL,
      heading TEXT,
      backlinks TEXT,
      metadata TEXT,
      embedding BLOB NOT NULL
    )
  `);

  // Create indices for faster querying
  db.run(`CREATE INDEX IF NOT EXISTS idx_source ON chunks(source)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_text ON chunks(text)`);

  // Insert all embedded chunks
  for (const chunk of embedded) {
    const id = randomUUID();
    const embedding = Buffer.from(new Float32Array(chunk.embedding).buffer);

    db.run(
      `INSERT INTO chunks (id, source, text, heading, backlinks, metadata, embedding)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        chunk.source,
        chunk.text,
        chunk.heading || '',
        JSON.stringify(chunk.backlinks || []),
        JSON.stringify(chunk.metadata || {}),
        embedding,
      ]
    );
  }

  // Save to file
  const data = db.export();
  const buffer = Buffer.from(data);
  await writeFile(dbPath, buffer);

  return db;
}

/**
 * Load existing vector store database
 */
export async function loadVectorStore(dbPath: string): Promise<SqlJsDatabase> {
  const fs = await import('fs/promises');
  const SQL = await initSqlJs();
  const buffer = await fs.readFile(dbPath);
  const db = new SQL.Database(new Uint8Array(buffer));
  return db;
}

/**
 * Query the vector store for similar chunks
 * Uses cosine similarity to find the most relevant chunks
 */
export function query(
  db: SqlJsDatabase,
  embedding: number[],
  topK: number = 5
): (EmbeddedChunk & { score: number })[] {
  // Retrieve all chunks with their embeddings
  const stmt = db.prepare('SELECT id, source, text, heading, backlinks, metadata, embedding FROM chunks');
  const rows: Array<{
    id: string;
    source: string;
    text: string;
    heading: string;
    backlinks: string;
    metadata: string;
    embedding: Uint8Array;
  }> = [];

  while (stmt.step()) {
    const row = stmt.getAsObject();
    rows.push(row as any);
  }
  stmt.free();

  // Compute cosine similarity for each chunk
  const similarities = rows.map((row) => {
    const storedEmbedding = new Float32Array(row.embedding.buffer);

    const score = cosineSimilarity(embedding, Array.from(storedEmbedding));

    return {
      id: row.id,
      source: row.source,
      text: row.text,
      heading: row.heading,
      backlinks: JSON.parse(row.backlinks || '[]') as string[],
      metadata: JSON.parse(row.metadata || '{}'),
      embedding: Array.from(storedEmbedding),
      score,
    };
  });

  // Sort by similarity and return top K
  return similarities
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);
}

/**
 * Compute cosine similarity between two vectors
 */
function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length) {
    throw new Error('Vectors must have the same dimension');
  }

  let dotProduct = 0;
  let magnitudeA = 0;
  let magnitudeB = 0;

  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i];
    magnitudeA += a[i] * a[i];
    magnitudeB += b[i] * b[i];
  }

  magnitudeA = Math.sqrt(magnitudeA);
  magnitudeB = Math.sqrt(magnitudeB);

  if (magnitudeA === 0 || magnitudeB === 0) {
    return 0;
  }

  return dotProduct / (magnitudeA * magnitudeB);
}
