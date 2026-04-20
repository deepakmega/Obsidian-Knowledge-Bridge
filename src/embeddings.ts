import { Chunk, EmbeddedChunk } from './types';

const EMBEDDING_DIMENSION = 256;

/**
 * Simple hash function for deterministic hashing
 */
function hash(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    h = ((h << 5) - h) + char;
    h = h & h; // Convert to 32bit integer
  }
  return Math.abs(h);
}

/**
 * Extract words from text (lowercase, alphanumeric only)
 */
function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .match(/\b\w+\b/g) || [];
}

/**
 * Calculate term frequencies for given tokens
 */
function calculateTermFrequencies(tokens: string[]): Map<string, number> {
  const frequencies = new Map<string, number>();
  
  for (const token of tokens) {
    frequencies.set(token, (frequencies.get(token) || 0) + 1);
  }
  
  return frequencies;
}

/**
 * Generate a 256-dimensional embedding using TF-IDF hash-trick
 * Deterministic: same text always produces same vector
 */
function generateLocalEmbedding(text: string): number[] {
  if (!text || text.trim().length === 0) {
    throw new Error('Text cannot be empty');
  }

  const tokens = tokenize(text);
  if (tokens.length === 0) {
    throw new Error('Text must contain at least one word');
  }

  const termFreqs = calculateTermFrequencies(tokens);
  const embedding = new Array(EMBEDDING_DIMENSION).fill(0);
  
  let norm = 0;

  termFreqs.forEach((freq, term) => {
    const hashValue = hash(term);
    const index = hashValue % EMBEDDING_DIMENSION;
    
    // TF weight: term frequency
    const weight = freq / tokens.length;
    
    embedding[index] += weight;
    norm += weight * weight;
  });

  // L2 normalization for cosine similarity comparability
  if (norm > 0) {
    norm = Math.sqrt(norm);
    for (let i = 0; i < embedding.length; i++) {
      embedding[i] /= norm;
    }
  }

  return embedding;
}

/**
 * Generate embeddings for text chunks
 * Uses OpenAI API if available and requested, otherwise uses local TF-IDF hash-trick
 */
export async function generateEmbeddings(
  chunks: Chunk[],
  opts?: { useOpenAI?: boolean }
): Promise<EmbeddedChunk[]> {
  const useOpenAI = opts?.useOpenAI ?? false;
  const openaiApiKey = process.env.OPENAI_API_KEY;

  if (useOpenAI && openaiApiKey) {
    return generateEmbeddingsWithOpenAI(chunks, openaiApiKey);
  } else {
    return generateEmbeddingsLocal(chunks);
  }
}

/**
 * Generate embeddings using OpenAI API
 */
async function generateEmbeddingsWithOpenAI(
  chunks: Chunk[],
  apiKey: string
): Promise<EmbeddedChunk[]> {
  const { OpenAI } = await import('openai');
  const client = new OpenAI({ apiKey });

  const embeddedChunks: EmbeddedChunk[] = [];

  for (const chunk of chunks) {
    if (!chunk.text || chunk.text.trim().length === 0) {
      throw new Error(`Chunk from source "${chunk.source}" has empty text`);
    }

    const response = await client.embeddings.create({
      model: 'text-embedding-3-small',
      input: chunk.text,
    });

    const embedding = response.data[0].embedding as number[];

    embeddedChunks.push({
      ...chunk,
      embedding,
    });
  }

  return embeddedChunks;
}

/**
 * Generate embeddings using local TF-IDF hash-trick approach
 */
function generateEmbeddingsLocal(chunks: Chunk[]): EmbeddedChunk[] {
  return chunks.map((chunk) => {
    if (!chunk.text || chunk.text.trim().length === 0) {
      throw new Error(`Chunk from source "${chunk.source}" has empty text`);
    }

    const embedding = generateLocalEmbedding(chunk.text);

    return {
      ...chunk,
      embedding,
    };
  });
}
