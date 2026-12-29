# GenePanelMatchedEntry

Genes that an entry names: several when they share the symbol.

## Properties

Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**entry** | **str** |  | 
**genes** | [**List[GenePanelGene]**](GenePanelGene.md) |  | 

## Example

```python
from radiant_python.models.gene_panel_matched_entry import GenePanelMatchedEntry

# TODO update the JSON string below
json = "{}"
# create an instance of GenePanelMatchedEntry from a JSON string
gene_panel_matched_entry_instance = GenePanelMatchedEntry.from_json(json)
# print the JSON string representation of the object
print(GenePanelMatchedEntry.to_json())

# convert the object into a dict
gene_panel_matched_entry_dict = gene_panel_matched_entry_instance.to_dict()
# create an instance of GenePanelMatchedEntry from a dict
gene_panel_matched_entry_from_dict = GenePanelMatchedEntry.from_dict(gene_panel_matched_entry_dict)
```
[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)


