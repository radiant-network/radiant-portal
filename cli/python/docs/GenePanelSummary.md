# GenePanelSummary

Gene panel of the tenant with its current version. A panel without genes has version 0 and no version date.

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

## Example

```python
from radiant_python.models.gene_panel_summary import GenePanelSummary

# TODO update the JSON string below
json = "{}"
# create an instance of GenePanelSummary from a JSON string
gene_panel_summary_instance = GenePanelSummary.from_json(json)
# print the JSON string representation of the object
print(GenePanelSummary.to_json())

# convert the object into a dict
gene_panel_summary_dict = gene_panel_summary_instance.to_dict()
# create an instance of GenePanelSummary from a dict
gene_panel_summary_from_dict = GenePanelSummary.from_dict(gene_panel_summary_dict)
```
[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)


