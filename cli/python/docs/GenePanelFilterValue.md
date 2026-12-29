# GenePanelFilterValue

Gene panel offered in the filters, with its current version. A panel without genes has no version.

## Properties

Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**key** | **str** |  | 
**label** | **str** |  | [optional] 
**version** | **int** |  | [optional] 
**version_date** | **str** |  | [optional] 

## Example

```python
from radiant_python.models.gene_panel_filter_value import GenePanelFilterValue

# TODO update the JSON string below
json = "{}"
# create an instance of GenePanelFilterValue from a JSON string
gene_panel_filter_value_instance = GenePanelFilterValue.from_json(json)
# print the JSON string representation of the object
print(GenePanelFilterValue.to_json())

# convert the object into a dict
gene_panel_filter_value_dict = gene_panel_filter_value_instance.to_dict()
# create an instance of GenePanelFilterValue from a dict
gene_panel_filter_value_from_dict = GenePanelFilterValue.from_dict(gene_panel_filter_value_dict)
```
[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)


