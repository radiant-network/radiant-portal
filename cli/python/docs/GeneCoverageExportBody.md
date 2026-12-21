# GeneCoverageExportBody

Body of a gene coverage export request

## Properties

Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**criteria** | [**GeneCoverageCriteria**](GeneCoverageCriteria.md) |  | [optional] 
**genes** | **List[str]** | Selected genes, symbols or Ensembl IDs, kept only if the search criteria keep them; none exports every filtered gene | [optional] 
**search_criteria** | [**List[SearchCriterion]**](SearchCriterion.md) |  | [optional] 
**sort** | [**List[SortBody]**](SortBody.md) |  | [optional] 

## Example

```python
from radiant_python.models.gene_coverage_export_body import GeneCoverageExportBody

# TODO update the JSON string below
json = "{}"
# create an instance of GeneCoverageExportBody from a JSON string
gene_coverage_export_body_instance = GeneCoverageExportBody.from_json(json)
# print the JSON string representation of the object
print(GeneCoverageExportBody.to_json())

# convert the object into a dict
gene_coverage_export_body_dict = gene_coverage_export_body_instance.to_dict()
# create an instance of GeneCoverageExportBody from a dict
gene_coverage_export_body_from_dict = GeneCoverageExportBody.from_dict(gene_coverage_export_body_dict)
```
[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)


