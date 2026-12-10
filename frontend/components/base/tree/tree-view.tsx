import { type KeyboardEvent, type MouseEvent, useCallback, useMemo, useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';

import { Checkbox } from '@/components/base/shadcn/checkbox';
import { cn } from '@/components/lib/utils';

import {
  type CheckBehavior,
  getCheckStates,
  type NodeCheckState,
  toggleChecked,
  type TreeNode,
} from './libs/tree-checks';

export type { CheckBehavior, TreeNode };

export type TreeViewProps = {
  nodes: TreeNode[];
  'aria-label': string;
  expanded?: string[];
  defaultExpanded?: string[];
  onExpandedChange?: (ids: string[]) => void;
  checkable?: boolean;
  checked?: string[];
  defaultChecked?: string[];
  onCheckedChange?: (ids: string[]) => void;
  checkBehavior?: CheckBehavior;
  className?: string;
};

type VisibleRow = {
  node: TreeNode;
  level: number;
  parentId?: string;
  setSize: number;
  posInSet: number;
};

const NO_IDS: string[] = [];
const INDENT_REM = 1.5;
const TOGGLE_SLOT = 'tree-toggle';

// Index of the row to focus, from the current row index and the number of rows
const MOVE_KEYS: Record<string, (index: number, count: number) => number> = {
  ArrowDown: index => index + 1,
  ArrowUp: index => index - 1,
  Home: () => 0,
  End: (_, count) => count - 1,
};

const ARIA_CHECKED: Record<string, 'true' | 'false' | 'mixed'> = {
  true: 'true',
  false: 'false',
  indeterminate: 'mixed',
};

function useControllableState<T>(value: T | undefined, defaultValue: T, onChange?: (value: T) => void) {
  const [uncontrolledValue, setUncontrolledValue] = useState(defaultValue);
  const isControlled = value !== undefined;

  const setValue = useCallback(
    (next: T) => {
      if (!isControlled) setUncontrolledValue(next);
      onChange?.(next);
    },
    [isControlled, onChange],
  );

  return [isControlled ? value : uncontrolledValue, setValue] as const;
}

/**
 * The rows on screen, in order: the children of a collapsed node are left out.
 */
function getVisibleRows(nodes: TreeNode[], expandedIds: Set<string>, level = 1, parentId?: string): VisibleRow[] {
  return nodes.flatMap((node, index) => [
    { node, level, parentId, setSize: nodes.length, posInSet: index + 1 },
    ...(expandedIds.has(node.id) ? getVisibleRows(node.children ?? [], expandedIds, level + 1, node.id) : []),
  ]);
}

const hasChildren = (node: TreeNode) => Boolean(node.children?.length);

type TreeRowProps = {
  row: VisibleRow;
  isExpanded: boolean;
  isFocusable: boolean;
  checkState?: NodeCheckState;
  rowRef: (element: HTMLDivElement | null) => void;
  onClick: (event: MouseEvent<HTMLDivElement>) => void;
  onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
};

function TreeRow({ row, isExpanded, isFocusable, checkState, rowRef, onClick, onKeyDown }: TreeRowProps) {
  const { node, level } = row;
  const isParent = hasChildren(node);

  return (
    <div
      ref={rowRef}
      role="treeitem"
      aria-level={level}
      aria-setsize={row.setSize}
      aria-posinset={row.posInSet}
      aria-expanded={isParent ? isExpanded : undefined}
      aria-checked={checkState ? ARIA_CHECKED[String(checkState.checked)] : undefined}
      aria-selected={false}
      tabIndex={isFocusable ? 0 : -1}
      data-slot="tree-item"
      onClick={onClick}
      onKeyDown={onKeyDown}
      style={{ marginInlineStart: `${(level - 1) * INDENT_REM}rem` }}
      className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {isParent ? (
        <ChevronRight
          data-slot={TOGGLE_SLOT}
          className={cn('size-4 shrink-0 text-muted-foreground transition-transform', { 'rotate-90': isExpanded })}
        />
      ) : (
        <span className="size-4 shrink-0" />
      )}
      {checkState && (
        <Checkbox
          checked={checkState.checked}
          disabled={checkState.disabled}
          tabIndex={-1}
          aria-hidden
          className="pointer-events-none"
        />
      )}
      {/* One text, so a long label wraps with its description */}
      <span className={cn('min-w-0', checkState?.disabled ? 'text-muted-foreground' : 'text-foreground')}>
        {node.label}
        {node.description && <span className="ms-1 text-xs text-muted-foreground">{node.description}</span>}
      </span>
    </div>
  );
}

/**
 * Tree of nodes that open and close, with optional checkboxes. Follows the WAI-ARIA tree pattern.
 */
function TreeView({
  nodes,
  'aria-label': ariaLabel,
  expanded,
  defaultExpanded = NO_IDS,
  onExpandedChange,
  checkable = false,
  checked,
  defaultChecked = NO_IDS,
  onCheckedChange,
  checkBehavior = 'implied',
  className,
}: TreeViewProps) {
  const [expandedIds, setExpandedIds] = useControllableState(expanded, defaultExpanded, onExpandedChange);
  const [checkedIds, setCheckedIds] = useControllableState(checked, defaultChecked, onCheckedChange);
  const [activeId, setActiveId] = useState<string>();
  const rowElements = useRef(new Map<string, HTMLDivElement>());

  const rows = useMemo(() => getVisibleRows(nodes, new Set(expandedIds)), [nodes, expandedIds]);
  const checkStates = useMemo(
    () => (checkable ? getCheckStates(nodes, checkedIds, checkBehavior) : undefined),
    [checkable, nodes, checkedIds, checkBehavior],
  );
  // The focus goes back to the first row when the active one is hidden
  const focusableId = rows.some(row => row.node.id === activeId) ? activeId : rows[0]?.node.id;

  const focusRow = (id: string) => {
    setActiveId(id);
    rowElements.current.get(id)?.focus();
  };

  const focusRowAt = (index: number) => {
    const row = rows[Math.min(Math.max(index, 0), rows.length - 1)];
    if (row) focusRow(row.node.id);
  };

  const toggleExpanded = (id: string) => {
    setExpandedIds(
      expandedIds.includes(id) ? expandedIds.filter(expandedId => expandedId !== id) : [...expandedIds, id],
    );
  };

  const toggleCheck = (id: string) => {
    if (!checkable || checkStates?.get(id)?.disabled) return;
    setCheckedIds(toggleChecked(nodes, checkedIds, id, checkBehavior));
  };

  const handleClick = (row: VisibleRow) => (event: MouseEvent<HTMLDivElement>) => {
    const { id } = row.node;
    setActiveId(id);
    const isToggleClick = (event.target as Element).closest(`[data-slot="${TOGGLE_SLOT}"]`);
    if (checkable && !isToggleClick) {
      toggleCheck(id);
    } else if (hasChildren(row.node)) {
      toggleExpanded(id);
    }
  };

  const handleKeyDown = (row: VisibleRow, index: number) => (event: KeyboardEvent<HTMLDivElement>) => {
    const { id } = row.node;
    const isParent = hasChildren(row.node);
    const isExpanded = expandedIds.includes(id);
    const move = MOVE_KEYS[event.key];

    if (move) {
      event.preventDefault();
      focusRowAt(move(index, rows.length));
      return;
    }

    switch (event.key) {
      case 'ArrowRight':
        if (isParent && !isExpanded) toggleExpanded(id);
        else if (isParent) focusRowAt(index + 1);
        break;
      case 'ArrowLeft':
        if (isParent && isExpanded) toggleExpanded(id);
        else if (row.parentId) focusRow(row.parentId);
        break;
      case 'Enter':
        if (isParent) toggleExpanded(id);
        break;
      case ' ':
        if (checkable) toggleCheck(id);
        else if (isParent) toggleExpanded(id);
        break;
      default:
        return;
    }
    event.preventDefault();
  };

  return (
    <div role="tree" aria-label={ariaLabel} data-slot="tree-view" className={cn('flex flex-col', className)}>
      {rows.map((row, index) => (
        <TreeRow
          key={row.node.id}
          row={row}
          isExpanded={expandedIds.includes(row.node.id)}
          isFocusable={row.node.id === focusableId}
          checkState={checkStates?.get(row.node.id)}
          rowRef={element => {
            if (element) rowElements.current.set(row.node.id, element);
            else rowElements.current.delete(row.node.id);
          }}
          onClick={handleClick(row)}
          onKeyDown={handleKeyDown(row, index)}
        />
      ))}
    </div>
  );
}

export default TreeView;
