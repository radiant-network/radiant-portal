# GeneCoveragePanel

Gene panel of the tenant, with its genes in a sample

## Properties

Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**code** | **str** |  | 
**genes_in_sample** | **int** |  | 
**genes_total** | **int** |  | 
**label** | **str** |  | [optional] 

## Example

```python
from radiant_python.models.gene_coverage_panel import GeneCoveragePanel

# TODO update the JSON string below
json = "{}"
# create an instance of GeneCoveragePanel from a JSON string
gene_coverage_panel_instance = GeneCoveragePanel.from_json(json)
# print the JSON string representation of the object
print(GeneCoveragePanel.to_json())

# convert the object into a dict
gene_coverage_panel_dict = gene_coverage_panel_instance.to_dict()
# create an instance of GeneCoveragePanel from a dict
gene_coverage_panel_from_dict = GeneCoveragePanel.from_dict(gene_coverage_panel_dict)
```
[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)


