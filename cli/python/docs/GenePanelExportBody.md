# GenePanelExportBody

Panels to export in one workbook.

## Properties

Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**panels** | [**List[GenePanelExportItem]**](GenePanelExportItem.md) |  | 

## Example

```python
from radiant_python.models.gene_panel_export_body import GenePanelExportBody

# TODO update the JSON string below
json = "{}"
# create an instance of GenePanelExportBody from a JSON string
gene_panel_export_body_instance = GenePanelExportBody.from_json(json)
# print the JSON string representation of the object
print(GenePanelExportBody.to_json())

# convert the object into a dict
gene_panel_export_body_dict = gene_panel_export_body_instance.to_dict()
# create an instance of GenePanelExportBody from a dict
gene_panel_export_body_from_dict = GenePanelExportBody.from_dict(gene_panel_export_body_dict)
```
[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)


