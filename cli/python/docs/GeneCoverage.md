# GeneCoverage

Coverage of a gene in a sample. The keys of coverage and status_by_depth are depths.

## Properties

Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**average_coverage** | **float** |  | 
**chromosome** | **str** |  | [optional] 
**coverage** | **Dict[str, float]** | % of bases at each depth or above | 
**end** | **int** | End of the whole gene on its chromosome in Ensembl, not only of the coding bases measured; left out when Ensembl does not know the gene | [optional] 
**ensembl_gene_id** | **str** |  | [optional] 
**size** | **int** |  | 
**start** | **int** | Start of the whole gene on its chromosome in Ensembl, not only of the coding bases measured; left out when Ensembl does not know the gene | [optional] 
**status** | [**CoverageStatus**](CoverageStatus.md) |  | 
**status_by_depth** | [**Dict[str, CoverageStatus]**](CoverageStatus.md) | Up to the applied depth, empty for an unmappable gene | 
**symbol** | **str** | Ensembl ID of a gene without a symbol | 

## Example

```python
from radiant_python.models.gene_coverage import GeneCoverage

# TODO update the JSON string below
json = "{}"
# create an instance of GeneCoverage from a JSON string
gene_coverage_instance = GeneCoverage.from_json(json)
# print the JSON string representation of the object
print(GeneCoverage.to_json())

# convert the object into a dict
gene_coverage_dict = gene_coverage_instance.to_dict()
# create an instance of GeneCoverage from a dict
gene_coverage_from_dict = GeneCoverage.from_dict(gene_coverage_dict)
```
[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)


