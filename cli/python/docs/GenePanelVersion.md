# GenePanelVersion

Version of a gene panel, with the genes added and removed since the previous one. The first version has none.

## Properties

Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**added** | [**List[GenePanelGene]**](GenePanelGene.md) |  | 
**author** | **str** |  | [optional] 
**created_on** | **str** |  | 
**gene_count** | **int** |  | 
**note** | **str** |  | 
**removed** | [**List[GenePanelGene]**](GenePanelGene.md) |  | 
**version** | **int** |  | 

## Example

```python
from radiant_python.models.gene_panel_version import GenePanelVersion

# TODO update the JSON string below
json = "{}"
# create an instance of GenePanelVersion from a JSON string
gene_panel_version_instance = GenePanelVersion.from_json(json)
# print the JSON string representation of the object
print(GenePanelVersion.to_json())

# convert the object into a dict
gene_panel_version_dict = gene_panel_version_instance.to_dict()
# create an instance of GenePanelVersion from a dict
gene_panel_version_from_dict = GenePanelVersion.from_dict(gene_panel_version_dict)
```
[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)


