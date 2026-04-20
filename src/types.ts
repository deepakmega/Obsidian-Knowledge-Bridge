/**
 * Shared TypeScript interfaces for Obsidian Knowledge Bridge
 */

/**
 * Represents a raw markdown file from an Obsidian vault
 */
export interface VaultNote {
  /** Full path to the note file relative to vault root */
  path: string;
  /** Filename with extension (e.g., "note.md") */
  basename: string;
  /** Complete text content of the markdown file */
  fullText: string;
}

/**
 * A note that has been parsed to extract metadata and content
 */
export interface ParsedNote {
  /** Title of the note, typically from frontmatter or first heading */
  title: string;
  /** Array of tags found in the note (without # prefix) */
  tags: string[];
  /** Main body content of the note (after metadata extraction) */
  body: string;
  /** Frontmatter metadata as key-value pairs (YAML front matter parsed to object) */
  frontmatter: Record<string, unknown>;
}

/**
 * A text chunk extracted from a note, typically split by headings or size limits
 */
export interface Chunk {
  /** Source note identifier (path or ID) */
  source: string;
  /** The actual text content of this chunk */
  text: string;
  /** Heading under which this chunk appears (empty string if none) */
  heading: string;
  /** Array of backlink references found in this chunk */
  backlinks: string[];
  /** Additional metadata (e.g., line numbers, context flags) */
  metadata: Record<string, unknown>;
}

/**
 * A chunk that has been embedded with a vector representation
 * Ready for semantic search and RAG operations
 */
export interface EmbeddedChunk extends Chunk {
  /** Vector embedding of the chunk text (numerical representation for similarity search) */
  embedding: number[];
}

/**
 * Metadata manifest for a RAG (Retrieval-Augmented Generation) pack
 * Describes and indexes all embedded chunks from a vault
 */
export interface RagManifest {
  /** Name of the Obsidian vault this RAG pack was created from */
  vaultName: string;
  /** Total number of chunks in this RAG pack */
  totalChunks: number;
  /** Timestamp when the RAG pack was created (ISO 8601 format) */
  createdAt: string;
  /** Array of all embedded chunks in this RAG pack, ready for retrieval */
  chunks: EmbeddedChunk[];
}
