import { describe, it, expect } from 'vitest';
import { parseNote, chunkNotes } from '../src/chunker';
import { VaultNote } from '../src/types';

describe('chunker', () => {
  describe('parseNote', () => {
    it('should extract frontmatter and content', () => {
      const note: VaultNote = {
        path: '/vault/test.md',
        basename: 'test.md',
        fullText: `---
title: Test Note
author: John Doe
---
This is the body content.`,
      };

      const parsed = parseNote(note);

      expect(parsed.title).toBe('Test Note');
      expect(parsed.body).toBe('This is the body content.');
      expect(parsed.frontmatter.title).toBe('Test Note');
      expect(parsed.frontmatter.author).toBe('John Doe');
    });

    it('should extract wikilinks as tags', () => {
      const note: VaultNote = {
        path: '/vault/notes.md',
        basename: 'notes.md',
        fullText: `---
title: My Notes
---
This links to [[Deep Learning]] and [[AI Notes]].
Another reference: [[Backpropagation]]`,
      };

      const parsed = parseNote(note);

      expect(parsed.tags).toEqual(['Deep Learning', 'AI Notes', 'Backpropagation']);
    });

    it('should use basename as title when frontmatter has no title', () => {
      const note: VaultNote = {
        path: '/vault/untitled.md',
        basename: 'untitled.md',
        fullText: `---
author: Someone
---
Body text here.`,
      };

      const parsed = parseNote(note);

      expect(parsed.title).toBe('untitled');
    });

    it('should handle notes without frontmatter', () => {
      const note: VaultNote = {
        path: '/vault/plain.md',
        basename: 'plain.md',
        fullText: `# Heading
This is content without frontmatter.
[[Reference]]`,
      };

      const parsed = parseNote(note);

      expect(parsed.title).toBe('plain');
      expect(parsed.body).toContain('# Heading');
      expect(parsed.tags).toEqual(['Reference']);
    });

    it('should handle wikilinks with pipes (aliases)', () => {
      const note: VaultNote = {
        path: '/vault/aliases.md',
        basename: 'aliases.md',
        fullText: `---
title: Test
---
[[TargetNote|Display Text]]`,
      };

      const parsed = parseNote(note);

      // The regex extracts everything between [[ and ]], including pipes
      expect(parsed.tags).toContain('TargetNote|Display Text');
    });

    it('should handle notes with no wikilinks', () => {
      const note: VaultNote = {
        path: '/vault/isolated.md',
        basename: 'isolated.md',
        fullText: `---
title: Isolated Note
---
This note has no links to other notes.`,
      };

      const parsed = parseNote(note);

      expect(parsed.tags).toEqual([]);
    });
  });

  describe('chunkNotes', () => {
    it('should split notes by headings', () => {
      const notes: VaultNote[] = [
        {
          path: '/vault/note1.md',
          basename: 'note1.md',
          fullText: `---
title: Note 1
---
# Section 1
Content of section 1.

# Section 2
Content of section 2.`,
        },
      ];

      const chunks = chunkNotes(notes);

      expect(chunks.length).toBe(2);
      expect(chunks[0].heading).toBe('Section 1');
      expect(chunks[0].text).toBe('Content of section 1.');
      expect(chunks[1].heading).toBe('Section 2');
      expect(chunks[1].text).toBe('Content of section 2.');
    });

    it('should use fallback when no headings found', () => {
      const notes: VaultNote[] = [
        {
          path: '/vault/plain.md',
          basename: 'plain.md',
          fullText: `---
title: Plain Note
---
Just some plain text without any headings.
Multiple paragraphs.`,
        },
      ];

      const chunks = chunkNotes(notes);

      expect(chunks.length).toBe(1);
      expect(chunks[0].heading).toBe('');
      expect(chunks[0].text).toContain('Just some plain text');
    });

    it('should preserve backlinks and metadata in chunks', () => {
      const notes: VaultNote[] = [
        {
          path: '/vault/linked.md',
          basename: 'linked.md',
          fullText: `---
title: Linked Note
author: Test
---
# Section
This has [[Reference]].`,
        },
      ];

      const chunks = chunkNotes(notes);

      expect(chunks[0].source).toBe('linked.md');
      expect(chunks[0].backlinks).toContain('Reference');
      expect(chunks[0].metadata.title).toBe('Linked Note');
      expect(chunks[0].metadata.author).toBe('Test');
    });

    it('should handle multiple notes and create separate chunks for each', () => {
      const notes: VaultNote[] = [
        {
          path: '/vault/note1.md',
          basename: 'note1.md',
          fullText: `---
title: Note 1
---
# Heading 1
Content 1`,
        },
        {
          path: '/vault/note2.md',
          basename: 'note2.md',
          fullText: `---
title: Note 2
---
# Heading A
Content A

# Heading B
Content B`,
        },
      ];

      const chunks = chunkNotes(notes);

      expect(chunks.length).toBe(3);
      expect(chunks[0].source).toBe('note1.md');
      expect(chunks[1].source).toBe('note2.md');
      expect(chunks[2].source).toBe('note2.md');
    });

    it('should handle multiple heading levels', () => {
      const notes: VaultNote[] = [
        {
          path: '/vault/nested.md',
          basename: 'nested.md',
          fullText: `---
title: Nested Headings
---
# Main Heading
Content under main.

## Sub Heading
Content under sub.

### Deep Heading
Content under deep.`,
        },
      ];

      const chunks = chunkNotes(notes);

      expect(chunks.length).toBe(3);
      expect(chunks[0].heading).toBe('Main Heading');
      expect(chunks[1].heading).toBe('Sub Heading');
      expect(chunks[2].heading).toBe('Deep Heading');
    });

    it('should skip empty sections', () => {
      const notes: VaultNote[] = [
        {
          path: '/vault/sparse.md',
          basename: 'sparse.md',
          fullText: `---
title: Sparse
---
# First
Content first.

# Empty

# Third
Content third.`,
        },
      ];

      const chunks = chunkNotes(notes);

      expect(chunks.length).toBe(2);
      expect(chunks[0].heading).toBe('First');
      expect(chunks[1].heading).toBe('Third');
    });

    it('should trim whitespace from chunk text', () => {
      const notes: VaultNote[] = [
        {
          path: '/vault/whitespace.md',
          basename: 'whitespace.md',
          fullText: `---
title: Test
---
# Heading


   Content with leading and trailing spaces.   

`,
        },
      ];

      const chunks = chunkNotes(notes);

      expect(chunks[0].text).toBe(
        'Content with leading and trailing spaces.'
      );
    });
  });
});
