import { describe, it, expect } from 'vitest';
import {
  buildContextBlock,
  openaiMessages,
  claudePrompt,
} from '../src/adapters';
import { EmbeddedChunk } from '../src/types';

describe('buildContextBlock', () => {
  it('should return placeholder message for empty chunks array', () => {
    const result = buildContextBlock([]);
    expect(result).toBe('# Retrieved Context\n\nNo context available.');
  });

  it('should format single chunk without metadata', () => {
    const chunks: EmbeddedChunk[] = [
      {
        source: 'notes/example.md',
        text: 'This is example content.',
        heading: '',
        backlinks: [],
        metadata: {},
        embedding: [0.1, 0.2, 0.3],
      },
    ];

    const result = buildContextBlock(chunks);
    expect(result).toContain('# Retrieved Context');
    expect(result).toContain('## notes/example.md');
    expect(result).toContain('This is example content.');
    expect(result).not.toContain('Metadata');
  });

  it('should format single chunk with heading but without metadata', () => {
    const chunks: EmbeddedChunk[] = [
      {
        source: 'notes/example.md',
        text: 'Heading content here.',
        heading: 'Introduction',
        backlinks: [],
        metadata: {},
        embedding: [0.1, 0.2, 0.3],
      },
    ];

    const result = buildContextBlock(chunks);
    expect(result).toContain('## notes/example.md > Introduction');
    expect(result).toContain('Heading content here.');
  });

  it('should format chunk with metadata as HTML comment', () => {
    const chunks: EmbeddedChunk[] = [
      {
        source: 'notes/example.md',
        text: 'Content with metadata.',
        heading: '',
        backlinks: [],
        metadata: {
          lineNumber: 42,
          tags: ['important', 'reference'],
        },
        embedding: [0.1, 0.2, 0.3],
      },
    ];

    const result = buildContextBlock(chunks);
    expect(result).toContain('<!-- Metadata:');
    expect(result).toContain('lineNumber: 42');
    expect(result).toContain('tags:');
    expect(result).toContain('important');
    expect(result).toContain('-->');
  });

  it('should format multiple chunks correctly', () => {
    const chunks: EmbeddedChunk[] = [
      {
        source: 'notes/first.md',
        text: 'First chunk content.',
        heading: 'Section A',
        backlinks: [],
        metadata: {},
        embedding: [0.1, 0.2, 0.3],
      },
      {
        source: 'notes/second.md',
        text: 'Second chunk content.',
        heading: 'Section B',
        backlinks: [],
        metadata: { page: 2 },
        embedding: [0.4, 0.5, 0.6],
      },
    ];

    const result = buildContextBlock(chunks);
    expect(result).toContain('## notes/first.md > Section A');
    expect(result).toContain('First chunk content.');
    expect(result).toContain('## notes/second.md > Section B');
    expect(result).toContain('Second chunk content.');
    expect(result).toContain('page: 2');
  });

  it('should verify output format structure', () => {
    const chunks: EmbeddedChunk[] = [
      {
        source: 'notes/test.md',
        text: 'Test content.',
        heading: 'Test',
        backlinks: [],
        metadata: {},
        embedding: [0.1],
      },
    ];

    const result = buildContextBlock(chunks);
    // Should start with header
    expect(result.startsWith('# Retrieved Context')).toBe(true);
    // Should have proper markdown structure
    expect(result).toMatch(/##\s+notes\/test\.md/);
  });
});

describe('openaiMessages', () => {
  it('should return array with system and user messages', () => {
    const chunks: EmbeddedChunk[] = [
      {
        source: 'notes/test.md',
        text: 'Test content.',
        heading: '',
        backlinks: [],
        metadata: {},
        embedding: [0.1],
      },
    ];

    const result = openaiMessages(
      'You are a helpful assistant.',
      'What is this about?',
      chunks
    );

    expect(Array.isArray(result)).toBe(true);
    expect(result.length).toBe(2);
  });

  it('should have correct message roles', () => {
    const chunks: EmbeddedChunk[] = [];

    const result = openaiMessages(
      'You are a helpful assistant.',
      'What is this about?',
      chunks
    );

    expect(result[0].role).toBe('system');
    expect(result[1].role).toBe('user');
  });

  it('should include system prompt in first message', () => {
    const systemPrompt = 'You are a helpful assistant.';
    const chunks: EmbeddedChunk[] = [];

    const result = openaiMessages(systemPrompt, 'Query', chunks);

    expect(result[0].content).toBe(systemPrompt);
  });

  it('should combine user query and context block in user message', () => {
    const chunks: EmbeddedChunk[] = [
      {
        source: 'notes/test.md',
        text: 'Test content.',
        heading: '',
        backlinks: [],
        metadata: {},
        embedding: [0.1],
      },
    ];
    const userQuery = 'What is this about?';

    const result = openaiMessages('System prompt.', userQuery, chunks);

    expect(result[1].content).toContain(userQuery);
    expect(result[1].content).toContain('# Retrieved Context');
    expect(result[1].content).toContain('Test content.');
  });

  it('should verify message shape matches OpenAI API format', () => {
    const result = openaiMessages('System', 'Query', []);

    result.forEach((message) => {
      expect(message).toHaveProperty('role');
      expect(message).toHaveProperty('content');
      expect(typeof message.role).toBe('string');
      expect(typeof message.content).toBe('string');
    });
  });

  it('should include context block with empty chunks', () => {
    const result = openaiMessages('System', 'Query', []);

    expect(result[1].content).toContain('No context available.');
  });
});

describe('claudePrompt', () => {
  it('should return object with system and prompt properties', () => {
    const result = claudePrompt(
      'You are helpful.',
      'What is this?',
      []
    );

    expect(result).toHaveProperty('system');
    expect(result).toHaveProperty('prompt');
    expect(typeof result.system).toBe('string');
    expect(typeof result.prompt).toBe('string');
  });

  it('should include system prompt with context instruction', () => {
    const systemPrompt = 'You are a helpful assistant.';
    const result = claudePrompt(systemPrompt, 'Query', []);

    expect(result.system).toContain(systemPrompt);
    expect(result.system).toContain('Consider the following context:');
  });

  it('should include context block and user query in prompt', () => {
    const chunks: EmbeddedChunk[] = [
      {
        source: 'notes/test.md',
        text: 'Test content.',
        heading: '',
        backlinks: [],
        metadata: {},
        embedding: [0.1],
      },
    ];
    const userQuery = 'What is this about?';

    const result = claudePrompt('System.', userQuery, chunks);

    expect(result.prompt).toContain('# Retrieved Context');
    expect(result.prompt).toContain('Test content.');
    expect(result.prompt).toContain('User query:');
    expect(result.prompt).toContain(userQuery);
  });

  it('should format system correctly with context instruction', () => {
    const systemPrompt = 'Custom instructions here.';
    const result = claudePrompt(systemPrompt, 'Query', []);

    // System should have format: "{systemPrompt}\n\nConsider the following context:"
    expect(result.system).toBe(
      `${systemPrompt}\n\nConsider the following context:`
    );
  });

  it('should format prompt with context block and query', () => {
    const chunks: EmbeddedChunk[] = [
      {
        source: 'notes/test.md',
        text: 'Content.',
        heading: '',
        backlinks: [],
        metadata: {},
        embedding: [0.1],
      },
    ];
    const userQuery = 'Question?';

    const result = claudePrompt('System.', userQuery, chunks);

    // Prompt should have format: "{contextBlock}\n\nUser query: {userQuery}"
    expect(result.prompt).toMatch(/# Retrieved Context[\s\S]*\n\nUser query: Question\?/);
  });

  it('should verify shape and formatting for Claude API', () => {
    const result = claudePrompt('System prompt', 'User query', []);

    // Verify structure
    expect(Object.keys(result).sort()).toEqual(['prompt', 'system']);

    // Verify both properties are non-empty strings
    expect(result.system.length).toBeGreaterThan(0);
    expect(result.prompt.length).toBeGreaterThan(0);

    // Verify system contains instruction
    expect(result.system).toContain('Consider the following context:');

    // Verify prompt contains context header
    expect(result.prompt).toContain('# Retrieved Context');
  });

  it('should handle multiple chunks in Claude format', () => {
    const chunks: EmbeddedChunk[] = [
      {
        source: 'notes/first.md',
        text: 'First content.',
        heading: 'Part 1',
        backlinks: [],
        metadata: {},
        embedding: [0.1],
      },
      {
        source: 'notes/second.md',
        text: 'Second content.',
        heading: 'Part 2',
        backlinks: [],
        metadata: { version: 2 },
        embedding: [0.2],
      },
    ];

    const result = claudePrompt('System.', 'What is this?', chunks);

    expect(result.prompt).toContain('## notes/first.md > Part 1');
    expect(result.prompt).toContain('## notes/second.md > Part 2');
    expect(result.prompt).toContain('First content.');
    expect(result.prompt).toContain('Second content.');
  });
});
