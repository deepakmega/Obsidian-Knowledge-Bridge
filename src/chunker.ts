import { VaultNote, ParsedNote, Chunk } from './types';
import matter from 'gray-matter';

/**
 * Parses a note to extract YAML frontmatter, body content, and wikilink references
 * @param note - The raw vault note to parse
 * @returns ParsedNote with frontmatter, body, and extracted wikilinks as tags
 * @throws Error if frontmatter contains invalid YAML
 */
export function parseNote(note: VaultNote): ParsedNote {
  try {
    const parsed = matter(note.fullText);
    
    // Extract wikilinks from body text using regex: [[target]]
    const wikilinkRegex = /\[\[([^\]]+)\]\]/g;
    const wikilinks: string[] = [];
    let match;
    while ((match = wikilinkRegex.exec(parsed.content)) !== null) {
      wikilinks.push(match[1]);
    }

    return {
      title: (parsed.data.title as string) || note.basename.replace('.md', ''),
      tags: wikilinks,
      body: parsed.content,
      frontmatter: parsed.data,
    };
  } catch (error) {
    throw new Error(`Failed to parse note ${note.basename}: ${(error as Error).message}`);
  }
}

/**
 * Splits note text by headings and creates chunks
 * Each heading (# or ##) starts a new chunk
 * @param body - The note body text
 * @returns Array of {heading, text} objects representing chunks
 */
function splitByHeadings(body: string): Array<{ heading: string; text: string }> {
  const lines = body.split('\n');
  const chunks: Array<{ heading: string; text: string }> = [];
  let currentHeading = '';
  let currentText: string[] = [];

  for (const line of lines) {
    // Match # or ## (headings at any level)
    const headingMatch = line.match(/^(#+)\s+(.+)$/);
    
    if (headingMatch) {
      // Save previous chunk if it has content
      if (currentText.some(l => l.trim())) {
        chunks.push({
          heading: currentHeading,
          text: currentText.join('\n').trim(),
        });
      }
      // Start new chunk with this heading
      currentHeading = headingMatch[2];
      currentText = [];
    } else {
      currentText.push(line);
    }
  }

  // Don't forget the last chunk
  if (currentText.some(l => l.trim())) {
    chunks.push({
      heading: currentHeading,
      text: currentText.join('\n').trim(),
    });
  }

  // If no chunks were created (no headings found), return entire body as one chunk
  if (chunks.length === 0 && body.trim()) {
    chunks.push({
      heading: '',
      text: body.trim(),
    });
  }

  return chunks;
}

/**
 * Converts notes into chunks for vector embedding and retrieval
 * Splits each note by headings and creates chunks with metadata
 * @param notes - Array of vault notes to chunk
 * @returns Array of chunks ready for embedding
 */
export function chunkNotes(notes: VaultNote[]): Chunk[] {
  const allChunks: Chunk[] = [];

  for (const note of notes) {
    const parsed = parseNote(note);
    const textChunks = splitByHeadings(parsed.body);

    for (const chunk of textChunks) {
      allChunks.push({
        source: note.basename,
        text: chunk.text,
        heading: chunk.heading,
        backlinks: parsed.tags,
        metadata: parsed.frontmatter,
      });
    }
  }

  return allChunks;
}
