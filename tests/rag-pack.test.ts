import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { buildRagPack, loadRagPack } from '../src/rag-pack';
import { Chunk } from '../src/types';
import { rm, writeFile, mkdir } from 'fs/promises';
import { join } from 'path';
import { tmpdir } from 'os';

describe('rag-pack', () => {
  let testDir: string;

  beforeEach(async () => {
    testDir = join(tmpdir(), `rag-pack-test-${Date.now()}-${Math.random().toString(36).slice(2)}`);
    await mkdir(testDir, { recursive: true });
  });

  afterEach(async () => {
    try {
      await rm(testDir, { recursive: true, force: true });
    } catch {
      // Ignore cleanup errors
    }
  });

  it('should build a RAG pack with correct structure', async () => {
    const chunks: Chunk[] = [
      {
        source: 'doc1.md',
        text: 'First chunk content',
        heading: 'Introduction',
        backlinks: ['doc2.md'],
        metadata: { section: 'intro' },
      },
      {
        source: 'doc2.md',
        text: 'Second chunk content',
        heading: 'Details',
        backlinks: [],
        metadata: { section: 'details' },
      },
    ];

    const outputPath = join(testDir, 'test.tar.gz');
    await buildRagPack(chunks, outputPath);

    // Verify archive was created
    const { existsSync } = await import('fs');
    expect(existsSync(outputPath)).toBe(true);

    // Verify archive is not empty
    const { statSync } = await import('fs');
    const stats = statSync(outputPath);
    expect(stats.size).toBeGreaterThan(0);
  });

  it('should load a RAG pack and preserve all chunk data', async () => {
    const chunks: Chunk[] = [
      {
        source: 'vault/notes/file1.md',
        text: 'This is the content of the first chunk with important information',
        heading: 'Main Section',
        backlinks: ['file2.md', 'file3.md'],
        metadata: { lineCount: 15, dateModified: '2024-01-15' },
      },
      {
        source: 'vault/notes/file2.md',
        text: 'This is the second chunk',
        heading: 'Subsection',
        backlinks: ['file1.md'],
        metadata: { lineCount: 8 },
      },
      {
        source: 'vault/notes/file3.md',
        text: 'Third chunk here',
        heading: '',
        backlinks: [],
        metadata: {},
      },
    ];

    const outputPath = join(testDir, 'round-trip.tar.gz');
    await buildRagPack(chunks, outputPath);

    // Load the pack back
    const manifest = await loadRagPack(outputPath);

    expect(manifest.vaultName).toBe('vault');
    expect(manifest.totalChunks).toBe(3);
    expect(manifest.createdAt).toBeDefined();
    expect(manifest.chunks).toHaveLength(3);

    // Verify chunk data integrity
    expect(manifest.chunks[0].source).toBe('vault/notes/file1.md');
    expect(manifest.chunks[0].text).toBe('This is the content of the first chunk with important information');
    expect(manifest.chunks[0].heading).toBe('Main Section');
    expect(manifest.chunks[0].backlinks).toEqual(['file2.md', 'file3.md']);
    expect(manifest.chunks[0].metadata).toEqual({ lineCount: 15, dateModified: '2024-01-15' });

    expect(manifest.chunks[1].source).toBe('vault/notes/file2.md');
    expect(manifest.chunks[1].backlinks).toEqual(['file1.md']);

    expect(manifest.chunks[2].heading).toBe('');
    expect(manifest.chunks[2].backlinks).toEqual([]);
    expect(manifest.chunks[2].metadata).toEqual({});
  });

  it('should handle corrupt archive gracefully', async () => {
    const corruptPath = join(testDir, 'corrupt.tar.gz');
    await writeFile(corruptPath, 'This is not a valid tar.gz file');

    await expect(loadRagPack(corruptPath)).rejects.toThrow();
  });

  it('should handle archive missing manifest.json', async () => {
    // Create a minimal tar.gz without manifest.json
    const { execSync } = await import('child_process');
    const { mkdir, writeFile } = await import('fs/promises');

    const tempDir = join(testDir, 'no-manifest');
    await mkdir(tempDir, { recursive: true });

    // Create only chunks.jsonl
    const chunksPath = join(tempDir, 'chunks.jsonl');
    await writeFile(chunksPath, '{"source":"test.md","text":"test","heading":"","backlinks":[],"metadata":{}}');

    const outputPath = join(testDir, 'no-manifest.tar.gz');
    execSync(`cd "${tempDir}" && tar -czf "${outputPath}" chunks.jsonl`);

    await expect(loadRagPack(outputPath)).rejects.toThrow();
  });

  it('should handle archive with malformed JSON in manifest', async () => {
    const { execSync } = await import('child_process');
    const { mkdir, writeFile } = await import('fs/promises');

    const tempDir = join(testDir, 'bad-manifest');
    await mkdir(tempDir, { recursive: true });

    // Create malformed manifest.json
    const manifestPath = join(tempDir, 'manifest.json');
    await writeFile(manifestPath, '{ invalid json content }');

    // Create a minimal chunks.jsonl
    const chunksPath = join(tempDir, 'chunks.jsonl');
    await writeFile(chunksPath, '{"source":"test.md","text":"test","heading":"","backlinks":[],"metadata":{}}');

    const outputPath = join(testDir, 'bad-manifest.tar.gz');
    execSync(`cd "${tempDir}" && tar -czf "${outputPath}" manifest.json chunks.jsonl`);

    await expect(loadRagPack(outputPath)).rejects.toThrow('Failed to parse manifest.json');
  });

  it('should handle empty chunk arrays', async () => {
    const chunks: Chunk[] = [];

    const outputPath = join(testDir, 'empty.tar.gz');
    await buildRagPack(chunks, outputPath);

    const manifest = await loadRagPack(outputPath);

    expect(manifest.totalChunks).toBe(0);
    expect(manifest.chunks).toHaveLength(0);
  });

  it('should handle chunks with complex metadata', async () => {
    const chunks: Chunk[] = [
      {
        source: 'complex.md',
        text: 'Test content',
        heading: 'Complex',
        backlinks: [],
        metadata: {
          tags: ['tag1', 'tag2'],
          dates: ['2024-01-01', '2024-01-02'],
          nested: {
            level1: {
              level2: 'value',
            },
          },
          numbers: [1, 2, 3],
          boolean: true,
          nullable: null,
        },
      },
    ];

    const outputPath = join(testDir, 'complex.tar.gz');
    await buildRagPack(chunks, outputPath);

    const manifest = await loadRagPack(outputPath);

    expect(manifest.chunks[0].metadata).toEqual({
      tags: ['tag1', 'tag2'],
      dates: ['2024-01-01', '2024-01-02'],
      nested: {
        level1: {
          level2: 'value',
        },
      },
      numbers: [1, 2, 3],
      boolean: true,
      nullable: null,
    });
  });

  it('should handle special characters in chunk content', async () => {
    const chunks: Chunk[] = [
      {
        source: 'special.md',
        text: 'Content with special chars: "quotes", \'apostrophes\', \\ backslashes, \n newlines, \t tabs',
        heading: 'Special: !@#$%^&*()',
        backlinks: ['link-with-dash', 'link_with_underscore'],
        metadata: { key: 'value with spaces and "quotes"' },
      },
    ];

    const outputPath = join(testDir, 'special.tar.gz');
    await buildRagPack(chunks, outputPath);

    const manifest = await loadRagPack(outputPath);

    expect(manifest.chunks[0].text).toBe('Content with special chars: "quotes", \'apostrophes\', \\ backslashes, \n newlines, \t tabs');
    expect(manifest.chunks[0].heading).toBe('Special: !@#$%^&*()');
    expect(manifest.chunks[0].backlinks).toEqual(['link-with-dash', 'link_with_underscore']);
    expect(manifest.chunks[0].metadata.key).toBe('value with spaces and "quotes"');
  });

  it('should create directories if output path does not exist', async () => {
    const chunks: Chunk[] = [
      {
        source: 'test.md',
        text: 'Test content',
        heading: '',
        backlinks: [],
        metadata: {},
      },
    ];

    const outputPath = join(testDir, 'nested', 'deep', 'path', 'archive.tar.gz');
    await buildRagPack(chunks, outputPath);

    const { existsSync } = await import('fs');
    expect(existsSync(outputPath)).toBe(true);
  });

  it('should properly format chunks.jsonl as newline-delimited JSON', async () => {
    const chunks: Chunk[] = [
      {
        source: 'first.md',
        text: 'First chunk',
        heading: 'First',
        backlinks: [],
        metadata: {},
      },
      {
        source: 'second.md',
        text: 'Second chunk',
        heading: 'Second',
        backlinks: [],
        metadata: {},
      },
    ];

    const outputPath = join(testDir, 'jsonl-format.tar.gz');
    await buildRagPack(chunks, outputPath);

    const manifest = await loadRagPack(outputPath);

    // Verify both chunks were parsed correctly from JSONL format
    expect(manifest.chunks).toHaveLength(2);
    expect(manifest.chunks[0].source).toBe('first.md');
    expect(manifest.chunks[1].source).toBe('second.md');
  });

  it('should include createdAt timestamp in manifest', async () => {
    const chunks: Chunk[] = [
      {
        source: 'test.md',
        text: 'Test',
        heading: '',
        backlinks: [],
        metadata: {},
      },
    ];

    const beforeTime = new Date();
    const outputPath = join(testDir, 'timestamp.tar.gz');
    await buildRagPack(chunks, outputPath);
    const afterTime = new Date();

    const manifest = await loadRagPack(outputPath);

    const createdAt = new Date(manifest.createdAt);
    expect(createdAt.getTime()).toBeGreaterThanOrEqual(beforeTime.getTime());
    expect(createdAt.getTime()).toBeLessThanOrEqual(afterTime.getTime());
  });
});
