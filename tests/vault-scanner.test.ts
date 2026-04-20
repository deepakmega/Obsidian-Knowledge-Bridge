import { describe, it, expect, beforeEach } from 'vitest';
import { scanVault } from '../src/vault-scanner';
import { mkdir, writeFile, rm } from 'fs/promises';
import { join } from 'path';
import { existsSync } from 'fs';

describe('vault-scanner', () => {
  let tempDir: string;

  beforeEach(async () => {
    tempDir = join(process.cwd(), 'tests/.temp-vault');
    // Clean up if exists from previous test
    if (existsSync(tempDir)) {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  describe('scanVault', () => {
    it('should scan a real vault and return markdown notes', async () => {
      const vaultPath = join(process.cwd(), 'test-vault');
      const notes = await scanVault(vaultPath);

      expect(notes.length).toBeGreaterThan(0);
      expect(notes[0]).toHaveProperty('path');
      expect(notes[0]).toHaveProperty('basename');
      expect(notes[0]).toHaveProperty('fullText');

      // Check that all files are .md files
      for (const note of notes) {
        expect(note.basename).toMatch(/\.md$/);
      }

      // Notes should be sorted by path
      const paths = notes.map(n => n.path);
      const sortedPaths = [...paths].sort((a, b) => a.localeCompare(b));
      expect(paths).toEqual(sortedPaths);
    });

    it('should throw error for non-existent path', async () => {
      const nonExistentPath = join(process.cwd(), 'tests/non-existent-vault-12345');
      await expect(scanVault(nonExistentPath)).rejects.toThrow(
        /Vault path does not exist/
      );
    });

    it('should throw error for non-directory path', async () => {
      // Create a temporary file
      await mkdir(tempDir, { recursive: true });
      const filePath = join(tempDir, 'test.txt');
      await writeFile(filePath, 'test content');

      await expect(scanVault(filePath)).rejects.toThrow(
        /Vault path is not a directory/
      );
    });

    it('should throw error for directory with no markdown files', async () => {
      // Create a directory with no .md files
      const emptyDir = join(tempDir, 'empty-vault');
      await mkdir(emptyDir, { recursive: true });

      // Add a non-markdown file
      await writeFile(join(emptyDir, 'test.txt'), 'not markdown');

      await expect(scanVault(emptyDir)).rejects.toThrow(
        /No markdown files found in vault/
      );
    });

    it('should throw error for empty vault path parameter', async () => {
      await expect(scanVault('')).rejects.toThrow(
        /Vault path is required/
      );
    });

    it('should find markdown files in nested directories', async () => {
      // Create nested vault structure
      const vaultDir = join(tempDir, 'nested-vault');
      const subDir = join(vaultDir, 'subfolder');
      await mkdir(subDir, { recursive: true });

      await writeFile(join(vaultDir, 'root-note.md'), '# Root');
      await writeFile(join(subDir, 'nested-note.md'), '# Nested');

      const notes = await scanVault(vaultDir);

      expect(notes.length).toBe(2);
      expect(notes.map(n => n.basename)).toContain('root-note.md');
      expect(notes.map(n => n.basename)).toContain('nested-note.md');
    });

    it('should read markdown file content correctly', async () => {
      const vaultDir = join(tempDir, 'content-vault');
      await mkdir(vaultDir, { recursive: true });

      const content = '# Test Note\nThis is a test.';
      await writeFile(join(vaultDir, 'test.md'), content);

      const notes = await scanVault(vaultDir);

      expect(notes.length).toBe(1);
      expect(notes[0].fullText).toBe(content);
    });
  });
});
