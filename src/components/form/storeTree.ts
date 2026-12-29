// Shared store-tree helpers for the store pickers: port of live-repo
// procurement/stores/StoreSelector.jsx toOptions() (allowSubStores: every store followed by its
// sub-stores, with their depth), dedupeById() and the includeStores id collection.
import type { PickerOption } from './OptionPicker';
import type { SelectOption } from './SelectField';

export type StoreTreeNode = { id: number; name: string; children?: StoreTreeNode[] | null };

export type StoreTreeOption<T extends StoreTreeNode = StoreTreeNode> = T & { depth: number };

type StoreTreeOptionsConfig = {
  // Keep only the first appearance of each store id (web dedupeById). Default true.
  dedupe?: boolean;
  // Also drop stores without an id (web dedupeById's `!option?.id` guard).
  dropMissingIds?: boolean;
  // Do not walk the sub-stores of a dropped (repeated or id-less) store either.
  skipDroppedSubtrees?: boolean;
};

// Every store and sub-store of the trees, in tree order, with its depth (0 = top level).
export function storeTreeOptions<T extends StoreTreeNode>(
  stores: T[] | null | undefined,
  {
    dedupe = true,
    dropMissingIds = false,
    skipDroppedSubtrees = false,
  }: StoreTreeOptionsConfig = {}
): StoreTreeOption<T>[] {
  const seen = new Set<number>();
  const result: StoreTreeOption<T>[] = [];
  const walk = (nodes: T[], depth: number) =>
    nodes.forEach((store) => {
      const dropped = (dropMissingIds && !store?.id) || (dedupe && seen.has(store.id));
      if (!dropped) {
        seen.add(store.id);
        result.push({ ...store, depth });
      } else if (skipDroppedSubtrees) {
        return;
      }
      walk((store.children ?? []) as T[], depth + 1);
    });
  walk(stores ?? [], 0);
  return result;
}

// The ids of every store and sub-store of the trees (web includeStores).
export function storeTreeIds(stores: StoreTreeNode[] | null | undefined): Set<number> {
  const ids = new Set<number>();
  const collect = (store: StoreTreeNode) => {
    ids.add(store.id);
    (store.children ?? []).forEach(collect);
  };
  (stores ?? []).forEach(collect);
  return ids;
}

// OptionPicker rows: sub-stores indented by depth (web paddingLeft = depth * 20).
export const storePickerOptions = (stores: StoreTreeOption[]): PickerOption[] =>
  stores.map((store) => ({ value: String(store.id), label: store.name, depth: store.depth }));

// The store name with `indent` repeated once per depth level, for lists without row padding.
export const indentedStoreName = (store: StoreTreeOption, indent: string) =>
  `${indent.repeat(store.depth)}${store.name}`;

// SelectField options with sub-stores indented by text.
export const indentedStoreOptions = (stores: StoreTreeOption[], indent: string): SelectOption[] =>
  stores.map((store) => ({ value: String(store.id), label: indentedStoreName(store, indent) }));
