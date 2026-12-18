import { type AriaAttributes, type ReactNode, useMemo, useState } from 'react';
import useSWR from 'swr';

import type { Term } from '@/api/api';
import { AutoComplete, type Option } from '@/components/base/data-entry/auto-complete';
import MondoOptionItemLabel from '@/components/base/variant/mondo-option-item-label';
import { useTenant } from '@/components/hooks/use-tenant';
import { hpoApi, mondoApi } from '@/utils/api';

const MIN_SEARCH_LENGTH = 3;

const SEARCHES = {
  mondo: (tenant: string, prefix: string) => mondoApi.mondoTermAutoComplete(tenant, prefix),
  hpo: (tenant: string, prefix: string) => hpoApi.hpoTermAutoComplete(tenant, prefix),
};

function toOption(term: Term, label?: ReactNode): Option {
  return {
    label: label ?? <MondoOptionItemLabel mondo={{ source: term }} />,
    value: term.id ?? '',
    display: `${term.name} (${term.id})`,
    filter: `${term.name}${term.id}`,
    term,
  };
}

type TermAutoCompleteProps = {
  ontology: keyof typeof SEARCHES;
  value?: Term;
  onChange: (term: Term | undefined) => void;
  placeholder: string;
  'aria-invalid'?: AriaAttributes['aria-invalid'];
  'aria-describedby'?: string;
  'aria-label'?: string;
};

function TermAutoComplete({ ontology, value, onChange, placeholder, ...ariaProps }: TermAutoCompleteProps) {
  const { tenant } = useTenant();
  const [prefix, setPrefix] = useState('');
  const isSearching = prefix.length >= MIN_SEARCH_LENGTH;

  const { data, isValidating } = useSWR(
    isSearching ? [ontology, tenant, prefix] : null,
    async () => (await SEARCHES[ontology](tenant, prefix)).data,
    { revalidateOnFocus: false, keepPreviousData: true },
  );

  // AutoComplete puts the label of the value back in the input each time the options change: keep them stable.
  const options = useMemo(() => {
    if (isSearching && data) {
      return data
        .filter(item => item.source?.id)
        .map(item => toOption(item.source!, <MondoOptionItemLabel mondo={item} />));
    }
    // Before any search, the current term is the only option, so that the input shows its label.
    // After one, none: the current term would overwrite what the user is typing.
    if (data) return [];
    return value?.id ? [toOption(value)] : [];
  }, [isSearching, data, value]);

  return (
    <AutoComplete
      placeholder={placeholder}
      value={value?.id ?? ''}
      onChange={id => onChange(options.find(option => option.value === id)?.term)}
      onSearch={setPrefix}
      options={options}
      loading={isValidating}
      optionFilterProp="filter"
      optionLabelProp="display"
      minSearchLength={MIN_SEARCH_LENGTH}
      {...ariaProps}
    />
  );
}
export default TermAutoComplete;
