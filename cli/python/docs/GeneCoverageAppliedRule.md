# GeneCoverageAppliedRule

Rule behind the statuses: the offered values, the defaults, the limits and the statuses from worst to best

## Properties

Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**applied** | [**GeneCoverageAppliedCriteria**](GeneCoverageAppliedCriteria.md) |  | 
**completeness_options** | **List[int]** |  | 
**default** | [**GeneCoverageAppliedCriteria**](GeneCoverageAppliedCriteria.md) |  | 
**depths** | **List[int]** |  | 
**status_order** | [**List[CoverageStatus]**](CoverageStatus.md) |  | 
**unmappable** | [**GeneCoverageUnmappableLimits**](GeneCoverageUnmappableLimits.md) |  | 
**warning_floor** | **int** |  | 

## Example

```python
from radiant_python.models.gene_coverage_applied_rule import GeneCoverageAppliedRule

# TODO update the JSON string below
json = "{}"
# create an instance of GeneCoverageAppliedRule from a JSON string
gene_coverage_applied_rule_instance = GeneCoverageAppliedRule.from_json(json)
# print the JSON string representation of the object
print(GeneCoverageAppliedRule.to_json())

# convert the object into a dict
gene_coverage_applied_rule_dict = gene_coverage_applied_rule_instance.to_dict()
# create an instance of GeneCoverageAppliedRule from a dict
gene_coverage_applied_rule_from_dict = GeneCoverageAppliedRule.from_dict(gene_coverage_applied_rule_dict)
```
[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)


