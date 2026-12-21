# GeneCoverageSummaryBody

Body of a gene coverage summary request

## Properties

Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**criteria** | [**GeneCoverageCriteria**](GeneCoverageCriteria.md) |  | [optional] 
**search_criteria** | [**List[SearchCriterion]**](SearchCriterion.md) |  | [optional] 

## Example

```python
from radiant_python.models.gene_coverage_summary_body import GeneCoverageSummaryBody

# TODO update the JSON string below
json = "{}"
# create an instance of GeneCoverageSummaryBody from a JSON string
gene_coverage_summary_body_instance = GeneCoverageSummaryBody.from_json(json)
# print the JSON string representation of the object
print(GeneCoverageSummaryBody.to_json())

# convert the object into a dict
gene_coverage_summary_body_dict = gene_coverage_summary_body_instance.to_dict()
# create an instance of GeneCoverageSummaryBody from a dict
gene_coverage_summary_body_from_dict = GeneCoverageSummaryBody.from_dict(gene_coverage_summary_body_dict)
```
[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)


