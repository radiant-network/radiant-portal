# GenePanelMatch

Entries split into those that name genes and the others.

## Properties

Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**matched** | [**List[GenePanelMatchedEntry]**](GenePanelMatchedEntry.md) |  | 
**unmatched** | **List[str]** |  | 

## Example

```python
from radiant_python.models.gene_panel_match import GenePanelMatch

# TODO update the JSON string below
json = "{}"
# create an instance of GenePanelMatch from a JSON string
gene_panel_match_instance = GenePanelMatch.from_json(json)
# print the JSON string representation of the object
print(GenePanelMatch.to_json())

# convert the object into a dict
gene_panel_match_dict = gene_panel_match_instance.to_dict()
# create an instance of GenePanelMatch from a dict
gene_panel_match_from_dict = GenePanelMatch.from_dict(gene_panel_match_dict)
```
[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)


