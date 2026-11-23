import { useMessages } from "../../i18n/useLocale";
import { useFilterDispatch, useFilterState } from "../../state/FilterStateContext";

/**
 * « Masquer les grandes chaînes » : retire les fiches marquées `bigChain` (enseignes d'au moins
 * 50 restaurants en France ou de 100 dans le monde). La règle est rappelée au survol.
 */
export function BigChainsFilter() {
  const { hideBigChains } = useFilterState();
  const dispatch = useFilterDispatch();
  const t = useMessages();

  return (
    <label
      className="flex items-center gap-2 text-sm text-neutral-700 md:whitespace-nowrap"
      title={t.filters.hideBigChainsRule}
    >
      <input
        type="checkbox"
        checked={hideBigChains}
        onChange={(event) => dispatch({ type: "SET_HIDE_BIG_CHAINS", value: event.target.checked })}
      />
      {t.filters.hideBigChains}
    </label>
  );
}
