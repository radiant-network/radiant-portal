# PublishGenePanelVersionRequest

Payload to publish a new version of a gene panel: its whole gene list.

## Properties

Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**base_version** | **int** | Current version that the change starts from, 0 for a panel without genes. | 
**gene_ids** | **List[str]** |  | 
**note** | **str** |  | 

## Example

```python
from radiant_python.models.publish_gene_panel_version_request import PublishGenePanelVersionRequest

# TODO update the JSON string below
json = "{}"
# create an instance of PublishGenePanelVersionRequest from a JSON string
publish_gene_panel_version_request_instance = PublishGenePanelVersionRequest.from_json(json)
# print the JSON string representation of the object
print(PublishGenePanelVersionRequest.to_json())

# convert the object into a dict
publish_gene_panel_version_request_dict = publish_gene_panel_version_request_instance.to_dict()
# create an instance of PublishGenePanelVersionRequest from a dict
publish_gene_panel_version_request_from_dict = PublishGenePanelVersionRequest.from_dict(publish_gene_panel_version_request_dict)
```
[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)


