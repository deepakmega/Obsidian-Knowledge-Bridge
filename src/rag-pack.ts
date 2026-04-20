import { Chunk, EmbeddedChunk, RagManifest } from './types';
import { mkdir, writeFile, readFile, rm } from 'fs/promises';
import { dirname } from 'path';
import * as path from 'path';
import * as os from 'os';
import { execSync } from 'child_process';

/**
 * Creates a RAG pack archive containing manifest.json and chunks.jsonl
 * @param chunks - Array of embedded chunks to pack
 * @param outputPath - Path where the .tar.gz archive should be created
 * @throws Error if outputPath directory is not writable or on pack creation failure
 */
export async function buildRagPack(chunks: Chunk[], outputPath: string): Promise<void> {
  const tempBase = `rag-pack-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const tempDir = path.join(os.tmpdir(), tempBase);
  await mkdir(tempDir, { recursive: true });
  
  try {
    // Create parent directories if needed
    const outputDir = dirname(outputPath);
    await mkdir(outputDir, { recursive: true });
    
    // Get absolute path for output
    const absoluteOutputPath = path.resolve(outputPath);
    
    // Create manifest
    const manifest: RagManifest = {
      vaultName: 'vault',
      totalChunks: chunks.length,
      createdAt: new Date().toISOString(),
      chunks: chunks as EmbeddedChunk[],
    };
    
    // Write manifest.json
    const manifestPath = path.join(tempDir, 'manifest.json');
    await writeFile(manifestPath, JSON.stringify(manifest, null, 2));
    
    // Write chunks.jsonl (newline-delimited JSON)
    const chunksPath = path.join(tempDir, 'chunks.jsonl');
    const chunksContent = chunks
      .map(chunk => JSON.stringify(chunk))
      .join('\n');
    await writeFile(chunksPath, chunksContent);
    
    // Create tar.gz archive using system tar command
    try {
      execSync(`cd "${tempDir}" && tar -czf "${absoluteOutputPath}" manifest.json chunks.jsonl`, { stdio: 'pipe' });
    } catch (err) {
      throw new Error(`Failed to create archive: ${err instanceof Error ? err.message : String(err)}`);
    }
  } finally {
    // Clean up temp directory
    try {
      await rm(tempDir, { recursive: true, force: true });
    } catch {
      // Ignore cleanup errors
    }
  }
}

/**
 * Loads a RAG pack from a .tar.gz archive
 * @param packPath - Path to the .tar.gz archive
 * @returns RagManifest with all chunks loaded
 * @throws Error if archive is missing files or corrupt
 */
export async function loadRagPack(packPath: string): Promise<RagManifest> {
  const tempDir = path.join(os.tmpdir(), `rag-load-${Date.now()}-${Math.random().toString(36).slice(2)}`);
  
  try {
    // Create temp directory
    await mkdir(tempDir, { recursive: true });
    
    // Extract tar.gz using system tar command
    try {
      execSync(`tar -xzf "${packPath}" -C "${tempDir}"`, { stdio: 'pipe' });
    } catch (err) {
      throw new Error(`Failed to extract archive: ${err instanceof Error ? err.message : String(err)}`);
    }
    
    // Read manifest.json
    const manifestPath = path.join(tempDir, 'manifest.json');
    const manifestContent = await readFile(manifestPath, 'utf-8');
    let manifest: RagManifest;
    try {
      manifest = JSON.parse(manifestContent);
    } catch (err) {
      throw new Error(`Failed to parse manifest.json: ${err instanceof Error ? err.message : String(err)}`);
    }
    
    // Read and parse chunks.jsonl
    const chunksPath = path.join(tempDir, 'chunks.jsonl');
    const chunksContent = await readFile(chunksPath, 'utf-8');
    const chunks: EmbeddedChunk[] = chunksContent
      .trim()
      .split('\n')
      .filter(line => line.length > 0)
      .map((line, index) => {
        try {
          return JSON.parse(line) as EmbeddedChunk;
        } catch (err) {
          throw new Error(`Failed to parse chunk ${index}: ${err instanceof Error ? err.message : String(err)}`);
        }
      });
    
    // Return manifest with loaded chunks
    return {
      ...manifest,
      chunks,
    };
  } catch (err) {
    if (err instanceof Error) {
      throw err;
    }
    throw new Error(`Unknown error loading RAG pack: ${String(err)}`);
  } finally {
    // Clean up temp directory
    try {
      await rm(tempDir, { recursive: true, force: true });
    } catch {
      // Ignore cleanup errors
    }
  }
}
