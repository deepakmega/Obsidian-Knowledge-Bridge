import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { seedVectorStore, loadVectorStore, query } from '../src/vector-store';
import { EmbeddedChunk } from '../src/types';
import { rm } from 'fs/promises';
import { join } from 'path';
import { tmpdir } from 'os';

describe('vector-store', () => {
  let testDir: string;

  beforeEach(async () => {
    testDir = join(tmpdir(), `vector-store-test-${Date.now()}-${Math.random().toString(36).slice(2)}`);
  });

  afterEach(async () => {
    try {
      await rm(testDir, { recursive: true, force: true });
    } catch {
      // Ignore cleanup errors
    }
  });

  it('should seed a vector store with embedded chunks', async () => {
    const embeddedChunks: EmbeddedChunk[] = [
      {
        source: 'note1.md',
        text: 'This is the first chunk',
        heading: 'Section 1',
        backlinks: ['note2.md', 'note3.md'],
        metadata: { line: 1 },
        embedding: [0.1, 0.2, 0.3, 0.4, 0.5],
      },
      {
        source: 'note1.md',
        text: 'This is the second chunk',
        heading: 'Section 2',
        backlinks: [],
        metadata: { line: 10 },
        embedding: [0.5, 0.4, 0.3, 0.2, 0.1],
      },
    ];

    const dbPath = join(testDir, 'test.db');
    const db = await seedVectorStore(embeddedChunks, dbPath);

    expect(db).toBeDefined();

    // Verify data was written to disk
    const stmt = db.prepare('SELECT COUNT(*) as count FROM chunks');
    expect(stmt.step()).toBe(true);
    const result = stmt.getAsObject();
    expect((result as any).count).toBe(2);
    stmt.free();
  });

  it('should load a previously saved vector store', async () => {
    const embeddedChunks: EmbeddedChunk[] = [
      {
        source: 'note1.md',
        text: 'Test content for loading',
        heading: 'Test Heading',
        backlinks: ['link1'],
        metadata: { test: true },
        embedding: [0.1, 0.2, 0.3],
      },
    ];

    const dbPath = join(testDir, 'test.db');
    await seedVectorStore(embeddedChunks, dbPath);

    // Load the database
    const loadedDb = await loadVectorStore(dbPath);
    expect(loadedDb).toBeDefined();

    // Verify the loaded data
    const stmt = loadedDb.prepare('SELECT text, heading FROM chunks LIMIT 1');
    expect(stmt.step()).toBe(true);
    const row = stmt.getAsObject();
    expect((row as any).text).toBe('Test content for loading');
    expect((row as any).heading).toBe('Test Heading');
    stmt.free();
  });

  it('should return top-K results sorted by cosine similarity', async () => {
    const embeddedChunks: EmbeddedChunk[] = [
      {
        source: 'doc1.md',
        text: 'Apple and orange are fruits',
        heading: 'Fruits',
        backlinks: [],
        metadata: {},
        embedding: [1, 0, 0, 0],
      },
      {
        source: 'doc2.md',
        text: 'Banana is also a fruit',
        heading: 'More Fruits',
        backlinks: [],
        metadata: {},
        embedding: [0.9, 0.1, 0, 0],
      },
      {
        source: 'doc3.md',
        text: 'Cars and trucks are vehicles',
        heading: 'Vehicles',
        backlinks: [],
        metadata: {},
        embedding: [0, 0, 1, 0],
      },
      {
        source: 'doc4.md',
        text: 'Bicycles are also vehicles',
        heading: 'More Vehicles',
        backlinks: [],
        metadata: {},
        embedding: [0, 0, 0.95, 0.05],
      },
      {
        source: 'doc5.md',
        text: 'Dogs are animals',
        heading: 'Animals',
        backlinks: [],
        metadata: {},
        embedding: [0, 1, 0, 0],
      },
    ];

    const dbPath = join(testDir, 'similarity.db');
    const db = await seedVectorStore(embeddedChunks, dbPath);

    // Query with a vector similar to fruits
    const queryEmbedding = [1, 0, 0, 0];
    const results = query(db, queryEmbedding, 3);

    expect(results).toHaveLength(3);
    expect(results[0].text).toBe('Apple and orange are fruits');
    expect(results[1].text).toBe('Banana is also a fruit');
    expect(results[2].text).toBe('Dogs are animals');

    // Verify scores are in descending order
    expect(results[0].score).toBeGreaterThanOrEqual(results[1].score);
    expect(results[1].score).toBeGreaterThanOrEqual(results[2].score);
  });

  it('should return fewer results if topK exceeds available chunks', async () => {
    const embeddedChunks: EmbeddedChunk[] = [
      {
        source: 'note.md',
        text: 'Only one chunk',
        heading: 'Single',
        backlinks: [],
        metadata: {},
        embedding: [1, 0, 0],
      },
    ];

    const dbPath = join(testDir, 'small.db');
    const db = await seedVectorStore(embeddedChunks, dbPath);

    const results = query(db, [1, 0, 0], 10);

    expect(results).toHaveLength(1);
    expect(results[0].text).toBe('Only one chunk');
  });

  it('should handle empty query results gracefully', async () => {
    const embeddedChunks: EmbeddedChunk[] = [
      {
        source: 'note.md',
        text: 'Test chunk',
        heading: 'Test',
        backlinks: [],
        metadata: {},
        embedding: [1, 0, 0],
      },
    ];

    const dbPath = join(testDir, 'zero-results.db');
    const db = await seedVectorStore(embeddedChunks, dbPath);

    const results = query(db, [1, 0, 0], 0);

    expect(results).toHaveLength(0);
  });

  it('should preserve chunk metadata through seed and query cycle', async () => {
    const embeddedChunks: EmbeddedChunk[] = [
      {
        source: 'note1.md',
        text: 'Chunk with metadata',
        heading: 'Section',
        backlinks: ['link1.md', 'link2.md'],
        metadata: { lineNumber: 42, context: 'important' },
        embedding: [0.1, 0.2, 0.3],
      },
    ];

    const dbPath = join(testDir, 'metadata.db');
    const db = await seedVectorStore(embeddedChunks, dbPath);

    const results = query(db, [0.1, 0.2, 0.3], 1);

    expect(results[0].backlinks).toEqual(['link1.md', 'link2.md']);
    expect(results[0].metadata).toEqual({ lineNumber: 42, context: 'important' });
    expect(results[0].source).toBe('note1.md');
    expect(results[0].heading).toBe('Section');
  });

  it('should handle chunks with empty optional fields', async () => {
    const embeddedChunks: EmbeddedChunk[] = [
      {
        source: 'note.md',
        text: 'Minimal chunk',
        heading: '',
        backlinks: [],
        metadata: {},
        embedding: [1, 0],
      },
    ];

    const dbPath = join(testDir, 'minimal.db');
    const db = await seedVectorStore(embeddedChunks, dbPath);

    const results = query(db, [1, 0], 1);

    expect(results).toHaveLength(1);
    expect(results[0].heading).toBe('');
    expect(results[0].backlinks).toEqual([]);
    expect(results[0].metadata).toEqual({});
  });
});
