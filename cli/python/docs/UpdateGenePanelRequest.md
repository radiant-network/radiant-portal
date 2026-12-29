# UpdateGenePanelRequest

Payload to edit the label and the description of a gene panel. An omitted optional field is cleared.

## Properties

Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**description** | **str** |  | [optional] 
**name_en** | **str** |  | 
**name_fr** | **str** |  | [optional] 

## Example

```python
from radiant_python.models.update_gene_panel_request import UpdateGenePanelRequest

# TODO update the JSON string below
json = "{}"
# create an instance of UpdateGenePanelRequest from a JSON string
update_gene_panel_request_instance = UpdateGenePanelRequest.from_json(json)
# print the JSON string representation of the object
print(UpdateGenePanelRequest.to_json())

# convert the object into a dict
update_gene_panel_request_dict = update_gene_panel_request_instance.to_dict()
# create an instance of UpdateGenePanelRequest from a dict
update_gene_panel_request_from_dict = UpdateGenePanelRequest.from_dict(update_gene_panel_request_dict)
```
[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)


