/**
 * Adapter functions to format chunks for different AI API formats
 * Pure prompt construction with no API calls
 */

import { EmbeddedChunk } from './types';

/**
 * Format chunks into a readable context string
 * @param chunks Array of embedded chunks to format
 * @returns Formatted context string with sources and optional frontmatter
 */
export function buildContextBlock(chunks: EmbeddedChunk[]): string {
  if (chunks.length === 0) {
    return '# Retrieved Context\n\nNo context available.';
  }

  const sections = chunks.map((chunk) => {
    let section = `## ${chunk.source}`;

    if (chunk.heading) {
      section += ` > ${chunk.heading}`;
    }

    section += '\n\n';

    // Include metadata as HTML comment if present
    if (Object.keys(chunk.metadata).length > 0) {
      section += '<!-- Metadata:\n';
      section += Object.entries(chunk.metadata)
        .map(([key, value]) => `${key}: ${JSON.stringify(value)}`)
        .join('\n');
      section += '\n-->\n\n';
    }

    section += chunk.text;

    return section;
  });

  return `# Retrieved Context\n\n${sections.join('\n\n')}`;
}

/**
 * Build OpenAI messages array format
 * @param systemPrompt System prompt/instructions
 * @param userQuery User's query
 * @param retrieved Array of retrieved chunks with context
 * @returns Array of message objects with role and content
 */
export function openaiMessages(
  systemPrompt: string,
  userQuery: string,
  retrieved: EmbeddedChunk[]
): Array<{ role: string; content: string }> {
  const contextBlock = buildContextBlock(retrieved);
  const userContent = `${userQuery}\n\n${contextBlock}`;

  return [
    {
      role: 'system',
      content: systemPrompt,
    },
    {
      role: 'user',
      content: userContent,
    },
  ];
}

/**
 * Build Claude prompt format
 * @param systemPrompt System prompt/instructions
 * @param userQuery User's query
 * @param retrieved Array of retrieved chunks with context
 * @returns Object with system and prompt strings
 */
export function claudePrompt(
  systemPrompt: string,
  userQuery: string,
  retrieved: EmbeddedChunk[]
): { system: string; prompt: string } {
  const contextBlock = buildContextBlock(retrieved);
  const system = `${systemPrompt}\n\nConsider the following context:`;
  const prompt = `${contextBlock}\n\nUser query: ${userQuery}`;

  return {
    system,
    prompt,
  };
}
