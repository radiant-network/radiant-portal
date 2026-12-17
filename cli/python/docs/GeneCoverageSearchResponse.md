# GeneCoverageSearchResponse


## Properties

Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**count** | **int** |  | 
**list** | [**List[GeneCoverage]**](GeneCoverage.md) |  | 

## Example

```python
from radiant_python.models.gene_coverage_search_response import GeneCoverageSearchResponse

# TODO update the JSON string below
json = "{}"
# create an instance of GeneCoverageSearchResponse from a JSON string
gene_coverage_search_response_instance = GeneCoverageSearchResponse.from_json(json)
# print the JSON string representation of the object
print(GeneCoverageSearchResponse.to_json())

# convert the object into a dict
gene_coverage_search_response_dict = gene_coverage_search_response_instance.to_dict()
# create an instance of GeneCoverageSearchResponse from a dict
gene_coverage_search_response_from_dict = GeneCoverageSearchResponse.from_dict(gene_coverage_search_response_dict)
```
[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)


