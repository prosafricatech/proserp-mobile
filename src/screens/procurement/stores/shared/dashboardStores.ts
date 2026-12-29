import type { SelectOption } from '../../../../components/form/SelectField';
import {
  indentedStoreOptions,
  storeTreeOptions,
  type StoreTreeNode,
} from '../../../../components/form/storeTree';

export type StoreChoice = { id: number; name: string; depth: number };

// Port of web StoreSelector with allowSubStores and proposedOptions={authOrganization.stores}
// (the dashboard copies of the store reports): every store and sub-store the user can see,
// with its depth, without duplicates. Only id, name and depth are kept: the picked choice is
// the report's store.
export const storeChoices = (stores?: StoreTreeNode[] | null): StoreChoice[] =>
  storeTreeOptions(stores, { dropMissingIds: true }).map(({ id, name, depth }) => ({
    id,
    name,
    depth,
  }));

// Web indents sub-stores in the option list (paddingLeft = depth * 20).
export const storeChoiceOptions = (choices: StoreChoice[]): SelectOption[] =>
  indentedStoreOptions(choices, '    ');
