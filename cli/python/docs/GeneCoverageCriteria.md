# GeneCoverageCriteria

Depth and completeness a gene is judged on; a missing value takes the default of the sample (somatic for a tumoral sample, germline otherwise)

## Properties

Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**completeness** | **int** | % of bases | [optional] 
**depth** | **int** |  | [optional] 

## Example

```python
from radiant_python.models.gene_coverage_criteria import GeneCoverageCriteria

# TODO update the JSON string below
json = "{}"
# create an instance of GeneCoverageCriteria from a JSON string
gene_coverage_criteria_instance = GeneCoverageCriteria.from_json(json)
# print the JSON string representation of the object
print(GeneCoverageCriteria.to_json())

# convert the object into a dict
gene_coverage_criteria_dict = gene_coverage_criteria_instance.to_dict()
# create an instance of GeneCoverageCriteria from a dict
gene_coverage_criteria_from_dict = GeneCoverageCriteria.from_dict(gene_coverage_criteria_dict)
```
[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)


