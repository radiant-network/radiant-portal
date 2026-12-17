# GeneCoverageListBody

Body of a gene coverage list request

## Properties

Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**criteria** | [**GeneCoverageCriteria**](GeneCoverageCriteria.md) |  | [optional] 
**limit** | **int** |  | [optional] 
**offset** | **int** |  | [optional] 
**page_index** | **int** |  | [optional] 
**search_criteria** | [**List[SearchCriterion]**](SearchCriterion.md) |  | [optional] 
**sort** | [**List[SortBody]**](SortBody.md) |  | [optional] 

## Example

```python
from radiant_python.models.gene_coverage_list_body import GeneCoverageListBody

# TODO update the JSON string below
json = "{}"
# create an instance of GeneCoverageListBody from a JSON string
gene_coverage_list_body_instance = GeneCoverageListBody.from_json(json)
# print the JSON string representation of the object
print(GeneCoverageListBody.to_json())

# convert the object into a dict
gene_coverage_list_body_dict = gene_coverage_list_body_instance.to_dict()
# create an instance of GeneCoverageListBody from a dict
gene_coverage_list_body_from_dict = GeneCoverageListBody.from_dict(gene_coverage_list_body_dict)
```
[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)


