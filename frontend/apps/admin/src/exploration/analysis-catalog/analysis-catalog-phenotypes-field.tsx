import { type AriaAttributes, useEffect, useRef, useState } from 'react';
import { ArrowDownIcon, ArrowUpIcon, XIcon } from 'lucide-react';

import type { Term } from '@/api/api';
import { Button } from '@/components/base/shadcn/button';
import { useI18n } from '@/components/hooks/i18n';

import TermAutoComplete from './term-auto-complete';

type AnalysisCatalogPhenotypesFieldProps = {
  value: Term[];
  onChange: (phenotypes: Term[]) => void;
  'aria-invalid'?: AriaAttributes['aria-invalid'];
  'aria-describedby'?: string;
  'aria-label'?: string;
};

function AnalysisCatalogPhenotypesField({ value, onChange, ...ariaProps }: AnalysisCatalogPhenotypesFieldProps) {
  const { t } = useI18n();
  // A new key remounts the search, which empties it once its term is added.
  const [searchKey, setSearchKey] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  // The control to focus after the next render: an action remounts, disables or removes the focused one.
  const focusTarget = useRef('');

  useEffect(() => {
    if (!focusTarget.current) return;
    rootRef.current?.querySelector<HTMLElement>(focusTarget.current)?.focus();
    focusTarget.current = '';
  });

  const add = (term?: Term) => {
    if (!term) return;
    if (!value.some(phenotype => phenotype.id === term.id)) onChange([...value, term]);
    focusTarget.current = 'input';
    setSearchKey(key => key + 1);
  };

  const move = (index: number, offset: number) => {
    const next = [...value];
    [next[index], next[index + offset]] = [next[index + offset], next[index]];
    const [forward, back] = offset < 0 ? ['up', 'down'] : ['down', 'up'];
    const atEdge = index + offset === 0 || index + offset === value.length - 1;
    focusTarget.current = `[data-focus="${value[index].id}-${atEdge ? back : forward}"]`;
    onChange(next);
  };

  const remove = (index: number) => {
    const neighbour = value[index + 1] ?? value[index - 1];
    focusTarget.current = neighbour ? `[data-focus="${neighbour.id}-remove"]` : 'input';
    onChange(value.filter((_, other) => other !== index));
  };

  return (
    <div ref={rootRef} className="space-y-2">
      <TermAutoComplete
        key={searchKey}
        ontology="hpo"
        onChange={add}
        placeholder={t('admin.analysis_catalog.fields.phenotypes_placeholder')}
        {...ariaProps}
      />
      {value.length > 0 && (
        <ol className="divide-y rounded-md border">
          {value.map((phenotype, index) => (
            <li key={phenotype.id} className="flex items-center gap-2 px-3 py-1.5 text-sm">
              <span className="flex-1">
                {phenotype.name} <span className="text-muted-foreground">({phenotype.id})</span>
              </span>
              <Button
                type="button"
                iconOnly
                size="xs"
                variant="ghost"
                disabled={index === 0}
                data-focus={`${phenotype.id}-up`}
                aria-label={t('a11y.analysis_catalog.move_up', { name: phenotype.name })}
                onClick={() => move(index, -1)}
              >
                <ArrowUpIcon />
              </Button>
              <Button
                type="button"
                iconOnly
                size="xs"
                variant="ghost"
                disabled={index === value.length - 1}
                data-focus={`${phenotype.id}-down`}
                aria-label={t('a11y.analysis_catalog.move_down', { name: phenotype.name })}
                onClick={() => move(index, 1)}
              >
                <ArrowDownIcon />
              </Button>
              <Button
                type="button"
                iconOnly
                size="xs"
                variant="ghost"
                data-focus={`${phenotype.id}-remove`}
                aria-label={t('a11y.analysis_catalog.remove', { name: phenotype.name })}
                onClick={() => remove(index)}
              >
                <XIcon />
              </Button>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
export default AnalysisCatalogPhenotypesField;
