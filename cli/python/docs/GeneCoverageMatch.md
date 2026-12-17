# GeneCoverageMatch

Entries split into the genes of the sample and the others, each entry once, in the order given

## Properties

Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**matched** | [**List[GeneCoverageMatchedGene]**](GeneCoverageMatchedGene.md) |  | 
**unmatched** | **List[str]** |  | 

## Example

```python
from radiant_python.models.gene_coverage_match import GeneCoverageMatch

# TODO update the JSON string below
json = "{}"
# create an instance of GeneCoverageMatch from a JSON string
gene_coverage_match_instance = GeneCoverageMatch.from_json(json)
# print the JSON string representation of the object
print(GeneCoverageMatch.to_json())

# convert the object into a dict
gene_coverage_match_dict = gene_coverage_match_instance.to_dict()
# create an instance of GeneCoverageMatch from a dict
gene_coverage_match_from_dict = GeneCoverageMatch.from_dict(gene_coverage_match_dict)
```
[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)


