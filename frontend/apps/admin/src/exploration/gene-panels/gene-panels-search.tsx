import { Search } from 'lucide-react';

import { Input } from '@/components/base/shadcn/input';

type GenePanelsSearchProps = {
  value: string;
  onChange: (value: string) => void;
  label: string;
  className?: string;
};

function GenePanelsSearch({ value, onChange, label, className = 'w-60' }: GenePanelsSearchProps) {
  return (
    <Input
      size="sm"
      startIcon={Search}
      placeholder={label}
      aria-label={label}
      value={value}
      onChange={event => onChange(event.target.value)}
      className={className}
    />
  );
}
export default GenePanelsSearch;
