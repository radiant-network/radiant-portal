# GeneCoverageUnmappableLimits

A gene under one of these limits is unmappable

## Properties

Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**average_coverage_below** | **int** |  | 
**coverage_5x_below** | **int** |  | 

## Example

```python
from radiant_python.models.gene_coverage_unmappable_limits import GeneCoverageUnmappableLimits

# TODO update the JSON string below
json = "{}"
# create an instance of GeneCoverageUnmappableLimits from a JSON string
gene_coverage_unmappable_limits_instance = GeneCoverageUnmappableLimits.from_json(json)
# print the JSON string representation of the object
print(GeneCoverageUnmappableLimits.to_json())

# convert the object into a dict
gene_coverage_unmappable_limits_dict = gene_coverage_unmappable_limits_instance.to_dict()
# create an instance of GeneCoverageUnmappableLimits from a dict
gene_coverage_unmappable_limits_from_dict = GeneCoverageUnmappableLimits.from_dict(gene_coverage_unmappable_limits_dict)
```
[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)


