# GeneCoverageMatchBody

Body of a gene coverage match request

## Properties

Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**genes** | **List[str]** | Symbols or Ensembl IDs | 

## Example

```python
from radiant_python.models.gene_coverage_match_body import GeneCoverageMatchBody

# TODO update the JSON string below
json = "{}"
# create an instance of GeneCoverageMatchBody from a JSON string
gene_coverage_match_body_instance = GeneCoverageMatchBody.from_json(json)
# print the JSON string representation of the object
print(GeneCoverageMatchBody.to_json())

# convert the object into a dict
gene_coverage_match_body_dict = gene_coverage_match_body_instance.to_dict()
# create an instance of GeneCoverageMatchBody from a dict
gene_coverage_match_body_from_dict = GeneCoverageMatchBody.from_dict(gene_coverage_match_body_dict)
```
[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)


