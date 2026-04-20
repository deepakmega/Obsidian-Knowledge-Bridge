import { Command } from 'commander';
import { scanVault } from './vault-scanner';
import { chunkNotes } from './chunker';
import { buildRagPack, loadRagPack } from './rag-pack';
import { generateEmbeddings } from './embeddings';
import { seedVectorStore, loadVectorStore, query } from './vector-store';

/**
 * Creates a Commander CLI program with subcommands for vault operations
 */
export function createProgram(): Command {
  const program = new Command();

  program
    .name('obsidian-knowledge-bridge')
    .description('Export Obsidian vaults into queryable RAG packs');

  // export subcommand
  program
    .command('export')
    .description('Export Obsidian vault to RAG pack')
    .requiredOption('--vault <path>', 'Path to Obsidian vault')
    .requiredOption('--output <path>', 'Output path for RAG pack')
    .action(async (options) => {
      try {
        console.log(`Exporting ${options.vault} to ${options.output}`);
        
        const notes = await scanVault(options.vault);
        const chunks = chunkNotes(notes);
        await buildRagPack(chunks, options.output);
        
        console.log(`Successfully exported to ${options.output}`);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.error(`Export failed: ${message}`);
        process.exit(1);
      }
    });

  // seed subcommand
  program
    .command('seed')
    .description('Seed vector store from RAG pack')
    .requiredOption('--pack <path>', 'Path to RAG pack')
    .requiredOption('--db <path>', 'Path to SQLite database')
    .action(async (options) => {
      try {
        console.log(`Seeding ${options.db} from ${options.pack}`);
        
        const manifest = await loadRagPack(options.pack);
        const embedded = await generateEmbeddings(manifest.chunks);
        await seedVectorStore(embedded, options.db);
        
        console.log(`Successfully seeded ${options.db}`);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.error(`Seed failed: ${message}`);
        process.exit(1);
      }
    });

  // query subcommand
  program
    .command('query')
    .description('Query vector store for similar chunks')
    .requiredOption('--db <path>', 'Path to SQLite database')
    .requiredOption('--text <query>', 'Query text')
    .option('--top <number>', 'Number of results to return', '5')
    .action(async (options) => {
      try {
        const db = await loadVectorStore(options.db);
        const topK = parseInt(options.top, 10);

        if (isNaN(topK) || topK < 1) {
          throw new Error('--top must be a positive integer');
        }

        const queryEmbedding = await generateEmbeddings([
          {
            source: 'query',
            text: options.text,
            heading: '',
            backlinks: [],
            metadata: {},
          },
        ]);

        const results = query(db, queryEmbedding[0].embedding, topK);

        if (results.length === 0) {
          console.log('No results found');
        } else {
          console.log(`Found ${results.length} results:\n`);
          results.forEach((result, index) => {
            console.log(`${index + 1}. [${result.source}] ${result.heading ? result.heading + ' - ' : ''}(Score: ${result.score.toFixed(4)})`);
            console.log(`   ${result.text.substring(0, 100)}...`);
            console.log();
          });
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.error(`Query failed: ${message}`);
        process.exit(1);
      }
    });

  // sync subcommand (bonus)
  program
    .command('sync')
    .description('Sync Obsidian vault to vector store (export + seed in one step)')
    .requiredOption('--vault <path>', 'Path to Obsidian vault')
    .requiredOption('--db <path>', 'Path to SQLite database')
    .action(async (options) => {
      try {
        console.log(`Syncing vault ${options.vault} to ${options.db}`);

        console.log('Step 1: Scanning vault...');
        const notes = await scanVault(options.vault);
        console.log(`  Found ${notes.length} notes`);

        console.log('Step 2: Chunking notes...');
        const chunks = chunkNotes(notes);
        console.log(`  Created ${chunks.length} chunks`);

        console.log('Step 3: Generating embeddings...');
        const embedded = await generateEmbeddings(chunks);
        console.log(`  Generated embeddings for ${embedded.length} chunks`);

        console.log('Step 4: Seeding vector store...');
        await seedVectorStore(embedded, options.db);
        console.log(`  Seeded ${options.db}`);

        console.log(`Successfully synced vault to ${options.db}`);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.error(`Sync failed: ${message}`);
        process.exit(1);
      }
    });

  return program;
}
