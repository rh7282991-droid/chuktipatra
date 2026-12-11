/**
 * Helpers for a document whose rows hold blocks in columns: find, change,
 * remove, insert and move a block wherever it lives.
 */
import { isLeaf, uid, type Block, type LeafBlock } from "@/lib/doc/model";

/** Where a block lives: on the page (null) or in a row's column. */
export type Slot = { row: string; col: number } | null;
export type Place = { slot: Slot; index: number };

export function sameSlot(a: Slot, b: Slot): boolean {
  return a === b || (!!a && !!b && a.row === b.row && a.col === b.col);
}

export function findBlock(blocks: Block[], id: string): { block: Block; place: Place; siblings: Block[] } | null {
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    if (b.id === id) return { block: b, place: { slot: null, index: i }, siblings: blocks };
    if (b.type === "row") {
      for (let c = 0; c < b.columns.length; c++) {
        const list = b.columns[c].blocks;
        const j = list.findIndex((x) => x.id === id);
        if (j >= 0) return { block: list[j], place: { slot: { row: b.id, col: c }, index: j }, siblings: list };
      }
    }
  }
  return null;
}

/** Replaces the block with this id, wherever it is, by fn(block). */
export function updateBlock(blocks: Block[], id: string, fn: (b: Block) => Block): Block[] {
  let changed = false;
  const out = blocks.map((b) => {
    if (b.id === id) {
      changed = true;
      return fn(b);
    }
    if (b.type === "row") {
      const columns = b.columns.map((c) => {
        const next = updateBlock(c.blocks, id, fn) as LeafBlock[];
        return next === c.blocks ? c : { ...c, blocks: next };
      });
      if (columns.some((c, i) => c !== b.columns[i])) {
        changed = true;
        return { ...b, columns };
      }
    }
    return b;
  });
  return changed ? out : blocks;
}

export function removeBlock(blocks: Block[], id: string): Block[] {
  if (blocks.some((b) => b.id === id)) return blocks.filter((b) => b.id !== id);
  return blocks.map((b) =>
    b.type === "row" && b.columns.some((c) => c.blocks.some((x) => x.id === id))
      ? { ...b, columns: b.columns.map((c) => ({ ...c, blocks: c.blocks.filter((x) => x.id !== id) })) }
      : b,
  );
}

/** Puts a block at a place. Columns take only leaf blocks: returns null when it cannot go there. */
export function insertBlock(blocks: Block[], place: Place, block: Block): Block[] | null {
  if (!place.slot) {
    const out = [...blocks];
    out.splice(Math.max(0, Math.min(place.index, out.length)), 0, block);
    return out;
  }
  if (!isLeaf(block)) return null;
  const { row, col } = place.slot;
  let ok = false;
  const out = blocks.map((b) => {
    if (b.id !== row || b.type !== "row" || !b.columns[col]) return b;
    ok = true;
    const list = [...b.columns[col].blocks];
    list.splice(Math.max(0, Math.min(place.index, list.length)), 0, block);
    return { ...b, columns: b.columns.map((c, i) => (i === col ? { ...c, blocks: list } : c)) };
  });
  return ok ? out : null;
}

/** Moves a block to a place (index counted before the move, like a drop line). */
export function moveBlock(blocks: Block[], id: string, to: Place): Block[] {
  const found = findBlock(blocks, id);
  if (!found) return blocks;
  if (to.slot && !isLeaf(found.block)) return blocks;
  let index = to.index;
  if (sameSlot(found.place.slot, to.slot)) {
    if (found.place.index < index) index--;
    if (found.place.index === index) return blocks;
  }
  return insertBlock(removeBlock(blocks, id), { slot: to.slot, index }, found.block) ?? blocks;
}

/** A deep copy with new ids (a row's blocks too). */
export function cloneBlock<B extends Block>(b: B): B {
  const copy = structuredClone(b);
  copy.id = uid();
  if (copy.type === "row") copy.columns.forEach((c) => c.blocks.forEach((x) => (x.id = uid())));
  return copy;
}
