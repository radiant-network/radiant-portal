# CreateGenePanelRequest

Payload to create a gene panel with its first version. The code is saved in upper case.

## Properties

Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**code** | **str** |  | 
**description** | **str** |  | [optional] 
**gene_ids** | **List[str]** |  | 
**name_en** | **str** |  | 
**name_fr** | **str** |  | [optional] 
**note** | **str** |  | 
**source_panel_id** | **int** | Panel that this one duplicates. Its genes that Ensembl no longer knows are copied as they are. | [optional] 

## Example

```python
from radiant_python.models.create_gene_panel_request import CreateGenePanelRequest

# TODO update the JSON string below
json = "{}"
# create an instance of CreateGenePanelRequest from a JSON string
create_gene_panel_request_instance = CreateGenePanelRequest.from_json(json)
# print the JSON string representation of the object
print(CreateGenePanelRequest.to_json())

# convert the object into a dict
create_gene_panel_request_dict = create_gene_panel_request_instance.to_dict()
# create an instance of CreateGenePanelRequest from a dict
create_gene_panel_request_from_dict = CreateGenePanelRequest.from_dict(create_gene_panel_request_dict)
```
[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)


