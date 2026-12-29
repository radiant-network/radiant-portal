import { type KeyboardEvent, type MouseEvent, useCallback, useMemo, useRef, useState } from 'react';
import { defaultRangeExtractor, type Range, useVirtualizer } from '@tanstack/react-virtual';
import { Check, ChevronRight } from 'lucide-react';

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
  onCheckedChange?: (ids: string[], toggled: TreeNode) => void;
  checkBehavior?: CheckBehavior;
  /** Node ids shown as selected */
  selected?: string[];
  /** Makes a row click, Space, or Enter on a leaf select the node, when the tree is not checkable */
  onSelect?: (node: TreeNode) => void;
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
const ESTIMATED_ROW_HEIGHT = 32;
const OVERSCAN_ROWS = 8;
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
function getVisibleRows(
  nodes: TreeNode[],
  expandedIds: Set<string>,
  level = 1,
  parentId?: string,
  rows: VisibleRow[] = [],
): VisibleRow[] {
  nodes.forEach((node, index) => {
    rows.push({ node, level, parentId, setSize: nodes.length, posInSet: index + 1 });
    if (node.children && expandedIds.has(node.id)) getVisibleRows(node.children, expandedIds, level + 1, node.id, rows);
  });
  return rows;
}

const hasChildren = (node: TreeNode) => Boolean(node.children?.length);

type TreeRowProps = {
  row: VisibleRow;
  index: number;
  start: number;
  isExpanded: boolean;
  isFocusable: boolean;
  /** Undefined outside the selection mode */
  isSelected?: boolean;
  checkState?: NodeCheckState;
  registerRow: (id: string, element: HTMLDivElement | null) => void;
  measureRow: (element: HTMLDivElement | null) => void;
  onClick: (event: MouseEvent<HTMLDivElement>) => void;
  onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
};

function TreeRow({
  row,
  index,
  start,
  isExpanded,
  isFocusable,
  isSelected,
  checkState,
  registerRow,
  measureRow,
  onClick,
  onKeyDown,
}: TreeRowProps) {
  const { node, level } = row;
  const isParent = hasChildren(node);
  const rowRef = useCallback(
    (element: HTMLDivElement | null) => {
      registerRow(node.id, element);
      measureRow(element);
    },
    [node.id, registerRow, measureRow],
  );

  return (
    <div
      ref={rowRef}
      data-index={index}
      role="treeitem"
      aria-level={level}
      aria-setsize={row.setSize}
      aria-posinset={row.posInSet}
      aria-expanded={isParent ? isExpanded : undefined}
      aria-checked={checkState ? ARIA_CHECKED[String(checkState.checked)] : undefined}
      aria-selected={isSelected}
      tabIndex={isFocusable ? 0 : -1}
      data-slot="tree-item"
      onClick={onClick}
      onKeyDown={onKeyDown}
      style={{ marginInlineStart: `${(level - 1) * INDENT_REM}rem`, transform: `translateY(${start}px)` }}
      className={cn(
        'absolute inset-x-0 top-0 flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
        { 'bg-accent font-medium': isSelected },
      )}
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
          className="pointer-events-none data-[state=indeterminate]:border-neutral data-[state=indeterminate]:bg-neutral data-[state=indeterminate]:text-primary-foreground"
        />
      )}
      {/* One text, so a long label wraps with its description */}
      <span className={cn('min-w-0', checkState?.disabled ? 'text-muted-foreground' : 'text-foreground')}>
        {node.label}
        {node.description && <span className="ms-1 text-xs text-muted-foreground">{node.description}</span>}
      </span>
      {isSelected && <Check className="ms-auto size-4 shrink-0 text-primary" />}
    </div>
  );
}

/**
 * Tree of nodes that open and close, with optional checkboxes or selection. Follows the WAI-ARIA tree pattern.
 * The tree element scrolls and renders only the rows in view: bound its height with `className`, and its width comes from its parent.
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
  selected = NO_IDS,
  onSelect,
  className,
}: TreeViewProps) {
  const [expandedIds, setExpandedIds] = useControllableState(expanded, defaultExpanded, onExpandedChange);
  const [checkedIds, setCheckedIds] = useControllableState(checked, defaultChecked);
  const [activeId, setActiveId] = useState<string>();
  const scrollElement = useRef<HTMLDivElement>(null);
  const rowElements = useRef(new Map<string, HTMLDivElement>());
  const pendingFocusId = useRef<string | undefined>(undefined);

  const rows = useMemo(() => getVisibleRows(nodes, new Set(expandedIds)), [nodes, expandedIds]);
  const checkStates = useMemo(
    () => (checkable ? getCheckStates(nodes, checkedIds, checkBehavior) : undefined),
    [checkable, nodes, checkedIds, checkBehavior],
  );
  const selectedIds = useMemo(() => new Set(selected), [selected]);
  // The focus goes back to the first row when the active one is hidden
  const activeIndex = useMemo(() => rows.findIndex(row => row.node.id === activeId), [rows, activeId]);
  const focusableId = activeIndex >= 0 ? activeId : rows[0]?.node.id;

  // The active row stays rendered when scrolled out of view, so that Tab still reaches the tree
  const rangeExtractor = useCallback(
    (range: Range) => {
      const indexes = defaultRangeExtractor(range);
      return activeIndex < 0 || indexes.includes(activeIndex)
        ? indexes
        : [...indexes, activeIndex].sort((a, b) => a - b);
    },
    [activeIndex],
  );

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollElement.current,
    estimateSize: () => ESTIMATED_ROW_HEIGHT,
    getItemKey: index => rows[index].node.id,
    overscan: OVERSCAN_ROWS,
    rangeExtractor,
  });

  const registerRow = useCallback((id: string, element: HTMLDivElement | null) => {
    if (!element) {
      rowElements.current.delete(id);
      return;
    }
    rowElements.current.set(id, element);
    if (pendingFocusId.current === id) {
      pendingFocusId.current = undefined;
      element.focus();
    }
  }, []);

  const focusRow = (id: string) => {
    setActiveId(id);
    const element = rowElements.current.get(id);
    if (element) {
      element.focus();
      return;
    }
    pendingFocusId.current = id;
    virtualizer.scrollToIndex(rows.findIndex(row => row.node.id === id));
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

  const toggleCheck = (node: TreeNode) => {
    if (checkStates?.get(node.id)?.disabled) return;
    const nextIds = toggleChecked(nodes, checkedIds, node.id, checkBehavior);
    setCheckedIds(nextIds);
    onCheckedChange?.(nextIds, node);
  };

  const selectNode = checkable ? undefined : onSelect;
  // What a row click or Space does to the node, apart from opening it
  const pickNode = checkable ? toggleCheck : selectNode;

  const handleClick = (row: VisibleRow) => (event: MouseEvent<HTMLDivElement>) => {
    const { id } = row.node;
    setActiveId(id);
    pendingFocusId.current = undefined;
    const isToggleClick = (event.target as Element).closest(`[data-slot="${TOGGLE_SLOT}"]`);
    if (pickNode && !isToggleClick) {
      pickNode(row.node);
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
        else selectNode?.(row.node);
        break;
      case ' ':
        if (pickNode) pickNode(row.node);
        else if (isParent) toggleExpanded(id);
        break;
      default:
        return;
    }
    event.preventDefault();
  };

  return (
    <div
      ref={scrollElement}
      role="tree"
      aria-label={ariaLabel}
      data-slot="tree-view"
      className={cn('relative w-full overflow-auto', className)}
    >
      <div className="relative w-full" style={{ height: virtualizer.getTotalSize() }}>
        {virtualizer.getVirtualItems().map(({ index, start }) => {
          const row = rows[index];
          return (
            <TreeRow
              key={row.node.id}
              row={row}
              index={index}
              start={start}
              isExpanded={expandedIds.includes(row.node.id)}
              isFocusable={row.node.id === focusableId}
              isSelected={selectNode ? selectedIds.has(row.node.id) : undefined}
              checkState={checkStates?.get(row.node.id)}
              registerRow={registerRow}
              measureRow={virtualizer.measureElement}
              onClick={handleClick(row)}
              onKeyDown={handleKeyDown(row, index)}
            />
          );
        })}
      </div>
    </div>
  );
}

export default TreeView;
