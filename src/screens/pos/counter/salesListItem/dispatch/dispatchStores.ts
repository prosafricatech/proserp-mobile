import type { SelectOption } from '../../../../../components/form/SelectField';
import {
  indentedStoreOptions,
  storeTreeIds,
  storeTreeOptions,
  type StoreTreeNode,
} from '../../../../../components/form/storeTree';

export type StoreNode = StoreTreeNode;

// Port of live-repo procurement/stores/StoreSelector.jsx as the dispatch form uses it
// (allowSubStores, proposedOptions = the outlet's stores, includeStores = the user's stores):
// every proposed store with its sub-stores, or every store when nothing is proposed, kept to
// the included stores and their sub-stores when includeStores is given (even an empty list).
export function dispatchStoreOptions(
  proposedOptions: StoreNode[] | null | undefined,
  allStores: StoreNode[] | null | undefined,
  includeStores: StoreNode[] | null | undefined
): SelectOption[] {
  let choices = storeTreeOptions(proposedOptions ?? allStores, { dropMissingIds: true });

  if (includeStores) {
    const includeIds = storeTreeIds(includeStores);
    choices = choices.filter((choice) => includeIds.has(choice.id));
  }

  // Web indents sub-stores in the option list (paddingLeft = depth * 20).
  return indentedStoreOptions(choices, '    ');
}
