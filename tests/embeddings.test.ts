import { describe, it, expect } from 'vitest';
import { generateEmbeddings } from '../src/embeddings';
import { Chunk } from '../src/types';

describe('embeddings', () => {
  describe('generateEmbeddings with local TF-IDF', () => {
    it('should generate embeddings with correct dimension (256)', async () => {
      const chunks: Chunk[] = [
        {
          source: 'test.md',
          text: 'This is a test chunk with some content.',
          heading: 'Test',
          backlinks: [],
          metadata: {},
        },
      ];

      const embedded = await generateEmbeddings(chunks);

      expect(embedded.length).toBe(1);
      expect(embedded[0].embedding).toBeInstanceOf(Array);
      expect(embedded[0].embedding.length).toBe(256);
      expect(embedded[0].embedding.every((n) => typeof n === 'number')).toBe(true);
    });

    it('should generate deterministic embeddings - same input produces same vector', async () => {
      const text = 'neural networks deep learning machine learning';
      const chunks1: Chunk[] = [
        {
          source: 'doc1.md',
          text,
          heading: 'AI',
          backlinks: [],
          metadata: {},
        },
      ];

      const chunks2: Chunk[] = [
        {
          source: 'doc2.md',
          text,
          heading: 'AI',
          backlinks: [],
          metadata: {},
        },
      ];

      const embedded1 = await generateEmbeddings(chunks1);
      const embedded2 = await generateEmbeddings(chunks2);

      // Same text should produce identical embeddings
      expect(embedded1[0].embedding).toEqual(embedded2[0].embedding);
    });

    it('should throw error when chunk text is empty', async () => {
      const chunks: Chunk[] = [
        {
          source: 'empty.md',
          text: '',
          heading: 'Empty',
          backlinks: [],
          metadata: {},
        },
      ];

      await expect(generateEmbeddings(chunks)).rejects.toThrow(
        /has empty text/
      );
    });

    it('should throw error when chunk text is only whitespace', async () => {
      const chunks: Chunk[] = [
        {
          source: 'whitespace.md',
          text: '   \n\t  ',
          heading: 'Whitespace',
          backlinks: [],
          metadata: {},
        },
      ];

      await expect(generateEmbeddings(chunks)).rejects.toThrow(
        /has empty text/
      );
    });

    it('should generate different embeddings for different text', async () => {
      const chunks: Chunk[] = [
        {
          source: 'doc1.md',
          text: 'apple banana orange fruit',
          heading: 'Fruits',
          backlinks: [],
          metadata: {},
        },
        {
          source: 'doc2.md',
          text: 'car truck vehicle automobile',
          heading: 'Vehicles',
          backlinks: [],
          metadata: {},
        },
      ];

      const embedded = await generateEmbeddings(chunks);

      expect(embedded[0].embedding).not.toEqual(embedded[1].embedding);
    });

    it('should handle multiple chunks in a single call', async () => {
      const chunks: Chunk[] = [
        {
          source: 'doc1.md',
          text: 'First chunk content here',
          heading: 'First',
          backlinks: [],
          metadata: {},
        },
        {
          source: 'doc2.md',
          text: 'Second chunk content here',
          heading: 'Second',
          backlinks: [],
          metadata: {},
        },
        {
          source: 'doc3.md',
          text: 'Third chunk content here',
          heading: 'Third',
          backlinks: [],
          metadata: {},
        },
      ];

      const embedded = await generateEmbeddings(chunks);

      expect(embedded.length).toBe(3);
      for (const chunk of embedded) {
        expect(chunk.embedding.length).toBe(256);
      }
    });

    it('should preserve chunk metadata in embedded chunks', async () => {
      const chunks: Chunk[] = [
        {
          source: 'test.md',
          text: 'Important content',
          heading: 'Section',
          backlinks: ['link1', 'link2'],
          metadata: { author: 'John', category: 'AI' },
        },
      ];

      const embedded = await generateEmbeddings(chunks);

      expect(embedded[0].source).toBe('test.md');
      expect(embedded[0].heading).toBe('Section');
      expect(embedded[0].backlinks).toEqual(['link1', 'link2']);
      expect(embedded[0].metadata).toEqual({ author: 'John', category: 'AI' });
    });

    it('should produce normalized vectors (L2 norm)', async () => {
      const chunks: Chunk[] = [
        {
          source: 'test.md',
          text: 'test word repeated word repeated word',
          heading: 'Test',
          backlinks: [],
          metadata: {},
        },
      ];

      const embedded = await generateEmbeddings(chunks);
      const embedding = embedded[0].embedding;

      // Calculate L2 norm
      const norm = Math.sqrt(embedding.reduce((sum, val) => sum + val * val, 0));

      // Normalized vectors should have L2 norm very close to 1
      expect(norm).toBeCloseTo(1, 5);
    });

    it('should handle text with various language characters', async () => {
      const chunks: Chunk[] = [
        {
          source: 'test.md',
          text: 'Hello world testing 123 special-chars_included',
          heading: 'Mixed',
          backlinks: [],
          metadata: {},
        },
      ];

      const embedded = await generateEmbeddings(chunks);

      expect(embedded[0].embedding.length).toBe(256);
      expect(embedded[0].embedding.every((n) => !isNaN(n))).toBe(true);
    });

    it('should handle very long text', async () => {
      const longText = 'word '.repeat(1000);
      const chunks: Chunk[] = [
        {
          source: 'long.md',
          text: longText,
          heading: 'Long',
          backlinks: [],
          metadata: {},
        },
      ];

      const embedded = await generateEmbeddings(chunks);

      expect(embedded[0].embedding.length).toBe(256);
    });

    it('should handle single word text', async () => {
      const chunks: Chunk[] = [
        {
          source: 'single.md',
          text: 'oneword',
          heading: 'Single',
          backlinks: [],
          metadata: {},
        },
      ];

      const embedded = await generateEmbeddings(chunks);

      expect(embedded[0].embedding.length).toBe(256);
      expect(embedded[0].embedding.some((n) => n !== 0)).toBe(true);
    });
  });
});
