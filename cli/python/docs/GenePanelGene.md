# GenePanelGene

Gene of a gene panel version, as it was named when the version was saved.

## Properties

Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**ensembl_id** | **str** |  | 
**hgnc_id** | **str** |  | [optional] 
**symbol** | **str** |  | 

## Example

```python
from radiant_python.models.gene_panel_gene import GenePanelGene

# TODO update the JSON string below
json = "{}"
# create an instance of GenePanelGene from a JSON string
gene_panel_gene_instance = GenePanelGene.from_json(json)
# print the JSON string representation of the object
print(GenePanelGene.to_json())

# convert the object into a dict
gene_panel_gene_dict = gene_panel_gene_instance.to_dict()
# create an instance of GenePanelGene from a dict
gene_panel_gene_from_dict = GenePanelGene.from_dict(gene_panel_gene_dict)
```
[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)


