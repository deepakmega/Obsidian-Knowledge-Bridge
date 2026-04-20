import { VaultNote } from './types';
import { glob } from 'glob';
import { readFile } from 'fs/promises';
import { basename } from 'path';
import { statSync } from 'fs';

/**
 * Scans an Obsidian vault directory and returns all markdown notes.
 * @param vaultPath - Path to the vault directory
 * @returns Promise resolving to array of VaultNote objects sorted by path
 * @throws Error if path doesn't exist, is not a directory, or no .md files found
 */
export async function scanVault(vaultPath: string): Promise<VaultNote[]> {
  if (!vaultPath) {
    throw new Error('Vault path is required');
  }

  let stat;
  try {
    stat = statSync(vaultPath);
  } catch (error) {
    throw new Error(`Vault path does not exist: ${vaultPath}`);
  }

  if (!stat.isDirectory()) {
    throw new Error(`Vault path is not a directory: ${vaultPath}`);
  }

  const pattern = `${vaultPath}/**/*.md`;
  const files = await glob(pattern, { nodir: true });

  if (files.length === 0) {
    throw new Error(`No markdown files found in vault: ${vaultPath}`);
  }

  const notes: VaultNote[] = [];

  for (const filePath of files) {
    const fullText = await readFile(filePath, 'utf-8');
    const fileName = basename(filePath);

    notes.push({
      path: filePath,
      basename: fileName,
      fullText,
    });
  }

  // Sort by path
  notes.sort((a, b) => a.path.localeCompare(b.path));

  return notes;
}
