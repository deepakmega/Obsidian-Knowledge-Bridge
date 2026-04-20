# Obsidian Knowledge Bridge

[![npm (scoped)](https://img.shields.io/npm/v/obsidian-knowledge-bridge?style=flat-square)](https://www.npmjs.com/package/obsidian-knowledge-bridge)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

**Convert your Obsidian vault into a queryable, versioned agent memory with vector embeddings.**

![Demo](./assets/demo.gif)

## Why?

Obsidian vaults are incredible for capturing knowledge, but they live in isolation. This tool bridges that gap:

- **Agent Memory** — Feed your Obsidian notes directly into LLM agents as semantic memories, perfect for building custom RAG systems
- **Developer Knowledge Packs** — Export versioned, queryable `.tar.gz` RAG packs that travel with your codebase or get published as documentation
- **Semantic Search** — Find related notes by meaning (not just keywords) using vector embeddings stored in SQLite

## Install

```bash
npm install obsidian-knowledge-bridge
```

Set your OpenAI API key (required for embeddings):

```bash
export OPENAI_API_KEY="sk-..."
```

## Quickstart

### 1. Export your vault to a RAG pack

```bash
npx obsidian-knowledge-bridge export \
  --vault ~/Documents/MyVault \
  --output ./vault-rag-pack.tar.gz
```

### 2. Seed your vector database

```bash
npx obsidian-knowledge-bridge seed \
  --pack ./vault-rag-pack.tar.gz \
  --db ./vault-embeddings.db
```

### 3. Query semantically

```bash
npx obsidian-knowledge-bridge query \
  --db ./vault-embeddings.db \
  --text "How do I set up authentication?" \
  --top 5
```

### 4. Or sync in one step

```bash
npx obsidian-knowledge-bridge sync \
  --vault ~/Documents/MyVault \
  --db ./vault-embeddings.db
```

## Features

✨ **Vault Scanner**  
Recursively reads all `.md` files from your Obsidian vault, preserving filenames and directory structure.

✨ **Heading-Aware Chunker**  
Splits notes by `#` headings so you get focused, retrievable chunks instead of walls of text. Preserves frontmatter and wikilinks as metadata.

✨ **OpenAI Embeddings** (or local TF-IDF fallback)  
Uses `text-embedding-3-small` for semantic search, or falls back to a deterministic TF-IDF hash-trick if no API key is set.

✨ **SQLite Vector Store**  
Stores embeddings in a lightweight, queryable vector database. No external services needed beyond OpenAI.

✨ **Versioned RAG Packs**  
Export vault snapshots as `.tar.gz` archives with a manifest of all chunks and metadata—perfect for version control or distribution.

✨ **LLM Adapters**  
Drop-in functions to format retrieved chunks for OpenAI or Claude:

```typescript
import { openaiMessages, claudePrompt, query } from 'obsidian-knowledge-bridge';

// Load your vector database
const db = await loadVectorStore('./vault-embeddings.db');

// Find similar chunks
const results = query(db, embedding, topK);

// Format for OpenAI
const messages = openaiMessages(
  'You are a helpful assistant.',
  'What does my vault say about X?',
  results
);

// Format for Claude  
const { system, prompt } = claudePrompt(
  'You are a helpful assistant.',
  'What does my vault say about X?',
  results
);
```

## Examples

### Use with OpenAI Chat

```typescript
import { OpenAI } from 'openai';
import { loadVectorStore, query, openaiMessages, generateEmbeddings } from 'obsidian-knowledge-bridge';

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const db = await loadVectorStore('./vault-embeddings.db');

// Generate query embedding
const queryChunks = [{
  source: 'query',
  text: 'What are best practices for authentication?',
  heading: '',
  backlinks: [],
  metadata: {}
}];

const embedded = await generateEmbeddings(queryChunks);
const topResults = query(db, embedded[0].embedding, 5);

// Build and send to OpenAI
const messages = openaiMessages(
  'You are a technical expert who answers questions using provided context.',
  'What are best practices for authentication?',
  topResults
);

const response = await client.chat.completions.create({
  model: 'gpt-4',
  messages: messages as any,
});

console.log(response.choices[0].message.content);
```

### Use with Claude

```typescript
import Anthropic from '@anthropic-ai/sdk';
import { loadVectorStore, query, claudePrompt, generateEmbeddings } from 'obsidian-knowledge-bridge';

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
const db = await loadVectorStore('./vault-embeddings.db');

// Generate query embedding
const queryChunks = [{
  source: 'query',
  text: 'Summarize our deployment process',
  heading: '',
  backlinks: [],
  metadata: {}
}];

const embedded = await generateEmbeddings(queryChunks);
const topResults = query(db, embedded[0].embedding, 5);

// Build and send to Claude
const { system, prompt } = claudePrompt(
  'You are a deployment expert.',
  'Summarize our deployment process',
  topResults
);

const response = await client.messages.create({
  model: 'claude-3-sonnet-20240229',
  max_tokens: 1024,
  system,
  messages: [{ role: 'user', content: prompt }],
});

console.log(response.content[0].type === 'text' ? response.content[0].text : '');
```

## Roadmap

- [ ] **Local Embeddings** — Run `sentence-transformers` locally without OpenAI dependency
- [ ] **Obsidian Plugin** — Sync directly from the Obsidian UI without CLI
- [ ] **Versioned Metadata** — Track which notes changed between exports
- [ ] **LangChain Integration** — Drop-in LangChain vector store adapter
- [ ] **Incremental Sync** — Only re-embed changed notes instead of the whole vault

## Contributing

Contributions welcome! Here's how to get started:

1. Fork the repo
2. Create a feature branch: `git checkout -b feature/your-feature`
3. Make your changes and write tests
4. Push to your branch: `git push origin feature/your-feature`
5. Open a pull request

## License

MIT — see [LICENSE](./LICENSE)
