// An Ensembl name with a contig suffix (ENSG…_chrX) comes without ensembl_gene_id
export const hasNoSymbol = (symbol: string, ensemblGeneId?: string) =>
  symbol === ensemblGeneId || symbol.startsWith('ENSG');

type GeneCoverageGeneCellProps = {
  symbol: string;
  ensemblGeneId?: string;
};

function GeneCoverageGeneCell({ symbol, ensemblGeneId }: GeneCoverageGeneCellProps) {
  return <span className={hasNoSymbol(symbol, ensemblGeneId) ? 'font-mono text-xs' : 'font-semibold'}>{symbol}</span>;
}

export default GeneCoverageGeneCell;
