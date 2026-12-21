# GeneCoverageMatchedGene

Entry that is a gene of the sample

## Properties

Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**entry** | **str** |  | 
**symbol** | **str** | As the list returns it | 

## Example

```python
from radiant_python.models.gene_coverage_matched_gene import GeneCoverageMatchedGene

# TODO update the JSON string below
json = "{}"
# create an instance of GeneCoverageMatchedGene from a JSON string
gene_coverage_matched_gene_instance = GeneCoverageMatchedGene.from_json(json)
# print the JSON string representation of the object
print(GeneCoverageMatchedGene.to_json())

# convert the object into a dict
gene_coverage_matched_gene_dict = gene_coverage_matched_gene_instance.to_dict()
# create an instance of GeneCoverageMatchedGene from a dict
gene_coverage_matched_gene_from_dict = GeneCoverageMatchedGene.from_dict(gene_coverage_matched_gene_dict)
```
[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)


