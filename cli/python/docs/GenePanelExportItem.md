# GenePanelExportItem

Panel to export: the versions listed, or the current one when none is.

## Properties

Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**panel_id** | **int** |  | 
**versions** | **List[int]** |  | [optional] 

## Example

```python
from radiant_python.models.gene_panel_export_item import GenePanelExportItem

# TODO update the JSON string below
json = "{}"
# create an instance of GenePanelExportItem from a JSON string
gene_panel_export_item_instance = GenePanelExportItem.from_json(json)
# print the JSON string representation of the object
print(GenePanelExportItem.to_json())

# convert the object into a dict
gene_panel_export_item_dict = gene_panel_export_item_instance.to_dict()
# create an instance of GenePanelExportItem from a dict
gene_panel_export_item_from_dict = GenePanelExportItem.from_dict(gene_panel_export_item_dict)
```
[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)


