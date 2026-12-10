import type { SatteriProcessorOptions } from '@astrojs/markdown-satteri';
import type { PhrasingContent } from 'mdast';

type MdastPluginEntry = NonNullable<SatteriProcessorOptions['mdastPlugins']>[number];

// The CV source is shared with the job search notes and stays word for word, so its layout comes
// from here: single newlines are line breaks, and each experience bullet leads with a bold clause.
const CV_PATH = '/src/data/cv.md';
const EXPERIENCE = 'Experience';

const breakLines = (value: string): PhrasingContent[] =>
  value.split('\n').flatMap((line, i): PhrasingContent[] => {
    const text: PhrasingContent[] = line ? [{ type: 'text', value: line }] : [];
    return i === 0 ? text : [{ type: 'break' }, ...text];
  });

// The outcome phrase ends at the first colon; bullets written without one end it at a semicolon.
const leadEnd = (value: string): number => {
  const colon = value.indexOf(':');
  return colon === -1 ? value.indexOf(';') : colon;
};

export const cvLayout: MdastPluginEntry = ({ fileURL }) => {
  if (!fileURL?.pathname.endsWith(CV_PATH)) return null;

  // Top-level indices of the blocks under the Experience heading, filled before the visitors run.
  const experience = new Set<number>();

  return {
    name: 'cv-layout',
    before(root, ctx) {
      let inside = false;
      root.children.forEach((node, i) => {
        if (node.type === 'heading' && node.depth <= 2) inside = ctx.textContent(node) === EXPERIENCE;
        else if (inside) experience.add(i);
      });
    },
    text(node, ctx) {
      if (node.value.includes('\n')) ctx.replaceNode(node, breakLines(node.value));
    },
    paragraph(node, ctx) {
      const item = ctx.parent(node);
      if (item.type !== 'listItem' || ctx.indexOf(node) !== 0) return;
      const listIndex = ctx.indexOf(ctx.parent(item));
      if (listIndex === undefined || !experience.has(listIndex)) return;

      const [first] = node.children;
      if (first?.type !== 'text') return;
      const end = leadEnd(first.value);
      if (end <= 0) return;
      ctx.replaceNode(first, [
        { type: 'strong', children: [{ type: 'text', value: first.value.slice(0, end) }] },
        { type: 'text', value: first.value.slice(end) },
      ]);
    },
  };
};
