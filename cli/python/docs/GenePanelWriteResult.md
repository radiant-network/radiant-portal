# GenePanelWriteResult

Result of a write that changes the genes of a panel. When `filters_refreshed` is false the change is saved, but the variant filters still use the previous genes.

## Properties

Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**filters_refreshed** | **bool** |  | 
**id** | **int** |  | 
**version** | **int** |  | 

## Example

```python
from radiant_python.models.gene_panel_write_result import GenePanelWriteResult

# TODO update the JSON string below
json = "{}"
# create an instance of GenePanelWriteResult from a JSON string
gene_panel_write_result_instance = GenePanelWriteResult.from_json(json)
# print the JSON string representation of the object
print(GenePanelWriteResult.to_json())

# convert the object into a dict
gene_panel_write_result_dict = gene_panel_write_result_instance.to_dict()
# create an instance of GenePanelWriteResult from a dict
gene_panel_write_result_from_dict = GenePanelWriteResult.from_dict(gene_panel_write_result_dict)
```
[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)


