# GeneCoverageSummary

Summary of the gene coverage of a sample

## Properties

Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**count_by_status** | **Dict[str, int]** |  | 
**rule** | [**GeneCoverageAppliedRule**](GeneCoverageAppliedRule.md) |  | 
**total** | **int** |  | 
**weighted_average_coverage** | **float** | Mean depth weighted by the gene sizes, left out when there is no gene | [optional] 

## Example

```python
from radiant_python.models.gene_coverage_summary import GeneCoverageSummary

# TODO update the JSON string below
json = "{}"
# create an instance of GeneCoverageSummary from a JSON string
gene_coverage_summary_instance = GeneCoverageSummary.from_json(json)
# print the JSON string representation of the object
print(GeneCoverageSummary.to_json())

# convert the object into a dict
gene_coverage_summary_dict = gene_coverage_summary_instance.to_dict()
# create an instance of GeneCoverageSummary from a dict
gene_coverage_summary_from_dict = GeneCoverageSummary.from_dict(gene_coverage_summary_dict)
```
[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)


