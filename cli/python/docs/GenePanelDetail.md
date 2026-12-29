# GenePanelDetail

Gene panel with its version history, newest first.

## Properties

Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**code** | **str** |  | 
**created_on** | **str** | Unknown for the panels older than the versioning. | [optional] 
**description** | **str** |  | [optional] 
**gene_count** | **int** |  | 
**id** | **int** |  | 
**matched_gene** | **str** | Symbol, in the current version, of the gene that the list was searched for. | [optional] 
**name_en** | **str** |  | 
**name_fr** | **str** |  | [optional] 
**version** | **int** |  | 
**version_author** | **str** | Empty when no user of the portal made the version. | [optional] 
**version_date** | **str** |  | [optional] 
**versions** | [**List[GenePanelVersion]**](GenePanelVersion.md) |  | 

## Example

```python
from radiant_python.models.gene_panel_detail import GenePanelDetail

# TODO update the JSON string below
json = "{}"
# create an instance of GenePanelDetail from a JSON string
gene_panel_detail_instance = GenePanelDetail.from_json(json)
# print the JSON string representation of the object
print(GenePanelDetail.to_json())

# convert the object into a dict
gene_panel_detail_dict = gene_panel_detail_instance.to_dict()
# create an instance of GenePanelDetail from a dict
gene_panel_detail_from_dict = GenePanelDetail.from_dict(gene_panel_detail_dict)
```
[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)


