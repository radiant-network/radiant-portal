# GeneCoverageAppliedCriteria

Depth and completeness applied to the genes

## Properties

Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**completeness** | **int** |  | 
**depth** | **int** |  | 

## Example

```python
from radiant_python.models.gene_coverage_applied_criteria import GeneCoverageAppliedCriteria

# TODO update the JSON string below
json = "{}"
# create an instance of GeneCoverageAppliedCriteria from a JSON string
gene_coverage_applied_criteria_instance = GeneCoverageAppliedCriteria.from_json(json)
# print the JSON string representation of the object
print(GeneCoverageAppliedCriteria.to_json())

# convert the object into a dict
gene_coverage_applied_criteria_dict = gene_coverage_applied_criteria_instance.to_dict()
# create an instance of GeneCoverageAppliedCriteria from a dict
gene_coverage_applied_criteria_from_dict = GeneCoverageAppliedCriteria.from_dict(gene_coverage_applied_criteria_dict)
```
[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)


