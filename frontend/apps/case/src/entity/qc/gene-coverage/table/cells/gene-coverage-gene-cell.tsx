type GeneCoverageGeneCellProps = {
  symbol: string;
};

function GeneCoverageGeneCell({ symbol }: GeneCoverageGeneCellProps) {
  return <span className={symbol.startsWith('ENSG') ? 'font-mono text-xs' : 'font-semibold'}>{symbol}</span>;
}

export default GeneCoverageGeneCell;
