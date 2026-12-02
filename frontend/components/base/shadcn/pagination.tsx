import * as React from 'react';
import { ChevronsLeft, ChevronsRight, MoreHorizontal } from 'lucide-react';

import { Button, type ButtonProps } from '@/base/shadcn/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/base/shadcn/select';
import { useI18n } from '@/components/hooks/i18n';
import { cn } from '@/lib/utils';

const defaultPaginationStyle = 'gap-1 py-2 px-2.5 h-7 text-xs';

const DEFAULT_PAGE_SIZE_OPTIONS = [30, 40, 50];
const DEFAULT_PAGE_SIZE = DEFAULT_PAGE_SIZE_OPTIONS[0];

const Pagination = ({ className, ...props }: React.ComponentProps<'nav'>) => (
  <nav
    role="navigation"
    aria-label="pagination"
    className={cn('mx-auto flex w-full justify-center', className)}
    {...props}
  />
);
Pagination.displayName = 'Pagination';

function PaginationContent({ className, ...props }: React.ComponentProps<'ul'>) {
  return <ul className={cn('flex flex-row items-center gap-1', className)} {...props} />;
}
PaginationContent.displayName = 'PaginationContent';

function PaginationItem({ className, ...props }: React.ComponentProps<'li'>) {
  return <li className={cn('', className)} {...props} />;
}
PaginationItem.displayName = 'PaginationItem';

type PaginationLinkProps = {
  isActive?: boolean;
} & ButtonProps;

const PaginationLink = ({ className, isActive, size = 'sm', variant = 'outline', ...props }: PaginationLinkProps) => (
  <Button
    aria-current={isActive ? 'page' : undefined}
    className={cn('h-7', className)}
    size={size}
    variant={variant}
    {...props}
  />
);
PaginationLink.displayName = 'PaginationLink';

const PaginationFirst = ({ className, ...props }: React.ComponentProps<typeof PaginationLink>) => {
  const { t } = useI18n();
  return (
    <PaginationLink
      aria-label={t('common.pagination.aria.first')}
      className={cn(defaultPaginationStyle, 'border-none shadow-none', className)}
      data-cy="pagination-button-first"
      {...props}
    >
      <ChevronsLeft className="h-4 w-4" />
      <span>{t('common.pagination.first')}</span>
    </PaginationLink>
  );
};
PaginationFirst.displayName = 'PaginationFirst';

const PaginationLast = ({ className, ...props }: React.ComponentProps<typeof PaginationLink>) => {
  const { t } = useI18n();
  return (
    <PaginationLink
      aria-label={t('common.pagination.aria.last')}
      className={cn(defaultPaginationStyle, 'border-none shadow-none', className)}
      data-cy="pagination-button-last"
      {...props}
    >
      <ChevronsRight className="h-4 w-4" />
      <span>{t('common.pagination.last')}</span>
    </PaginationLink>
  );
};
PaginationLast.displayName = 'PaginationLast';

const PaginationPrevious = ({ className, ...props }: React.ComponentProps<typeof PaginationLink>) => {
  const { t } = useI18n();
  return (
    <PaginationLink
      aria-label={t('common.pagination.aria.previous')}
      className={cn(defaultPaginationStyle, className)}
      data-cy="pagination-button-previous"
      {...props}
    >
      <span>{t('common.pagination.previous')}</span>
    </PaginationLink>
  );
};
PaginationPrevious.displayName = 'PaginationPrevious';

const PaginationNext = ({ className, ...props }: React.ComponentProps<typeof PaginationLink>) => {
  const { t } = useI18n();
  return (
    <PaginationLink
      aria-label={t('common.pagination.aria.next')}
      className={cn(defaultPaginationStyle, className)}
      data-cy="pagination-button-next"
      {...props}
    >
      <span>{t('common.pagination.next')}</span>
    </PaginationLink>
  );
};
PaginationNext.displayName = 'PaginationNext';

const PaginationEllipsis = ({ className, ...props }: React.ComponentProps<'span'>) => {
  const { t } = useI18n();
  return (
    <span aria-hidden className={cn('flex h-9 w-9 items-center justify-center', className)} {...props}>
      <MoreHorizontal className="h-4 w-4" />
      <span className="sr-only">{t('common.pagination.aria.more')}</span>
    </span>
  );
};
PaginationEllipsis.displayName = 'PaginationEllipsis';

type PaginationPageSizeProps = {
  pageSize: number;
  onPageSizeChange: (pageSize: number) => void;
  pageSizeOptions?: number[];
  className?: string;
};

const PaginationPageSize = ({
  pageSize,
  onPageSizeChange,
  pageSizeOptions = DEFAULT_PAGE_SIZE_OPTIONS,
  className,
}: PaginationPageSizeProps) => {
  const { t } = useI18n();
  return (
    <Select
      value={String(pageSize)}
      onValueChange={value => {
        onPageSizeChange(Number(value));
      }}
    >
      <SelectTrigger
        className={cn(defaultPaginationStyle, className)}
        data-cy="pagination-button-select"
        aria-label={t('a11y.pagination.page_size')}
      >
        <SelectValue>{t('common.pagination.size', { size: pageSize })}</SelectValue>
      </SelectTrigger>
      <SelectContent className="min-w-0 ">
        {pageSizeOptions.map(size => (
          <SelectItem key={`page-size-${size}`} value={String(size)} className="text-xs">
            {t('common.pagination.size', { size })}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};
PaginationPageSize.displayName = 'PaginationPageSize';

export {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationFirst,
  PaginationLast,
  PaginationNext,
  PaginationPrevious,
  PaginationPageSize,
  defaultPaginationStyle,
  DEFAULT_PAGE_SIZE,
  DEFAULT_PAGE_SIZE_OPTIONS,
};
