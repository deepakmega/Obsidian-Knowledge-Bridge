// Display banner
console.log(`
╔════════════════════════════════════════════════════════════╗
║                                                            ║
║   Obsidian Knowledge Bridge                               ║
║   Export vaults into queryable agent memories             ║
║                                                            ║
║   Version: 0.1.0                                           ║
║                                                            ║
╚════════════════════════════════════════════════════════════╝
`);

// Export types
export type { VaultNote, ParsedNote, Chunk, EmbeddedChunk, RagManifest } from './types';

// Export vault-scanner API
export { scanVault } from './vault-scanner';

// Export chunker API
export { parseNote, chunkNotes } from './chunker';

// Export rag-pack API
export { buildRagPack, loadRagPack } from './rag-pack';

// Export embeddings API
export { generateEmbeddings } from './embeddings';

// Export vector-store API
export { seedVectorStore, query } from './vector-store';

// Export adapters API
export { buildContextBlock, openaiMessages, claudePrompt } from './adapters';

// Wire CLI when run directly
if (require.main === module) {
  const { createProgram } = require('./cli');
  createProgram().parse(process.argv);
}
