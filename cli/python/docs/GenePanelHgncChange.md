# GenePanelHgncChange

Gene of the current version of one or more panels that HGNC now names otherwise, or no longer has as such.

## Properties

Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**current_symbol** | **str** | Set when the gene is renamed. | [optional] 
**ensembl_id** | **str** |  | 
**panel_ids** | **List[int]** |  | 
**status** | **str** |  | 
**symbol** | **str** |  | 

## Example

```python
from radiant_python.models.gene_panel_hgnc_change import GenePanelHgncChange

# TODO update the JSON string below
json = "{}"
# create an instance of GenePanelHgncChange from a JSON string
gene_panel_hgnc_change_instance = GenePanelHgncChange.from_json(json)
# print the JSON string representation of the object
print(GenePanelHgncChange.to_json())

# convert the object into a dict
gene_panel_hgnc_change_dict = gene_panel_hgnc_change_instance.to_dict()
# create an instance of GenePanelHgncChange from a dict
gene_panel_hgnc_change_from_dict = GenePanelHgncChange.from_dict(gene_panel_hgnc_change_dict)
```
[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)


