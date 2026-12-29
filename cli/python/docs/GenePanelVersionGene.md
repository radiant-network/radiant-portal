# GenePanelVersionGene

Gene of a version, with the version since which the panel has it without interruption.

## Properties

Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**ensembl_id** | **str** |  | 
**hgnc_id** | **str** |  | [optional] 
**since_version** | **int** |  | 
**symbol** | **str** |  | 

## Example

```python
from radiant_python.models.gene_panel_version_gene import GenePanelVersionGene

# TODO update the JSON string below
json = "{}"
# create an instance of GenePanelVersionGene from a JSON string
gene_panel_version_gene_instance = GenePanelVersionGene.from_json(json)
# print the JSON string representation of the object
print(GenePanelVersionGene.to_json())

# convert the object into a dict
gene_panel_version_gene_dict = gene_panel_version_gene_instance.to_dict()
# create an instance of GenePanelVersionGene from a dict
gene_panel_version_gene_from_dict = GenePanelVersionGene.from_dict(gene_panel_version_gene_dict)
```
[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)


