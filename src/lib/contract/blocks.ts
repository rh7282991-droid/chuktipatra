/** Parses the contract's tiny markup into blocks. Shared by the
 *  web view and the PDF so both always look the same. */
export type Block =
  | { type: "title"; text: string }
  | { type: "heading"; text: string }
  | { type: "item"; text: string }
  | { type: "paragraph"; text: string };

export function toBlocks(content: string): Block[] {
  const blocks: Block[] = [];
  for (const raw of content.split(/\r?\n/)) {
    const line = raw.trimEnd();
    if (!line.trim()) continue;
    if (line.startsWith("## ")) blocks.push({ type: "heading", text: line.slice(3).trim() });
    else if (line.startsWith("# ")) blocks.push({ type: "title", text: line.slice(2).trim() });
    else if (/^\s*[-*] /.test(line)) blocks.push({ type: "item", text: line.replace(/^\s*[-*] /, "") });
    else blocks.push({ type: "paragraph", text: line.trim() });
  }
  return blocks;
}
